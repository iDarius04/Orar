// Bani: recurentele din mitems, mshift și calculele din widgets.js (mvBal, mfc, mdue).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () =>
  loadScripts(
    [
      "src/js/timetable/data.js",
      "src/js/core/state.js",
      "src/js/sync/sync.js",
      "src/js/timetable/model.js",
      "src/js/timetable/view-state.js",
      "src/js/budget/model.js",
      "src/js/budget/widgets.js",
    ],
    { globals: { matchMedia }, now: "2026-11-15T10:00:00Z" },
  );

test("mshift trece corect peste ani", () => {
  const mshift = load().get("mshift");
  assert.equal(mshift("2026-12", 1), "2027-01");
  assert.equal(mshift("2026-01", -1), "2025-12");
  assert.equal(mshift("2026-11", -13), "2025-10");
  assert.equal(mshift("2026-11", 0), "2026-11");
});

test("mitems: recurentele respectă from/to, lunile sărite și plățile", () => {
  const app = load();
  app.get(`S.money = { b: {}, tx: [], rec: [
    { id: 1, name: "Chirie", amt: 1000, cat: "bills", from: "2026-10", to: null, off: ["2026-12"], paid: ["2026-11"], day: 5 },
    { id: 2, name: "Sală", amt: 150, cat: "health", from: "2026-11", to: "2026-11", off: [], paid: [] },
    { id: 3, name: "Viitor", amt: 50, cat: "oth", from: "2027-01", to: null, off: [], paid: [] },
  ] }`);
  const ids = (k, all) => plain(app.get(`mitems("${k}", ${all ? 1 : 0})`)).map((x) => x.id);
  assert.deepEqual(ids("2026-09"), []);
  assert.deepEqual(ids("2026-11"), [1, 2]);
  assert.deepEqual(ids("2026-12"), [], "luna sărită nu apare");
  assert.deepEqual(ids("2026-12", true), [1], "dar apare cu all");
  assert.deepEqual(ids("2027-01"), [1, 3]);
  const nov = plain(app.get('mitems("2026-11")'));
  assert.deepEqual(nov[0], { n: "Chirie", a: 1000, c: "bills", id: 1, rec: 1, off: 0, day: 5, pd: 1 });
  assert.equal(nov[1].pd, 0);
  assert.equal(plain(app.get('mitems("2026-12", 1)'))[0].off, 1);
});

test("mitems include tranzacțiile doar din luna cerută", () => {
  const app = load();
  app.get(`S.money = { b: {}, rec: [], tx: [
    { id: 1, d: "2026-10-31", amt: 10, cat: "groc", note: "a" },
    { id: 2, d: "2026-11-01", amt: 20, cat: "groc", note: "b" },
    { id: 3, d: "2026-11-30", amt: 30, cat: "out", note: "c" },
  ] }`);
  assert.deepEqual(
    plain(app.get('mitems("2026-11")')).map((x) => [x.id, x.a, x.d]),
    [
      [2, 20, "2026-11-01"],
      [3, 30, "2026-11-30"],
    ],
  );
});

const wallet = (app, mv) => {
  app.get(`S.money = { b: {}, tx: [], rec: [], mv: ${JSON.stringify(mv)} }`);
  return (k) => plain(app.get(`mvBal(MD(), "${k}")`));
};

test("mvBal: restul se reportează doar când luna trecută e marcată transferată", () => {
  const app = load();
  const bal = wallet(app, {
    cr: { "2026-10": 400, "2026-11": 300 },
    tx: [
      { id: 1, d: "2026-10-05", amt: 150 },
      { id: 2, d: "2026-11-02", amt: 100.1 },
    ],
    tr: { "2026-10": 1 },
  });
  assert.deepEqual(bal("2026-10"), { ci: 0, cr: 400, sp: 150, left: 250 });
  assert.deepEqual(bal("2026-11"), { ci: 250, cr: 300, sp: 100.1, left: 449.9 });
  assert.deepEqual(bal("2026-12"), { ci: 0, cr: 0, sp: 0, left: 0 }, "noiembrie nu e transferat");
});

