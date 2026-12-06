// Mâncare, etapa 2: ținte personalizate, profilul (nutCleanBody), rezumatul săptămânii, sugestii,
// zile de sală, nutToday și corecturile listei de pornire (src/js/nutrition/targets.js, model.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = (globals = {}) =>
  loadScripts(
    [
      "src/js/timetable/data.js",
      "src/js/core/state.js",
      "src/js/sync/sync.js",
      "src/js/budget/model.js",
      "src/js/nutrition/data.js",
      "src/js/nutrition/model.js",
      "src/js/nutrition/targets.js",
    ],
    { now: "2026-12-06T09:00:00Z", globals },
  );

test("nutCalc: exemplul din spec (75 kg, 180 cm, 21 ani, bărbat, moderat, masă musculară)", () => {
  const nutCalc = load().get("nutCalc");
  assert.deepEqual(plain(nutCalc({ goal: "gain", w: 75, h: 180, a: 21, sex: "m", act: 1.55 })), {
    bmr: 1775,
    tdee: 2751,
    kcal: 3050,
    p: 135,
    c: 435,
    f: 85,
  });
});

test("nutCalc: pragurile minime și BMR nu sunt depășite în jos", () => {
  const nutCalc = load().get("nutCalc");
  const f = nutCalc({ goal: "cut", w: 50, h: 155, a: 60, sex: "f", act: 1.2 });
  assert.equal(f.kcal, 1200, "femeie: prag 1200");
  const x = nutCalc({ goal: "cut", w: 50, h: 155, a: 60, sex: "x", act: 1.2 });
  assert.equal(x.kcal, 1350, "nespecificat: prag 1350");
  const m = nutCalc({ goal: "cut", w: 55, h: 160, a: 70, sex: "m", act: 1.2 });
  assert.equal(m.kcal, 1500, "bărbat: prag 1500");
  // BMR mare + sedentar + slăbire: ținta nu coboară sub BMR nici după rotunjire.
  const big = nutCalc({ goal: "cut", w: 140, h: 200, a: 18, sex: "m", act: 1.2 });
  assert.ok(big.kcal >= big.bmr, "nu sub BMR");
  assert.equal(big.kcal % 50, 0, "rotunjit la 50");
});

test("nutCalc: fără calcul sub 18 ani sau cu date lipsă", () => {
  const nutCalc = load().get("nutCalc");
  assert.equal(nutCalc({ goal: "keep", w: 60, h: 170, a: 17, sex: "m", act: 1.55 }), null);
  assert.equal(nutCalc({ goal: "keep", w: 60, h: 170, a: 30, act: 1.55 }), null);
  assert.equal(nutCalc(null), null);
});

test("nutCalc: IMC ≥ 30 folosește greutatea de referință; rotunjire la 5; carbohidrați ≥ 0", () => {
  const nutCalc = load().get("nutCalc");
  const r = nutCalc({ goal: "keep", w: 120, h: 175, a: 35, sex: "m", act: 1.375 });
  assert.equal(r.p, 140, "1.8 × 25 × 1.75² ≈ 137.8 → 140");
  for (const k of ["p", "c", "f"]) assert.equal(r[k] % 5, 0);
  const low = nutCalc({ goal: "cut", w: 60, h: 160, a: 60, sex: "f", act: 1.2, pkg: 2.2 });
  assert.equal(low.kcal, 1200);
  assert.equal(low.p, 130);
  assert.ok(low.c >= 0);
  assert.equal(4 * low.p + 4 * low.c + 9 * low.f <= low.kcal + 20, true);
  // Proteine implicite: 2.0 g/kg la slăbire, 1.8 altfel.
  assert.equal(nutCalc({ goal: "cut", w: 80, h: 180, a: 30, sex: "m", act: 1.55 }).p, 160);
  assert.equal(nutCalc({ goal: "keep", w: 80, h: 180, a: 30, sex: "m", act: 1.55 }).p, 145);
});

