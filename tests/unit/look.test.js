// Aspectul (src/js/core/look.js): validarea, valorile de la început, drumul prin clean() și m3(), numele nuanțelor.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const app = loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T07:30:00Z" });
const look = (d) => plain(app.get("cleanLook")(d));
const full = (d) => plain(app.get("lkFull")(d));
const DEF = plain(app.get("LK_DEF"));
const CAT = { work: 80, study: 224, gym: 4, own: 286, task: 42 };

test("ce nu e un aspect devine cel de la început", () => {
  for (const d of [undefined, null, 0, 5, "text", true, [], [228], {}, { k: null }, { k: [1, 2] }, { k: "x" }])
    assert.deepEqual(look(d), {}, JSON.stringify(d));
});

test("valorile greșite cad, cele bune rămân", () => {
  for (const ac of [361, -2, NaN, Infinity, "", " ", "roșu", true, false, null, [228], { a: 1 }])
    assert.deepEqual(look({ ac }), {}, "ac " + String(ac));
  assert.deepEqual(look({ ac: "228" }), { ac: 228 });
  assert.deepEqual(look({ ac: 228.4 }), { ac: 228 });
  assert.deepEqual(look({ ac: 0 }), { ac: 0 });
  assert.deepEqual(look({ ac: -0.3 }), { ac: 0 });
  assert.deepEqual(look({ ac: -1 }), { ac: -1 });
  for (const v of ["toString", "constructor", "Grilă", "grila ", ["grila"], 1, null, "<b>"])
    assert.deepEqual(look({ bg: v, cd: v }), {}, "bg, cd " + String(v));
  assert.deepEqual(look({ bg: "grila", cd: "contur" }), { bg: "grila", cd: "contur" });
  for (const v of [3, -1, "x", null, "", [0]]) assert.deepEqual(look({ rd: v, dn: v, gl: v }), {}, String(v));
  assert.deepEqual(look({ rd: 0, dn: "2", gl: 0 }), { rd: 0, dn: 2, gl: 0 });
  assert.deepEqual(look({ k: { work: 400, study: "x", gym: 30, task: null, altceva: 5 }, altceva: 1 }), {
    k: { gym: 30 },
  });
});

test("valorile de la început nu se scriu în date", () => {
  assert.deepEqual(look({ ...DEF, k: CAT }), {});
  assert.deepEqual(look({ ...DEF, ac: 302, k: { ...CAT, own: 100 } }), { ac: 302, k: { own: 100 } });
});

test("validarea de două ori dă același rezultat", () => {
  for (const d of [
    { ac: 12.7, bg: "simplu", rd: "0", dn: 2, k: { work: 12.5, gym: "300" } },
    { ac: -0.4, gl: "0", k: { task: 360 } },
    { ac: 160, cd: "sticla" },
  ]) {
    const once = look(d);
    assert.deepEqual(look(once), once);
    assert.deepEqual(look(full(d)), once, "completat și curățat din nou");
  }
});

test("lkFull completează tot ce lipsește", () => {
  assert.deepEqual(full(undefined), { ...DEF, k: CAT });
  assert.deepEqual(full({ ac: 28, rd: 9, k: { gym: 120, own: -5 } }), { ...DEF, ac: 28, k: { ...CAT, gym: 120 } });
  // Un obiect nou de fiecare dată: cine îl schimbă nu atinge valorile de la început.
  app.get("lkFull")({}).k.work = 1;
  assert.deepEqual(full({}).k, CAT);
});

test("S.ui.look trece prin clean() și rămâne la fel", () => {
  const clean = (d) => plain(app.get("clean")(d));
  const ui = { look: { ac: 228, bg: "grila", k: { work: 50 } } };
  assert.deepEqual(clean({ v: 6, ui }).ui, ui);
  assert.deepEqual(clean(clean({ v: 6, ui })).ui, ui);
  assert.deepEqual(clean({ v: 6, ui: { look: { ac: 999, bg: "x" } } }).ui, {});
  // Aspectul singur nu aduce și widgeturile: tabloul rămâne cel de la început.
  assert.equal("wg" in clean({ v: 6, ui }).ui, false);
});

test("alegerile de pe două dispozitive se combină, iar „înapoi la început” nu se întoarce", () => {
  const m3 = (b, l, r) => plain(app.get("m3")(b, l, r));
  const st = (l) => ({ ui: { look: l } });
  assert.deepEqual(m3(st({}), st({ ac: 228 }), st({ bg: "grila", k: { work: 50 } })), {
    ui: { look: { ac: 228, bg: "grila", k: { work: 50 } } },
  });
  assert.deepEqual(m3(st({ k: { gym: 100 } }), st({ k: { gym: 100, own: 200 } }), st({ k: { gym: 120 } })), {
    ui: { look: { k: { gym: 120, own: 200 } } },
  });
  // Aceeași alegere schimbată în ambele locuri: rămâne cea de aici.
  assert.deepEqual(m3(st({ ac: 28 }), st({ ac: 74 }), st({ ac: 302 })), st({ ac: 74 }));
  assert.deepEqual(m3(st({ ac: 28, rd: 0 }), { ui: {} }, st({ ac: 28, rd: 0 })), { ui: {} });
});

test("aspectele gata făcute sunt bune de pus în date și nu seamănă între ele", () => {
  const sets = plain(app.get("LK_SETS"));
  assert.ok(sets.length >= 5);
  for (const [n, d] of sets) {
    assert.deepEqual(Object.keys(d).sort(), ["ac", "bg", "cd", "rd"], n);
    for (const k in d) assert.equal(full(d)[k], d[k], n + ", " + k);
    // Departe de roșu (examene, ștergere).
    if (d.ac >= 0) assert.ok(app.get("lkGap")(d.ac, 22) > 30, n);
  }
  assert.equal(new Set(sets.map((q) => q[1].ac)).size, sets.length);
  assert.equal(new Set(sets.map((q) => [q[1].bg, q[1].cd, q[1].rd].join())).size, sets.length);
  assert.deepEqual(look(sets[0][1]), {}, "primul e aspectul de la început");
});

test("numele nuanței și categoriile prea apropiate", () => {
  const name = app.get("lkName");
  for (const [h, n] of plain(app.get("LK_AC"))) assert.equal(name(h), n);
  assert.equal(name(359), "Zmeuriu");
  assert.equal(name(235), "Albastru");
  assert.equal(name(100), "Galben");
  const twins = (k) => plain(app.get("lkTwins")({ ...CAT, ...k }));
  assert.deepEqual(twins({}), []);
  assert.deepEqual(twins({ work: 50 }), [["Ture", "Termene"]]);
  // Pe cerc, 355 și 4 sunt vecine.
  assert.deepEqual(twins({ own: 355 }), [["Sală", "Personal"]]);
});
