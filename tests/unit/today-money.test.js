// Cardul Bani din Azi (azMoney) și curățarea bugetului (cleanMoney): la tăiere rămân cele mai noi elemente,
// iar id-urile lipsă primesc valori stabile.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia } = require("../helpers/load-scripts");

const FILES = [
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/timetable/model.js",
  "src/js/timetable/view-state.js",
  "src/js/budget/model.js",
  "src/js/today/render.js",
];
const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () => loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" });

test("azMoney: null fără Bani, { bud: null } fără buget pe lună", () => {
  const app = load();
  assert.equal(app.get(`azMoney("2026-12-07")`), null);
  app.get(`S.money = { b: { "2026-11": 900 }, tx: [], rec: [] }`);
  assert.deepEqual(plain(app.get(`azMoney("2026-12-07")`)), { bud: null });
});

test("azMoney: bugetul zilei = rămasul de la începutul zilei / zilele rămase − cheltuit azi", () => {
  const app = load();
  app.get(`S.money = {
    b: { "2026-12": 1000 },
    carry: { "2026-12": 50 },
    tx: [
      { id: 1, d: "2026-12-02", amt: 130, cat: "groc" },
      { id: 2, d: "2026-12-07", amt: 20, cat: "out" },
      { id: 3, d: "2026-12-03", amt: 100, cat: "sav" },
      { id: 4, d: "2026-11-30", amt: 999, cat: "groc" },
    ],
    rec: [],
  }`);
  const m = plain(app.get(`azMoney("2026-12-07")`));
  // 1050 − 150 cheltuit − 100 economii = 800 rămas; la începutul zilei 820, 25 de zile (7–31 dec.).
  assert.deepEqual(m, { bud: 1050, left: 800, today: 12.8, spentToday: 20, days: 25 });
  // Ultima zi a lunii: tot ce a rămas.
  assert.equal(app.get(`azMoney("2026-12-31").today`), 800);
});

test("azMoney: depășirea dă un buget negativ pe azi", () => {
  const app = load();
  app.get(`S.money = { b: { "2026-12": 100 }, tx: [{ id: 1, d: "2026-12-07", amt: 150, cat: "fun" }], rec: [] }`);
  assert.ok(app.get(`azMoney("2026-12-07").today`) < 0);
});

test("cleanMoney: la prea multe tranzacții le păstrează pe cele mai noi (de la final)", () => {
  const app = load();
  app.get(`globalThis.big = { tx: Array.from({ length: 5003 }, (_, i) => ({ id: i + 1, d: "2026-12-01", amt: 1 })) }`);
  const tx = plain(app.get("cleanMoney(big).tx"));
  assert.equal(tx.length, 5000);
  assert.equal(tx[0].id, 4);
  assert.equal(tx.at(-1).id, 5003);
});

test("cleanMoney: id-urile lipsă sau invalide primesc aceleași valori la fiecare curățare", () => {
  const app = load();
  app.get(`globalThis.raw = {
    tx: [{ d: "2026-12-01", amt: 5 }, { id: -3, d: "2026-12-02", amt: 6 }, { id: 1e16, d: "2026-12-03", amt: 7 }],
    rec: [{ name: "Chirie", amt: 500, from: "2026-10" }],
    cl: [{ d: "2026-12-01", c: 1 }],
  }`);
  const a = plain(app.get("cleanMoney(raw)")),
    b = plain(app.get("cleanMoney(JSON.parse(JSON.stringify(raw)))"));
  assert.deepEqual(a, b);
  const ids = a.tx.map((t) => t.id);
  assert.equal(new Set(ids).size, 3);
  ids.forEach((id) => assert.ok(id >= 1e15 && id < 9e15 && Number.isInteger(id)));
  assert.ok(a.rec[0].id >= 1e15);
  // Curățarea e stabilă și pe propriul rezultat.
  assert.deepEqual(plain(app.get(`cleanMoney(${JSON.stringify(a)})`)), a);
});
