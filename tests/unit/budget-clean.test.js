// Validarea datelor de buget (src/js/budget/model.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const app = loadScripts([
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/sync/sync.js",
  "src/js/budget/model.js",
]);
const cleanMoney = app.get("cleanMoney");
const mnum = app.get("mnum");

test("mnum acceptă doar sume pozitive rezonabile", () => {
  assert.equal(mnum("12,5"), 12.5);
  assert.equal(mnum("12.50"), 12.5);
  // Punctul la mii, ca în „1.200 lei”.
  assert.equal(mnum("1.200"), 1200);
  assert.equal(mnum("1.234.567,5"), 1234567.5);
  assert.equal(mnum("1 200"), 1200);
  assert.equal(mnum(1.234), 1.23, "un număr nu e un text cu mii");
  // Ce scriem într-un câmp se citește înapoi la fel.
  for (const x of [35.5, 1200, 1234.56, 0.5]) assert.equal(mnum(app.get("mval")(x)), x);
  assert.equal(mnum("-1"), null);
  assert.equal(mnum("abc"), null);
  assert.equal(mnum(1e10), null);
});

const c = cleanMoney({
  b: { "2026-11": "3000", x: 5, "2026-12": -1 },
  tx: [
    { id: 1, d: "2026-11-03", amt: 10, cat: "groc", note: "a" },
    { d: "2026-13-xx", amt: 5 },
    { d: "2026-11-04", amt: -3 },
  ],
  rec: [{ amt: 50, from: "2026-11", name: "chirie", cat: "bills" }],
  cats: [{ id: "a", name: "X", color: "roșu", sav: 1, lim: "100" }],
  rate: "30",
  carry: { "2026-12": 20 },
  roll: { "2026-11": { t: "b", a: 5, id: 1 }, "2026-10": { t: "q", a: 5 } },
});

test("cleanMoney elimină intrările invalide", () => {
  assert.deepEqual([...Object.keys(c.b)], ["2026-11"]);
  assert.equal(c.tx.length, 1);
  assert.equal(c.rec.length, 1);
});

test("cleanMoney: categorii, tarif, report", () => {
  assert.equal(c.cats[0].color, "#90a4ae");
  assert.equal(c.cats[0].lim, 100);
  assert.equal(c.rate, 30);
  assert.equal(c.carry["2026-12"], 20);
  assert.equal(c.roll["2026-11"].t, "b");
  assert.equal(c.roll["2026-10"], undefined);
});

test("o zi care nu există trece în ultima zi a lunii; o lună care nu există e scoasă", () => {
  const o = cleanMoney({
    tx: [
      { id: 1, d: "2027-02-31", amt: 5 },
      { id: 2, d: "2026-12-00", amt: 5 },
      { id: 3, d: "2026-13-05", amt: 5 },
    ],
    mv: { tx: [{ id: 4, d: "2026-11-99", amt: 5 }] },
    cl: [{ id: 5, c: 1, d: "2028-02-30", p: 2 }],
  });
  assert.deepEqual(
    [...o.tx].map((t) => t.d),
    ["2027-02-28", "2026-12-01"],
  );
  assert.equal(o.mv.tx[0].d, "2026-11-30");
  assert.equal(o.cl[0].d, "2028-02-29");
});
