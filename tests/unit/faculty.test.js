// Facultate (src/js/faculty): semestrul II, prezențe, note, clădiri și citirea orarului lipit.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = (now = "2026-12-07T09:30:00+02:00") => loadScripts(FILES, { globals: { matchMedia }, now });

test("semestrul II: săptămânile se numără de la 1, iar paritatea începe cu impara sau cu ce alegi", () => {
  const app = load();
  assert.equal(app.get("wkey(SEM2W)"), "2027-02-22");
  assert.equal(app.get("TW[SEM2W]"), 1);
  assert.equal(app.get("Math.max(...TW.slice(SEM2W))"), 14);
  assert.equal(app.get("wlab(SEM2W)"), "săptămâna 1, impară");
  assert.equal(app.get("wlab(SEM2W + 1)"), "săptămâna 2, pară");
  // 03–09.05 e vacanță; săptămâna 11 începe pe 10.05.
  assert.equal(app.get("wlab(SEM2W + 10)"), "vacanță de Paște");
  assert.equal(app.get("wlab(SEM2W + 11)"), "săptămâna 11, impară");
  app.get("S.fac = { p2: 2 }");
  assert.equal(app.get("par(SEM2W)"), 2);
  assert.equal(app.get("par(0)"), 1, "semestrul I nu se schimbă");
});

test("orele semestrului I nu apar în al doilea, iar cele lipite apar doar acolo, după semigrupă și paritate", () => {
  const app = load();
  app.get(`S.fac = cleanFac({ sg: 2, s2: [
    { id: 1, name: "Metaeuristici", k: "Curs", d: 0, s: 8, e: 10, r: "2/I" },
    { id: 2, name: "Metaeuristici", k: "Laborator", d: 1, s: 8, e: 10, r: "L320", g: "1", par: 1 },
    { id: 3, name: "Metaeuristici", k: "Laborator", d: 2, s: 8, e: 10, r: "L321", g: "2", par: 2 },
  ] })`);
  const cls = (w) =>
    plain(app.get(`items(${w})`))
      .filter((x) => x.k != "Personal")
      .map((x) => [x.key, !!x.g]);
  assert.ok(cls(0).every(([k]) => !/^U:/.test(k)));
  assert.deepEqual(cls(21), [
    ["U:1", false],
    ["U:2", true],
  ]);
  assert.deepEqual(cls(22), [
    ["U:1", false],
    ["U:3", false],
  ]);
  // Altă semigrupă doar pentru laboratorul acesta.
  app.get(`S.fac.pick["Metaeuristici|Laborator"] = "1"`);
  assert.deepEqual(cls(21)[1], ["U:2", false]);
});

test("câte absențe permite regula: 75% la seminar, 90% la laborator, cursurile fără limită", () => {
  const app = load();
  const f = (t, n) => app.get(`fcAllow("${t}", ${n})`);
  assert.deepEqual([f("Seminar", 14), f("Seminar", 7)], [3, 1]);
  assert.deepEqual([f("Laborator", 14), f("Laborator", 7)], [1, 0]);
  assert.equal(f("Curs", 14), null);
});

test("fcStand: numără întâlnirile din orar, zilele libere sunt prezențe, anulările nu contează", () => {
  const app = load();
  const st = (id) => plain(app.get("fcStand(1)")).find((q) => q.id == id);
  // TAP: seminar în fiecare luni; 30.11 e zi liberă, dar contează ca prezent.
  const s = st("TAP|Seminar");
  assert.equal(s.n, 14);
  assert.equal(s.allow, 3);
  assert.deepEqual(
    s.sq.filter((m) => m.free).map((m) => m.d),
    ["2026-11-30"],
  );
  const lab = st("SD|Laborator");
  assert.equal(lab.n, 7);
  assert.equal(lab.allow, 0);
  app.get(`S.dx["2026-10-05|F:TAP:Seminar:0:14"] = { del: 1 }`);
  assert.equal(st("TAP|Seminar").n, 13);
});

