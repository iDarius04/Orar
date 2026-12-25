// Tabloul Azi: panourile, widgeturile, locul lor și validarea (dash/model.js), plus combinarea între dispozitive.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const load = (files = FILES, now = "2026-12-07T09:30:00+02:00") =>
  loadScripts(files, { globals: { matchMedia, window: { addEventListener() {} } }, now });
// Obiectele din scripturi au alt prototip decât cele din test.
const js = (x) => JSON.parse(JSON.stringify(x));
const setup = (state = {}, now) => {
  const app = load(FILES, now);
  app.get("(o) => Object.assign(S, o)")(state);
  return { app, get: app.get, S: app.get("S") };
};
const types = (get, b = 1) => js(get("wgList")(b)).map((q) => q.t);
// Celulele libere care au ceva dedesubt = goluri în mijlocul panoului.
function gaps(places, cols) {
  const rows = [];
  places.forEach((p) => {
    for (let y = p.y; y < p.y + p.h; y++)
      for (let x = p.x; x < p.x + p.w; x++) {
        rows[y] = rows[y] || [];
        assert.ok(!rows[y][x] && x < cols, "două widgeturi în același loc sau ieșite din grilă");
        rows[y][x] = 1;
      }
  });
  let n = 0;
  for (let x = 0; x < cols; x++) {
    const last = rows.findLastIndex((r) => r && r[x]);
    for (let y = 0; y < last; y++) if (!(rows[y] || [])[x]) n++;
  }
  return n;
}

test("fiecare fel de widget are numele, grupa, mărimile și opțiunile bune", () => {
  const { get } = setup(),
    WG = get("WG");
  for (const [t, g] of Object.entries(WG)) {
    assert.ok(g.n && g.d && g.i, t);
    assert.ok(Object.hasOwn(get("WG_GR"), g.g), t + ": grupa");
    assert.ok(g.mw >= 2 && g.mw <= g.w && g.w <= 12 && g.mh >= 1 && g.mh <= g.h && g.h <= 10, t + ": mărimea");
    assert.ok(g.p == 1 || g.p == 2, t + ": telefon");
    assert.ok(Array.isArray(g.go) && g.go[0], t + ": ce deschide");
    // Valoarea de la început trece prin aceeași verificare ca una aleasă de tine.
    (g.x || []).forEach((q) => assert.deepEqual(js(get("wgVal")(q, q.d)), js(q.d), t + "." + q.k));
  }
  // Un fel venit din date nu trebuie să se potrivească cu ceva moștenit de orice obiect.
  assert.equal(WG.constructor, undefined);
});

test("tabloul de la început nu are goluri, orice parte ar lipsi din el", () => {
  const { get } = setup(),
    fill = get("wgFill"),
    dense = get("wgLay"),
    all = js(get("WG_DEF")).map(([id, t, w, h]) => ({ id, t, w, h }));
  // Întreg: exact mărimile desenate, dreptunghi plin.
  const full = fill(all, 12);
  assert.deepEqual(
    js(full).map((p) => [p.q.id, p.w, p.h]),
    all.map((q) => [q.id, q.w, q.h]),
  );
  assert.equal(gaps(full, 12), 0);
  all.forEach((q) => assert.deepEqual(js(get("wgFit")(q.t, q.w, q.h)), [q.w, q.h], q.t));
  // Fără oricare două din ele, și pe ecran mediu.
  for (const a of all)
    for (const b of all) {
      const l = all.filter((q) => q != a && q != b),
        p = fill(l, 12),
        name = "fără " + a.t + " și " + b.t;
      assert.equal(p.length, l.length, name);
      assert.equal(gaps(p, 12), 0, name);
      // Pe ecran mare locul e dat de aranjarea densă: trebuie să fie același.
      const d = dense(
        p.map((x) => ({ id: x.q.id, t: x.q.t, w: x.w, h: x.h })),
        12,
      );
      assert.deepEqual(
        d.map((x) => [x.q.id, x.x, x.y]),
        p.map((x) => [x.q.id, x.x, x.y]),
        name,
      );
      assert.equal(gaps(dense(l, 6), 6), 0, name + ", 6 coloane");
    }
});