test("nutCleanBody: validare strictă, câmpuri necunoscute scoase", () => {
  const c = load().get("nutCleanBody");
  assert.deepEqual(
    plain(
      c({
        mode: "auto",
        goal: "bulk",
        w: "78,46",
        h: 181.4,
        a: 25,
        sex: "m",
        act: "1.55",
        pkg: 2.0,
        gymCarbs: true,
        hk: 0,
        ckw: "2026-11-30",
        hack: "<script>",
      }),
    ),
    { mode: "auto", goal: "gain", w: 78.5, h: 181, a: 25, sex: "m", act: 1.55, pkg: 2, gymCarbs: 1, ckw: "2026-11-30" },
  );
  assert.deepEqual(
    plain(c({ mode: "x", goal: "fast", w: 20, h: 300, a: 16, sex: "?", act: 2, pkg: 3, ckw: "ieri" })),
    {},
  );
  assert.deepEqual(plain(c(null)), {});
  const once = c({ goal: "cut", w: 70, a: 40 });
  assert.deepEqual(plain(c(once)), plain(once), "idempotent");
});

const day = (d, kcal, p, n = 2, w = 8, g = { kcal: 2500, p: 150, water: 8 }) => ({
  d,
  t: { kcal, p, c: 0, f: 0 },
  n,
  w,
  g,
});
const none = (d) => day(d, 0, 0, 0, 0);

test("nutWeekSum: sub 3 zile notate, fără observații", () => {
  const s = load().get("nutWeekSum");
  const r = plain(s([day("a", 2500, 150), day("b", 2500, 150), none("c"), none("d"), none("e"), none("f"), none("g")]));
  assert.equal(r.n, 2);
  assert.deepEqual(r.ins, []);
  assert.deepEqual(r.dots, [1, 1, -1, -1, -1, -1, -1]);
  assert.equal(r.check, false);
});

test("nutWeekSum: medii, puncte și maxim 3 observații neutre, în ordinea priorității", () => {
  const s = load().get("nutWeekSum");
  const r = plain(
    s([
      day("a", 2800, 100, 2, 4),
      day("b", 2800, 100, 2, 4),
      day("c", 2800, 140, 2, 4),
      day("d", 2800, 100, 2, 4),
      none("e"),
      none("f"),
      none("g"),
    ]),
  );
  assert.equal(r.n, 4);
  assert.equal(r.kcal, 2800);
  assert.equal(r.tk, 2500);
  assert.equal(r.p, 110);
  assert.deepEqual(r.dots, [0, 0, 1, 0, -1, -1, -1]);
  assert.deepEqual(r.ins, [
    "Proteina a fost sub țintă în 3 din 4 zile notate. Idee: un iaurt sau ton la o masă.",
    "Ai notat 4 zile. Rezumatul e mai precis cu mai multe zile (fără presiune).",
    "Media caloriilor a fost cu ~12% peste țintă.",
  ]);
  for (const t of r.ins) assert.doesNotMatch(t, /bravo|perfect|cuminte|trișat|vinovat/i);
});

test("nutWeekSum: proteină constantă și apă puțină; sub țintă e spus la fel de neutru", () => {
  const s = load().get("nutWeekSum");
  const days = ["a", "b", "c", "d", "e", "f"].map((d) => day(d, 2200, 150, 3, 5));
  days.push(day("g", 2200, 100, 3, 5));
  const r = plain(s(days));
  assert.deepEqual(r.ins, [
    "Media caloriilor a fost cu ~12% sub țintă.",
    "Apa: în medie 5 din 8 pahare.",
    "Proteina a fost la țintă în 6 din 7 zile.",
  ]);
});

test("nutWeekSum: check-in blând la ≥3 zile cu ≥3 intrări și foarte puține calorii", () => {
  const s = load().get("nutWeekSum");
  const days = [day("a", 900, 50, 3), day("b", 1000, 50, 4), day("c", 1100, 60, 3), none("d"), none("e")];
  days.push(none("f"), none("g"));
  assert.equal(s(days).check, true);
  // Puține intrări (poate n-ai notat tot): fără check-in.
  assert.equal(s(days.map((x) => Object.assign({}, x, { n: x.n ? 2 : 0 }))).check, false);
});

