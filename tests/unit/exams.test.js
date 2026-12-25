// Planul pentru sesiune (src/js/faculty/exams.js): examenele, orele libere și sesiunile propuse.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
// Joi, 14 ianuarie 2027; sesiunea începe pe 18.
function load() {
  const app = loadScripts(FILES, { globals: { matchMedia }, now: "2027-01-14T09:30:00+02:00" });
  app.get(`F.length = 0; for (const c in L) delete L[c]`);
  app.get(
    `S.one.push({ id: 1, wk: "2027-01-25", name: "Examen SD", kind: "personal", exam: 1, days: [0], s: 9, e: 11 })`,
  );
  return app;
}
const di = (app, k) => app.get(`dayIndex("${k}")`);

test("exList: examenele de la o zi încolo, în ordine", () => {
  const app = load();
  app.get(
    `S.one.push({ id: 2, wk: "2027-01-18", name: "Colocviu ENG", kind: "personal", exam: 1, days: [2], s: 12, e: 14 })`,
  );
  assert.deepEqual(
    plain(app.get(`exList("2027-01-14")`)).map((q) => [q.d, q.name]),
    [
      ["2027-01-20", "Colocviu ENG"],
      ["2027-01-25", "Examen SD"],
    ],
  );
  assert.equal(app.get(`exList("2027-01-26").length`), 0);
});

test("exFree: între 8 și 21, cu rezervă în jurul activităților; după o seară lungă, de la 12", () => {
  const app = load();
  const j = di(app, "2027-01-19");
  assert.deepEqual(plain(app.get(`exFree(${j}, 1.5)`)), [[8, 21]]);
  app.get(`woAdd("2027-01-19", 13, 22)`);
  assert.deepEqual(plain(app.get(`exFree(${j}, 1.5)`)), [[8, 12.75]]);
  assert.deepEqual(plain(app.get(`exFree(${j + 1}, 1.5)`)), [[12, 21]]);
  assert.deepEqual(plain(app.get(`exFree(${j}, 1.5, 10.1)`)), [[10.25, 12.75]]);
});

test("exPlan: câte o sesiune pe zi întâi, fără suprapuneri cu programul, înainte de examen", () => {
  const app = load();
  app.get(`woAdd("2027-01-19", 13, 22); woAdd("2027-01-20", 9, 18)`);
  const T = di(app, "2027-01-14"),
    D = di(app, "2027-01-25");
  const p = plain(app.get(`exPlan(${D}, ${T}, 9.5, 8, 2)`));
  assert.equal(p.length, 8);
  assert.equal(new Set(p.map((x) => x.j)).size, 8, "opt zile diferite");
  assert.ok(p.every((x) => x.j >= T && x.j < D && x.s >= 8 && x.e <= 21));
  const many = plain(app.get(`exPlan(${D}, ${T}, 9.5, 40, 2)`));
  const per = {};
  many.forEach((x) => (per[x.j] = (per[x.j] || 0) + 1));
  assert.ok(Object.values(per).every((n) => n <= 2));
  assert.ok(app.get(`exFreeHours(${D}, ${T}, 9.5)`) > 80);
});

test("exStudy: sesiunile adăugate se regăsesc la examenul lor", () => {
  const app = load();
  app.get(`balAddStudy({ name: "Examen SD", j: dayIndex("2027-01-16"), s: 10, e: 12 })`);
  app.get(
    `S.one.push({ id: 9, wk: "2027-01-11", name: "Studiu · Examen SD", kind: "personal", days: [6], s: 10, e: 12 })`,
  );
  const l = plain(app.get(`exStudy("Examen SD", "2027-01-14", "2027-01-25")`));
  assert.deepEqual(
    l.map((q) => q.d),
    ["2027-01-16", "2027-01-17"],
  );
  assert.equal(app.get(`exStudy("Examen TAP", "2027-01-14", "2027-01-25").length`), 0);
});
