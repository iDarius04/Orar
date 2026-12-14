// Validarea datelor la import/sincronizare: clean() din src/js/core/backup.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () =>
  loadScripts(
    [
      "src/js/timetable/data.js",
      "src/js/core/state.js",
      "src/js/sync/sync.js",
      "src/js/timetable/model.js",
      "src/js/timetable/view-state.js",
      "src/js/core/backup.js",
      "src/js/budget/model.js",
      "src/js/nutrition/data.js",
      "src/js/nutrition/model.js",
    ],
    { globals: { matchMedia }, now: "2026-11-25T10:00:00Z" },
  );
const app = load();
const clean = (d) => plain(app.get("clean")(d));
const FKEY = "F:BLFP:Curs:0:8";

test("clean respinge ce nu e obiect", () => {
  const c = app.get("clean");
  assert.throws(() => c(null), /format necunoscut/);
  assert.throws(() => c("text"), /format necunoscut/);
});

test("clean normalizează setările simple", () => {
  const o = clean({ v: 6, par0: 2, struct: 0, showC: "0", col: { BLFP: 120, SD: 999, FBD: "x", NU: 10 } });
  assert.equal(o.v, 6);
  assert.equal(o.par0, 2);
  assert.equal(o.struct, 0);
  assert.equal(o.showC, 0);
  assert.deepEqual(o.col, { BLFP: 120 });
  const d = clean({ v: 6, par0: 7, struct: "x" });
  assert.equal(d.par0, 1);
  assert.equal(d.struct, 1);
});

test("clean: programele personale invalide sunt eliminate, numele sunt escapate", () => {
  const o = clean({
    v: 6,
    one: [
      { id: 5, wk: "2026-11-23", name: "<script>x</script>", kind: "personal", days: [0, 0, 9, "2"], s: 8, e: 10 },
      { id: 6, wk: "2026-11-23", name: "invers", days: [1], s: 10, e: 10 },
      { id: 7, wk: "2026-11-23", name: "fără zile", days: [], s: 8, e: 9 },
      { id: 8, wk: "săptămâna 3", name: "wk invalid", days: [1], s: 8, e: 9 },
      { id: 9, wk: "2026-11-23", name: "Tura la muncă", days: [1], s: 8, e: 25 },
    ],
    ser: [{ id: 3, name: "Tura magazin", days: [2], s: 15.5, e: 22, par: 9 }],
  });
  assert.equal(o.one.length, 1);
  assert.equal(o.one[0].name, "&lt;script&gt;x&lt;/script&gt;");
  assert.deepEqual(o.one[0].days, [0, 2]);
  assert.equal(o.ser.length, 1);
  assert.equal(o.ser[0].kind, "work", "tipul se ghicește din nume");
  assert.equal(o.ser[0].par, 0, "paritate în afara 0..2 devine 0");
});

test("clean taie numele la 80 de caractere", () => {
  const o = clean({ v: 6, one: [{ id: 1, wk: "2026-11-23", name: "a".repeat(200), days: [0], s: 8, e: 9 }] });
  assert.equal(o.one[0].name.length, 80);
});

test("clean: excepțiile (dx) din afara semestrului sau cu ore greșite sunt eliminate", () => {
  const o = clean({
    v: 6,
    dx: {
      ["2026-11-23|" + FKEY]: { del: 1, u: 5 },
      ["2026-11-24|" + FKEY]: { d: "2026-11-25", s: 10, e: 12 },
      ["2026-11-26|" + FKEY]: { d: "2026-11-27", s: 12, e: 10 },
      ["2026-11-30|" + FKEY]: { d: "2030-01-01", s: 10, e: 12 },
      ["2026-02-30|" + FKEY]: { del: 1 },
      ["2020-01-06|" + FKEY]: { del: 1 },
      "2026-11-23|X:nu": { del: 1 },
    },
    exam: { ["2026-12-01|" + FKEY]: { u: 1 }, "2026-12-01|P:x": { u: 1 } },
  });
  assert.deepEqual(Object.keys(o.dx).sort(), ["2026-11-23|" + FKEY, "2026-11-24|" + FKEY]);
  assert.deepEqual(o.dx["2026-11-23|" + FKEY], { del: 1, u: 5 });
  assert.deepEqual(o.dx["2026-11-24|" + FKEY], { d: "2026-11-25", s: 10, e: 12, u: 0 });
  assert.deepEqual(Object.keys(o.exam), ["2026-12-01|" + FKEY]);
});

test("clean: schimburile de laborator (wp) păstrează doar 0/1 pentru materii cu laborator", () => {
  const c = app.get("Object.keys(L)[0]");
  const o = clean({ v: 6, wp: { "2026-11-23": { [c]: 1, NU: 1 }, "2026-11-30": { [c]: 3 }, sapt: { [c]: 0 } } });
  assert.deepEqual(o.wp, { "2026-11-23": { [c]: 1 } });
});

test("clean: termenele (dl) fără dată validă sunt eliminate", () => {
  const o = clean({ v: 6, dl: [{ id: 1, d: "2026-12-10", name: "Proiect <TAP>" }, { id: 2, d: "mâine" }, null] });
  assert.deepEqual(o.dl, [{ id: 1, d: "2026-12-10", name: "Proiect &lt;TAP&gt;" }]);
});

test("clean păstrează banii și mâncarea prin cleanMoney/cleanFood", () => {
  const o = clean({
    v: 6,
    money: { b: { "2026-11": "1500" }, tx: [{ id: 1, d: "2026-11-02", amt: "12,5", cat: "groc" }] },
    food: { log: [{ id: 1, d: "2026-11-25", meal: "b", item: 1, q: 2 }] },
  });
  assert.equal(o.money.b["2026-11"], 1500);
  assert.equal(o.money.tx[0].amt, 12.5);
  assert.equal(o.food.log.length, 1);
});

const sample = () => ({
  v: 6,
  par0: 2,
  dx: { ["2026-11-23|" + FKEY]: { del: 1, u: 5 }, ["2026-11-24|" + FKEY]: { d: "2026-11-25", s: 10, e: 12 } },
  exam: { ["2026-12-01|" + FKEY]: { u: 1 } },
  col: { BLFP: 200 },
  ser: [{ name: "Sală", days: [1, 3], s: 18, e: 19.5, ex: { "2026-11-23": { del: 1 } } }],
  one: [{ wk: "2026-11-23", name: "Dentist & co", days: [4], s: 9, e: 10 }],
  money: { b: { "2026-11": 2000 }, tx: [{ d: "2026-11-02", amt: 30, note: "pâine" }] },
  food: { log: [{ d: "2026-11-25", meal: "l", txt: "ciorbă", v: { kcal: 300 } }] },
  dl: [{ d: "2026-12-10", name: "Proiect" }],
});

test("clean este idempotent (import → sincronizare → import nu schimbă datele)", () => {
  const once = clean(sample());
  assert.deepEqual(clean(once), once);
});

test("clean este idempotent și pentru nume lungi cu caractere speciale", () => {
  const once = clean({ v: 6, one: [{ id: 1, wk: "2026-11-23", name: "<".repeat(80), days: [0], s: 8, e: 9 }] });
  assert.deepEqual(clean(once), once);
});

test("clean nu taie o entitate HTML la jumătate în numele termenelor", () => {
  const o = clean({ v: 6, dl: [{ id: 1, d: "2026-12-10", name: "a&b".repeat(30) }] });
  assert.doesNotMatch(o.dl[0].name, /&[a-z]*$/);
});
