// Echilibrul săptămânii (src/js/timetable/balance.js): regulile din docs/agents/spec-balance.md, cu limitele lor,
// selecția (max 3), ascunderea pe săptămână, pragurile din S.cfg.bal și balCleanCfg.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const FILES = [
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/timetable/model.js",
  "src/js/timetable/deadlines.js",
  "src/js/timetable/balance.js",
  "src/js/core/cfg.js",
];
const W = 2; // 12–18 octombrie 2026, săptămână didactică obișnuită

// Orar gol (fără cursurile și laboratoarele fixe), ca fiecare test să-și pună singur activitățile.
function load() {
  const app = loadScripts(FILES);
  app.get(`globalThis.isK = (k) => typeof k == "string" && /^\\d{4}-\\d\\d-\\d\\d$/.test(k)`);
  app.get(`F.length = 0; for (const c in L) delete L[c]; S.struct = 0; S.dl = []; S.cfg = {}`);
  app.get(`globalThis.save = () => {}; globalThis.render = () => {}`);
  let id = 1;
  app.add = (w, d, s, e, extra = {}) =>
    app.get(
      `S.one.push(${JSON.stringify({ id: id++, wk: null, name: "A", kind: "personal", exam: 0, days: [d], s, e, hue: null, ...extra })}); S.one[S.one.length - 1].wk = wkey(${w});`,
    );
  app.obs = (w = W) => JSON.parse(JSON.stringify(app.get(`balObs(${w})`)));
  app.ids = (w = W) => app.obs(w).map((x) => x.id);
  return app;
}
const has = (app, id, w) => app.ids(w).includes(id);

test("zi-plina: peste 10 ore pe zi; exact 10 nu; suprapunerile se numără o singură dată", () => {
  let app = load();
  app.add(W, 0, 8, 13);
  app.add(W, 0, 13.5, 18.5);
  assert.equal(has(app, "zi-plina"), false, "10 ore exact");
  app = load();
  app.add(W, 0, 8, 13);
  app.add(W, 0, 13.5, 18.75);
  const o = app.obs().find((x) => x.id == "zi-plina");
  assert.equal(o.sev, "atentie");
  assert.equal(o.d, 0);
  assert.equal(o.msg, "Luni: aproximativ 10,5 ore programate.");
  app = load();
  app.add(W, 1, 8, 14);
  app.add(W, 1, 12, 17); // suma 11 ore, reuniunea 9
  assert.equal(has(app, "zi-plina"), false);
});

test("fara-pauza: peste 4 ore; pauzele sub 30 min unesc blocurile, cele de 30 min le despart", () => {
  let app = load();
  app.add(W, 2, 8, 10);
  app.add(W, 2, 10.25, 12); // exact 4 ore cu o pauză de 15 min
  assert.equal(has(app, "fara-pauza"), false);
  app = load();
  app.add(W, 2, 8, 10);
  app.add(W, 2, 10.25, 12.5);
  const o = app.obs().find((x) => x.id == "fara-pauza");
  assert.equal(o.msg, "Miercuri, 08:00–12:30: 4,5 ore fără o pauză mai lungă.");
  assert.equal(o.d, 2);
  app = load();
  app.add(W, 2, 8, 10);
  app.add(W, 2, 10.5, 13); // pauză exact 30 min
  assert.equal(has(app, "fara-pauza"), false);
});

test("odihna-scurta: 22:00 → 08:00 = 10 ore nu; 22:30 → 08:00 = 9,5 ore da; somn-ok altfel", () => {
  let app = load();
  app.add(W, 0, 15.5, 22, { kind: "work", name: "Muncă" });
  app.add(W, 1, 8, 10);
  assert.equal(has(app, "odihna-scurta"), false);
  assert.equal(app.obs().find((x) => x.id == "somn-ok").msg, "După serile lungi ai destul timp de odihnă.");
  app = load();
  app.add(W, 0, 15.5, 22.5, { kind: "work", name: "Muncă" });
  app.add(W, 1, 8, 10);
  const o = app.obs().find((x) => x.id == "odihna-scurta");
  assert.equal(o.msg, "Între luni seara (22:30) și marți (08:00) rămân doar 9,5 ore.");
  assert.equal(o.tip, "Poți pregăti din timp lucrurile pentru dimineață.");
  assert.equal(o.d, 0);
  assert.equal(has(app, "somn-ok"), false);
  // seara se termină înainte de 22:00: nu se verifică, chiar dacă odihna e scurtă
  app = load();
  app.add(W, 3, 15, 21.75);
  app.add(W, 4, 7, 9);
  assert.equal(has(app, "odihna-scurta"), false);
});

