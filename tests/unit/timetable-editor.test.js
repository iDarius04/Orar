// Editorul orarului: cleanTT (src/js/timetable/custom.js) și baseItems cu S.cfg.tt (add/hide) din model.js.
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
      "src/js/core/backup.js",
      "src/js/timetable/custom.js",
      "src/js/core/cfg.js",
    ],
    { globals: { matchMedia }, now: "2026-11-25T10:00:00Z" },
  );
const FBD = "F:FBD:Curs:0:10";
const ok = { id: 7, name: "Robotică", k: "Seminar", d: 2, s: 9.5, e: 11, par: 1, t: "Pop A.", r: "C101" };

test("cleanTT păstrează un curs valid și cheile implicite cunoscute", () => {
  const app = load();
  const o = plain(app.get("cleanTT")({ add: [ok], hide: [FBD, "L:SD", FBD] }));
  assert.deepEqual(o.add, [
    { id: 7, c: "", name: "Robotică", k: "Seminar", d: 2, s: 9.5, e: 11, par: 1, t: "Pop A.", r: "C101" },
  ]);
  assert.deepEqual(o.hide, [FBD, "L:SD"]);
});

test("cleanTT respinge tipuri și valori greșite", () => {
  const app = load();
  const cl = (d) => plain(app.get("cleanTT")(d));
  assert.deepEqual(cl({}), { add: [], hide: [] });
  assert.deepEqual(cl({ add: "x", hide: {} }), { add: [], hide: [] });
  const bad = [
    null,
    "text",
    { ...ok, name: "", c: "" }, // fără nume și fără cod
    { ...ok, name: 5 }, // nume care nu e text
    { ...ok, d: 7 },
    { ...ok, d: 1.5 },
    { ...ok, s: 12, e: 11 },
    { ...ok, s: -1 },
    { ...ok, e: 25 },
    { ...ok, s: "abc" },
  ];
  assert.deepEqual(cl({ add: bad }).add, []);
  // Cheile necunoscute sau care nu sunt text dispar din hide.
  assert.deepEqual(cl({ hide: ["F:XYZ:Curs:0:10", 3, null, "U:5", "L:NU"] }).hide, []);
});

