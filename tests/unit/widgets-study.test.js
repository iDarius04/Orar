// Calculele widgeturilor de facultate, muncă și bani (src/js/dash/w-study.js), fără desenare.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
// Luni, 7 decembrie 2026, 09:30. WGD, DO și DOC vin din fișierele de interfață, pe care testul nu le încarcă.
const load = (now = "2026-12-07T09:30:00+02:00") =>
  loadScripts([...FILES, "src/js/dash/w-study.js"], { globals: { matchMedia, WGD: {}, DO: {}, DOC: {} }, now });
const one = (id, d, s, e, x = {}) =>
  `S.one.push(Object.assign({ id: ${id}, wk: wkey(Math.floor(dayIndex("${d}") / 7)), name: "Ceva", kind: "personal", days: [dayIndex("${d}") % 7], s: ${s}, e: ${e} }, ${JSON.stringify(x)}))`;

test("temele: restantele și cele fără termen apar oricât de scurtă e perioada", () => {
  const app = load();
  app.get(`S.todo = cleanTodo([
    { id: 1, n: "departe", d: "2026-12-20" },
    { id: 2, n: "aproape", d: "2026-12-10" },
    { id: 3, n: "restantă", d: "2026-12-01" },
    { id: 4, n: "fără termen" },
    { id: 5, n: "gata", d: "2026-12-08", ok: "2026-12-07" },
  ])`);
  const ids = (n) => plain(app.get(`wbTodo("2026-12-07", ${n})`)).map((q) => q.id);
  assert.deepEqual(ids(3), [3, 2, 4]);
  assert.deepEqual(ids(14), [3, 2, 1, 4]);
  assert.deepEqual(ids(0), [3, 2, 1, 4]);
});

test("examenele: cel de azi rămâne până se termină, iar cele de peste două luni se văd și ele", () => {
  const app = load();
  app.get(one(1, "2026-12-07", 8, 10, { name: "Examen SD", exam: 1 }));
  app.get(one(2, "2027-06-10", 9, 11, { name: "Examen TAP", exam: 1 }));
  const names = (h) => plain(app.get(`wbExams({ k: "2026-12-07", h: ${h} })`)).map((q) => q.name);
  assert.deepEqual(names(9.5), ["Examen SD", "Examen TAP"]);
  assert.deepEqual(names(10), ["Examen TAP"]);
});

test("orele libere: aceleași ca în planul de studiu, pentru fiecare examen, și ținute minte cât nu se schimbă nimic", () => {
  const app = load("2027-01-14T09:30:00+02:00");
  app.get(one(1, "2027-01-18", 14, 16, { name: "Examen FBD", exam: 1 }));
  app.get(one(2, "2027-01-22", 11, 13, { name: "Examen STAT", exam: 1 }));
  app.get(`S.ts = 1; globalThis.z = { k: "2027-01-14", h: 9.5 }`);
  const free = () => plain(app.get("wbFree(wbExams(z), z)")),
    want = (d) => app.get(`exFreeHours(dayIndex("${d}"), dayIndex("2027-01-14"), 9.5)`);
  assert.deepEqual(free(), { "2027-01-18": want("2027-01-18"), "2027-01-22": want("2027-01-22") });
  const was = free()["2027-01-22"];
  app.get(`woAdd("2027-01-20", 9, 18)`);
  assert.equal(free()["2027-01-22"], was, "aceeași stare salvată: nu se recalculează");
  app.get("S.ts = 2");
  assert.equal(free()["2027-01-22"], want("2027-01-22"));
  assert.ok(free()["2027-01-22"] < was);
});

test("prezența: situația cea mai strânsă prima, fără cursuri; „cel mult una” le scoate pe cele lejere", () => {
  const app = load();
  // Laboratorul la două săptămâni nu permite nicio absență: una singură trece peste limită.
  app.get(`{
    const at = (c, t, n) => fcStand(1).find((q) => q.id == c + "|" + t).sq.filter((m) => !m.free).slice(0, n);
    at("BLFP", "Laborator", 1).concat(at("AC", "Laborator", 1), at("TAP", "Seminar", 1)).forEach((m) => fcMark(m, 1));
  }`);
  const l = plain(app.get("wbStand(1)"));
  assert.deepEqual([l[0].id, l[0].left], ["BLFP|Laborator", -1]);
  assert.deepEqual([l[1].id, l[1].left, l[1].abs], ["AC|Laborator", 0, 1], "folosită înaintea celor fără drept");
  assert.ok(l.every((q, i) => !i || l[i - 1].left <= q.left));
  assert.ok(!l.some((q) => q.t == "Curs"));
  const few = plain(app.get("wbStand(1, true)"));
  assert.ok(few.length < l.length && few.every((q) => q.left <= 1));
});

