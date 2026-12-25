// Muncă (src/js/work/model.js), teme (src/js/tasks/model.js) și conflicte (src/js/timetable/solve.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = () => loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" });

test("orele plătite: pauza neplătită crește cu lungimea turei și se poate schimba", () => {
  const app = load();
  const p = (h) => app.get(`woPaid(${h})`);
  assert.deepEqual([p(9), p(6.5), p(4)], [8, 6, 4]);
  app.get("S.work = cleanWork({ brk: [[5, 15]] })");
  assert.deepEqual([p(9), p(4)], [8.75, 4]);
  app.get("S.work = cleanWork({ brk: [] })");
  assert.equal(p(9), 9);
});

test("turele: adăugare fără dubluri, total pe lună, plată", () => {
  const app = load();
  assert.equal(app.get(`woAdd("2026-12-08", 15.5, 22)`), true);
  assert.equal(app.get(`woAdd("2026-12-08", 15.5, 22)`), false, "aceeași tură nu se adaugă de două ori");
  assert.equal(app.get(`woAdd("2026-12-12", 9, 18)`), true);
  assert.equal(app.get(`woAdd("2027-01-04", 9, 18)`), true);
  assert.equal(app.get(`woAdd("2030-01-04", 9, 18)`), false);
  app.get("S.work = cleanWork({ rate: 30 })");
  const l = plain(app.get(`woList("2026-12-01", "2026-12-31")`));
  assert.deepEqual(
    l.map((q) => [q.d, q.s, q.e, q.paid]),
    [
      ["2026-12-08", 15.5, 22, 6],
      ["2026-12-12", 9, 18, 8],
    ],
  );
  assert.deepEqual(plain(app.get(`woSum(woList("2026-12-01", "2026-12-31"))`)), { n: 2, h: 15.5, paid: 14, pay: 420 });
  app.get(`woDel(woList("2026-12-08", "2026-12-08")[0])`);
  assert.equal(app.get(`woList("2026-12-01", "2026-12-31").length`), 1);
});

test("o tură dintr-un program repetat se scoate doar în ziua aceea; sala nu e tură", () => {
  const app = load();
  app.get(`S.ser.push({ id: 5, name: "Muncă", kind: "work", days: [5], s: 9, e: 18, par: 0, ex: {} })`);
  app.get(`S.one.push({ id: 6, wk: "2026-12-07", name: "Sală", kind: "personal", days: [1], s: 9, e: 10 })`);
  assert.equal(app.get(`woList("2026-12-07", "2026-12-20").length`), 2);
  app.get(`woDel(woList("2026-12-12", "2026-12-12")[0])`);
  assert.deepEqual(
    plain(app.get(`woList("2026-12-07", "2026-12-20")`)).map((q) => q.d),
    ["2026-12-19"],
  );
});

test("turele lipite ca text", () => {
  const app = load();
  const r = plain(
    app.get("woParse")(
      [
        "07.12 15:30-22:00",
        "luni 14 decembrie 13–22",
        "2026-12-19 9:00 – 18:00",
        "05/01 9.00-15.30",
        "",
        "liber",
        "12.12 22-9",
      ].join("\n"),
      "2026-12-07",
    ),
  );
  assert.deepEqual(r.rows, [
    { d: "2026-12-07", s: 15.5, e: 22 },
    { d: "2026-12-14", s: 13, e: 22 },
    { d: "2026-12-19", s: 9, e: 18 },
    { d: "2027-01-05", s: 9, e: 15.5 },
  ]);
  assert.deepEqual(r.bad, ["liber", "12.12 22-9"]);
});

test("cleanWork: valori greșite scoase, idempotent", () => {
  const app = load();
  const c = (d) => plain(app.get("cleanWork")(d));
  const o = c({
    tpl: [{ id: 1, s: 9, e: 18, n: "Zi" }, { s: 18, e: 9 }, null, { id: 1, s: 8, e: 12 }],
    rate: "31.456",
    brk: [[8, 60], [6, 30], ["x", 2], 5],
  });
  assert.deepEqual(o, {
    tpl: [{ id: 1, s: 9, e: 18, n: "Zi" }],
    rate: 31.46,
    brk: [
      [6, 30],
      [8, 60],
    ],
  });
  assert.deepEqual(c(o), o);
  assert.deepEqual(c({ rate: -5 }), {});
});