test("odihna-scurta: duminică → luni se uită în săptămâna următoare; nu după ultima săptămână", () => {
  let app = load();
  app.add(W, 6, 18, 23);
  app.add(W + 1, 0, 8, 10);
  assert.equal(
    app.obs().find((x) => x.id == "odihna-scurta").msg,
    "Între duminică seara (23:00) și luni (08:00) rămân doar 9 ore.",
  );
  app = load();
  const last = app.get("NW") - 1;
  app.add(last, 6, 18, 23.5);
  assert.equal(has(app, "odihna-scurta", last), false);
});

test("fara-zi-libera: 6 zile la rând da, 5 nu, și peste granița săptămânii", () => {
  let app = load();
  for (let d = 0; d < 5; d++) app.add(W, d, 10, 12);
  assert.equal(has(app, "fara-zi-libera"), false);
  app.add(W, 5, 10, 12);
  const o = app.obs().find((x) => x.id == "fara-zi-libera");
  assert.equal(o.sev, "info");
  assert.equal(o.d, null);
  assert.equal(o.msg, "Ai activități 6 zile la rând.");
  app = load();
  for (const d of [4, 5, 6]) app.add(W, d, 10, 12);
  for (const d of [0, 1, 2]) app.add(W + 1, d, 10, 12);
  assert.equal(app.obs().find((x) => x.id == "fara-zi-libera").msg, "Ai activități 6 zile la rând.");
});

test("termene-aglomerate: 3 termene în 3 zile da, întinse pe 4 zile nu; examenele contează", () => {
  let app = load();
  app.get(`S.dl = [{id:1,name:"A",d:"2026-10-13"},{id:2,name:"B",d:"2026-10-14"},{id:3,name:"C",d:"2026-10-16"}]`);
  assert.equal(has(app, "termene-aglomerate"), false);
  app.add(W, 3, 10, 12, { exam: 1, name: "Examen" }); // joi 15.10
  const o = app.obs().find((x) => x.id == "termene-aglomerate");
  assert.equal(o.sev, "atentie");
  assert.equal(o.msg, "3 termene între 13.10 și 15.10.");
  assert.equal(o.d, 1);
});

test("fara-seara-libera și seara-libera: „după 18:00” înseamnă că ceva se termină după 18:00", () => {
  let app = load();
  for (let d = 0; d < 7; d++) app.add(W, d, 17, 18);
  assert.equal(has(app, "fara-seara-libera"), false);
  assert.equal(app.obs().find((x) => x.id == "seara-libera").msg, "Ai o seară liberă luni — bună pentru odihnă.");
  app = load();
  for (let d = 0; d < 7; d++) app.add(W, d, 17, 18.25);
  assert.equal(app.obs().find((x) => x.id == "fara-seara-libera").msg, "Săptămâna aceasta nu ai nicio seară liberă.");
  assert.equal(has(app, "seara-libera"), false);
});

test("zi-libera: o zi fără nimic; pozitivele au sev „bine”", () => {
  const app = load();
  for (let d = 0; d < 6; d++) app.add(W, d, 10, 12);
  const o = app.obs().find((x) => x.id == "zi-libera");
  assert.equal(o.msg, "Duminică e complet liberă.");
  assert.equal(o.sev, "bine");
});

test("activitățile anulate (xc) și laboratoarele-fantomă (g) nu se numără", () => {
  const app = load();
  app.add(W, 0, 8, 19); // 11 ore → zi-plina
  assert.equal(has(app, "zi-plina"), true);
  app.get(`S.dx[dkey(${W}, 0) + "|O:1"] = { del: 1 }`);
  assert.equal(has(app, "zi-plina"), false);
  assert.equal(app.get(`balReal(${W}, { g: 1, k: "Laborator", d: 0 })`), false);
  assert.equal(app.get(`balReal(${W}, { xc: 1, k: "Personal", d: 0 })`), false);
  assert.equal(app.get(`balReal(${W}, { mv: 1, k: "Personal", d: 0 })`), true);
});

