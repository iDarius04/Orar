// Datele semestrului: discipline, orarul fix, laboratoare (1022/2 ↔ 1022/1), perioade și zile libere.
const $ = (id) => document.getElementById(id),
  D = ["Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă", "Duminică"],
  DS = ["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"];
const C = {
  BLFP: "Bazele programării logice și funcționale",
  FBD: "Fundamentele bazelor de date",
  SD: "Sisteme dinamice",
  TAP: "Tehnici avansate de programare",
  STAT: "Statistică matematică",
  AC: "Arhitectura calculatoarelor",
  ENG: "Limba engleză",
  PED: "Teoria și metodologia instruirii / evaluării",
};
// disciplina, tip, zi, ora, săpt(0=mereu,1,2), profesor, sala
const F = [
  ["FBD", "Curs", 0, 10, 0, "Pop E.", "6/II"],
  ["STAT", "Curs", 1, 18, 0, "Lang O.", "6/II"],
  ["SD", "Curs", 2, 12, 0, "Serban M.", "2/I"],
  ["TAP", "Curs", 3, 10, 0, "Bocicor M.", "C310"],
  ["BLFP", "Curs", 3, 16, 0, "Bara P.", "C335"],
  ["PED", "Curs", 4, 12, 0, "Catalano C.", "5/I"],
  ["PED", "Curs", 4, 14, 0, "Coste M.", "6/II"],
  ["AC", "Curs", 4, 18, 0, "Vancea A.", "C310"],
  ["TAP", "Seminar", 0, 14, 0, "Zsigmond I.", "L001"],
  ["SD", "Seminar", 1, 8, 2, "Ilea V.", "5/I"],
  ["STAT", "Seminar", 3, 8, 2, "Lang O.", "L001"],
  ["BLFP", "Seminar", 3, 18, 2, "Bara P.", "C510"],
  ["FBD", "Seminar", 4, 10, 2, "Popita D.", "C310"],
];
// laboratoare: [0]=1022/2 (tu), [1]=1022/1 ; [zi,ora,săpt,profesor,sala]
const L = {
  SD: [
    [1, 8, 1, "Pirvuceanu D.", "MOS-S16"],
    [0, 8, 1, "Pirvuceanu D.", "9/I"],
  ],
  TAP: [
    [0, 16, 0, "Moraru D.", "DC404"],
    [0, 16, 0, "Zsigmond I.", "DC504"],
  ],
  BLFP: [
    [2, 8, 2, "Nadejde C.", "DC506"],
    [2, 8, 1, "Nadejde C.", "DC506"],
  ],
  STAT: [
    [2, 10, 1, "Micu T.", "lambda"],
    [2, 14, 2, "Micu T.", "lambda"],
  ],
  AC: [
    [1, 12, 0, "Varan A.", "DC508"],
    [2, 18, 0, "Custura O.", "DC508"],
  ],
  FBD: [
    [1, 14, 0, "Petrescu M.", "DC502"],
    [4, 12, 0, "Popita D.", "L321"],
  ],
  ENG: [
    [2, 14, 0, "Zglobiu O.", "A312"],
    [3, 14, 0, "Zglobiu O.", "A312"],
  ],
};
const DEF = { BLFP: 1, FBD: 1 },
  B0 = Date.UTC(2026, 8, 28),
  OLDB0 = Date.UTC(2026, 9, 26),
  DAY = 864e5,
  NW = 21,
  TBL = "orar_data";
const dt = (w, d) => new Date(B0 + (w * 7 + d) * DAY),
  fd = (x) => String(x.getUTCDate()).padStart(2, "0") + "." + String(x.getUTCMonth() + 1).padStart(2, "0");
// Calendar FMI (limbile română/engleză), semestrul I 2026-2027: https://www.cs.ubbcluj.ro/invatamant/structura-anului-universitar/
const iso = (x) => x.toISOString().slice(0, 10),
  wkey = (w) => iso(dt(w, 0)),
  dkey = (w, d) => iso(dt(w, d));
const PER = [
  ["2026-09-28", "2026-12-20", "did", "activitate didactică"],
  ["2026-12-21", "2027-01-03", "vac", "vacanță de Crăciun"],
  ["2027-01-04", "2027-01-17", "did", "activitate didactică"],
  ["2027-01-18", "2027-02-07", "ses", "sesiune de examene"],
  ["2027-02-08", "2027-02-14", "vac", "vacanță"],
  ["2027-02-15", "2027-02-21", "rest", "sesiune de restanțe"],
];
// Zilele libere contează doar în săptămânile de activitate didactică (vezi off() în model.js).
// 24 ianuarie 2027 (Ziua Unirii) cade duminică, în sesiune, deci nu mai e listată: nu s-ar fi aplicat niciodată.
const FREE = {
  "2026-11-30": "Sf. Andrei",
  "2026-12-01": "Ziua Marii Uniri",
  "2027-01-06": "Boboteaza",
  "2027-01-07": "Sf. Ioan Botezătorul",
};
const perOf = (k) => PER.find((p) => k >= p[0] && k <= p[1]) || PER[PER.length - 1],
  wtype = (w) => perOf(wkey(w))[2];
const TW = (() => {
    let n = 0;
    return [...Array(NW)].map((_, w) => (wtype(w) == "did" ? ++n : 0));
  })(),
  NTW = Math.max(...TW);