test("mvBal: lanțul de transferuri trece peste ani și reportează și minusul", () => {
  const app = load();
  const bal = wallet(app, {
    cr: { "2026-12": 100 },
    tx: [{ id: 1, d: "2026-12-20", amt: 130 }],
    tr: { "2026-12": 1 },
  });
  assert.equal(bal("2026-12").left, -30);
  assert.equal(bal("2027-01").ci, -30);
});

test("mvBal: lanțul foarte lung se oprește la 60 de luni", () => {
  const app = load();
  const cr = {},
    tr = {};
  let k = "2020-01";
  for (let i = 0; i < 80; i++) {
    cr[k] = 1;
    tr[k] = 1;
    k = app.get(`mshift("${k}", 1)`);
  }
  const bal = wallet(app, { cr, tx: [], tr });
  // k e luna de după cele 80 de luni transferate (1 leu fiecare); se reportează doar ultimele 60.
  assert.equal(bal(k).left, 60);
});

const mfc = (app, ...a) => app.get("mfc")(...a);
const notSav = () => false;

test("mfc: fără prognoză în altă lună, fără buget sau în primele 2 zile", () => {
  const app = load();
  const it = [{ a: 100, rec: 0 }];
  assert.equal(mfc(app, "2026-10", 2000, it, notSav, 0, 31, "2026-11-15"), "");
  assert.equal(mfc(app, "2026-11", null, it, notSav, 0, 30, "2026-11-15"), "");
  assert.equal(mfc(app, "2026-11", 2000, it, notSav, 0, 30, "2026-11-02"), "");
});

test("mfc: proiectează cheltuielile variabile pe toată luna", () => {
  const app = load();
  // 10 zile, 300 lei variabil (30/zi) → 900 pe 30 de zile; fix 500 → rămân 2000 − 500 − 900 = 600.
  const it = [
    { a: 500, rec: 1 },
    { a: 300, rec: 0 },
    { a: 999, rec: 0, sav: 1 },
  ];
  const h = mfc(app, "2026-11", 2000, it, (x) => x.sav, 0, 30, "2026-11-10");
  assert.match(h, /cheltuit ≈ <b>1\.400 lei<\/b>/);
  assert.match(h, /<b class="">600 lei<\/b>/);
  const neg = mfc(app, "2026-11", 1000, it, (x) => x.sav, 0, 30, "2026-11-10");
  assert.match(neg, /<b class="neg">-400 lei<\/b>/);
});

test("mdue: etichetele de scadență pentru luna curentă", () => {
  const app = load();
  const it = [
    { n: "Netflix", a: 50, rec: 1, id: 1, day: 13, pd: 0 },
    { n: "Chirie", a: 1000, rec: 1, id: 2, day: 15, pd: 0 },
    { n: "Telefon", a: 40, rec: 1, id: 3, day: 16, pd: 0 },
    { n: "Sală", a: 150, rec: 1, id: 4, day: 31, pd: 0 },
    { n: "Apă", a: 60, rec: 1, id: 5, day: 1, pd: 1 },
    { n: "Pâine", a: 5, id: 6 },
  ];
  const h = app.get("mdue")("2026-11", it, "2026-11-15", 30);
  assert.match(h, /1\/5 plătite/);
  assert.match(h, /Netflix<\/b><small class="neg">întârziată cu 2 zile/);
  assert.match(h, /Chirie<\/b><small class="">astăzi/);
  assert.match(h, /Telefon<\/b><small class="">în 1 zi/);
  assert.match(h, /Sală<\/b><small class="">în 15 zile/, "ziua 31 se limitează la ultima zi a lunii");
  assert.doesNotMatch(h, /Apă<\/b>/, "plătitele nu apar în listă");
  const other = app.get("mdue")("2026-12", it, "2026-11-15", 31);
  assert.match(other, /Netflix<\/b><small class="">ziua 13/);
  assert.equal(app.get("mdue")("2026-11", [{ a: 1 }], "2026-11-15", 30), "");
});