test("tablourile gata făcute umplu un dreptunghi și respectă mărimile", () => {
  const { get } = setup();
  for (const [k, set] of Object.entries(js(get("WG_SETS")))) {
    const l = set.l.map(([t, w, h], i) => ({ id: i + 1, t, w, h })),
      p = get("wgLay")(l, 12),
      end = Math.max(...p.map((x) => x.y + x.h));
    l.forEach((q) => assert.deepEqual(js(get("wgFit")(q.t, q.w, q.h)), [q.w, q.h], k + ": " + q.t));
    assert.equal(gaps(p, 12), 0, k);
    assert.equal(
      p.reduce((s, x) => s + x.w * x.h, 0),
      12 * end,
      k + ": marginea de jos",
    );
    assert.equal(gaps(get("wgLay")(l, 6), 6), 0, k + ", 6 coloane");
    assert.equal(new Set(l.map((q) => q.t)).size, l.length, k + ": un fel apare o singură dată");
  }
});

test("pe 12 coloane rămân mărimile tale; un widget mic urcă în locul liber", () => {
  const { get } = setup(),
    q = (id, w, h) => ({ id, t: "nota", w, h }),
    at = (l) => js(get("wgLay")(l, 12)).map((p) => [p.q.id, p.x, p.y, p.w, p.h]);
  assert.deepEqual(at([q(1, 8, 2), q(2, 6, 2), q(3, 4, 1)]), [
    [1, 0, 0, 8, 2],
    [2, 0, 2, 6, 2],
    [3, 8, 0, 4, 1],
  ]);
});

test("pe telefon jumătățile stau câte două, iar cea rămasă singură ia toată lățimea", () => {
  const { get } = setup(),
    at = (l) => js(get("wgLay")(l, 2)).map((p) => [p.q.t, p.x, p.y, p.w]);
  assert.deepEqual(
    at([
      { t: "bani", w: 3, h: 2 },
      { t: "zi", w: 6, h: 5 },
      { t: "munca", w: 3, h: 2 },
      { t: "exam", w: 3, h: 2 },
    ]),
    [
      ["bani", 0, 0, 1],
      ["zi", 0, 1, 2],
      ["munca", 1, 0, 1],
      ["exam", 0, 2, 2],
    ],
  );
  // Alegerea ta bate felul: zi pe jumătate, bani pe toată lățimea.
  assert.deepEqual(
    at([
      { t: "zi", w: 6, h: 5, p: 1 },
      { t: "bani", w: 3, h: 2, p: 2 },
      { t: "exam", w: 3, h: 2 },
    ]),
    [
      ["zi", 0, 0, 1],
      ["bani", 0, 1, 2],
      ["exam", 1, 0, 1],
    ],
  );
});

test("citirea nu scrie nimic în stare; tabloul de la început urmează ce folosești", () => {
  const { get, S } = setup();
  assert.equal(types(get).length, 14);
  assert.ok(!types(get).includes("obic"));
  assert.deepEqual(js(get("bdList")()), [{ id: 1, n: "Azi", o: 0 }]);
  S.zi = { d: {}, hab: [{ id: 5, n: "Citit" }] };
  assert.ok(types(get).includes("obic"));
  assert.equal(S.ui, undefined);
});

test("părțile ascunse din Setări în varianta veche lipsesc din tabloul de la început", () => {
  const { get } = setup({ cfg: { azi: { hide: ["money", "exam"] } } }),
    t = types(get);
  ["bani", "chelt", "exam"].forEach((x) => assert.ok(!t.includes(x), x));
  ["zi", "teme", "maine", "echil"].forEach((x) => assert.ok(t.includes(x), x));
  assert.equal(gaps(get("wgLay")(get("wgList")(1), 12), 12), 0);
});