test("temele: ordinea, termenele vechi în aceeași listă, preluarea și ștergerea lor", () => {
  const app = load();
  app.get(`S.dl = [{ id: 1, name: "Proiect &amp; raport", d: "2026-12-10" }]`);
  app.get(`S.todo = cleanTodo([
    { id: 2, n: "fără termen" },
    { id: 3, n: "Tema 4", d: "2026-12-10", h: 12, c: "SD" },
    { id: 4, n: "gata", d: "2026-12-01", ok: "2026-12-02" },
    { id: 5, n: "   " },
    { id: 6, n: "dată greșită", d: "mâine", h: 5 },
  ])`);
  assert.deepEqual(
    plain(app.get("tdOpen()")).map((q) => q.id),
    [3, 1, 2, 6],
  );
  assert.equal(app.get("tdOpen()[1].n"), "Proiect & raport");
  assert.equal(app.get("S.todo.find((q) => q.id == 6).h"), undefined, "ora fără dată nu se păstrează");
  // La prima modificare, termenul vechi trece în lista nouă.
  app.get(`tdTake(1).n = "Proiect"`);
  assert.equal(app.get("S.dl.length"), 0);
  assert.equal(app.get("S.todo.find((q) => q.id == 1).n"), "Proiect");
  app.get("tdRemove(1)");
  assert.equal(app.get("tdOpen().length"), 3);
});

test("temele cu termen contează în echilibrul săptămânii", () => {
  const app = load();
  app.get(`S.todo = cleanTodo([1, 2, 3].map((i) => ({ id: i, n: "T" + i, d: "2026-12-1" + i })))`);
  assert.ok(plain(app.get("balObs(10)")).some((o) => o.id == "termene-aglomerate"));
});

test("conflict: laboratorul peste tură, cu ora liberă a celeilalte semigrupe", () => {
  const app = load();
  // Marți 08.12: laborator AC 12–14 (1022/2); la 1022/1 e miercuri 18–20.
  app.get(`woAdd("2026-12-08", 13, 22)`);
  const c = app.get("cxList(10)");
  const ac = plain(c).find((q) => q.x.c == "AC");
  assert.deepEqual([ac.d, ac.s, ac.e], [1, 13, 14]);
  assert.equal(ac.y.kind, "work");
  app.get(`globalThis.lx = cxList(10).find((q) => q.x.c == "AC").x`);
  const alt = plain(app.get(`cxAlt(lx, 10, "2026-12-07")`));
  assert.deepEqual(
    alt.map((a) => [a.k, a.s, a.busy, a.r]),
    [["2026-12-09", 18, null, "DC508"]],
  );
  app.get(`cxTake(lx, cxAlt(lx, 10, "2026-12-07")[0])`);
  assert.ok(!plain(app.get("cxList(10)")).some((q) => q.x.c == "AC"));
  const moved = plain(app.get("items(10)")).find((x) => x.c == "AC" && x.mv);
  assert.deepEqual([moved.d, moved.s, moved.t], [2, 18, "Custura O."]);
  // Ocupat și acolo: se vede de ce nu merge.
  app.get(`delete S.dx[lx.od + "|" + lx.key]; woAdd("2026-12-09", 15.5, 22)`);
  assert.equal(plain(app.get(`cxAlt(lx, 10, "2026-12-07")`))[0].busy, "Muncă");
});

test("laboratorul la două săptămâni se poate recupera în săptămâna vecină, nu și în trecut", () => {
  const app = load();
  // BLFP: 1022/1 (ales implicit) în săptămâna impară, 1022/2 în cea pară, tot miercuri 8–10.
  app.get(`globalThis.lx = items(10).find((x) => x.key == "L:BLFP" && !x.g)`);
  assert.deepEqual(
    plain(app.get(`cxAlt(lx, 10, "2026-12-07")`)).map((a) => a.k),
    ["2026-12-16"],
  );
});

test("cursurile nu intră în conflicte, iar zilele libere nu se verifică", () => {
  const app = load();
  // 01.12 (marți, zi liberă): tura nu se suprapune cu nimic.
  app.get(`woAdd("2026-12-01", 8, 22)`);
  assert.deepEqual(
    plain(app.get("cxList(9)")).filter((c) => c.d == 1),
    [],
  );
});

test("woUsual: tura avută cel mai des, altfel prima din listă", () => {
  const app = load();
  const t = () => [app.get("woUsual().s"), app.get("woUsual().e")];
  assert.deepEqual(t(), [15.5, 22]);
  app.get('woAdd("2026-12-08", 13, 22); woAdd("2026-12-09", 13, 22); woAdd("2026-12-10", 9, 18)');
  assert.deepEqual(t(), [13, 22]);
});
