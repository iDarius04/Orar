// Datele anului universitar: disciplinele și orarul fix din semestrul I, laboratoarele (1022/2 ↔ 1022/1),
// perioadele și zilele libere din ambele semestre. Orele din semestrul II vin din S.fac.s2 (faculty/model.js).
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
  // Axa merge de la începutul semestrului I până la începutul anului următor (03.10.2027).
  NW = 53,
  // Prima săptămână din semestrul II (22.02.2027).
  SEM2W = 21,
  TBL = "orar_data";
const dt = (w, d) => new Date(B0 + (w * 7 + d) * DAY),
  fd = (x) => String(x.getUTCDate()).padStart(2, "0") + "." + String(x.getUTCMonth() + 1).padStart(2, "0");
// Calendar FMI (limbile română/engleză), anul 2026-2027, anii neterminali:
// https://www.cs.ubbcluj.ro/invatamant/structura-anului-universitar/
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
  ["2027-02-22", "2027-05-02", "did", "activitate didactică"],
  ["2027-05-03", "2027-05-09", "vac", "vacanță de Paște"],
  ["2027-05-10", "2027-06-06", "did", "activitate didactică"],
  ["2027-06-07", "2027-06-27", "ses", "sesiune de examene"],
  ["2027-06-28", "2027-07-04", "vac", "vacanță"],
  ["2027-07-05", "2027-07-11", "rest", "sesiune de restanțe"],
  ["2027-07-12", "2027-08-01", "prac", "practică de specialitate"],
  ["2027-08-02", "2027-10-03", "vac", "vacanță de vară"],
];
// Zilele libere contează doar în săptămânile de activitate didactică (vezi off() în model.js).
// 24 ianuarie 2027 (Ziua Unirii) cade duminică, în sesiune, deci nu mai e listată: nu s-ar fi aplicat niciodată.
const FREE = {
  "2026-11-30": "Sf. Andrei",
  "2026-12-01": "Ziua Marii Uniri",
  "2027-01-06": "Boboteaza",
  "2027-01-07": "Sf. Ioan Botezătorul",
  "2027-04-30": "Vinerea Mare",
  "2027-06-01": "Ziua Copilului",
};
// Toate sărbătorile legale din perioadă (și cele din vacanțe sau weekend): apar în calendarul lunar și la ture.
const HOL = Object.assign(
  {
    "2026-12-25": "Crăciunul",
    "2026-12-26": "A doua zi de Crăciun",
    "2027-01-01": "Anul Nou",
    "2027-01-02": "A doua zi de Anul Nou",
    "2027-01-24": "Ziua Unirii",
    "2027-05-01": "Ziua Muncii",
    "2027-05-02": "Paștele",
    "2027-05-03": "A doua zi de Paște",
    "2027-06-20": "Rusaliile",
    "2027-06-21": "A doua zi de Rusalii",
    "2027-08-15": "Adormirea Maicii Domnului",
  },
  FREE,
);
const perOf = (k) => PER.find((p) => k >= p[0] && k <= p[1]) || PER[PER.length - 1],
  wtype = (w) => perOf(wkey(w))[2];
const semOf = (w) => (w < SEM2W ? 1 : 2),
  semWeeks = (sem) => (sem == 1 ? [0, SEM2W - 1] : [SEM2W, NW - 1]);
// Numărul săptămânii didactice (1–14), de la capăt în fiecare semestru; 0 = vacanță sau sesiune.
const TW = (() => {
  let n = 0;
  return [...Array(NW)].map((_, w) => {
    if (w == SEM2W) n = 0;
    return wtype(w) == "did" ? ++n : 0;
  });
})();
// Creditele și forma de evaluare din planul de învățământ 2025–2028 (Inteligență artificială, engleză), semestrul 3:
// E = examen, C = colocviu. Al treilea câmp: 1 = modul separat (pedagogic), nu intră implicit în medie.
const CRED = {
  TAP: [5, "E"],
  AC: [5, "E"],
  FBD: [5, "E"],
  SD: [5, "E"],
  BLFP: [5, "C"],
  STAT: [5, "E"],
  ENG: [3, "C"],
  PED: [5, "E", 1],
};
