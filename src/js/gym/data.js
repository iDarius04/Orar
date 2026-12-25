// Sală: lista de pornire cu exerciții și șabloanele de antrenament (vezi docs/agents/spec-sala.md).
// Grupele musculare (pentru volumul săptămânal) și categoria largă `mg` din S.gym.ex (plan-data.md).
const GY_GR = {
  pi: ["Piept", "push"],
  sp: ["Spate", "pull"],
  um: ["Umeri", "push"],
  cv: ["Cvadricepși", "legs"],
  fe: ["Femurali/Fesieri", "legs"],
  ga: ["Gambe", "legs"],
  bi: ["Biceps", "pull"],
  tr: ["Triceps", "push"],
  ab: ["Abdomen", "core"],
};
// [cheie, nume, grupă, pas minim kg, greutatea corpului (kg = încărcare în plus), compus, secunde în loc de repetări]
// Id-ul unui exercițiu e poziția lui + 1. NU schimba ordinea și NU șterge rânduri: sesiunile salvate se leagă de id.
// Exercițiile noi se adaugă doar la sfârșit.
const SALA_EX = [
  ["bp", "Împins la orizontală cu haltera", "pi", 2.5, 0, 1],
  ["ibp", "Împins înclinat cu gantere", "pi", 2, 0, 1],
  ["dip", "Flotări la paralele", "pi", 2.5, 1, 1],
  ["pu", "Flotări", "pi", 2.5, 1, 1],
  ["cfly", "Fluturări la cablu", "pi", 2.5, 0, 0],
  ["dl", "Îndreptări", "sp", 2.5, 0, 1],
  ["row", "Ramat cu haltera", "sp", 2.5, 0, 1],
  ["dbrow", "Ramat cu gantera", "sp", 2, 0, 1],
  ["pull", "Tracțiuni", "sp", 2.5, 1, 1],
  ["lat", "Tras la helcometru", "sp", 2.5, 0, 1],
  ["crow", "Ramat la cablu", "sp", 2.5, 0, 1],
  ["ohp", "Împins deasupra capului", "um", 2.5, 0, 1],
  ["dbohp", "Împins cu gantere din șezut", "um", 2, 0, 1],
  ["lr", "Ridicări laterale", "um", 1, 0, 0],
  ["fp", "Tras la față", "um", 2.5, 0, 0],
  ["rf", "Fluturări inverse", "um", 1, 0, 0],
  ["sq", "Genuflexiuni cu haltera", "cv", 2.5, 0, 1],
  ["gsq", "Genuflexiuni goblet", "cv", 2, 0, 1],
  ["lp", "Presa pentru picioare", "cv", 2.5, 0, 1],
  ["bss", "Fandări bulgărești", "cv", 2, 0, 1],
  ["le", "Extensii pentru cvadriceps", "cv", 2.5, 0, 0],
  ["rdl", "Îndreptări românești", "fe", 2.5, 0, 1],
  ["lc", "Flexii pentru femurali", "fe", 2.5, 0, 0],
  ["ht", "Împins din șold", "fe", 2.5, 0, 1],
  ["calf", "Ridicări pe vârfuri", "ga", 2.5, 0, 0],
  ["bc", "Flexii cu haltera", "bi", 2.5, 0, 0],
  ["hc", "Flexii ciocan", "bi", 2, 0, 0],
  ["tpd", "Extensii la cablu", "tr", 2.5, 0, 0],
  ["skull", "Extensii franceze", "tr", 2.5, 0, 0],
  ["plank", "Planșă", "ab", 2.5, 1, 0, 1],
  ["hlr", "Ridicări de picioare din atârnat", "ab", 2.5, 1, 0],
  ["abw", "Roata abdominală", "ab", 2.5, 1, 0],
];
const gyKey = (k) => SALA_EX.findIndex((x) => x[0] == k) + 1;
// Programele de pornire. Fiecare zi are un id fix (1–9), ca sesiunile să se lege de ea pe orice dispozitiv;
// programele proprii (S.gym.pl) primesc id-uri mari din nid(). Rând: „exercițiu serii min max” (repetări).
// Pauza: 150 s la exercițiile compuse, 75 s la izolare. Lucrezi la 1–3 repetări în rezervă, fără eșec.
const GY_TPL = [
  {
    id: "t1",
    n: "Full Body, de 3 ori pe săptămână",
    lvl: "începător, alternezi A și B",
    days: [
      [1, "Full Body A", "sq 3 5 8|bp 3 6 10|row 3 8 12|rdl 2 8 12|lr 2 12 20|plank 2 30 60"],
      [2, "Full Body B", "dl 2 4 6|ohp 3 6 10|lat 3 8 12|lp 2 10 15|bc 2 10 15|tpd 2 10 15"],
    ],
  },
  {
    id: "t2",
    n: "Upper/Lower, de 4 ori pe săptămână",
    lvl: "începător sau intermediar",
    days: [
      [3, "Upper 1", "bp 4 5 8|row 4 6 10|ibp 3 8 12|lat 3 8 12|lr 3 12 20|hc 2 10 15"],
      [4, "Lower 1", "sq 4 5 8|rdl 3 8 10|bss 3 8 12|lc 3 10 15|calf 3 10 15|hlr 3 8 15"],
      [5, "Upper 2", "ohp 3 6 10|pull 3 6 10|dbrow 3 8 12|dip 3 8 12|fp 3 12 20|skull 2 10 15"],
      [6, "Lower 2", "dl 3 3 6|lp 3 10 15|ht 3 8 12|le 3 10 15|calf 3 10 15|plank 3 30 60"],
    ],
  },
  {
    id: "t3",
    n: "Push/Pull/Legs",
    lvl: "intermediar, de 3 sau 6 ori pe săptămână",
    days: [
      [7, "Push", "bp 4 5 8|dbohp 3 8 12|ibp 3 8 12|lr 4 12 20|tpd 3 10 15|cfly 2 12 15"],
      [8, "Pull", "pull 4 6 10|row 3 6 10|crow 3 10 12|fp 3 12 20|bc 3 8 12|hc 2 10 15"],
      [9, "Legs", "sq 4 5 8|rdl 3 8 10|lp 3 10 15|lc 3 10 15|calf 4 10 15|hlr 3 8 15"],
    ],
  },
].map((p) =>
  Object.assign({}, p, {
    days: p.days.map(([id, n, s]) => ({
      id,
      n,
      it: s.split("|").map((r, i) => {
        const [k, sets, lo, hi] = r.split(" "),
          e = gyKey(k);
        return { id: i + 1, e, n: +sets, r: [+lo, +hi], rs: SALA_EX[e - 1][5] ? 150 : 75 };
      }),
    })),
  }),
);
const GY_SAFE = [
  "Durere ascuțită sau în articulații? Oprește exercițiul; dacă durerea persistă, mergi la medic sau kinetoterapeut.",
  "Tehnica înaintea greutății.",
  "Încălzește-te cu 1-3 seturi ușoare.",
  "Folosește opritoare sau un partener la genuflexiuni și împins.",
];