const foods = [
  { id: 1, name: "Ton", per: "100g", kcal: 116, p: 26, c: 0, f: 1 },
  { id: 2, name: "Orez", per: "100g", kcal: 130, p: 2.7, c: 28, f: 0.3 },
  { id: 3, name: "Ulei", per: "100g", kcal: 884, p: 0, c: 0, f: 100 },
  { id: 4, name: "Ou", per: "buc", kcal: 72, p: 6.3, c: 0.4, f: 4.8 },
  { id: 5, name: "Iaurt", per: "100g", kcal: 61, p: 3.5, c: 4.7, f: 3.3, fav: 1 },
  { id: 6, name: "Șters", per: "100g", kcal: 100, p: 30, c: 0, f: 0, del: 1 },
];
const G = { kcal: 2500, p: 150, c: 280, f: 80 };

test("nutSuggest: proteine rămase → idei bogate în proteine, porții rotunjite și limitate", () => {
  const sug = load().get("nutSuggest");
  const r = sug(foods, G, { kcal: 2000, p: 60, c: 250, f: 70 });
  assert.equal(r[0].k, "p");
  assert.equal(r[0].it.name, "Ton");
  // min(500 × 0.6, 400) = 300 kcal → 300 / 116 × 100 ≈ 259 → 260 → limitat la 200 g.
  assert.equal(r[0].q, 200);
  assert.ok(r.length <= 3);
  assert.ok(!r.some((x) => x.it.name == "Ulei" || x.it.del));
  assert.equal(r.find((x) => x.it.name == "Ou").q, 1);
});

test("nutSuggest: fără idei sub 150 kcal rămase sau după țintă; porțiile nu depășesc restul", () => {
  const sug = load().get("nutSuggest");
  assert.equal(sug(foods, G, { kcal: 2400, p: 0, c: 0, f: 0 }).length, 0);
  assert.equal(sug(foods, G, { kcal: 2700, p: 0, c: 0, f: 0 }).length, 0);
  const r = sug(foods, G, { kcal: 2340, p: 150, c: 100, f: 80 });
  assert.equal(r[0].k, "c");
  for (const x of r) assert.ok(x.a.kcal <= 160);
});

test("nutSuggest: favoritele și recentele primesc ×1.15", () => {
  const sug = load().get("nutSuggest");
  const items = [
    { id: 1, name: "A", per: "100g", kcal: 100, p: 10, c: 0, f: 0 },
    { id: 2, name: "B", per: "100g", kcal: 100, p: 9, c: 0, f: 0 },
  ];
  assert.equal(sug(items, G, { kcal: 0, p: 0, c: 0, f: 0 })[0].it.name, "A");
  assert.equal(sug(items, G, { kcal: 0, p: 0, c: 0, f: 0 }, new Set([2]))[0].it.name, "B");
});

test("ținte în zilele de sală: +15% carbohidrați (rotunjit la 5) doar dacă e activată opțiunea", () => {
  const app = load({ gyPlanned: (d) => (d == "2026-12-07" ? [{ s: 18, e: 19, name: "Push" }] : []) });
  assert.equal(app.get('nutTargets("2026-12-07").c'), 280, "opțiunea e oprită implicit");
  app.get("S.cfg = { body: { gymCarbs: 1 } }");
  const g = plain(app.get('nutTargets("2026-12-07")'));
  assert.equal(g.gym, 40);
  assert.equal(g.c, 320);
  assert.equal(g.kcal, 2660);
  assert.equal(app.get('nutTargets("2026-12-08").c'), 280, "zi de odihnă: neschimbat");
  app.get('S.gym = { ses: [{ d: "2026-12-08" }] }');
  assert.equal(app.get('nutTargets("2026-12-08").c'), 320, "antrenament notat în Sală");
});

test("nutToday: null fără S.food, altfel totalurile și țintele de azi", () => {
  const app = load();
  assert.equal(app.get("nutToday()"), null);
  app.get('ND().log.push({ id: 1, d: "2026-12-06", meal: "b", item: 2, q: 200 })');
  assert.deepEqual(plain(app.get("nutToday()")), {
    kcal: 330,
    p: 62,
    c: 0,
    f: 7,
    tk: 2500,
    tp: 150,
    tc: 280,
    tf: 80,
  });
});