test("media: a semestrului de acum sau, cât timp n-are note, a celuilalt", () => {
  const app = load();
  assert.equal(app.get("wbGrades(1).avg"), null);
  app.get(`S.fac = cleanFac({ gr: { ENG: { g: 10 }, BLFP: { g: 8 }, PED: { g: 5 } } })`);
  const g = plain(app.get("wbGrades(2)"));
  assert.equal(g.sem, 1);
  // Engleza are 3 credite, BLFP are 5; pedagogia nu intră în medie.
  assert.deepEqual(g.avg, { avg: 8.75, cr: 8, n: 2 });
});

test("unde ești în an: săptămâna, vacanța, sesiunea, vara și în afara anului", () => {
  const app = load();
  const y = (k) => plain(app.get(`wbYear("${k}")`)),
    nx = (o) => o.next.slice(0, 3).map((q) => [q.d, q.n]);
  let o = y("2026-12-07");
  assert.deepEqual([o.sem, o.n, o.p[2]], [1, 11, "did"]);
  assert.deepEqual(nx(o), [
    ["2026-12-21", "Vacanță de Crăciun"],
    ["2027-01-06", "Boboteaza"],
    ["2027-01-07", "Sf. Ioan Botezătorul"],
  ]);
  o = y("2026-12-24");
  assert.deepEqual([o.n, o.day, o.len, o.left], [0, 3, 14, 11], "11 zile cu tot cu azi, până pe 3 ianuarie");
  assert.deepEqual(nx(o)[0], ["2027-01-04", "Cursuri"]);
  o = y("2027-01-20");
  assert.deepEqual([o.p[2], o.day, o.left], ["ses", 2, 19]);
  assert.deepEqual(nx(o), [
    ["2027-02-08", "Vacanță"],
    ["2027-02-15", "Sesiune de restanțe"],
    ["2027-02-22", "Semestrul II"],
  ]);
  o = y("2027-08-20");
  assert.deepEqual([o.sem, o.n, o.left, o.next], [2, 0, 45, []]);
  assert.equal(y("2026-09-27"), null);
  assert.equal(y("2027-10-04"), null);
});

test("munca: luna și săptămâna, făcute și care urmează, față de perioada dinainte", () => {
  const app = load("2026-12-09T18:00:00+02:00");
  [
    ["2026-11-12", 13, 22],
    ["2026-12-01", 9, 18],
    ["2026-12-05", 9, 13],
    ["2026-12-09", 15.5, 22],
    ["2026-12-12", 9, 18],
  ].forEach(([d, s, e]) => app.get(`woAdd("${d}", ${s}, ${e})`));
  const paid = (q) => [q.all.paid, q.done.paid, q.rest.paid, q.prev.paid],
    m = plain(app.get(`wbWork("2026-12-09", 18, "m")`)),
    s = plain(app.get(`wbWork("2026-12-09", 18, "s")`));
  assert.deepEqual([m.a, m.b], ["2026-12-01", "2026-12-31"]);
  // Tura de azi e în curs, deci încă „urmează”.
  assert.deepEqual(paid(m), [26, 12, 14, 8]);
  assert.deepEqual([s.a, s.b], ["2026-12-07", "2026-12-13"]);
  assert.deepEqual(paid(s), [14, 0, 14, 12]);
  assert.equal(app.get(`wbWork("2026-12-09", 22, "s").done.paid`), 6);
});