test("adaugă, mută, schimbă mărimea, scoate: prima schimbare copiază tabloul, cu aceleași id-uri", () => {
  const { get, S } = setup();
  assert.equal(get("wgMove")(3, 0), undefined);
  assert.deepEqual(types(get).slice(0, 3), ["munca", "scrie", "acum"]);
  assert.deepEqual(
    js(S.ui.wg)
      .map((q) => q.id)
      .sort((a, b) => a - b),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  );
  // O mutare schimbă doar widgetul mutat: restul rămâne cum e pe celelalte dispozitive.
  assert.deepEqual(
    js(S.ui.wg)
      .filter((q) => q.o != q.id - 1)
      .map((q) => q.id),
    [3],
  );
  get("wgMove")(3, 99);
  assert.equal(types(get).at(-1), "munca");
  const a = get("wgAdd")("ceas", 1, 1);
  assert.deepEqual(types(get).slice(0, 2), ["scrie", "ceas"]);
  assert.deepEqual([a.w, a.h, a.b], [2, 2, 1]);
  get("wgSize")(a.id, 40, 0);
  assert.deepEqual([js(get("wgGet")(a.id)).w, js(get("wgGet")(a.id)).h], [12, 2]);
  get("wgDel")(a.id);
  assert.ok(!types(get).includes("ceas"));
});

test("oricâte mutări în același loc, ordinea rămâne cea aleasă", () => {
  const { get } = setup(),
    ids = () => js(get("wgList")(1)).map((q) => q.id);
  let want = ids();
  for (let i = 0; i < 60; i++) {
    const id = want[(i * 5 + 3) % want.length],
      at = i % 3 ? 1 : (i * 7) % want.length;
    want = want.filter((x) => x != id);
    want.splice(at, 0, id);
    get("wgMove")(id, at);
    assert.deepEqual(ids(), want, "pasul " + i);
  }
  // Două widgeturi adăugate pe dispozitive diferite pot avea aceeași ordine; o mutare între ele tot merge.
  const l = get("wgList")(1);
  l[4].o = l[3].o;
  want = ids().filter((x) => x != want[0]);
  want.splice(4, 0, ids()[0]);
  get("wgMove")(ids()[0], 4);
  assert.deepEqual(ids(), want);
});

test("ce n-are efect nu atinge starea", () => {
  const { get, S } = setup();
  assert.equal(get("wgMove")(1, 0), false);
  assert.equal(get("wgMove")(999, 0), false);
  assert.equal(get("wgMove")(1, 0, 77), false);
  assert.equal(get("wgSize")(1, 12, 1), false);
  assert.equal(get("wgSet")(1, { n: "", c: null, p: null }), false);
  assert.equal(get("wgSet")(9, { x: { per: "l" } }), false);
  assert.equal(get("wgDel")(999), false);
  assert.equal(get("wgAdd")("nuexista", 1), null);
  assert.equal(get("wgAdd")("ceas", 5), null);
  assert.equal(get("wgCopy")(1), null);
  assert.equal(get("bdDel")(1), false);
  assert.equal(get("bdName")(1, "  "), false);
  assert.equal(get("bdName")(1, "Azi"), false);
  assert.equal(get("bdMove")(1, 1), false);
  assert.equal(get("bdFill")(1, null), false);
  assert.equal(get("bdFill")(1, "nuexista"), false);
  assert.equal(S.ui, undefined);
});

test("titlul, culoarea și opțiunile: ce e greșit sau ca la început nu rămâne în date", () => {
  const { get } = setup(),
    set = get("wgSet"),
    w = (id) => js(get("wgGet")(id));
  set(9, { n: "  Pe ce s-au dus banii  ", c: 200.4, p: 1, x: { per: "14" } });
  assert.deepEqual(w(9), {
    id: 9,
    b: 1,
    t: "chelt",
    w: 5,
    h: 3,
    o: 8,
    n: "Pe ce s-au dus banii",
    c: 200,
    p: 1,
    x: { per: "14" },
  });
  set(9, { c: 900 });
  assert.equal("c" in w(9), false);
  set(9, { p: 7 });
  assert.equal("p" in w(9), false);
  set(9, { n: "   " });
  assert.equal("n" in w(9), false);
  set(9, { x: { per: "l" } });
  assert.equal("x" in w(9), false);
  assert.deepEqual(js(get("wgOpts")(w(9))), { per: "l", f: "b" });
});