test("corecturile listei de pornire nu schimbă totalurile zilelor deja notate", () => {
  const app = load();
  app.get('ND().log.push({ id: 9, d: "2026-12-01", meal: "b", item: 1, q: 2 })');
  app.get("ND().items[7].kcal = 400"); // ovăz corectat de utilizator: rămâne cum l-a scris
  const before = app.get('nutDay("2026-12-01").t.kcal');
  assert.equal(app.get("nutSeedFix(ND(), true)") > 0, true);
  const n = app.get("nutSeedFix(ND())");
  assert.equal(app.get("nutSeedFix(ND(), true)"), 0, "a doua oară nu mai e nimic de făcut");
  assert.ok(n > 0);
  assert.equal(app.get('nutDay("2026-12-01").t.kcal'), before, "2 ouă = tot 156 kcal");
  const items = plain(app.get("ND().items"));
  const byId = (id) => items.find((x) => x.id == id);
  assert.equal(byId(1).del, 1, "oul vechi e folosit în jurnal: ascuns, nu șters");
  assert.equal(byId(101).kcal, 72);
  assert.equal(byId(101).per, "buc");
  assert.equal(byId(8).kcal, 400, "valorile tale nu se ating");
  assert.equal(byId(108), undefined);
  assert.equal(byId(2).name, "Piept de pui (gătit)");
  assert.equal(byId(2).kcal, 165);
  assert.equal(byId(22), undefined, "banana nefolosită e înlocuită");
  assert.equal(byId(122).name, "Banană medie (~120 g)");
  assert.equal(byId(31).name, "Piept de pui (crud)");
  assert.equal(byId(32).name, "Mămăligă tare");
});

test("cleanFood: păstrează cele mai noi alimente și dă id-uri de rezervă stabile", () => {
  const cleanFood = load().get("cleanFood");
  const items = Array.from({ length: 2005 }, (_, i) => ({ id: i + 1, name: "A" + i, kcal: 1 }));
  items.push({ name: "fără id", kcal: 1 });
  const c = plain(cleanFood({ items, log: [{ d: "2026-12-01", meal: "b", item: 1, q: 1 }] }));
  assert.equal(c.items.length, 2000);
  assert.equal(c.items[0].name, "A6");
  assert.equal(c.items.at(-1).name, "fără id");
  const again = plain(cleanFood({ items, log: [{ d: "2026-12-01", meal: "b", item: 1, q: 1 }] }));
  assert.equal(again.items.at(-1).id, c.items.at(-1).id, "același id la fiecare rulare");
  assert.equal(again.log[0].id, c.log[0].id);
  assert.deepEqual(plain(cleanFood(c)), c, "idempotent");
});

test("nutCalc: dacă proteinele + grăsimile depășesc caloriile, caloriile cresc și macro-urile se potrivesc", () => {
  const nutCalc = load().get("nutCalc");
  // Date extreme (vârsta în afara validării), ca să forțăm cazul: 4P + 9F > kcal.
  const r = plain(nutCalc({ goal: "cut", w: 145, h: 220, a: 200, sex: "f", act: 1.2, pkg: 2.2 }));
  assert.equal(r.f, 85, "grăsimile la minimul 0,6 × greutatea de referință");
  assert.ok(r.c >= 0);
  assert.ok(4 * r.p + 9 * r.f <= r.kcal, "proteinele + grăsimile încap în calorii");
  assert.ok(r.kcal - (4 * r.p + 4 * r.c + 9 * r.f) < 50, "macro-urile acoperă caloriile");
  assert.match(r.note, /Caloriile au fost mărite/);
  assert.equal(nutCalc({ goal: "gain", w: 75, h: 180, a: 21, sex: "m", act: 1.55 }).note, undefined);
});

test("nutWeekSum: cu „Ascunde caloriile” nu apare observația despre calorii", () => {
  const s = load().get("nutWeekSum");
  const days = ["a", "b", "c", "d"].map((d) => day(d, 2800, 150, 2, 8));
  days.push(none("e"), none("f"), none("g"));
  assert.ok(plain(s(days)).ins.some((x) => /Media caloriilor/.test(x)));
  assert.ok(!plain(s(days, 1200, true)).ins.some((x) => /calori/i.test(x)));
});