test("turele care vin: și cea în curs, cu orele peste care cad, până marchezi că lipsești", () => {
  const app = load();
  // Lunea, după-amiaza: seminar TAP la 14 și laborator TAP la 16. Cursurile nu contează, prezența e la alegere.
  app.get(`woAdd("2026-12-07", 8, 9.5); woAdd("2026-12-12", 9, 18); woAdd("2026-12-14", 9, 22)`);
  const l = (h) => plain(app.get(`wbShifts({ k: "2026-12-07", h: ${h} })`));
  assert.deepEqual(
    l(9).map((q) => [q.d, q.hit.map((x) => x.c + " " + x.k)]),
    [
      ["2026-12-07", []],
      ["2026-12-12", []],
      ["2026-12-14", ["TAP Seminar", "TAP Laborator"]],
    ],
  );
  assert.equal(l(9.5).length, 2, "o tură terminată nu mai apare");
  app.get(`fcMark(fcStand(1).find((q) => q.id == "TAP|Seminar").sq.find((m) => m.d == "2026-12-14"), 1)`);
  assert.deepEqual(
    l(9.5)[1].hit.map((x) => x.k),
    ["Laborator"],
  );
});

const money = `S.money = cleanMoney({
  b: { "2026-12": 1000 },
  tx: [
    { id: 1, d: "2026-12-02", amt: 30, cat: "groc" },
    { id: 2, d: "2026-12-07", amt: 40.5, cat: "out" },
    { id: 3, d: "2026-12-07", amt: 100, cat: "sav" },
    { id: 4, d: "2026-11-05", amt: 20, cat: "groc" },
    { id: 5, d: "2026-11-30", amt: 90, cat: "groc" },
    { id: 6, d: "2026-12-03", amt: 7, cat: "stearsa" },
  ],
  rec: [{ id: 7, name: "Chirie", amt: 600, cat: "bills", from: "2026-10", day: 5 }],
})`;

test("cheltuielile pe zile: fără economii și fără plăți fixe, față de perioada dinainte", () => {
  const app = load();
  app.get(money);
  const m = plain(app.get(`wbSpend("2026-12-07", "l")`));
  assert.deepEqual([m.l.length, m.was.length, m.n], [31, 30, 7]);
  assert.deepEqual([m.sum, m.past, m.same], [77.5, 77.5, 20]);
  assert.ok(Math.abs(m.avg - 77.5 / 7) < 1e-9);
  assert.deepEqual(m.l[6], { d: "2026-12-07", a: 40.5 });
  const d = plain(app.get(`wbSpend("2026-12-07", "14")`));
  assert.deepEqual([d.l[0].d, d.l.at(-1).d, d.l.length], ["2026-11-24", "2026-12-07", 14]);
  assert.deepEqual([d.was[0].d, d.was.at(-1).d, d.sum], ["2026-11-10", "2026-11-23", 167.5]);
  assert.deepEqual(plain(app.get(`wbAdd([{ a: 1.1 }, { a: 2.2 }, { a: 0 }])`)), [1.1, 3.3, 3.3]);
});

test("categoriile lunii: cu plățile fixe, fără economii, iar cele șterse apar ca „Fără categorie”", () => {
  const app = load();
  app.get(money);
  assert.deepEqual(
    plain(app.get(`wbCats("2026-12")`)).map((c) => [c.name, c.a]),
    [
      ["Facturi și chirie", 600],
      ["Mâncat în oraș", 40.5],
      ["Alimente", 30],
      ["Fără categorie", 7],
    ],
  );
});

test("texte scurte: ziua, intervalul, codul materiei", () => {
  const app = load();
  assert.equal(app.get(`wbDay("2027-01-18")`), "lu 18 ian");
  assert.equal(app.get(`wbNear("2026-12-08", "2026-12-07")`), "mâine");
  assert.equal(app.get(`wbNear("2026-12-09", "2026-12-07")`), "mi 9 dec");
  assert.equal(app.get(`wbSpan("2026-12-21", "2027-01-03")`), "21 dec – 3 ian");
  assert.equal(app.get(`wbUnit(42, "zi", "zile")`), "de zile");
  assert.equal(app.get(`wbUnit(1, "zi", "zile")`), "zi");
  assert.equal(app.get(`wbCode("FBD")`), "FBD");
  assert.equal(app.get(`wbCode("analiza-numerica")`), "AN");
});
