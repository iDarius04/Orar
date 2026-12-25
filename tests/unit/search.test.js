// Căutarea (src/js/search/find.js): materii, ore, ture, teme, notițe, jurnal, cheltuieli, zile, pagini.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () => loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:00:00Z" });
const TODAY = "2026-12-07";
const find = (app, q) => plain(app.get("srFind")(q, TODAY));
const group = (r, g) => (r.find((x) => x.g == g) || { l: [] }).l;

test("sub două litere nu caută; un text necunoscut nu găsește nimic", () => {
  const app = load();
  assert.deepEqual(find(app, "b"), []);
  assert.deepEqual(find(app, "  "), []);
  assert.deepEqual(find(app, "zzzz"), []);
});

test("materia, codul, sala și profesorul duc la aceleași ore, fără diacritice", () => {
  const app = load();
  for (const q of ["statistica", "Statistică", "STAT", "lambda", "micu"]) {
    const l = group(find(app, q), "Orar");
    assert.ok(
      l.some((x) => x.t == "Statistică matematică, laborator"),
      q,
    );
  }
  assert.equal(group(find(app, "stat"), "Materii")[0].do, "faSubject");
  // Un rând pentru fiecare serie, cu următoarea dată.
  const lab = group(find(app, "micu"), "Orar");
  assert.equal(lab.length, 1);
  // Următorul ar cădea de Bobotează, deci rămâne o singură dată.
  assert.equal(lab[0].s, "Mi, 9 dec, peste 2 zile, 10:00–12:00, lambda");
  assert.match(group(find(app, "l321"), "Orar")[0].s, /\. 4 ori de acum încolo$/);
  assert.deepEqual(lab[0].at, { d: "2026-12-09", key: "2026-12-09|L:STAT", w: 10 });
});

test("un cuvânt trebuie să fie începutul unui cuvânt din text", () => {
  const hit = load().get("srHit");
  assert.equal(hit("sd")("Sisteme dinamice", "SD"), true);
  assert.equal(hit("sd")("Casdar"), false);
  assert.equal(hit("tura")("Arhitectura calculatoarelor"), false);
  assert.equal(hit("310")("C310"), true, "codul unei săli se poate scrie și pe jumătate");
  assert.equal(hit("dinamice sis")("Sisteme dinamice"), true, "ordinea nu contează");
  assert.equal(hit("a+b (c")("a+b (c)"), true, "semnele nu sunt expresii regulate");
});

test("turele se adună într-un singur rând; cele anulate nu apar", () => {
  const app = load();
  app.get(`["2026-12-02", "2026-12-08", "2026-12-10"].forEach((d) => woAdd(d, 13, 22))`);
  app.get(`S.dx["2026-12-10|O:" + S.one[2].id] = { del: 1 }`);
  const l = group(find(app, "tura"), "Orar");
  assert.equal(l.length, 1);
  assert.equal(l[0].s, "Ma, 8 dec, mâine, 13:00–22:00");
});

test("teme, notițe la ore, jurnal și cheltuieli; textul rămâne brut", () => {
  const app = load();
  app.get(
    `TD().push({ id: 1, n: "Referat <rețele>", d: "2026-12-10" }, { id: 2, n: "Rețele vechi", ok: "2026-12-01" })`,
  );
  app.get(`FA().note["2026-12-07|F:FBD:Curs:0:10"] = "adu fișa &lt;3&gt;"`);
  app.get(`ziSet("2026-12-05", "ln", "Am terminat fișa")`);
  app.get(
    `MD().tx.push({ id: 5, d: "2026-12-05", amt: 12.5, cat: "study", note: "fișe" }, { id: 6, d: "2026-12-06", amt: 7.5, cat: "study", note: "Fișe A5" })`,
  );
  const net = group(find(app, "retele"), "De făcut");
  assert.deepEqual(
    net.map((x) => [x.t, x.s]),
    [
      ["Referat <rețele>", "Până jo, 10 dec, peste 3 zile"],
      ["Rețele vechi", "Făcut"],
    ],
  );
  const r = find(app, "fis");
  assert.deepEqual(group(r, "Notițe la ore")[0], {
    t: "adu fișa <3>",
    s: "Fundamentele bazelor de date, lu, 7 dec",
    do: "srOpen",
    at: { d: "2026-12-07", key: "2026-12-07|F:FBD:Curs:0:10", w: 10 },
  });
  assert.equal(group(r, "Jurnal")[0].t, "Am terminat fișa");
  assert.equal(r.find((x) => x.g == "Cheltuieli").sub, "2 cheltuieli, 20 lei în total");
  assert.equal(group(r, "Cheltuieli")[0].t, "Fișe A5, 7,50 lei");
});

test("o zi scrisă deschide orarul acolo; paginile se găsesc după ce fac", () => {
  const app = load();
  assert.deepEqual(group(find(app, "12 ianuarie"), "Zi")[0].at, { v: "2027-01-12" });
  assert.deepEqual(group(find(app, "mâine"), "Zi")[0].at, { v: "2026-12-08" });
  assert.equal(group(find(app, "backup"), "Pagini")[0].t, "Setări: copie de siguranță");
  assert.equal(group(find(app, "absente"), "Pagini")[0].do, "faOpen");
});

test("setările noi se găsesc după ce fac", () => {
  const app = load(),
    to = (q) => group(find(app, q), "Pagini").map((x) => x.do + (x.at.v ? ":" + x.at.v : ""));
  for (const q of ["culori", "carduri", "colturi", "spatiere", "accent", "tema intunecata"])
    assert.ok(to(q).includes("seOpen:aspect"), q);
  for (const q of ["ordinea paginilor", "pagina de pornire", "ascunde pagini"])
    assert.ok(to(q).includes("seOpen:pagini"), q);
  assert.ok(to("echilibru").includes("seOpen:bal"));
  assert.ok(to("widgeturi").includes("dshEdit"));
  assert.ok(to("panouri").includes("seOpen:azi"));
});