test("opțiunile cu valori greșite cad pe cea de la început", () => {
  const { get } = setup(),
    o = (t, x) => js(get("wgOpts")({ t, x }));
  assert.deepEqual(o("chelt", { per: "zz", f: 1 }), { per: "l", f: "b" });
  assert.deepEqual(o("sapt", { wk: 1 }), { wk: "1" });
  assert.deepEqual(o("munca", { tg: "abc" }).tg, 0);
  assert.deepEqual(o("munca", { tg: 9999 }).tg, 0);
  assert.deepEqual(o("munca", { tg: "120" }).tg, 120);
  assert.deepEqual(o("zi", { fas: 0, tr: "da" }), { fas: 0, tr: 1 });
  assert.equal(o("pana", { dt: "2026-02-31" }).dt, "");
  assert.equal(o("pana", { dt: "2026-13-01" }).dt, "");
  assert.equal(o("pana", { dt: "2027-02-22" }).dt, "2027-02-22");
  assert.equal(o("pana", { nm: "x".repeat(99) }).nm.length, 40);
  assert.deepEqual(o("scurt", { l: ["bani", "nu", "bani", "orar"] }).l, ["bani", "orar"]);
  assert.deepEqual(o("scurt", { l: "bani" }).l, ["quick", "tura", "chelt", "teme"]);
  assert.deepEqual(o("scurt", { l: [] }).l, []);
  assert.deepEqual(o("felnou", { a: 1 }), {});
});

test("copia unui widget stă lângă el și are opțiunile lui", () => {
  const { get } = setup();
  const a = get("wgAdd")("nota", 1, 0, { txt: "Cod: 12" });
  get("wgSet")(a.id, { n: "Ușa", c: 74 });
  const b = get("wgCopy")(a.id);
  assert.deepEqual(types(get).slice(0, 3), ["nota", "nota", "scrie"]);
  assert.deepEqual([b.n, b.c, js(b.x)], ["Ușa", 74, { txt: "Cod: 12" }]);
  get("wgSet")(b.id, { x: { txt: "altceva" } });
  assert.equal(js(get("wgOpts")(get("wgGet")(a.id))).txt, "Cod: 12");
});

test("panourile: adăugat, redenumit, mutat, golit, șters", () => {
  const { get } = setup();
  const b = get("bdAdd")("  Studiu pentru sesiunea din iarnă ");
  assert.equal(b.n, "Studiu pentru sesiunea d");
  get("bdName")(b.id, "Studiu");
  assert.deepEqual(types(get, b.id), []);
  get("wgMove")(6, 0, b.id);
  assert.deepEqual(types(get, b.id), ["zi"]);
  assert.ok(!types(get).includes("zi"));
  get("bdMove")(b.id, -1);
  assert.deepEqual(
    js(get("bdList")()).map((q) => [q.n, q.o]),
    [
      ["Studiu", 0],
      ["Azi", 1],
    ],
  );
  get("bdDel")(b.id);
  assert.deepEqual(
    js(get("bdList")()).map((q) => q.n),
    ["Azi"],
  );
  assert.equal(get("wgAll")().filter((q) => q.t == "zi").length, 0);
  assert.equal(get("bdDel")(1), false);
});

