// Tabul Mâncare: validarea datelor (cleanFood) și totalurile pe zi (src/js/nutrition/model.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () =>
  loadScripts([
    "src/js/timetable/data.js",
    "src/js/core/state.js",
    "src/js/sync/sync.js",
    "src/js/core/backup.js",
    "src/js/budget/model.js",
    "src/js/nutrition/data.js",
    "src/js/nutrition/model.js",
  ]);

test("cleanFood păstrează doar datele valide", () => {
  const cleanFood = load().get("cleanFood");
  const c = plain(
    cleanFood({
      goal: { kcal: "2200", p: -5, water: 10 },
      items: [{ id: 7, name: "Ou", per: "buc", kcal: "78", p: "6,3", c: 0.6, f: 5.3, fav: true }, null, { id: 8 }],
      log: [
        { id: 1, d: "2026-11-29", meal: "b", item: 7, q: 2 },
        { id: 2, d: "ieri", meal: "b", item: 7, q: 2 },
        { id: 3, d: "2026-11-29", meal: "x", item: 7, q: 1 },
        { id: 4, d: "2026-11-29", meal: "l", item: 7, q: 0 },
      ],
      water: { "2026-11-29": 5, "2026-11-30": 99, bad: 2 },
    }),
  );
  assert.equal(c.goal.kcal, 2200);
  assert.equal(c.goal.p, 150, "o valoare invalidă păstrează obiectivul implicit");
  assert.equal(c.goal.water, 10);
  assert.deepEqual(c.items[0], { id: 7, name: "Ou", per: "buc", kcal: 78, p: 6.3, c: 0.6, f: 5.3, fav: 1 });
  assert.equal(c.items.length, 2);
  assert.deepEqual(
    c.log.map((e) => [e.id, e.meal]),
    [
      [1, "b"],
      [3, "s"],
    ],
  );
  assert.deepEqual(c.water, { "2026-11-29": 5 });
});

test("cleanFood fără listă de alimente nu șterge lista existentă", () => {
  const c = load().get("cleanFood")({ log: [] });
  assert.equal("items" in c, false);
});

test("lista de pornire are id-uri fixe, ca să nu se dubleze la sincronizare", () => {
  const app = load();
  const items = plain(app.get("ND()").items);
  assert.equal(items.length, 30);
  assert.deepEqual(
    items.slice(0, 3).map((x) => x.id),
    [1, 2, 3],
  );
});

test("totalul zilei adună grame și bucăți corect, pe mese", () => {
  const app = load();
  app.get(`(() => {
    const f = ND();
    f.log.push({ id: 10, d: "2026-11-29", meal: "b", item: 1, q: 2 });   // 2 ouă
    f.log.push({ id: 11, d: "2026-11-29", meal: "l", item: 2, q: 200 }); // 200 g piept de pui
    f.log.push({ id: 12, d: "2026-11-28", meal: "l", item: 2, q: 100 }); // altă zi
  })()`);
  const { t, by } = plain(app.get('nutDay("2026-11-29")'));
  assert.equal(Math.round(t.kcal), 2 * 78 + 330);
  assert.equal(Math.round(t.p * 10) / 10, 2 * 6.3 + 62);
  assert.equal(by.b.length, 1);
  assert.equal(by.l.length, 1);
  assert.equal(by.d.length, 0);
});

test("copierea zilei precedente creează intrări noi pentru ziua aleasă", () => {
  const app = load();
  app.get(`ND().log.push({ id: 20, d: "2026-11-28", meal: "b", item: 1, q: 3 })`);
  assert.equal(app.get('nutCopyDay("2026-11-28", "2026-11-29")'), 1);
  const log = plain(app.get("ND().log"));
  assert.equal(log.length, 2);
  assert.equal(log[1].d, "2026-11-29");
  assert.notEqual(log[1].id, 20);
});

test("o masă scrisă liber e „de calculat” până primește valori, și intră în total după", () => {
  const app = load();
  app.get(`ND().log.push({ id: 30, d: "2026-11-29", meal: "d", txt: "2 sarmale cu mămăligă" })`);
  assert.equal(app.get("nutPending().length"), 1);
  assert.equal(plain(app.get('nutDay("2026-11-29")')).t.kcal, 0);
  app.get(`ND().log[0].v = { kcal: 650, p: 30, c: 55, f: 32 }`);
  assert.equal(app.get("nutPending().length"), 0);
  assert.equal(plain(app.get('nutDay("2026-11-29")')).t.kcal, 650);
});

test("cleanFood păstrează mesele scrise liber și valorile lor", () => {
  const c = plain(
    load().get("cleanFood")({
      log: [
        { id: 1, d: "2026-11-29", meal: "d", txt: " sarmale ", v: { kcal: "650", p: 30 } },
        { id: 2, d: "2026-11-29", meal: "d", txt: "ciorbă", v: { kcal: 0 } },
        { id: 3, d: "2026-11-29", meal: "d", txt: "   " },
      ],
    }),
  );
  assert.deepEqual(c.log, [
    { id: 1, d: "2026-11-29", meal: "d", txt: "sarmale", v: { kcal: 650, p: 30, c: 0, f: 0 } },
    { id: 2, d: "2026-11-29", meal: "d", txt: "ciorbă" },
  ]);
});
