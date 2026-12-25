// Tabul Sală: validarea (cleanGym), seed-ul GD(), calculele (1RM, recorduri, sugestii) și legătura cu orarul.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = (opts) =>
  loadScripts(
    [
      "src/js/timetable/data.js",
      "src/js/core/state.js",
      "src/js/sync/sync.js",
      "src/js/core/backup.js",
      "src/js/timetable/model.js",
      "src/js/budget/model.js",
      "src/js/nutrition/data.js",
      "src/js/nutrition/model.js",
      "src/js/gym/data.js",
      "src/js/gym/model.js",
    ],
    opts,
  );

test("cleanGym păstrează datele valide și le aruncă pe cele invalide", () => {
  const cleanGym = load().get("cleanGym");
  const c = plain(
    cleanGym({
      ex: [{ id: 1, name: "  Genuflexiuni  ", mg: "legs", x: 1 }, { id: 2, mg: "zbor" }, null],
      pl: [
        {
          id: 5,
          name: "Push",
          it: [
            { id: 1, e: 1, n: 3, r: [5, 8], kg: 60 },
            { id: 2, e: 1, n: 11, r: [5, 8] },
          ],
        },
      ],
      ses: [
        {
          id: 10,
          d: "2026-12-05",
          s: 18.5,
          e: 19.75,
          ex: [
            {
              id: 1,
              e: 1,
              st: [
                [8, 60.1],
                [8.5, 60],
                [8, 1200],
                [6, 62.5, 1],
              ],
            },
          ],
        },
        { id: 11, d: "ieri", ex: [{ id: 1, e: 1, st: [[8, 60]] }] },
        { id: 12, d: "2026-12-06", ex: [{ id: 1, e: 1, st: [] }] },
        { id: 13, d: "2026-12-04", s: 20, e: 19, note: "x".repeat(300), ex: [] },
        { id: 14, d: "2026-12-06", ex: [{ id: 1, e: 1, st: Array(20).fill([5, 50]) }] },
      ],
      sch: [
        { id: 3, dow: 2, s: 18, dur: 75, pl: 3 },
        { id: 4, dow: 9, s: 18, dur: 75 },
      ],
      set: { tm: 0 },
      extra: 1,
    }),
  );
  assert.deepEqual(c.ex, [
    { id: 1, name: "Genuflexiuni", mg: "legs" },
    { id: 2, name: "Exercițiu", mg: "other" },
  ]);
  assert.deepEqual(c.pl[0].it, [{ id: 1, e: 1, n: 3, r: [5, 8], kg: 60 }]);
  assert.deepEqual(
    c.ses.map((s) => s.id),
    [13, 10, 14],
    "sortate după dată; fără dată validă sau fără seturi = aruncate",
  );
  assert.deepEqual(c.ses[1].ex[0].st, [
    [8, 60],
    [6, 62.5, 1],
  ]);
  assert.equal(c.ses[0].note.length, 200);
  assert.equal(c.ses[0].s, undefined, "e ≤ s: orele se aruncă");
  assert.equal(c.ses[2].ex[0].st.length, 15);
  assert.deepEqual(c.sch, [{ id: 3, dow: 2, s: 18, dur: 75, pl: 3 }]);
  assert.deepEqual(c.set, { tm: 0 });
  assert.equal(c.extra, undefined);
});

test("cleanGym păstrează cele mai noi 1500 de sesiuni și e idempotent", () => {
  const cleanGym = load().get("cleanGym");
  const ses = [];
  for (let i = 0; i < 1600; i++) {
    const d = new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10);
    ses.push({ d, ex: [{ e: 1, st: [[5, 50]] }] }); // fără id: fallback determinist
  }
  ses.sort(() => Math.random() - 0.5);
  const c = plain(cleanGym({ ses }));
  assert.equal(c.ses.length, 1500);
  assert.equal(c.ses[0].d, new Date(Date.UTC(2020, 0, 101)).toISOString().slice(0, 10));
  assert.deepEqual(plain(cleanGym(c)), c);
});

test("GD() pune același catalog de pornire pe orice dispozitiv; clean() păstrează S.gym", () => {
  const a = load(),
    b = load();
  const ga = plain(a.get("GD()")),
    gb = plain(b.get("GD()"));
  assert.deepEqual(ga, gb);
  assert.equal(ga.ex[0].id, 1);
  assert.equal(ga.ex.length, a.get("SALA_EX.length"));
  const c = plain(a.get("clean")(JSON.parse(JSON.stringify(a.get("S")))));
  assert.deepEqual(c.gym, plain(a.get("cleanGym")(ga)));
});

test("șabloanele de pornire folosesc doar exerciții existente", () => {
  const g = load();
  const ids = g.get("GY_TPL").flatMap((p) => p.days.flatMap((d) => d.it.map((r) => r.e)));
  assert.ok(ids.length > 0);
  assert.ok(ids.every((e) => e >= 1 && e <= g.get("SALA_EX.length")));
  assert.equal(new Set(g.get("GY_TPL").flatMap((p) => p.days.map((d) => d.id))).size, 9);
});