test("tablouri gata făcute și întoarcerea la cel de la început", () => {
  const { get, S } = setup();
  get("bdFill")(1, "mic");
  assert.deepEqual(types(get), ["acum", "zi", "teme", "maine"]);
  // Cu un singur panou, „ca la început” înseamnă că nu mai e nimic ales de tine.
  get("bdFill")(1, null);
  assert.deepEqual(js(S.ui), {});
  assert.equal(types(get).length, 14);
  // Pe al doilea panou, copia tabloului de la început are id-uri noi, chiar dacă cele vechi sunt libere.
  const b = get("bdAdd")("Doi");
  get("wgDel")(5);
  get("bdFill")(b.id, null);
  assert.equal(types(get, b.id).length, 14);
  assert.ok(get("wgList")(b.id).every((q) => q.id > 1000));
  const ids = js(get("wgAll")()).map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
  // Pe primul, id-urile rămân cele știute de orice dispozitiv.
  get("bdFill")(1, null);
  assert.deepEqual(
    js(get("wgList")(1)).map((q) => q.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  );
  assert.equal(types(get, b.id).length, 14);
});

test("fără goluri: mărimile se potrivesc singure, iar a doua oară nu mai e nimic de făcut", () => {
  const { get } = setup();
  get("wgSize")(6, 5, 4);
  get("wgSize")(9, 7, 2);
  get("wgDel")(3);
  assert.ok(gaps(get("wgLay")(get("wgList")(1), 12), 12) > 0);
  get("wgTidy")(1);
  assert.equal(gaps(get("wgLay")(get("wgList")(1), 12), 12), 0);
  assert.equal(get("wgTidy")(1), false);
});

test("limitele: cel mult 120 de widgeturi și 12 panouri", () => {
  const { get } = setup();
  while (get("wgAdd")("nota", 1));
  assert.equal(get("wgAll")().length, 120);
  assert.equal(get("wgCopy")(get("wgAll")().at(-1).id), null);
  while (get("bdAdd")("P"));
  assert.equal(get("bdList")().length, 12);
  const b = get("bdList")().at(-1).id;
  // Tabloul nu se pune pe jumătate: ori încape tot, ori nimic.
  assert.equal(get("bdFill")(b, "student"), false);
  assert.deepEqual(types(get, b), []);
  // Pe panoul plin încape, fiindcă înlocuiește ce era.
  assert.equal(get("bdFill")(1, "student"), undefined);
  assert.equal(types(get).length, 10);
});

test("validarea: stabilă la a doua trecere, păstrează widgeturile necunoscute, scoate ce e stricat", () => {
  const { get } = setup(),
    clean = get("cleanUi"),
    dirty = {
      bd: [{ id: 1, n: "x".repeat(23) + " y", o: 0 }, { id: 1, n: "dublu" }, null, { id: 7, n: "", o: -3 }, { n: 5 }],
      wg: [
        {
          id: 1,
          b: 1,
          t: "zi",
          w: 1,
          h: 99,
          o: 3,
          n: "y".repeat(39) + "  z",
          c: "40",
          p: "2",
          x: { fas: 0, "rău!": 1 },
        },
        { id: 1, b: 1, t: "acum" },
        { id: 2, b: 1, t: "viitor", w: 5, h: 2, o: 1, x: { m: "a", l: ["b", 7], z: { a: 1 } } },
        { id: 3, b: 99, t: "zi" },
        { id: 4, b: 7, t: "Rău" },
        { id: 5, b: 7, t: "constructor", w: 3, h: 3 },
        "text",
        { t: "ceas", b: 7 },
      ],
      nav: { o: ["m", "zz", "m"], h: ["a", "g"], st: "q" },
      look: { ac: 160, bg: "grila" },
    },
    a = js(clean(dirty)),
    b = js(clean(a));
  assert.deepEqual(b, a);
  assert.deepEqual(
    a.bd.map((q) => [q.id, q.n]),
    [
      [1, "x".repeat(23)],
      [7, "Panou"],
      [1e15 + 10004, "5"],
    ],
  );
  assert.deepEqual(a.wg[0], {
    id: 1,
    b: 1,
    t: "zi",
    w: 3,
    h: 5,
    o: 3,
    n: "y".repeat(39),
    c: 40,
    p: 2,
    x: { fas: 0 },
  });
  assert.deepEqual(a.wg[1], { id: 2, b: 1, t: "viitor", w: 5, h: 2, o: 1, x: { m: "a", l: ["b"] } });
  assert.deepEqual(
    a.wg.map((q) => q.t),
    ["zi", "viitor", "constructor", "ceas"],
  );
  assert.deepEqual([a.nav, a.look], [{ o: ["m"], h: ["g"] }, { bg: "grila" }]);
  // Starea făcută din interfață trece neschimbată prin validare.
  get("wgAdd")("scurt", 1, 0, { l: ["bani"] });
  get("wgSet")(4, { n: "Bani & „restul”", c: 0, p: 3 });
  get("bdAdd")("Doi");
  const s = js(get("S").ui);
  assert.deepEqual(js(clean(s)), s);
  assert.deepEqual(js(get("clean")(js(get("pack")())).ui), s);
});

test("două dispozitive care își aranjează tabloul pentru prima oară se combină fără dubluri", () => {
  const phone = setup(),
    // Alt ceas: widgeturile noi primesc id-uri după ora la care sunt adăugate.
    laptop = setup({}, "2026-12-07T09:31:00+02:00"),
    m3 = phone.get("m3");
  phone.get("wgMove")(7, 0);
  phone.get("wgAdd")("apa", 1);
  laptop.get("wgSet")(9, { x: { per: "14" } });
  laptop.get("wgAdd")("ceas", 1);
  const ui = js(m3(undefined, js(phone.S.ui), js(laptop.S.ui))),
    ids = ui.wg.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ui.wg.length, 14 + 1 + 1);
  assert.equal(ui.bd.length, 1);
  assert.deepEqual(ui.wg.find((q) => q.id == 9).x, { per: "14" });
  phone.S.ui = ui;
  assert.equal(types(phone.get)[0], "teme");
  // Apoi, cu o stare comună, ștergerea de pe unul și mutarea de pe celălalt se păstrează amândouă.
  const base = js(ui);
  laptop.S.ui = js(ui);
  phone.get("wgDel")(1);
  laptop.get("wgMove")(12, 0);
  const next = js(m3(base, js(phone.S.ui), js(laptop.S.ui)));
  assert.ok(!next.wg.some((q) => q.id == 1));
  assert.equal(next.wg.length, base.wg.length - 1);
  laptop.S.ui = next;
  assert.equal(types(laptop.get)[0], "prez");
});