test("balPick: max 3, întâi atenție pe zile, apoi cel mult o pozitivă", () => {
  const app = load();
  const pick = (a) => JSON.parse(JSON.stringify(app.get(`balPick(${JSON.stringify(a)})`))).map((x) => x.id);
  const o = (id, sev, d = null) => ({ id, sev, d });
  assert.deepEqual(pick([o("a", "atentie", 0), o("i", "info"), o("g", "bine"), o("h", "bine")]), ["a", "i", "g"]);
  assert.deepEqual(pick([o("a", "atentie", 0), o("b", "atentie", 1), o("c", "atentie", 2), o("g", "bine")]), [
    "a",
    "b",
    "c",
  ]);
  // balObs ordonează: atenție pe zile, apoi info, apoi bine
  for (let d = 0; d < 7; d++) app.add(W, d, 17, 19);
  app.add(W, 4, 8, 15); // vineri 7 + 2 ore cu pauză de 2h → fără zi-plina; fara-pauza: 8–15
  app.add(W, 1, 8, 16); // marți 8–16 și 17–19 → 8 + 2
  const sev = app.obs().map((x) => x.sev);
  assert.deepEqual(
    sev,
    [...sev].sort((a, b) => ({ atentie: 0, info: 1, bine: 2 })[a] - { atentie: 0, info: 1, bine: 2 }[b]),
  );
  assert.deepEqual(
    app
      .obs()
      .filter((x) => x.sev == "atentie")
      .map((x) => x.d),
    [1, 4],
  );
  assert.equal(app.get("balPick(balObs(" + W + "))").length <= 3, true);
});

test("ascunderea: doar pentru săptămâna respectivă; dezactivat → nimic", () => {
  const app = load();
  app.get(`S.ser.push({ id: 9, par: 0, ex: {}, name: "Muncă", kind: "work", days: [0], s: 8, e: 19, hue: null })`);
  assert.equal(has(app, "zi-plina", W), true);
  app.get(`S.cfg.bal = balCleanCfg({ dis: { [wkey(${W})]: ["zi-plina@0"] } })`);
  assert.equal(has(app, "zi-plina", W), false);
  assert.equal(has(app, "zi-plina", W + 1), true);
  app.get(`S.cfg.bal.on = false`);
  assert.deepEqual(app.obs(W), []);
});

test("pragurile din S.cfg.bal înlocuiesc implicitele", () => {
  const app = load();
  app.add(W, 0, 8, 17); // 9 ore
  assert.equal(has(app, "zi-plina"), false);
  app.get(`S.cfg.bal = balCleanCfg({ th: { day: 8, run: 12 } })`);
  assert.equal(has(app, "zi-plina"), true);
  assert.equal(has(app, "fara-pauza"), false);
});

test("balCleanCfg: tipuri, limite, rotunjire, chei valide, cel mult 20 de săptămâni × 20 de chei", () => {
  const app = load();
  const clean = (d) => JSON.parse(JSON.stringify(app.get(`balCleanCfg(${JSON.stringify(d)})`)));
  assert.deepEqual(clean(null), { on: true, th: {}, dis: {} });
  assert.deepEqual(clean("x"), { on: true, th: {}, dis: {} });
  assert.equal(clean({ on: false }).on, false);
  assert.equal(clean({ on: 0 }).on, true);
  assert.deepEqual(clean({ th: { day: 12.3, run: 0.5, gap: "30", late: 24, rest: 16.01, x: 3, eve: NaN } }).th, {
    day: 12.25,
    late: 24,
  });
  assert.deepEqual(clean({ th: { day: 4, study: 240 } }).th, { day: 4, study: 240 });
  const dis = {};
  for (let i = 0; i < 25; i++) dis["2026-10-" + String(i + 1).padStart(2, "0")] = ["zi-plina@0"];
  dis["2026-10-30"] = [
    "zi-plina@0",
    "zi-plina@0",
    "x",
    "<script>",
    "zi-plina@9",
    5,
    ...Array(30)
      .fill(0)
      .map((_, i) => "fara-pauza@" + (i % 7)),
    ...Array(30)
      .fill(0)
      .map((_, i) => "reg-" + "abcdefghijklmnopqrstuvwxyz"[i % 26]),
  ];
  dis["bad"] = ["zi-plina"];
  dis["2026-10-31"] = "zi-plina";
  const out = clean({ dis }).dis;
  assert.equal(Object.keys(out).length, 20);
  assert.equal(Object.keys(out)[0], "2026-10-07");
  assert.ok(!("bad" in out));
  assert.equal(out["2026-10-30"][0], "zi-plina@0");
  assert.equal(new Set(out["2026-10-30"]).size, out["2026-10-30"].length);
  assert.ok(out["2026-10-30"].length <= 20);
  assert.ok(!out["2026-10-30"].includes("x") && !out["2026-10-30"].includes("zi-plina@9"));
});

test("cleanCfg (cfg.js) trece S.cfg.bal prin balCleanCfg", () => {
  const app = load();
  app.get(`globalThis.nutCleanBody = (d) => d; globalThis.azCleanCfg = (d) => d`);
  const o = JSON.parse(JSON.stringify(app.get(`cleanCfg({ bal: { on: false, th: { day: 99 }, junk: 1 } })`)));
  assert.deepEqual(o.bal, { on: false, th: {}, dis: {} });
});