test("cleanTT: valori implicite, cod existent, escapare și lungimi maxime", () => {
  const app = load();
  const [a, b] = plain(
    app.get("cleanTT")({
      add: [
        { ...ok, k: "Altceva", par: 9, c: "NU", t: 3, r: undefined },
        { id: 8, c: "FBD", name: "", d: 0, s: 8, e: 10, name2: "x" },
      ],
    }).add,
  );
  assert.deepEqual([a.k, a.par, a.c, a.t, a.r], ["Curs", 0, "", "", ""]);
  assert.deepEqual(b, { id: 8, c: "FBD", name: "", k: "Curs", d: 0, s: 8, e: 10, par: 0, t: "", r: "" });
  const x = plain(app.get("cleanTT")({ add: [{ ...ok, name: '<img src=x onerror="a">' + "y".repeat(200) }] })).add[0];
  assert.ok(!/[<>"]/.test(x.name), x.name);
  assert.ok(x.name.startsWith("&lt;img"));
  const long = plain(app.get("cleanTT")({ add: [{ ...ok, t: "p".repeat(100), r: "r".repeat(100) }] })).add[0];
  assert.equal(long.t.length, 60);
  assert.equal(long.r.length, 40);
});

test("cleanTT: cel mult 100 de cursuri (cele mai noi), fără id-uri duplicate", () => {
  const app = load();
  const many = Array.from({ length: 150 }, (_, i) => ({ ...ok, id: i + 1 }));
  const o = plain(app.get("cleanTT")({ add: many }));
  assert.equal(o.add.length, 100);
  assert.equal(o.add[0].id, 51);
  assert.equal(plain(app.get("cleanTT")({ add: [ok, { ...ok, name: "Alt" }] })).add.length, 1);
});

test("cleanCfg și clean păstrează S.cfg.tt la sincronizare/import", () => {
  const app = load();
  const o = plain(app.get("clean")({ cfg: { tt: { add: [ok], hide: [FBD] } } }));
  assert.equal(o.cfg.tt.add[0].name, "Robotică");
  assert.deepEqual(o.cfg.tt.hide, [FBD]);
  // Excepțiile și examenele pentru cursurile adăugate („U:id”) nu se pierd.
  const d = plain(
    app.get("clean")({
      v: 6, // fără v, migrate() golește dx (format vechi)
      dx: { "2026-10-07|U:7": { del: 1 } },
      exam: { "2026-10-07|U:7": { u: 1 } },
    }),
  );
  assert.ok(d.dx["2026-10-07|U:7"]);
  assert.ok(d.exam["2026-10-07|U:7"]);
});

test("baseItems: hide ascunde cursul implicit, add apare doar în săptămânile cu paritatea lui", () => {
  const app = load();
  const keys = (w) => plain(app.get(`baseItems(${w})`)).map((x) => x.key);
  assert.ok(keys(0).includes(FBD));
  assert.ok(keys(0).includes("L:SD"));
  app.get(`S.cfg = { tt: { hide: ["${FBD}", "L:SD"], add: [${JSON.stringify(ok)}] } }`);
  // Săptămâna 0 e S1 (par0 = 1), săptămâna 1 e S2.
  assert.equal(app.get("par(0)"), 1);
  const w0 = plain(app.get("baseItems(0)")),
    w1 = plain(app.get("baseItems(1)"));
  assert.ok(!w0.some((x) => x.key == FBD || x.key == "L:SD"));
  const u = w0.find((x) => x.key == "U:7");
  assert.deepEqual(
    [u.nm, u.k, u.d, u.s, u.e, u.t, u.r, u.uid, u.c],
    ["Robotică", "Seminar", 2, 9.5, 11, "Pop A.", "C101", 7, ""],
  );
  assert.equal(u.od, "2026-09-30");
  assert.ok(!w1.some((x) => x.key == "U:7"));
  // par 0 = în fiecare săptămână; fără nume se folosește numele codului.
  app.get(`S.cfg.tt.add.push({ id: 9, c: "TAP", name: "", k: "Laborator", d: 4, s: 16, e: 19, par: 0, t: "", r: "" })`);
  for (const w of [0, 1])
    assert.equal(app.get(`nm(baseItems(${w}).find((x) => x.key == "U:9"))`), "Tehnici avansate de programare");
});

test("cursurile adăugate intră în suprapuneri, excepții și numele cheilor", () => {
  const app = load();
  // Seminar luni 14–15:30 peste seminarul TAP de luni 14–16: suprapunere (nu sunt cursuri).
  app.get(
    `S.cfg = { tt: { add: [{ id: 3, c: "", name: "Atelier", k: "Seminar", d: 0, s: 14, e: 15.5, par: 0, t: "", r: "" }], hide: [] } }`,
  );
  assert.equal(
    app.get(
      `(() => { const a = baseItems(0), u = a.find((x) => x.key == "U:3"); return a.filter((y) => clash(u, y)).map((y) => y.key); })()`,
    )[0],
    "F:TAP:Seminar:0:14",
  );
  // Anularea pe o dată se aplică și unui curs adăugat.
  app.get(`S.dx["2026-09-28|U:3"] = { del: 1 }`);
  assert.equal(plain(app.get("items(0)")).find((x) => x.key == "U:3").xc, 1);
  assert.equal(app.get(`ttKeyName("U:3")`), "Atelier");
  assert.equal(app.get(`ttKeyName("U:99")`), null);
  assert.equal(app.get(`ttKeyName("${FBD}")`), "Fundamentele bazelor de date");
  app.get(`S.cfg.tt.hide = ["${FBD}"]`);
  assert.equal(app.get(`ttKeyName("${FBD}")`), null);
});

test("of: cleanTT păstrează doar chei implicite, iar Readu șterge și copiile modificate", () => {
  const app = load();
  const o = plain(
    app.get("cleanTT")({
      add: [
        { ...ok, of: FBD },
        { ...ok, id: 8, of: "F:NU:Curs:0:1" },
      ],
    }),
  );
  assert.equal(o.add[0].of, FBD);
  assert.equal("of" in o.add[1], false);
  app.get(
    `S.cfg = { tt: ${JSON.stringify({
      add: [
        { ...ok, of: FBD },
        { ...ok, id: 9 },
      ],
      hide: [FBD, "L:SD"],
    })} }`,
  );
  app.get(`ttRestoreKey("${FBD}")`);
  const tt = plain(app.get("S.cfg.tt"));
  assert.deepEqual(tt.hide, ["L:SD"]);
  assert.deepEqual(
    tt.add.map((q) => q.id),
    [9],
  );
  const keys = plain(app.get("baseItems(0)")).map((x) => x.key);
  assert.equal(keys.filter((k) => k == FBD).length, 1);
  assert.ok(!keys.includes("U:7"));
});