test("anularea primei schimbări te întoarce la tabloul de la început", () => {
  const app = load([...FILES, "src/js/core/ui.js"]),
    get = app.get;
  get("(() => { globalThis.render = () => {}; })()");
  assert.equal(get("S").ui, undefined);
  get(`act("", () => wgMove(3, 0))`);
  assert.equal(types(get)[0], "munca");
  const after = js(get("S").ui);
  get("(after) => actUndo({}, { ui: after })")(after);
  assert.equal(get("S").ui, undefined);
  assert.equal(types(get)[0], "scrie");
  // La fel când existau deja alte alegeri în S.ui (aspectul).
  get(`S.ui = { look: { bg: "grila" } }`);
  const before = js(get("pack")());
  get(`act("", () => wgDel(1))`);
  get("(b, a) => actUndo(b, a)")(before, js(get("pack")()));
  assert.deepEqual(js(get("S").ui), { look: { bg: "grila" } });
});

test("dacă varianta veche a aplicației a scris ultima, tabloul tău e pus la loc", () => {
  const app = load([...FILES, "src/js/sync/auth.js"]),
    ui = { bd: [{ id: 1, n: "Azi", o: 0 }], wg: [{ id: 6, b: 1, t: "zi", w: 6, h: 5, o: 0 }] };
  const old = js(app.get("fromOld")({ v: 6, ser: [], one: [], dx: {} }, { v: 6, ui, dx: {} }));
  assert.deepEqual(old.ui, ui);
  // Cine nu și-a aranjat niciodată tabloul nu primește nimic în plus.
  assert.equal(app.get("fromOld")({ v: 6 }, { v: 6 }), null);
});