test("1RM estimat (Epley), recorduri și sugestia de progresie", () => {
  const g = load();
  const S = g.get("S"),
    gyE1 = g.get("gyE1");
  assert.equal(gyE1(5, 60), 70);
  assert.equal(gyE1(12, 60), null, "peste 10 repetări nu estimăm");
  g.get("GD()");
  S.gym.ses = [
    {
      id: 1,
      d: "2026-12-01",
      s: 18,
      e: 19,
      ex: [
        {
          id: 1,
          e: 1,
          st: [
            [8, 60],
            [8, 60],
            [7, 60],
          ],
        },
      ],
    },
    {
      id: 2,
      d: "2026-12-03",
      s: 18,
      e: 19,
      ex: [
        {
          id: 1,
          e: 1,
          st: [
            [10, 40, 1],
            [8, 60],
            [8, 60],
            [8, 60],
          ],
        },
      ],
    },
  ];
  const prs = (s) => plain(g.get("gyPRs")(s)).map((x) => x.t);
  assert.deepEqual(prs(S.gym.ses[1]), [], "același 8 × 60 nu e record; încălzirea nu contează");
  assert.deepEqual(prs({ id: 3, d: "2026-12-05", ex: [{ e: 1, st: [[9, 60]] }] }), ["1RM"]);
  assert.deepEqual(prs({ id: 3, d: "2026-12-05", ex: [{ e: 1, st: [[12, 60]] }] }), ["rep"]);
  // Toate seriile la maximul intervalului (8) → +2,5 kg.
  assert.equal(g.get("gySuggest")(1, 5, 8, 3).kg, 62.5);
  // Interval 8–12: aceeași greutate, +1 repetare la seria cea mai slabă.
  assert.deepEqual(plain(g.get("gySuggest")(1, 8, 12, 3).reps), [9, 8, 8]);
  // Sub minim două sesiuni la rând → −10%.
  assert.equal(g.get("gySuggest")(1, 10, 12, 3).kg, 55);
  assert.equal(g.get("gySuggest")(2, 5, 8, 3), null, "fără istoric, fără sugestie");
  const best = g.get("gyBest")(S.gym.ses[1].ex[0].st, g.get("gyEx")(1));
  assert.equal(best.kg, 60);
});

test("antrenamentele planificate apar în gyPlanned și în items() din orar", () => {
  const g = load();
  const S = g.get("S");
  g.get("GD()");
  S.gym.sch = [{ id: 7, dow: 1, s: 18, dur: 75, pl: 3 }];
  const p = plain(g.get("gyPlanned")("2026-12-01")); // marți
  assert.deepEqual(p, [{ s: 18, e: 19.25, name: "Sală: Upper 1", day: "Upper 1", id: 7 }]);
  assert.deepEqual(plain(g.get("gyPlanned")("2026-12-02")), []);
  const w = Math.floor(g.get("dayIndex")("2026-12-01") / 7);
  const it = g
    .get("items")(w)
    .filter((x) => x.kind == "gym");
  assert.equal(it.length, 1);
  assert.equal(it[0].d, 1);
  assert.equal(it[0].key, "G:7");
  assert.equal(it[0].od, "2026-12-01");
});

test("sugestia +pas nu rotunjește la multiplu de pas (21 kg + 2 kg = 23 kg)", () => {
  const g = load();
  const S = g.get("S");
  g.get("GD()");
  const ibp = g.get('gyKey("ibp")'); // gantere, pas 2 kg
  S.gym.ses = [
    {
      id: 1,
      d: "2026-12-01",
      s: 18,
      e: 19,
      ex: [
        {
          id: 1,
          e: ibp,
          st: [
            [12, 21],
            [12, 21],
          ],
        },
      ],
    },
  ];
  assert.equal(g.get("gySuggest")(ibp, 8, 12, 2).kg, 23);
});

test("cleanGym păstrează seturile pe timp până la 600 s, dar nu și repetări peste 100", () => {
  const g = load();
  const plank = g.get('gyKey("plank")');
  const c = plain(
    g.get("cleanGym")({
      ses: [
        {
          id: 1,
          d: "2026-12-01",
          ex: [
            {
              id: 1,
              e: plank,
              st: [
                [300, 0],
                [601, 0],
              ],
            },
            {
              id: 2,
              e: 1,
              st: [
                [300, 60],
                [8, 60],
              ],
            },
          ],
        },
      ],
    }),
  );
  assert.deepEqual(c.ses[0].ex[0].st, [[300, 0]]);
  assert.deepEqual(c.ses[0].ex[1].st, [[8, 60]]);
});

test("graficul folosește o singură măsură: greutatea maximă dacă există seturi peste 10 repetări", () => {
  const g = load();
  const S = g.get("S");
  g.get("GD()");
  S.gym.ses = [
    { id: 1, d: "2026-12-01", s: 18, e: 19, ex: [{ id: 1, e: 1, st: [[5, 60]] }] },
    {
      id: 2,
      d: "2026-12-03",
      s: 18,
      e: 19,
      ex: [
        {
          id: 1,
          e: 1,
          st: [
            [12, 50],
            [6, 55],
          ],
        },
      ],
    },
  ];
  const a = plain(g.get("gyChartData")(1));
  assert.equal(a.m, "kg");
  assert.deepEqual(
    a.pts.map((p) => p.v),
    [60, 55],
  );
  S.gym.ses[1].ex[0].st = [[6, 55]];
  const b = plain(g.get("gyChartData")(1));
  assert.equal(b.m, "e1");
  assert.deepEqual(
    b.pts.map((p) => p.v),
    [70, 66],
  );
});
