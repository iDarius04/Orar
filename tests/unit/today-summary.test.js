// Pagina Azi (src/js/today/model.js): azSummary(now) adună programul zilei, temele, examenele și banii,
// iar azSay() le spune în una-două propoziții.
// Datele se construiesc cu new Date(an, lună, zi, oră, minut), deci testele nu depind de fusul orar al mașinii.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () => loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" });
const sum = (app, y, mo, d, h, mi) => plain(app.get(`azSummary(new Date(${y}, ${mo - 1}, ${d}, ${h}, ${mi}))`));

test("zi obișnuită: data, săptămâna, programul și propoziția despre ce urmează", () => {
  const z = sum(load(), 2026, 12, 7, 9, 30);
  assert.equal(z.k, "2026-12-07");
  assert.equal(z.date, "Luni, 7 decembrie");
  assert.equal(z.wl, "săptămâna 11, impară");
  assert.deepEqual(
    z.tl.map((x) => [x.s, x.type, x.kind]),
    [
      [10, "Curs", "class"],
      [14, "Seminar", "class"],
      [16, "Laborator", "class"],
    ],
  );
  assert.equal(
    z.say,
    "La 10:00 ai curs la Fundamentele bazelor de date, în 6/II, Clădirea Centrală. Termini la 18:00.",
  );
});

test("în timpul orei: ce e acum și ce urmează; orele trecute sunt marcate", () => {
  const z = sum(load(), 2026, 12, 7, 15, 30);
  assert.deepEqual(
    z.tl.map((x) => [x.past, x.now]),
    [
      [true, false],
      [false, true],
      [false, false],
    ],
  );
  assert.match(
    z.say,
    /^Acum ai seminar la Tehnici avansate de programare până la 16:00, în L001, FSEGA\. Apoi laborator/,
  );
});

test("tura e spusă separat, iar suprapunerea ei cu o oră apare la conflicte", () => {
  const app = load();
  app.get(`woAdd("2026-12-07", 15.5, 22)`);
  const z = sum(app, 2026, 12, 7, 9, 0);
  assert.match(z.say, /De la 15:30 ești la muncă, până la 22:00\.$/);
  assert.deepEqual(
    z.clash.map((c) => [c.x.k, c.s, c.e]),
    [
      ["Seminar", 15.5, 16],
      ["Laborator", 16, 18],
    ],
  );
});

test("după ultima oră: „ai terminat” și ce e mâine", () => {
  const z = sum(load(), 2026, 12, 7, 19, 0);
  assert.equal(z.tomorrow[0].s, 8);
  assert.equal(z.say, "Ai terminat pe azi. Mâine începi la 8:00 cu laborator la Sisteme dinamice.");
});

test("schimbarea clădirii se vede la ora la care trebuie să ajungi", () => {
  const z = sum(load(), 2026, 12, 7, 9, 0);
  assert.deepEqual(
    z.tl.map((x) => (x.move ? x.move.name : null)),
    [null, "FSEGA", "Cantemir"],
  );
});

test("absențele: câte mai sunt permise la orele de azi și ce ai marcat", () => {
  const app = load();
  app.get(`FA().abs.push({ id: 1, k: "2026-12-07|F:TAP:Seminar:0:14", c: "TAP", t: "Seminar", st: 1, u: 0 })`);
  const [curs, sem, lab] = sum(app, 2026, 12, 7, 17, 0).tl;
  assert.equal(curs.stand, undefined, "la cursuri prezența nu e obligatorie");
  assert.deepEqual([sem.mark, sem.stand.abs, sem.stand.left], [1, 1, 2]);
  assert.deepEqual([lab.mark, lab.stand.allow], [0, 1]);
});

test("zi liberă și vacanță: fără ore, dar activitățile personale rămân", () => {
  const app = load();
  app.get(`woAdd("2026-12-01", 9, 13)`);
  const z = sum(app, 2026, 12, 1, 8, 0);
  assert.deepEqual(
    z.tl.map((x) => [x.name, x.type, x.kind]),
    [["Muncă", "Tură", "work"]],
  );
  const v = sum(app, 2026, 12, 23, 10, 0);
  assert.deepEqual(v.tl, []);
  assert.equal(v.wl, "vacanță de Crăciun");
  assert.match(v.say, /^Vacanță de Crăciun\./);
});

test("în afara calendarului: nimic din orar, fără erori", () => {
  const z = sum(load(), 2028, 3, 1, 10, 0);
  assert.deepEqual(z.tl, []);
  assert.equal(z.wl, "");
  assert.equal(z.say, "Azi n-ai nimic în program.");
});

