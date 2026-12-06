// Logica orarului (src/js/timetable/model.js + data.js): paritate, săptămâni, laboratoare, excepții, zile libere,
// plus adunarea evenimentelor pentru .ics (UID-uri stabile).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const FILES = [
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/timetable/model.js",
  "src/js/timetable/deadlines.js",
  "src/js/timetable/ics-export.js",
];
const plain = (x) => JSON.parse(JSON.stringify(x));

// Fiecare test are propria stare. isK stă în core/backup.js (proprietatea altui modul), deci îl punem aici
// cu aceeași definiție, ca să nu încărcăm tot backup.js.
function load() {
  const app = loadScripts(FILES);
  app.get(`globalThis.isK = (k) => typeof k == "string" && /^\\d{4}-\\d\\d-\\d\\d$/.test(k)`);
  return app;
}

test("TW: 14 săptămâni didactice (12 + 2), restul 0; semestrul are 21 de săptămâni", () => {
  const app = load();
  const TW = plain(app.get("TW"));
  assert.equal(app.get("NW"), 21);
  assert.deepEqual(TW, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 0, 13, 14, 0, 0, 0, 0, 0]);
  assert.equal(app.get("wkey(12)"), "2026-12-21");
  assert.equal(app.get("wlab(12)"), "vacanță de Crăciun");
  assert.equal(app.get("wlab(0)"), "S1 · sem. 1");
});

test("par: alternează S1/S2 după numărul săptămânii didactice, continuă după vacanță, par0=2 inversează", () => {
  const app = load();
  const TW = plain(app.get("TW"));
  const did = TW.map((t, w) => [t, w]).filter(([t]) => t);
  for (const [t, w] of did) assert.equal(app.get(`par(${w})`), t % 2 ? 1 : 2, "săptămâna " + w);
  app.get("S.par0 = 2");
  for (const [t, w] of did) assert.equal(app.get(`par(${w})`), t % 2 ? 2 : 1, "par0=2, săptămâna " + w);
});

test("dayIndex: B0 → 0, date invalide → -1", () => {
  const app = load();
  assert.equal(app.get(`dayIndex("2026-09-28")`), 0);
  assert.equal(app.get(`dayIndex("2026-10-05")`), 7);
  assert.equal(app.get(`dayIndex("2026-02-30")`), -1);
  assert.equal(app.get(`dayIndex("2026-9-1")`), -1);
  assert.equal(app.get(`dayIndex(null)`), -1);
});

test("FREE: fiecare zi liberă cade într-o săptămână didactică, în timpul săptămânii, deci off() o aplică", () => {
  const app = load();
  const FREE = plain(app.get("FREE"));
  for (const k of Object.keys(FREE)) {
    const i = app.get(`dayIndex(${JSON.stringify(k)})`),
      w = Math.floor(i / 7),
      d = i % 7;
    assert.ok(i >= 0, k);
    assert.ok(d < 5, k + " e în weekend");
    assert.equal(app.get(`wtype(${w})`), "did", k);
    assert.equal(app.get(`off(${w}, ${d})`), "zi liberă · " + FREE[k]);
  }
});

test("baseItems: grupa de laborator și paritatea", () => {
  const app = load();
  const labs = (w, c) => plain(app.get(`baseItems(${w})`)).filter((x) => x.lab && x.c == c);
  // SD: ambele laboratoare doar în săptămâni S1 (săpt. 0); grupa implicită 0 → al doilea e marcat g.
  assert.deepEqual(
    labs(0, "SD").map((x) => [x.i, x.g]),
    [
      [0, false],
      [1, true],
    ],
  );
  assert.deepEqual(labs(1, "SD"), []);
  // BLFP: grupa 1 (DEF), laboratorul [1] e în S1, [0] în S2.
  assert.deepEqual(
    labs(0, "BLFP").map((x) => [x.i, x.g]),
    [[1, false]],
  );
  assert.deepEqual(
    labs(1, "BLFP").map((x) => [x.i, x.g]),
    [[0, true]],
  );
  // O alegere pe săptămână (S.wp) bate alegerea de bază.
  app.get(`S.wp[wkey(0)] = { SD: 1 }`);
  assert.deepEqual(
    labs(0, "SD").map((x) => [x.i, x.g]),
    [
      [0, true],
      [1, false],
    ],
  );
  assert.deepEqual(
    labs(2, "SD").map((x) => x.g),
    [false, true],
  );
});

