// Datele zilei din Azi (src/js/today/zi.js): validarea (cleanZi), citirea textului liber (ziParse) și șirul de zile.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
// zi.js leagă și evenimente la încărcare; aici ne trebuie doar funcțiile pure, deci elementele sunt false.
const app = loadScripts(
  [
    "src/js/timetable/data.js",
    "src/js/core/state.js",
    "src/js/timetable/model.js",
    "src/js/timetable/view-state.js",
    "src/js/core/backup.js",
    "src/js/budget/model.js",
    "src/js/today/render.js",
    "src/js/today/zi.js",
  ],
  { globals: { matchMedia }, now: "2026-12-19T10:00:00+02:00" },
);
const parse = (s) => plain(app.get("ziParse")(s, "2026-12-19")); // sâmbătă
const clean = (d) => plain(app.get("cleanZi")(d));

test("ziParse: zi și oră", () => {
  assert.deepEqual(parse("dentist marți la 16"), { name: "dentist", d: "2026-12-22", s: 16, e: 17 });
  assert.deepEqual(parse("Întâlnire mâine 9:30"), { name: "Întâlnire", d: "2026-12-20", s: 9.5, e: 10.5 });
  assert.deepEqual(parse("azi la ora 4 cafea"), { name: "cafea", d: "2026-12-19", s: 16, e: 17 });
  assert.deepEqual(parse("meditații 11.01 16-18:30"), { name: "meditații", d: "2027-01-11", s: 16, e: 18.5 });
});

test("ziParse: doar zi = termen, fără zi = notiță; aceeași zi a săptămânii înseamnă săptămâna viitoare", () => {
  assert.deepEqual(parse("predau proiectul vineri"), { name: "predau proiectul", d: "2026-12-25" });
  assert.equal(parse("film sâmbătă").d, "2026-12-26");
  assert.equal(parse("cumpără flori"), null);
  assert.equal(parse("sună la 16"), null);
  assert.equal(parse("marți"), null);
  assert.equal(parse("ceva 31.02"), null);
});

test("cleanZi: păstrează ce e valid, escapează textele și e idempotent", () => {
  const d = {
    d: {
      "2026-12-19": {
        t0: { x: "<b>x</b>", ok: 5 },
        t1: { x: "" },
        sl: 7.5,
        rd: -3,
        md: 9,
        en: 4,
        hb: { 12: 1, x: 1 },
        zz: 1,
      },
      ieri: { sl: 8 },
      "2026-12-18": { md: 0 },
    },
    hab: [{ id: 12, n: "Mers" }, { n: "fără id" }, null],
    goal: [{ id: 3, n: "Semimaraton", next: "10 km", ok: 1 }],
    note: [{ id: 4, x: "idee", d: "x" }],
    rdg: 30,
    slg: 99,
  };
  const o = clean(d);
  assert.deepEqual(o.d, {
    "2026-12-19": { t0: { x: "&lt;b&gt;x&lt;/b&gt;", ok: 1 }, sl: 7.5, en: 4, hb: { 12: 1 } },
  });
  assert.deepEqual(o.hab, [{ id: 12, n: "Mers" }]);
  assert.deepEqual(o.goal, [{ id: 3, n: "Semimaraton", next: "10 km", ok: 1 }]);
  assert.equal(o.note.length, 1);
  assert.equal(o.rdg, 30);
  assert.equal("slg" in o, false);
  assert.deepEqual(clean(o), o);
  assert.deepEqual(clean({}), { d: {}, hab: [], goal: [], note: [] });
});

test("clean() și pack() duc mai departe S.zi", () => {
  assert.equal(plain(app.get("clean")({ v: 6, zi: { rdg: 15 } })).zi.rdg, 15);
  app.get("S.zi = { rdg: 15 }");
  assert.equal(plain(app.get("pack()")).zi.rdg, 15);
});

test("ziStreak: azi nebifat nu rupe șirul, o zi lipsă da", () => {
  app.get(
    `S.zi = { d: { "2026-12-18": { hb: { 1: 1 } }, "2026-12-17": { hb: { 1: 1 } }, "2026-12-15": { hb: { 1: 1 } } } }`,
  );
  assert.equal(app.get(`ziStreak(1, "2026-12-19")`), 2);
  assert.equal(app.get(`ziStreak(1, "2026-12-16")`), 1);
  assert.equal(app.get(`ziStreak(2, "2026-12-19")`), 0);
});