test("examenul de azi e în program, cele viitoare în listă; temele, cele restante primele", () => {
  const app = load();
  app.get(
    `S.one.push({ id: 7, wk: "2026-12-07", name: "Examen BD", kind: "personal", exam: 1, days: [0], s: 12, e: 14 })`,
  );
  app.get(`S.dl = [
    { id: 1, name: "Proiect", d: "2026-12-09" },
    { id: 2, name: "Restant", d: "2026-12-01" },
    { id: 3, name: "Departe", d: "2027-01-20" },
    { id: 4, name: "Tema &amp; raport", d: "2026-12-14" },
  ]`);
  app.get(`S.todo = [{ id: 5, n: "Fără termen" }]`);
  app.get(`S.exam["2026-12-08|L:AC"] = { u: 1 }`);
  const z = sum(app, 2026, 12, 7, 11, 0);
  const ex = z.tl.find((x) => x.name == "Examen BD");
  assert.equal(ex.exam, true);
  assert.equal(ex.type, "Examen");
  assert.match(sum(app, 2026, 12, 7, 12, 30).say, /^Acum ai examen la BD până la 14:00\./);
  assert.deepEqual(
    z.exams.map((q) => [q.name, q.d]),
    [
      ["Examen BD", "2026-12-07"],
      ["Arhitectura calculatoarelor", "2026-12-08"],
    ],
  );
  assert.deepEqual(
    z.todo.map((q) => q.n),
    ["Restant", "Proiect", "Tema & raport", "Fără termen"],
  );
});

test("sala din gyPlanned intră în program în afara calendarului; intrările invalide sunt ignorate, numele e escapat", () => {
  const app = loadScripts(
    FILES.filter((f) => !f.includes("/gym/")),
    { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" },
  );
  app.get(`globalThis.gyPlanned = (d) => d == "2026-12-07"
    ? [{ s: 18.5, e: 20, name: "Picioare <b>" }, { s: 20, e: 19 }, null, { s: "x", e: 3 }]
    : []`);
  const g = sum(app, 2026, 12, 7, 9, 0).tl.filter((x) => x.kind == "gym");
  assert.deepEqual(
    g.map((x) => [x.s, x.e, x.name]),
    [[18.5, 20, "Picioare &lt;b&gt;"]],
  );
});

test("cu modulul Sală: antrenamentul planificat apare o singură dată", () => {
  const app = load();
  app.get("GD()");
  app.get("S.gym.sch = [{ id: 7, dow: 1, s: 18, dur: 75, pl: 3 }]");
  for (const [y, mo, d] of [
    [2026, 12, 1],
    [2027, 3, 2],
    [2028, 3, 7],
  ])
    assert.deepEqual(
      sum(app, y, mo, d, 9, 0)
        .tl.filter((x) => x.kind == "gym")
        .map((x) => [x.s, x.e, x.type]),
      [[18, 19.25, "Sală"]],
      [y, mo, d].join("-"),
    );
});

test("un modul care aruncă eroare nu strică pagina", () => {
  const app = loadScripts(
    FILES.filter((f) => !/\/(gym|nutrition|balance)/.test(f)),
    { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" },
  );
  app.get(`globalThis.gyPlanned = () => { throw new Error("x"); }`);
  const z = sum(app, 2026, 12, 7, 9, 0);
  assert.equal(z.tl.length, 3);
});

test("azCleanCfg păstrează doar secțiunile cunoscute", () => {
  const app = load();
  assert.deepEqual(plain(app.get(`azCleanCfg({ hide: ["money", "x", "next", "money", 3] })`)), {
    hide: ["next", "money"],
  });
  assert.deepEqual(plain(app.get(`azCleanCfg({ hide: "next" })`)), { hide: [] });
  assert.deepEqual(plain(app.get(`azCleanCfg(null)`)), { hide: [] });
});

test("durate și distanțe în zile", () => {
  const app = load();
  assert.deepEqual(
    [25, 120, 65.2, -3].map((m) => app.get(`azDur(${m})`)),
    ["25 min", "2 h", "1 h 05 min", "0 min"],
  );
  assert.deepEqual(
    [0, 1, -1, 5, 21, -3].map((n) => app.get(`azWhen(${n})`)),
    ["azi", "mâine", "ieri", "peste 5 zile", "peste 21 de zile", "acum 3 zile"],
  );
});
