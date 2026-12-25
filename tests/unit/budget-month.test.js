// Bani: calculele pe lună (budget/model.js): mshift, mitems, bonurile (mvBal), ritmul lunii (moPace), scadențele (moDue).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () => loadScripts(FILES, { globals: { matchMedia }, now: "2026-11-15T10:00:00Z" });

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

// Luna pe scurt, cu cheltuieli care încap în zilele date.
const month = (app, money, k, today) => {
  app.get(`S.money = ${JSON.stringify(Object.assign({ b: {}, tx: [], rec: [] }, money))}`);
  return app.get(`moSum("${k}", "${today}")`);
};

test("moSum: bugetul cu ce ai adus, cheltuit, pus deoparte, zile rămase", () => {
  const app = load();
  const z = plain(
    month(
      app,
      {
        b: { "2026-11": 2000 },
        carry: { "2026-11": 150 },
        rec: [{ id: 1, name: "Chirie", amt: 500, cat: "bills", from: "2026-10", to: null }],
        tx: [
          { id: 2, d: "2026-11-05", amt: 300.5, cat: "groc", note: "" },
          { id: 3, d: "2026-11-06", amt: 200, cat: "sav", note: "" },
          { id: 4, d: "2026-10-06", amt: 999, cat: "groc", note: "" },
        ],
      },
      "2026-11",
      "2026-11-10",
    ),
  );
  assert.deepEqual(
    [z.bud, z.spent, z.put, z.fix, z.left, z.day, z.days, z.dim, z.cur],
    [2150, 800.5, 200, 500, 1149.5, 10, 21, 30, true],
  );
  assert.equal(app.get('moSum("2026-12", "2026-11-10").bud'), null, "fără buget pus");
  assert.equal(app.get('moSum("2026-10", "2026-11-10").days'), 0, "luna trecută nu mai are zile");
});

test("moPace: fără prognoză în altă lună, fără buget sau în primele 2 zile", () => {
  const app = load();
  const tx = [{ id: 1, d: "2026-11-01", amt: 100, cat: "groc", note: "" }];
  const pace = (b, k, today) => {
    month(app, { b, tx }, k, today);
    return app.get(`moPace(moSum("${k}", "${today}"))`);
  };
  assert.equal(pace({ "2026-10": 2000 }, "2026-10", "2026-11-15"), null);
  assert.equal(pace({}, "2026-11", "2026-11-15"), null);
  assert.equal(pace({ "2026-11": 2000 }, "2026-11", "2026-11-02"), null);
  assert.ok(pace({ "2026-11": 2000 }, "2026-11", "2026-11-03"));
});

test("moPace: plățile fixe o dată, restul în ritmul de până acum", () => {
  const app = load();
  const m = {
    b: { "2026-11": 2000 },
    rec: [{ id: 1, name: "Chirie", amt: 500, cat: "bills", from: "2026-11", to: null }],
    tx: [
      { id: 2, d: "2026-11-04", amt: 300, cat: "groc", note: "" },
      { id: 3, d: "2026-11-05", amt: 100, cat: "sav", note: "" },
    ],
  };
  month(app, m, "2026-11", "2026-11-10");
  // 300 lei în 10 zile = 30 pe zi → 900 pe lună; 2000 − 500 − 100 (puși deoparte) − 900 = 500.
  assert.deepEqual(plain(app.get('moPace(moSum("2026-11", "2026-11-10"))')), { rate: 30, left: 500 });
  m.b["2026-11"] = 1000;
  month(app, m, "2026-11", "2026-11-10");
  assert.equal(app.get('moPace(moSum("2026-11", "2026-11-10")).left'), -500);
});

test("moSame: cât cheltuiseși luna trecută până în aceeași zi", () => {
  const app = load();
  month(
    app,
    {
      rec: [{ id: 1, name: "Chirie", amt: 500, cat: "bills", from: "2026-10", to: null }],
      tx: [
        { id: 2, d: "2026-10-04", amt: 80, cat: "groc", note: "" },
        { id: 3, d: "2026-10-20", amt: 70, cat: "groc", note: "" },
      ],
    },
    "2026-11",
    "2026-11-10",
  );
  assert.equal(app.get('moSame(moSum("2026-11", "2026-11-10"))'), 580);
  assert.equal(app.get('moSame(moSum("2026-10", "2026-11-10"))'), null, "doar pentru luna curentă");
});

test("moDue: ordinea și textul scadențelor din luna curentă", () => {
  const app = load();
  const rec = (id, name, day, paid = []) => ({ id, name, amt: 10, cat: "bills", from: "2026-10", to: null, day, paid });
  month(
    app,
    {
      rec: [
        rec(1, "Netflix", 13),
        rec(2, "Chirie", 15),
        rec(3, "Telefon", 16),
        rec(4, "Sală", 31),
        rec(5, "Apă", 1, ["2026-11"]),
        rec(6, "Donație", 0),
      ],
    },
    "2026-11",
    "2026-11-15",
  );
  const due = (k) => plain(app.get(`moDue("${k}", "2026-11-15").map((x) => [x.n, moDueText(x), x.pd])`));
  assert.deepEqual(due("2026-11"), [
    ["Netflix", "trebuia plătită acum 2 zile", 0],
    ["Chirie", "azi", 0],
    ["Telefon", "mâine", 0],
    // Ziua 31 se limitează la ultima zi a lunii.
    ["Sală", "peste 15 zile", 0],
    ["Donație", "fără zi anume", 0],
    ["Apă", "trebuia plătită acum 14 zile", 1],
  ]);
  assert.equal(due("2026-12").find((x) => x[0] == "Netflix")[1], "pe 13");
});
