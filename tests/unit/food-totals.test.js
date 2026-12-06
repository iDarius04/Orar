// Mâncare: cazuri limită pentru nutAmt, nutDay, nshift și nutRecent (src/js/nutrition/model.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () =>
  loadScripts(
    [
      "src/js/timetable/data.js",
      "src/js/core/state.js",
      "src/js/sync/sync.js",
      "src/js/budget/model.js",
      "src/js/nutrition/data.js",
      "src/js/nutrition/model.js",
    ],
    { now: "2026-11-29T09:00:00Z" },
  );
const withFood = (food) => {
  const app = load();
  app.get(`S.food = ${JSON.stringify(food)}`);
  return app;
};
const items = [
  { id: 1, name: "Ou", per: "buc", kcal: 78, p: 6.3, c: 0.6, f: 5.3 },
  { id: 2, name: "Orez", per: "100g", kcal: 130, p: 2.7, c: 28, f: 0.3 },
  { id: 3, name: "Vechi", per: "100g", kcal: 100, p: 1, c: 1, f: 1, del: 1 },
];

test("nutAmt: bucăți vs. grame", () => {
  const nutAmt = load().get("nutAmt");
  assert.deepEqual(plain(nutAmt(items[0], 3)), { kcal: 234, p: 6.3 * 3, c: 0.6 * 3, f: 5.3 * 3 });
  assert.deepEqual(plain(nutAmt(items[1], 250)), { kcal: 325, p: 2.7 * 2.5, c: 70, f: 0.3 * 2.5 });
  assert.equal(nutAmt(items[1], 0).kcal, 0);
});

test("nutDay: alimentul șters din listă sau masa necunoscută nu strică totalul", () => {
  const app = withFood({
    items,
    log: [
      { id: 1, d: "2026-11-29", meal: "b", item: 1, q: 2 },
      { id: 2, d: "2026-11-29", meal: "l", item: 99, q: 100 },
      { id: 3, d: "2026-11-29", meal: "brunch", item: 2, q: 100 },
      { id: 4, d: "2026-11-29", meal: "d", item: 3, q: 100 },
    ],
  });
  const { t, by } = plain(app.get('nutDay("2026-11-29")'));
  assert.equal(Math.round(t.kcal), 156 + 130 + 100, "un aliment marcat șters încă se numără în istoric");
  assert.equal(by.l.length, 1);
  assert.equal(by.l[0].a.kcal, 0, "id inexistent → 0");
  assert.equal(by.s.length, 1, "masa necunoscută ajunge la gustări");
});

test("nutDay: masa scrisă liber cu valori parțiale completează restul cu 0", () => {
  const app = withFood({ items, log: [{ id: 1, d: "2026-11-29", meal: "d", txt: "supă", v: { kcal: 200 } }] });
  assert.deepEqual(plain(app.get('nutDay("2026-11-29")')).t, { kcal: 200, p: 0, c: 0, f: 0 });
});

test("nutDay: o zi fără intrări are totaluri 0 și toate mesele goale", () => {
  const app = withFood({ items, log: [] });
  const { t, by } = plain(app.get('nutDay("2026-11-28")'));
  assert.deepEqual(t, { kcal: 0, p: 0, c: 0, f: 0 });
  assert.ok(Object.values(by).every((x) => x.length == 0));
});

test("nshift trece peste lună, an și 29 februarie", () => {
  const nshift = load().get("nshift");
  assert.equal(nshift("2026-11-30", 1), "2026-12-01");
  assert.equal(nshift("2026-12-31", 1), "2027-01-01");
  assert.equal(nshift("2027-01-01", -1), "2026-12-31");
  assert.equal(nshift("2028-02-28", 1), "2028-02-29");
  assert.equal(nshift("2027-02-28", 1), "2027-03-01");
  assert.equal(nshift("2026-11-29", -7), "2026-11-22");
});

test("nutRecent: cel mai nou primul, fără dubluri, fără șterse și fără mese scrise liber", () => {
  const app = withFood({
    items,
    log: [
      { id: 1, d: "2026-11-27", meal: "b", item: 2, q: 100 },
      { id: 2, d: "2026-11-28", meal: "b", item: 1, q: 2 },
      { id: 3, d: "2026-11-28", meal: "l", item: 3, q: 100 },
      { id: 4, d: "2026-11-29", meal: "d", txt: "pizza" },
      { id: 5, d: "2026-11-29", meal: "b", item: 2, q: 150 },
    ],
  });
  assert.deepEqual(
    plain(app.get("nutRecent()")).map((x) => x.id),
    [2, 1],
  );
  assert.deepEqual(
    plain(app.get("nutRecent(1)")).map((x) => x.id),
    [2],
  );
});

test("nutCopyDay dintr-o zi goală nu adaugă nimic", () => {
  const app = withFood({ items, log: [] });
  assert.equal(app.get('nutCopyDay("2026-11-01", "2026-11-29")'), 0);
  assert.equal(app.get("ND().log.length"), 0);
});

test("nutCopyDay dă id-uri unice chiar și cu ceasul oprit", () => {
  const app = withFood({
    items,
    log: [
      { id: 1, d: "2026-11-28", meal: "b", item: 1, q: 1 },
      { id: 2, d: "2026-11-28", meal: "l", item: 2, q: 100 },
      { id: 3, d: "2026-11-28", meal: "d", item: 2, q: 100 },
    ],
  });
  app.get('nutCopyDay("2026-11-28", "2026-11-29")');
  const ids = plain(app.get("ND().log")).map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});
