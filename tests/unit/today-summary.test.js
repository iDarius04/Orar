// Tabloul Azi (src/js/today/render.js): azSummary(now) adună orarul zilei, sala, termenele, mâncarea și echilibrul.
// Datele se construiesc cu new Date(an, lună, zi, oră, minut), deci testele nu depind de fusul orar al mașinii.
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

// gyPlanned/balObs/nutToday sunt ale altor module; aici le punem doar când testul are nevoie de ele.
function load() {
  const app = loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" });
  app.get(`globalThis.isK = (k) => typeof k == "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(k)`);
  return app;
}
const sum = (app, y, mo, d, h, mi) => plain(app.get(`azSummary(new Date(${y}, ${mo - 1}, ${d}, ${h}, ${mi}))`));

test("zi obișnuită: salut, data, săptămâna și următoarea oră cu countdown", () => {
  const z = sum(load(), 2026, 12, 7, 9, 30);
  assert.equal(z.k, "2026-12-07");
  assert.equal(z.greet, "Bună dimineața");
  assert.equal(z.date, "Luni, 7 decembrie");
  assert.match(z.wl, /sem\. 11/);
  assert.deepEqual(
    z.tl.map((x) => [x.s, x.type]),
    [
      [10, "Curs"],
      [14, "Seminar"],
      [16, "Laborator"],
    ],
  );
  assert.equal(z.next.s, 10);
  assert.equal(z.next.inMin, 30);
  assert.equal(z.next.room, "6/II");
  assert.equal(z.tomorrow, null);
});

test("în timpul orei: „acum”, minutele rămase și progresul; orele trecute sunt marcate", () => {
  const z = sum(load(), 2026, 12, 7, 15, 30);
  assert.equal(z.next.s, 14);
  assert.equal(z.next.left, 30);
  assert.equal(z.next.prog, 0.75);
  assert.deepEqual(
    z.tl.map((x) => [x.past, x.now]),
    [
      [true, false],
      [false, true],
      [false, false],
    ],
  );
});

test("după ultima oră: fără următoarea oră, dar cu prima activitate de mâine", () => {
  const z = sum(load(), 2026, 12, 7, 19, 0);
  assert.equal(z.next, null);
  assert.equal(z.greet, "Bună seara");
  assert.equal(z.tomorrow.s, 8);
});

test("zi liberă și vacanță: fără ore, dar activitățile personale rămân", () => {
  const app = load();
  app.get(`S.one.push({ id: 5, wk: "2026-11-30", name: "Muncă", kind: "work", days: [1], s: 9, e: 13 })`);
  const z = sum(app, 2026, 12, 1, 8, 0);
  assert.deepEqual(
    z.tl.map((x) => [x.name, x.type, x.cls]),
    [["Muncă", "Muncă", "t-Personal az-work"]],
  );
  const v = sum(app, 2026, 12, 23, 10, 0);
  assert.deepEqual(v.tl, []);
  assert.equal(v.wl, "vacanță de Crăciun");
});

test("în afara semestrului: nimic din orar, fără erori", () => {
  const z = sum(load(), 2027, 3, 1, 10, 0);
  assert.deepEqual(z.tl, []);
  assert.equal(z.wl, "");
  assert.equal(z.next, null);
  assert.deepEqual(z.bal, []);
});

test("zi de examen: examenul apare în program și în termene, cu termenele din următoarele 7 zile", () => {
  const app = load();
  app.get(
    `S.one.push({ id: 7, wk: "2026-12-07", name: "Examen BD", kind: "personal", exam: 1, days: [0], s: 12, e: 14 })`,
  );
  app.get(`S.dl = [
    { id: 1, name: "Proiect", d: "2026-12-09" },
    { id: 2, name: "Vechi", d: "2026-12-01" },
    { id: 3, name: "Departe", d: "2026-12-20" },
    { id: 4, name: "Tema &amp; raport", d: "2026-12-14" },
  ]`);
  app.get(`S.exam["2026-12-08|L:BLFP"] = { u: 1 }`);
  const z = sum(app, 2026, 12, 7, 9, 0);
  const ex = z.tl.find((x) => x.name == "Examen BD");
  assert.equal(ex.exam, true);
  assert.equal(ex.type, "Examen");
  assert.deepEqual(
    z.dl.map((q) => [q.name, q.n, q.exam]),
    [
      ["Examen BD", 0, true],
      ["Bazele programării logice și funcționale", 1, true],
      ["Proiect", 2, false],
      ["Tema &amp; raport", 7, false],
    ],
  );
});

test("sala din gyPlanned intră în program; intrările invalide sunt ignorate, numele e escapat", () => {
  const app = load();
  app.get(`globalThis.gyPlanned = (d) => d == "2026-12-07"
    ? [{ s: 18.5, e: 20, name: "Picioare <b>" }, { s: 20, e: 19 }, null, { s: "x", e: 3 }]
    : []`);
  const z = sum(app, 2026, 12, 7, 9, 0);
  const g = z.tl.filter((x) => x.tab == "g");
  assert.deepEqual(
    g.map((x) => [x.s, x.e, x.name, x.cls]),
    [[18.5, 20, "Picioare &lt;b&gt;", "az-gym"]],
  );
  assert.equal(z.tl.at(-1).tab, "g");
});

