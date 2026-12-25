// Adăugarea rapidă (src/js/core/quick.js): text obișnuit → tură, examen, activitate, temă sau cheltuială.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
// Luni, 7 decembrie 2026, 9:30.
const T = "2026-12-07";
const load = () => loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" });
const app = load();
const q = (s, h = 9.5) => plain(app.get("quickParse")(s, T, h));

test("activitate: zi și oră, interval, oră fără zi", () => {
  assert.deepEqual(q("dentist marți la 16"), { type: "own", name: "Dentist", d: "2026-12-08", s: 16, e: 17 });
  assert.deepEqual(q("film cu Ana vineri 19:30-22"), {
    type: "own",
    name: "Film cu Ana",
    d: "2026-12-11",
    s: 19.5,
    e: 22,
  });
  assert.deepEqual(q("tuns la 17"), { type: "own", name: "Tuns", d: T, s: 17, e: 18 });
  assert.equal(q("tuns la 8:30").d, "2026-12-08", "ora a trecut, deci e mâine");
  assert.equal(q("ședință 12 decembrie ora 10").d, "2026-12-12");
});

test("tură și examen", () => {
  assert.deepEqual(q("tură 12.12 9-18"), { type: "work", name: "Muncă", d: "2026-12-12", s: 9, e: 18 });
  const e = q("examen SD 25.01 la 9");
  assert.deepEqual([e.type, e.d, e.s, e.e, e.c], ["exam", "2027-01-25", 9, 11, "SD"]);
  assert.equal(q("examen TAP 27.01").type, "todo", "fără oră nu poate intra în orar");
});

test("temă: termen, oră, materie", () => {
  assert.deepEqual(q("tema 4 baze de date vineri"), {
    type: "todo",
    name: "Tema 4 baze de date",
    d: "2026-12-11",
    h: null,
    c: "FBD",
  });
  const p = q("proiect java până joi la 12");
  assert.deepEqual([p.type, p.name, p.d, p.h, p.c], ["todo", "Proiect java", "2026-12-10", 12, "TAP"]);
  assert.deepEqual(q("cumpăr caiete"), { type: "todo", name: "Cumpăr caiete", d: null, h: null, c: "" });
});

test("cheltuială: suma, ziua, categoria ghicită sau învățată", () => {
  assert.deepEqual(q("35 lei Lidl"), { type: "cash", name: "Lidl", amt: 35, d: T, cat: "groc" });
  assert.deepEqual(q("ieri 12,50 lei cafea"), { type: "cash", name: "cafea", amt: 12.5, d: "2026-12-06", cat: "out" });
  assert.equal(q("100 lei ceva").cat, "oth");
  const a = load();
  a.get(`MD().tx.push({ id: 1, d: "2026-12-01", amt: 5, cat: "fun", note: "Ceva" })`);
  assert.equal(plain(a.get("quickParse")("100 lei ceva", T)).cat, "fun");
});

test("salvarea: fiecare tip ajunge la locul lui", () => {
  const a = load();
  const add = (s) => a.get("quickSave")(a.get("quickParse")(s, T, 9.5));
  assert.match(add("35 lei Lidl"), /Cheltuială adăugată/);
  assert.match(add("tema 4 baze de date vineri"), /De făcut, până vi, 11 dec/);
  assert.match(add("tură 12.12 9-18"), /Tură adăugată/);
  assert.match(add("tură 12.12 9-18"), /era deja/);
  assert.match(add("examen SD 25.01 la 9"), /Examen adăugat/);
  assert.match(add("dentist <b> marți la 16"), /Adăugat în orar/);
  assert.equal(a.get("S.money.tx.length"), 1);
  assert.equal(a.get("S.todo[0].c"), "FBD");
  assert.deepEqual(plain(a.get("S.one.map((o) => [o.name, o.kind, o.exam])")), [
    ["Muncă", "work", 0],
    ["Examen SD", "personal", 1],
    ["Dentist &lt;b&gt;", "personal", 0],
  ]);
  // În afara calendarului nu se pierde nimic: salvarea refuză.
  assert.equal(a.get("quickSave")({ type: "own", name: "x", d: "2030-01-01", s: 9, e: 10 }), null);
  // Tot ce s-a salvat trece prin validarea de la sincronizare fără schimbări.
  assert.deepEqual(plain(a.get("clean(pack()).todo")), plain(a.get("S.todo")));
});

test("sumele cu mii: „1.200 lei chirie”, „1.200,50 lei”", () => {
  const app = loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:00:00Z" });
  const q = (t) => app.get("quickParse")(t, "2026-12-07", 11);
  assert.deepEqual([q("1.200 lei chirie").amt, q("1.200 lei chirie").name], [1200, "chirie"]);
  assert.equal(q("chirie 1.200,50 lei").amt, 1200.5);
  assert.equal(q("12.50 lei cafea").amt, 12.5);
  assert.equal(q("3500 lei laptop").amt, 3500);
});

test("previzualizarea unei cheltuieli nu creează S.money", () => {
  const a = load();
  assert.equal(a.get("quickParse")("35 lei Lidl", T, 9.5).cat, "groc");
  assert.equal(a.get("S.money"), undefined);
});
