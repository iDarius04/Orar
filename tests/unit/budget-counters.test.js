// Contoarele sunt doar evidență: ce numeri la contoare nu scade din buget.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const app = loadScripts([
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/sync/sync.js",
  "src/js/budget/model.js",
]);

test("apăsările pe contoare nu apar printre cheltuielile lunii", () => {
  app.get(`S.money = {
    b: { "2026-11": 2000 },
    tx: [{ id: 1, d: "2026-11-10", amt: 300, cat: "groc", note: "Kaufland" }],
    rec: [],
    cn: [{ id: 4, name: "Monster", price: 8, cat: "groc" }],
    cl: [
      { id: 5, c: 4, d: "2026-11-11", p: 8 },
      { id: 6, c: 4, d: "2026-11-12", p: 8 },
    ],
  }`);
  const it = app.get('mitems("2026-11", 1)');
  assert.equal(it.length, 1);
  assert.equal(
    it.reduce((s, x) => s + x.a, 0),
    300,
  );
});