test("un modul care aruncă eroare nu strică tabloul", () => {
  const app = load();
  app.get(`globalThis.gyPlanned = () => { throw new Error("x"); }`);
  app.get(`globalThis.balObs = () => { throw new Error("x"); }`);
  app.get(`globalThis.nutToday = () => { throw new Error("x"); }`);
  const z = sum(app, 2026, 12, 7, 9, 0);
  assert.equal(z.tl.length, 3);
  assert.equal(z.food, null);
  assert.deepEqual(z.bal, []);
});

test("mâncare: null când nu e nimic setat, altfel totaluri și ținte rotunjite", () => {
  const app = load();
  assert.equal(sum(app, 2026, 12, 7, 9, 0).food, null);
  app.get(`globalThis.nutToday = () => ({ kcal: 1450.4, p: 80.6, c: 1, f: 1, tk: 2200, tp: 0 })`);
  assert.deepEqual(sum(app, 2026, 12, 7, 9, 0).food, { kcal: 1450, p: 81, tk: 2200, tp: null });
});

test("echilibru: doar azi + săptămâna, maxim 3, cele de azi primele, textul escapat", () => {
  const app = load();
  app.get(`globalThis.balObs = (w) => w != 10 ? [] : [
    { id: "a", sev: "info", d: 3, msg: "Joi" },
    { id: "b", sev: "bine", d: null, msg: "General" },
    { id: "c", sev: "atentie", d: 0, msg: "Luni <ore>" },
    { id: "d", sev: "ciudat", d: 0, msg: "Luni 2" },
    { id: "e", sev: "info", d: 0 },
  ]`);
  const z = sum(app, 2026, 12, 7, 9, 0);
  assert.deepEqual(z.bal, [
    { sev: "atentie", msg: "Luni &lt;ore&gt;" },
    { sev: "info", msg: "Luni 2" },
    { sev: "bine", msg: "General" },
  ]);
  // Observațiile despre alte zile nu apar pe Azi, chiar dacă sunt locuri libere.
  app.get(`globalThis.balObs = () => [
    { id: "x", sev: "atentie", d: 2, msg: "Miercuri" },
    { id: "y", sev: "info", d: null, msg: "Săptămâna" },
    { id: "z", sev: "bine", d: 6, msg: "Duminică" },
  ]`);
  assert.deepEqual(sum(app, 2026, 12, 7, 9, 0).bal, [{ sev: "info", msg: "Săptămâna" }]);
});

test("azCleanCfg păstrează doar cardurile cunoscute; S.cfg.azi.hide ascunde cardurile", () => {
  const app = load();
  assert.deepEqual(plain(app.get(`azCleanCfg({ hide: ["money", "x", "next", "money", 3] })`)), {
    hide: ["next", "money"],
  });
  assert.deepEqual(plain(app.get(`azCleanCfg({ hide: "next" })`)), { hide: [] });
  assert.deepEqual(plain(app.get(`azCleanCfg(null)`)), { hide: [] });
  app.get(`S.cfg = { azi: { hide: ["food", "nope"] } }`);
  assert.deepEqual(sum(app, 2026, 12, 7, 9, 0).hide, ["food"]);
});

test("azDur: minute și ore", () => {
  const app = load();
  assert.equal(app.get("azDur(25)"), "25 min");
  assert.equal(app.get("azDur(120)"), "2 h");
  assert.equal(app.get("azDur(65.2)"), "1 h 05 min");
  assert.equal(app.get("azDur(-3)"), "0 min");
});

test("azHtml: cardurile goale au mesaje, iar cele ascunse lipsesc", () => {
  const app = load();
  app.get(`globalThis.lz = azSummary(new Date(2026, 11, 23, 10, 0))`);
  const h = app.get("azHtml(lz)");
  assert.match(h, /Gata pe azi/);
  assert.match(h, /Nimic programat azi/);
  app.get(`lz.hide = ["next", "tl"]`);
  const h2 = app.get("azHtml(lz)");
  assert.doesNotMatch(h2, /Gata pe azi|Nimic programat/);
  assert.match(h2, /Personalizează/);
});

test("cu modulul Sală: antrenamentul planificat apare o singură dată (din items), și în vacanță din gyPlanned", () => {
  const app = loadScripts([...FILES.slice(0, 5), "src/js/gym/data.js", "src/js/gym/model.js", FILES[5]], {
    globals: { matchMedia },
    now: "2026-12-07T09:30:00+02:00",
  });
  app.get(`globalThis.isK = (k) => typeof k == "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(k)`);
  app.get("GD()");
  app.get("S.gym.sch = [{ id: 7, dow: 1, s: 18, dur: 75, pl: 3 }]");
  const g = sum(app, 2026, 12, 1, 9, 0).tl.filter((x) => x.tab == "g");
  assert.deepEqual(
    g.map((x) => [x.s, x.e, x.type]),
    [[18, 19.25, "Sală"]],
  );
  const v = sum(app, 2027, 3, 2, 9, 0).tl.filter((x) => x.tab == "g");
  assert.equal(v.length, 1);
});