test("absențele: marcate pe zile, recuperate și cele fără dată", () => {
  const app = load();
  const st = () => plain(app.get("fcStand(1)")).find((q) => q.id == "STAT|Seminar");
  app.get(`globalThis.lm = fcStand(1).find((q) => q.id == "STAT|Seminar").sq`);
  assert.equal(st().allow, 1);
  app.get("fcMark(lm[0], 1)");
  assert.deepEqual([st().abs, st().left], [1, 0]);
  app.get("fcMark(lm[1], 1)");
  assert.equal(st().left, -1);
  assert.equal(app.get(`fcLeft(fcStand(1).find((q) => q.id == "STAT|Seminar"))`), "peste limită cu 1");
  app.get("fcMark(lm[1], 2)");
  assert.deepEqual([st().abs, st().rec, st().left], [1, 1, 0]);
  app.get("fcMark(lm[0], 0)");
  assert.equal(app.get("S.fac.abs.length"), 1);
  // Două absențe din care una recuperată, fără să știi datele.
  app.get(`FA().ini["STAT|Seminar"] = { a: 2, r: 1 }`);
  assert.deepEqual([st().abs, st().rec], [1, 2]);
  // Limita proprie, din fișa disciplinei.
  app.get(`FA().lim["STAT|Seminar"] = 4`);
  assert.equal(st().left, 3);
});

test("o oră mutată își păstrează marcajul și se numără o singură dată", () => {
  const app = load();
  app.get(`S.dx["2026-10-05|F:TAP:Seminar:0:14"] = { d: "2026-10-07", s: 18, e: 20 }`);
  const s = plain(app.get("fcStand(1)")).find((q) => q.id == "TAP|Seminar");
  assert.equal(s.n, 14);
  assert.equal(s.sq[1].d, "2026-10-07");
  assert.equal(s.sq[1].k, "2026-10-05|F:TAP:Seminar:0:14");
});

test("clădirile după sală", () => {
  const app = load();
  const b = (r) => (app.get(`fcBld(${JSON.stringify(r)})`) || {}).name || null;
  assert.equal(b("6/II"), "Clădirea Centrală");
  assert.equal(b("MOS-S16"), "Clădirea Centrală");
  assert.equal(b("DC404"), "Cantemir");
  assert.equal(b("C310"), "FSEGA");
  assert.equal(b("L001"), "FSEGA");
  assert.equal(b("A312"), "Avram Iancu");
  assert.equal(b("lambda"), "Mathematica");
  assert.equal(b(""), null);
  assert.equal(b("Sala mare"), null);
});

test("media: ponderată cu credite, fără modulul pedagogic și fără materiile fără notă", () => {
  const app = load();
  app.get(`S.fac = cleanFac({ gr: { SD: { g: 8 }, ENG: { g: 10 }, PED: { g: 5 }, TAP: {} } })`);
  const a = plain(app.get(`fcAvg(["SD", "ENG", "PED", "TAP"].map(fcGr))`));
  assert.equal(a.cr, 8);
  assert.equal(a.avg, (8 * 5 + 10 * 3) / 8);
  assert.equal(app.get("fcAvg([])"), null);
});

test("nota necesară la ce a rămas, din componente", () => {
  const app = load();
  const need = (c, t) => plain(app.get(`fcNeed(${JSON.stringify(c)}, ${t})`));
  const c = [
    { n: "Laborator", p: 30, v: 9 },
    { n: "Examen", p: 70, v: null },
  ];
  assert.equal(need(c, 5).need, 3.29);
  assert.equal(need(c, 9).need, 9);
  assert.equal(need([{ n: "Examen", p: 100, v: 7 }], 5).need, null);
});

const TABLE = [
  "Ziua\tOrele\tFrecventa\tSala\tFormatia\tTipul\tDisciplina\tCadrul didactic",
  "Luni\t8-10\t\t2/I\tIA2\tCurs\tMetaeuristici\tConf. POP Ana",
  "Marti\t10-12\tsapt. 1\tL320\t1022/1\tLaborator\tMetaeuristici\tDrd. IONESCU Dan",
  "Miercuri\t10-12\tsapt. 2\tL321\t1022/2\tLaborator\tMetaeuristici\tDrd. IONESCU Dan",
  "Vineri\t14-16\t \tC335\t1022\tSeminar\tAnaliza numerica\tLect. RUS Maria",
].join("\n");

test("orarul lipit din tabelul facultății: zi, ore, paritate, sală, semigrupă, tip, materie, profesor", () => {
  const app = load();
  const r = plain(app.get("fiParse")(TABLE));
  assert.equal(r.bad, 0);
  assert.equal(r.rows.length, 4);
  const [a, b, , d] = r.rows;
  assert.deepEqual(
    [a.name, a.k, a.d, a.s, a.e, a.par, a.r, a.g, a.t],
    ["Metaeuristici", "Curs", 0, 8, 10, 0, "2/I", "", "Conf. POP Ana"],
  );
  assert.deepEqual([b.k, b.d, b.par, b.r, b.g], ["Laborator", 1, 1, "L320", "1"]);
  assert.equal(d.name, "Analiză numerică", "numele primește diacriticele din planul de învățământ");
});

