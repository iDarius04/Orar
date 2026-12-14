// Blocurile de studiu propuse de Echilibru (balStudy / balAddStudy în src/js/timetable/balance.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const FILES = [
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/timetable/model.js",
  "src/js/timetable/deadlines.js",
  "src/js/timetable/balance.js",
];
const W = 2,
  T = W * 7; // luni, 12.10.2026

function load() {
  const app = loadScripts(FILES);
  app.get(`globalThis.isK = (k) => typeof k == "string" && /^\\d{4}-\\d\\d-\\d\\d$/.test(k)`);
  app.get(`F.length = 0; for (const c in L) delete L[c]; S.struct = 0; S.dl = []; S.cfg = {}`);
  app.get(`globalThis.saved = 0; globalThis.save = () => saved++; globalThis.render = () => {}`);
  let id = 1;
  app.add = (j, s, e, extra = {}) =>
    app.get(
      `S.one.push(${JSON.stringify({ id: id++, name: "A", kind: "personal", exam: 0, days: [j % 7], s, e, hue: null, ...extra })}); S.one[S.one.length - 1].wk = wkey(${Math.floor(j / 7)});`,
    );
  app.due = (j, name = "Proiect") =>
    app.get(`S.dl.push({ id: ${id++}, name: ${JSON.stringify(name)}, d: dkey(0, ${j}) })`);
  app.study = (nowH = null) => JSON.parse(JSON.stringify(app.get(`balStudy(${T}, ${nowH})`)));
  return app;
}
const sl = (x) => [x.j, x.s, x.e, x.added];

test("zile goale: cel mult 2 blocuri, primele zile, de la ora curentă rotunjită la sfert", () => {
  const app = load();
  app.due(T + 3);
  assert.deepEqual(app.study(10.1).map(sl), [
    [T, 10.25, 11.75, false],
    [T + 1, 8, 9.5, false],
  ]);
});

test("termenul de azi sau peste 7 zile nu primește blocuri; fereastra se oprește în ziua dinainte", () => {
  let app = load();
  app.due(T);
  app.due(T + 8);
  assert.deepEqual(app.study(9), []);
  app = load();
  app.due(T + 1);
  assert.deepEqual(
    app.study(9).map((x) => x.j),
    [T],
  );
});

test("rezerva de 15 min: exact 90 min libere încap, 89 nu; nimic după 21:00", () => {
  let app = load();
  app.due(T + 1);
  app.add(T, 9.75, 12); // liber 08:00–09:30 cu rezervă = exact 90 min
  assert.deepEqual(app.study().map(sl), [[T, 8, 9.5, false]]);
  app = load();
  app.due(T + 1);
  app.add(T, 9.7, 19.5); // dimineața prea scurtă; seara 19:45 + 1,5 = 21:15 > 21:00
  assert.deepEqual(app.study(), []);
  app = load();
  app.due(T + 1);
  app.add(T, 9.7, 12);
  app.add(T, 13, 19.25); // 19:30–21:00 încape exact
  assert.deepEqual(app.study().map(sl), [[T, 19.5, 21, false]]);
});

test("zilele mai ușoare au prioritate; zilele pline (zi-plina) sunt sărite", () => {
  const app = load();
  app.due(T + 4);
  app.add(T, 8, 19); // 11 ore: zi plină
  app.add(T + 1, 8, 12); // 4 ore
  app.add(T + 2, 8, 9); // 1 oră
  // T+3 e liberă
  assert.deepEqual(
    app.study().map((x) => x.j),
    [T + 2, T + 3],
  );
});

test("dimineața după o odihnă scurtă: blocul începe abia după 12:00", () => {
  const app = load();
  app.due(T + 2);
  app.add(T, 15, 23); // odihnă 23 → 08 = 9 ore
  app.add(T + 1, 8, 9);
  const r = app.study();
  assert.equal(r.find((x) => x.j == T + 1).s, 12);
});

test("blocurile deja adăugate apar ca „Adăugat ✓” și se numără la maximum 2", () => {
  const app = load();
  app.due(T + 3, "Proiect");
  app.add(T + 1, 14, 15.5, { name: "Studiu · Proiect" });
  const r = app.study(9);
  assert.equal(r.length, 2);
  assert.deepEqual(sl(r[0]), [T + 1, 14, 15.5, true]);
  assert.equal(r[1].added, false);
});

test("două termene nu primesc același interval; examenele intră ca termene", () => {
  const app = load();
  app.due(T + 1, "A");
  app.add(T + 1, 12, 14, { exam: 1, name: "Examen SD" });
  const r = app.study(8);
  assert.deepEqual(
    r.map((x) => [x.name, x.j, x.s]),
    [
      ["A", T, 8],
      ["Examen SD", T, 9.75],
    ],
  );
});

test("balAddStudy: adaugă în S.one (doar săptămâna lui) și salvează; dezactivat → nicio propunere", () => {
  const app = load();
  app.due(T + 2, "Proiect");
  app.get(`balAddStudy(balStudy(${T}, 9)[0])`);
  const q = JSON.parse(JSON.stringify(app.get("S.one[S.one.length - 1]")));
  assert.equal(q.name, "Studiu · Proiect");
  assert.equal(q.kind, "personal");
  assert.equal(q.wk, "2026-10-12");
  assert.deepEqual(q.days, [0]);
  assert.equal(q.e - q.s, 1.5);
  assert.equal(app.get("saved"), 1);
  assert.equal(app.study(9)[0].added, true);
  app.get(`S.cfg.bal = { on: false }`);
  assert.deepEqual(app.study(9), []);
});