const FBD = "F:FBD:Curs:0:10"; // luni 10-12

test("items: anularea marchează xc și nu face copie", () => {
  const app = load();
  app.get(`S.dx["2026-10-05|${FBD}"] = { del: 1 }`);
  const r = plain(app.get("items(1)")).filter((x) => x.key == FBD);
  assert.equal(r.length, 1);
  assert.equal(r[0].xc, 1);
  assert.equal(r[0].mv, undefined);
});

test("items: mutarea în aceeași săptămână păstrează originalul anulat și adaugă copia mutată", () => {
  const app = load();
  app.get(`S.dx["2026-10-05|${FBD}"] = { d: "2026-10-07", s: 14, e: 16 }`);
  const r = plain(app.get("items(1)")).filter((x) => x.key == FBD);
  assert.equal(r.length, 2);
  assert.equal(r[0].xc, 1);
  assert.deepEqual([r[1].mv, r[1].xc, r[1].d, r[1].s, r[1].e, r[1].od], [1, 0, 2, 14, 16, "2026-10-05"]);
});

test("items: mutarea în altă săptămână apare doar în săptămâna țintă (fromException)", () => {
  const app = load();
  app.get(`S.dx["2026-10-05|${FBD}"] = { d: "2026-10-14", s: 8, e: 10 }`);
  const w1 = plain(app.get("items(1)")).filter((x) => x.key == FBD),
    w2 = plain(app.get("items(2)")).filter((x) => x.key == FBD);
  assert.deepEqual(
    w1.map((x) => [x.xc, x.mv]),
    [[1, undefined]],
  );
  const moved = w2.filter((x) => x.mv);
  assert.equal(moved.length, 1);
  assert.deepEqual([moved[0].fromException, moved[0].d, moved[0].s, moved[0].od], [1, 2, 8, "2026-10-05"]);
  // Originalul din săptămâna 2 (12.10) rămâne neatins.
  assert.equal(w2.filter((x) => !x.mv && !x.xc).length, 1);
});

test("hm: fără „:60” la rotunjire", () => {
  const app = load();
  assert.equal(app.get("hm(9.9999)"), "10:00");
  assert.equal(app.get("hm(10.5)"), "10:30");
  assert.equal(app.get("hm(24)"), "24:00");
});

test("ttIcsEvents: UID-uri unice și stabile; o mutare păstrează UID-ul originalului", () => {
  const app = load();
  const uids = () => plain(app.get("ttIcsEvents()")).map((e) => e.uid);
  const a = uids();
  assert.equal(new Set(a).size, a.length, "UID duplicat");
  assert.deepEqual(uids(), a);
  // Adăugarea unui termen nu schimbă UID-urile existente (înainte, contorul n++ le schimba).
  app.get(`S.dl = [{ id: 5, name: "Proiect &amp; raport", d: "2026-10-01" }]`);
  const b = uids();
  assert.deepEqual(b.slice(0, a.length), a);
  assert.equal(b[a.length], "dl-5@orar.app");
  // Mutarea cursului FBD din 05.10 pe 07.10: același UID, altă dată.
  app.get(`S.dx["2026-10-05|${FBD}"] = { d: "2026-10-07", s: 14, e: 16 }`);
  const ev = plain(app.get("ttIcsEvents()"));
  const fbd = ev.filter((e) => e.uid == "tt-2026-10-05-F_FBD_Curs_0_10@orar.app");
  assert.equal(fbd.length, 1);
  assert.deepEqual([fbd[0].date, fbd[0].s, fbd[0].e], ["2026-10-07", 14, 16]);
  assert.equal(new Set(ev.map((e) => e.uid)).size, ev.length);
  // Textul e decodat din HTML pentru calendar.
  assert.equal(ev.find((e) => e.uid == "dl-5@orar.app").summary, "Termen: Proiect & raport");
});

test("ttCut: taie textul brut, fără să rupă emoji", () => {
  const app = load();
  assert.equal(app.get(`ttCut("abc", 2)`), "ab");
  assert.equal(app.get(`ttCut("😀😀😀", 2)`), "😀😀");
});