test("orarul lipit: o celulă pe rând, bare verticale, spații; restul textului e ignorat", () => {
  const app = load();
  const p = app.get("fiParse");
  const cells = TABLE.split("\n")
    .slice(1)
    .map((l) =>
      l
        .split("\t")
        .filter((x) => x.trim())
        .join("\n"),
    )
    .join("\n");
  assert.equal(plain(p("Orar an 2\n\n" + cells)).rows.length, 4);
  assert.equal(plain(p(TABLE.replace(/\t/g, " | "))).rows.length, 4);
  const sp = plain(p("Luni 8-10 2/I IA2 Curs Metaeuristici Conf. POP Ana")).rows[0];
  assert.deepEqual([sp.name, sp.t, sp.r], ["Metaeuristici", "Conf. POP Ana", "2/I"]);
  assert.deepEqual(plain(p("nimic util aici")), { rows: [], bad: 0 });
});

test("lipirea din nou păstrează id-urile, deci și absențele", () => {
  const app = load();
  const ids = () => plain(app.get("fiParse")(TABLE)).rows.map((q) => q.id);
  assert.deepEqual(ids(), ids());
  assert.equal(new Set(ids()).size, 4);
  assert.ok(ids().every((x) => Number.isSafeInteger(x) && x < 9e15));
  app.get("fiSave")(app.get("fiParse")(TABLE).rows);
  assert.equal(app.get("S.fac.s2.length"), 4);
  assert.equal(app.get("fcCode(ttItem(S.fac.s2[3]))"), "AN");
  // Orele altor grupe vin nebifate.
  const other = plain(app.get("fiParse")(TABLE.replace("1022/1", "1021/1"))).rows;
  assert.deepEqual(
    other.map((q) => q.on),
    [true, false, true, true],
  );
});

test("cleanFac respinge ce nu e valid și e idempotent", () => {
  const app = load();
  const c = (d) => plain(app.get("cleanFac")(d));
  const o = c({
    sg: 9,
    abs: [
      { id: 1, k: "2026-10-05|F:TAP:Seminar:0:14", c: "TAP", t: "Seminar", st: 1 },
      { id: 2, k: "2026-10-05|F:TAP:Seminar:0:14", c: "TAP", t: "Seminar", st: 1 },
      { id: 3, k: "ieri", c: "TAP", t: "Seminar", st: 1 },
      { id: 4, k: "2026-10-12|F:TAP:Seminar:0:14", c: "<b>", t: "Seminar", st: 1 },
      null,
    ],
    ini: { "TAP|Seminar": { a: 2, r: 5 }, x: { a: 1 } },
    lim: { "TAP|Seminar": 4, "TAP|Altceva": 2 },
    gr: { SD: { g: 11, cr: 5 }, "<x>": { g: 5 }, TAP: { g: 9.5, comp: [{ n: "<i>Lab</i>", p: 30, v: "9" }] } },
    note: { "2026-10-05|F:TAP:Seminar:0:14": "  quiz <din> cursul 1 ", rău: "x" },
    s2: [
      { name: "X", d: 9, s: 8, e: 10 },
      { name: "<b>Y</b>", d: 1, s: 8, e: 10, k: "Altceva", g: 7 },
    ],
  });
  assert.equal(o.sg, 2);
  assert.equal(o.abs.length, 1);
  assert.deepEqual(o.ini, { "TAP|Seminar": { a: 2, r: 2 } });
  assert.deepEqual(o.lim, { "TAP|Seminar": 4 });
  assert.deepEqual(o.gr.SD, { cr: 5 });
  assert.equal(o.gr.TAP.comp[0].n, "&lt;i&gt;Lab&lt;/i&gt;");
  assert.deepEqual(o.note, { "2026-10-05|F:TAP:Seminar:0:14": "quiz &lt;din&gt; cursul 1" });
  assert.equal(o.s2.length, 1);
  assert.deepEqual([o.s2[0].name, o.s2[0].k, o.s2[0].g], ["&lt;b&gt;Y&lt;/b&gt;", "Curs", ""]);
  assert.deepEqual(c(o), o);
});
