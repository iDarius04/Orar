// Tabloul Azi: ce widgeturi există, panourile și widgeturile tale, paginile din navigare. Fără desenare.
// S.ui = {
//   bd:  [{ id, n: numele, o: ordinea }]   panourile (id 1 = cel de la început)
//   wg:  [{ id, b: panoul, t: felul, w: coloane (din 12), h: rânduri, o: ordinea (și cu zecimale, vezi wgPlace),
//           n?: titlul tău, c?: nuanța 0–360,
//           p?: pe telefon 1 = jumătate, 2 = toată lățimea, 3 = ascuns, x?: { opțiunile lui } }]
//   nav: { o?: ordinea paginilor, h?: cele ascunse, st?: pagina de pornire }
//   look: aspectul (core/look.js)
// }
// Textele (n, x) sunt salvate BRUT: trec prin esc() la afișare. Cât timp n-ai schimbat nimic, S.ui.wg lipsește și tabloul
// e cel din WG_DEF; prima schimbare îl copiază în stare, cu aceleași id-uri pe orice dispozitiv, ca m3() să le combine.
const WG_GR = {
  prog: "Program",
  fac: "Facultate",
  munca: "Muncă",
  bani: "Bani",
  viata: "Sănătate și jurnal",
  unelte: "Unelte",
};
// Felurile de widgeturi. n = numele, g = grupa, i = pictograma (IC), d = ce arată, w/h = mărimea la adăugare,
// mw/mh = cea mai mică mărime, p = lățimea pe telefon (1 jumătate, 2 toată), go = ce deschide titlul: [acțiunea din DO,
// data-p/data-v], multi = poate apărea de mai multe ori, tn = culoarea de la început (vezi vzT), x = opțiunile lui:
// { k: cheia, n: eticheta, t: "sel" | "bool" | "num" | "txt" | "area" | "day" | "set", d: valoarea de la început,
//   l: variantele [[valoare, text]], a/b: limitele numărului sau lungimea textului, u: unitatea }.
const WG = {
  // Fără moștenire: un fel necunoscut din date („constructor”) nu trebuie găsit aici.
  __proto__: null,
  acum: {
    n: "Acum",
    g: "prog",
    i: "azi",
    w: 3,
    h: 4,
    mw: 3,
    mh: 2,
    p: 2,
    go: ["nav", "t"],
    d: "Ora în curs sau următoarea: unde e, cât a trecut și cât mai e.",
  },
  zi: {
    n: "Programul zilei",
    g: "prog",
    i: "orar",
    w: 6,
    h: 5,
    mw: 3,
    mh: 3,
    p: 2,
    go: ["nav", "t"],
    d: "Toate orele, turele și activitățile de azi, cu absența marcată dintr-o apăsare.",
    x: [
      { k: "fas", n: "Arată fâșia orelor", t: "bool", d: 1 },
      { k: "tr", n: "Arată și orele trecute", t: "bool", d: 1 },
    ],
  },
  maine: {
    n: "Mâine",
    g: "prog",
    i: "dr",
    w: 4,
    h: 3,
    mw: 3,
    mh: 2,
    p: 2,
    go: ["nav", "t"],
    d: "Următoarea zi cu program.",
  },
  sapt: {
    n: "Săptămâna",
    g: "prog",
    i: "orar",
    w: 3,
    h: 3,
    mw: 3,
    mh: 3,
    p: 2,
    go: ["nav", "t"],
    d: "Câte ore ai în fiecare zi: facultate, ture, sală, studiu. Apeși pe o zi ca s-o deschizi.",
    x: [
      {
        k: "wk",
        n: "Care săptămână",
        t: "sel",
        d: "0",
        l: [
          ["0", "Cea de acum"],
          ["1", "Cea viitoare"],
        ],
      },
    ],
  },
  luna: {
    n: "Luna",
    g: "prog",
    i: "orar",
    w: 3,
    h: 4,
    mw: 3,
    mh: 4,
    p: 2,
    go: ["nav", "t"],
    d: "Calendarul lunii, cu turele, examenele și zilele libere.",
  },
  echil: {
    n: "Echilibru",
    g: "prog",
    i: "atn",
    w: 3,
    h: 3,
    mw: 3,
    mh: 2,
    p: 2,
    go: ["seOpen", "bal"],
    d: "Cât de plină e săptămâna și ce merită mutat.",
  },
  ceas: {
    n: "Ceas",
    g: "prog",
    i: "azi",
    w: 2,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    go: ["nav", "t"],
    d: "Ora, data și săptămâna pară sau impară.",
    x: [
      {
        k: "f",
        n: "Cum arată",
        t: "sel",
        d: "c",
        l: [
          ["c", "Cifre"],
          ["a", "Cadran"],
        ],
      },
    ],
  },
  salut: {
    n: "Ziua pe scurt",
    g: "prog",
    i: "nota",
    w: 6,
    h: 2,
    mw: 4,
    mh: 2,
    p: 2,
    go: ["nav", "t"],
    d: "Ce urmează, spus într-o propoziție.",
  },

  teme: {
    n: "De făcut",
    g: "fac",
    i: "ok",
    w: 3,
    h: 5,
    mw: 3,
    mh: 3,
    p: 2,
    tn: "task",
    go: ["faOpen", "teme"],
    d: "Teme și lucruri de făcut, cu termen. Le adaugi și le bifezi de aici.",
    x: [
      {
        k: "z",
        n: "Termene din următoarele",
        t: "sel",
        d: "14",
        l: [
          ["3", "3 zile"],
          ["7", "7 zile"],
          ["14", "14 zile"],
          ["0", "Toate"],
        ],
      },
    ],
  },
  exam: {
    n: "Examene",
    g: "fac",
    i: "fac",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    tn: "exam",
    go: ["faOpen", "ex"],
    d: "Câte zile mai sunt până la următorul examen; mai mare, arată toată lista.",
  },
  prez: {
    n: "Prezență",
    g: "fac",
    i: "ok",
    w: 5,
    h: 3,
    mw: 3,
    mh: 2,
    p: 2,
    go: ["faOpen", "prez"],
    d: "Câte absențe mai poți avea la fiecare materie.",
    x: [
      {
        k: "r",
        n: "Ce materii arată",
        t: "sel",
        d: "t",
        l: [
          ["t", "Toate"],
          ["r", "Doar unde mai ai cel mult una"],
        ],
      },
    ],
  },
  medie: {
    n: "Medie",
    g: "fac",
    i: "fac",
    w: 2,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    go: ["faOpen", "note"],
    d: "Media ponderată cu creditele și câte note ai pus.",
  },
  sem: {
    n: "Semestrul",
    g: "fac",
    i: "fac",
    w: 3,
    h: 3,
    mw: 2,
    mh: 2,
    p: 1,
    go: ["faOpen", "prez"],
    d: "A câta săptămână e, pară sau impară, și cât mai e până la vacanță sau sesiune.",
  },

  munca: {
    n: "Muncă",
    g: "munca",
    i: "munca",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    tn: "work",
    go: ["nav", "w"],
    d: "Orele lucrate și suma, față de ținta ta.",
    x: [
      {
        k: "per",
        n: "Perioada",
        t: "sel",
        d: "m",
        l: [
          ["s", "Săptămâna asta"],
          ["m", "Luna asta"],
        ],
      },
      { k: "tg", n: "Ținta de ore (0 = fără)", t: "num", d: 0, a: 0, b: 400, u: "h" },
    ],
  },
  ture: {
    n: "Turele care vin",
    g: "munca",
    i: "munca",
    w: 4,
    h: 3,
    mw: 3,
    mh: 2,
    p: 2,
    tn: "work",
    go: ["nav", "w"],
    d: "Următoarele ture, cu orele plătite.",
  },

  bani: {
    n: "Bani azi",
    g: "bani",
    i: "bani",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    go: ["nav", "m"],
    d: "Cât mai poți cheltui azi și cât a rămas din bugetul lunii.",
  },
  chelt: {
    n: "Cheltuieli",
    g: "bani",
    i: "bani",
    w: 5,
    h: 3,
    mw: 3,
    mh: 2,
    p: 2,
    go: ["nav", "m"],
    d: "Cheltuielile pe zile.",
    x: [
      {
        k: "per",
        n: "Perioada",
        t: "sel",
        d: "l",
        l: [
          ["14", "Ultimele 14 zile"],
          ["30", "Ultimele 30 de zile"],
          ["l", "Luna asta"],
        ],
      },
      {
        k: "f",
        n: "Graficul",
        t: "sel",
        d: "b",
        l: [
          ["b", "Pe zile"],
          ["l", "Adunat, față de luna trecută"],
        ],
      },
    ],
  },
  categ: {
    n: "Pe categorii",
    g: "bani",
    i: "bani",
    w: 4,
    h: 3,
    mw: 3,
    mh: 3,
    p: 2,
    go: ["nav", "m"],
    d: "Pe ce s-au dus banii luna asta.",
  },
  plati: {
    n: "Plăți care vin",
    g: "bani",
    i: "repet",
    w: 4,
    h: 3,
    mw: 3,
    mh: 2,
    p: 2,
    go: ["nav", "m"],
    d: "Plățile fixe neplătite, cu ziua lor.",
  },
  bonuri: {
    n: "Bonuri de masă",
    g: "bani",
    i: "bani",
    w: 2,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    go: ["nav", "m"],
    d: "Cât a mai rămas din bonurile lunii.",
  },

  prio: {
    n: "Prioritățile zilei",
    g: "viata",
    i: "ok",
    w: 3,
    h: 3,
    mw: 2,
    mh: 2,
    p: 2,
    go: ["nav", "j"],
    d: "Cele mai importante trei lucruri de azi.",
  },
  obic: {
    n: "Obiceiuri",
    g: "viata",
    i: "ok",
    w: 3,
    h: 3,
    mw: 2,
    mh: 2,
    p: 2,
    go: ["nav", "j"],
    d: "Bifezi obiceiurile de azi și vezi ultimele două săptămâni.",
  },
  manc: {
    n: "Mâncare",
    g: "viata",
    i: "manc",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    go: ["nav", "n"],
    d: "Calorii și proteine față de țintă.",
  },
  apa: {
    n: "Apă",
    g: "viata",
    i: "manc",
    w: 2,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    tn: "study",
    go: ["nav", "n"],
    d: "Paharele de azi, adăugate dintr-o apăsare.",
  },
  sala: {
    n: "Sală",
    g: "viata",
    i: "sala",
    w: 3,
    h: 3,
    mw: 2,
    mh: 2,
    p: 2,
    tn: "gym",
    go: ["nav", "g"],
    d: "Următorul antrenament și seturile din săptămâna asta.",
  },
  somn: {
    n: "Somn",
    g: "viata",
    i: "jur",
    w: 3,
    h: 3,
    mw: 2,
    mh: 2,
    p: 2,
    tn: "own",
    go: ["nav", "j"],
    d: "Orele dormite, notate de aici, și ultimele 14 nopți.",
  },
  citit: {
    n: "Citit",
    g: "viata",
    i: "jur",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    go: ["nav", "j"],
    d: "Paginile de azi față de țintă.",
  },
  stare: {
    n: "Stare și energie",
    g: "viata",
    i: "azi",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 2,
    go: ["nav", "j"],
    d: "Cum te simți azi și cum a fost în ultimele zile.",
  },
  rand: {
    n: "Un rând pe zi",
    g: "viata",
    i: "ed",
    w: 4,
    h: 2,
    mw: 2,
    mh: 2,
    p: 2,
    go: ["nav", "j"],
    d: "Rândul de azi din jurnal.",
  },
  obiect: {
    n: "Obiective",
    g: "viata",
    i: "loc",
    w: 3,
    h: 3,
    mw: 2,
    mh: 2,
    p: 2,
    go: ["nav", "j"],
    d: "Obiectivele deschise și pasul următor.",
  },

  scrie: {
    n: "Adaugă rapid",
    g: "unelte",
    i: "plus",
    w: 12,
    h: 1,
    mw: 3,
    mh: 1,
    p: 2,
    go: ["quick"],
    d: "Scrii un rând obișnuit și ajunge unde trebuie: tură, temă, examen, cheltuială.",
  },
  nota: {
    n: "Notiță",
    g: "unelte",
    i: "nota",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 2,
    multi: 1,
    go: ["wgOpt"],
    d: "Un text al tău, mereu la vedere.",
    x: [{ k: "txt", n: "Textul", t: "area", d: "", b: 1000 }],
  },
  pana: {
    n: "Numărătoare",
    g: "unelte",
    i: "azi",
    w: 2,
    h: 2,
    mw: 2,
    mh: 2,
    p: 1,
    multi: 1,
    go: ["wgOpt"],
    d: "Câte zile mai sunt până la o dată aleasă de tine.",
    x: [
      { k: "nm", n: "Până la ce", t: "txt", d: "", b: 40 },
      { k: "dt", n: "Data", t: "day", d: "" },
      { k: "de", n: "Numără din", t: "day", d: "" },
    ],
  },
  scurt: {
    n: "Scurtături",
    g: "unelte",
    i: "muta",
    w: 3,
    h: 2,
    mw: 2,
    mh: 2,
    p: 2,
    multi: 1,
    go: ["wgOpt"],
    d: "Butoane spre paginile și acțiunile folosite des.",
    x: [
      {
        k: "l",
        n: "Butoanele",
        t: "set",
        d: ["quick", "tura", "chelt", "teme"],
        l: [
          ["quick", "Adaugă"],
          ["cauta", "Caută"],
          ["tura", "Tură nouă"],
          ["chelt", "Cheltuială"],
          ["teme", "Teme"],
          ["prez", "Prezență"],
          ["ex", "Examene"],
          ["note", "Note"],
          ["orar", "Orar"],
          ["munca", "Muncă"],
          ["bani", "Bani"],
          ["sala", "Sală"],
          ["manc", "Mâncare"],
          ["jurnal", "Jurnal"],
          ["set", "Setări"],
        ],
      },
    ],
  },
};
// Tabloul de la început: [id, felul, coloane, rânduri, partea din Azi care îl ascundea în varianta veche, când apare].
// Pe 12 coloane umple un dreptunghi fără goluri. Id-urile nu se schimbă niciodată.
const WG_DEF = [
  [1, "scrie", 12, 1],
  [2, "acum", 3, 4],
  [3, "munca", 3, 2],
  [4, "bani", 3, 2, "money"],
  [5, "exam", 3, 2, "exam"],
  [6, "zi", 6, 5, "tl"],
  [7, "teme", 3, 5, "dl"],
  [8, "sapt", 3, 3],
  [9, "chelt", 5, 3, "money"],
  [10, "maine", 4, 3, "next"],
  [11, "echil", 3, 3, "bal"],
  [12, "prez", 5, 3],
  [13, "ture", 4, 3],
  [14, "sem", 3, 3],
  // Apar doar dacă folosești partea aceea a aplicației.
  [15, "prio", 3, 3, "top", () => Object.values((S.zi && S.zi.d) || {}).some((q) => q.t0 || q.t1 || q.t2)],
  [16, "obic", 3, 3, "", () => !!ziList("hab").length],
  [17, "sala", 3, 3, "", () => !!(S.gym && ((S.gym.ses || []).length || (S.gym.sch || []).length))],
  [18, "manc", 3, 3, "food", () => !!(S.food && (S.food.log || []).length)],
];
// Tablouri gata făcute, de pus peste panoul de acum: [felul, coloane, rânduri, opțiuni]. Și ele umplu un dreptunghi.
const WG_SETS = {
  student: {
    n: "Student",
    d: "Cursuri, prezență, teme și examene",
    l: [
      ["scrie", 12, 1],
      ["acum", 3, 4],
      ["zi", 6, 5],
      ["teme", 3, 5],
      ["exam", 3, 4],
      ["prez", 6, 3],
      ["sem", 3, 3],
      ["medie", 3, 3],
      ["sapt", 5, 3],
      ["maine", 4, 3],
    ],
  },
  sesiune: {
    n: "Sesiune",
    d: "Examenele, temele rămase, somnul și pauzele",
    l: [
      ["acum", 4, 3],
      ["exam", 4, 3],
      ["sem", 4, 3],
      ["zi", 8, 5],
      ["teme", 4, 5],
      ["medie", 3, 3],
      ["somn", 3, 3],
      ["obic", 3, 3],
      ["echil", 3, 3],
    ],
  },
  munca: {
    n: "Ture și bani",
    d: "Orele lucrate, plata și cheltuielile",
    l: [
      ["acum", 3, 3],
      ["munca", 3, 2],
      ["bani", 3, 2],
      ["bonuri", 3, 2],
      ["ture", 4, 4],
      ["chelt", 5, 4],
      ["sapt", 3, 3],
      ["categ", 4, 3],
      ["plati", 4, 3],
      ["maine", 4, 3],
    ],
  },
  viata: {
    n: "Echilibru",
    d: "Somn, sală, mâncare, obiceiuri și jurnal",
    l: [
      ["salut", 12, 2],
      ["somn", 4, 3],
      ["obic", 4, 3],
      ["sala", 4, 3],
      ["manc", 3, 2],
      ["apa", 3, 2],
      ["citit", 3, 2],
      ["stare", 3, 2],
      ["prio", 4, 3],
      ["obiect", 4, 3],
      ["echil", 4, 3],
      ["rand", 12, 2],
    ],
  },
  mic: {
    n: "Esențial",
    d: "Doar ce urmează azi",
    l: [
      ["acum", 4, 4],
      ["zi", 8, 6],
      ["teme", 4, 5],
      ["maine", 8, 3],
    ],
  },
};
const WG_COLS = 12,
  WG_MAXH = 10,
  WG_MAX = 120,
  BD_MAX = 12;

// ===== Citirea (nu schimbă starea) =====
const uiGet = () => (S.ui && typeof S.ui == "object" ? S.ui : {}),
  uiSort = (a, b) => a.o - b.o || a.id - b.id,
  bdList = () => {
    const l = uiGet().bd;
    return Array.isArray(l) && l.length ? l.slice().sort(uiSort) : [{ id: 1, n: "Azi", o: 0 }];
  },
  wgAll = () => (Array.isArray(uiGet().wg) ? uiGet().wg : wgDefault()),
  wgList = (b) =>
    wgAll()
      .filter((q) => q.b == b)
      .sort(uiSort),
  wgGet = (id) => wgAll().find((q) => q.id == id) || null;
// Tabloul de la început. Când lipsește ceva din el (părți ascunse în varianta veche sau pe care nu le folosești), vecinii
// se lățesc, ca să nu rămână goluri. Rezultatul e ținut minte, fiindcă se cere de mai multe ori la o redesenare.
const wgDef0 = { k: "", l: [] };
function wgDefault() {
  const hide = ((S.cfg && S.cfg.azi) || {}).hide || [],
    on = WG_DEF.filter((q) => !(q[4] && hide.includes(q[4])) && (!q[5] || q[5]())),
    k = on.map((q) => q[0]).join();
  if (wgDef0.k != k) {
    wgDef0.k = k;
    wgDef0.l = wgFill(
      on.map(([id, t, w, h]) => ({ id, t, w, h })),
      WG_COLS,
    );
  }
  return wgDef0.l.map(({ q, w, h }, i) => ({ id: q.id, b: 1, t: q.t, w, h, o: i }));
}
// Opțiunile unui widget, cu valorile de la început unde n-ai ales sau unde valoarea nu mai e bună.
function wgOpts(w) {
  const o = {},
    x = w.x || {};
  ((WG[w.t] || {}).x || []).forEach((q) => (o[q.k] = wgVal(q, x[q.k])));
  return o;
}
function wgVal(q, v) {
  if (v == null) return q.d;
  if (q.t == "sel") return q.l.some((l) => l[0] == String(v)) ? String(v) : q.d;
  if (q.t == "bool") return v ? 1 : 0;
  if (q.t == "num") return num(v, q.a, q.b, q.d);
  // Și o zi care nu există (31 februarie) trece de isK().
  if (q.t == "day") return isK(v) && !isNaN(kDate(v)) && iso(kDate(v)) == v ? v : q.d;
  if (q.t == "set") return Array.isArray(v) ? [...new Set(v)].filter((k) => q.l.some((l) => l[0] == k)) : q.d;
  return ttCut(String(v), q.b || 200);
}
// Cele mai mici și mai mari mărimi permise.
const wgFit = (t, w, h) => {
  const g = WG[t] || { mw: 2, mh: 1 };
  return [Math.max(g.mw, Math.min(WG_COLS, Math.round(w))), Math.max(g.mh, Math.min(WG_MAXH, Math.round(h)))];
};
// Pe telefon: jumătate din lățime? (1 = jumătate, 2 = toată, 3 = ascuns; fără alegere, după fel și mărime)
const wgHalf = (w) => (w.p || ((WG[w.t] || {}).p == 2 || w.w > 6 ? 2 : 1)) == 1;

// ===== Locul widgeturilor pe panou =====
// list = widgeturile în ordinea lor → [{ q: widgetul, x, y, w, h }], cu x și y de la 0.
// 12 coloane (ecran mare): exact mărimile alese; un widget mic urcă într-un loc liber de mai sus.
// 6 coloane (ecran mediu): lățimile se adaptează, ca nimic să nu fie prea îngust și să nu rămână goluri.
// 2 coloane (telefon): înălțimea vine din conținut, iar jumătățile stau două câte două.
const wgLay = (list, cols) => (cols == 2 ? wgPairs(list) : cols < WG_COLS ? wgFill(list, cols) : wgDense(list));
function wgDense(list) {
  // rows[y] = coloanele ocupate din rândul y, câte un bit; full = câte rânduri de sus sunt deja pline.
  const rows = [],
    busy = (m, y, h) => {
      for (let i = y; i < y + h; i++) if (rows[i] & m) return true;
      return false;
    };
  let full = 0;
  return list.map((q) => {
    const m = (1 << q.w) - 1;
    while (rows[full] == (1 << WG_COLS) - 1) full++;
    let x = 0,
      y = full;
    while (busy(m << x, y, q.h))
      if (++x + q.w > WG_COLS) {
        x = 0;
        y++;
      }
    for (let i = y; i < y + q.h; i++) rows[i] |= m << x;
    return { q, x, y, w: q.w, h: q.h };
  });
}
function wgPairs(list) {
  let y = 0,
    lone = null;
  const out = list.map((q) => {
    const half = wgHalf(q);
    if (half && lone) {
      const p = { q, x: 1, y: lone.y, w: 1, h: 1 };
      lone = null;
      return p;
    }
    const p = { q, x: 0, y: y++, w: half ? 1 : 2, h: 1 };
    if (half) lone = p;
    return p;
  });
  // O jumătate rămasă singură ia toată lățimea.
  if (lone) lone.w = 2;
  return out;
}
// Ia mereu cel mai de sus loc liber și îl umple exact cu unul până la patru dintre următoarele widgeturi, la lățimile
// cele mai apropiate de cele alese. Când niciunul nu se potrivește, se lungesc cele de deasupra. Așa nu apar goluri.
function wgFill(list, cols) {
  const left = list.slice(),
    top = Array(cols).fill(0),
    out = [],
    auto = cols < WG_COLS,
    // O coloană din 6 e cam cât o coloană și jumătate din 12.
    want = (q) => (auto ? Math.min(cols, q.w * 0.68) : q.w),
    // Cât „costă” o altă lățime: mai îngust e mai rău decât mai lat.
    cost = (q, s) => {
      const r = Math.log(s / want(q));
      return r * r * (r < 0 ? 2.2 : 1);
    };
  while (left.length) {
    const y = Math.min(...top),
      x = top.indexOf(y),
      near = Math.min(5, left.length);
    let n = 1,
      best = null;
    while (top[x + n] == y) n++;
    const add = (c, pick) => {
        if (!best || c / pick.length < best.c - 1e-9) best = { c: c / pick.length, pick };
      },
      // pick = [[indicele din left, lățimea], …]; sărirea peste un widget costă puțin, ca ordinea ta să conteze.
      go = (room, from, pick, sum) => {
        for (let i = from; i < near; i++)
          for (let s = auto ? 2 : (WG[left[i].t] || { mw: 2 }).mw; s <= room; s++) {
            const own = cost(left[i], s),
              c = sum + own + 0.05 * (i - from),
              next = pick.concat([[i, s]]);
            if (own > 0.5 && s < cols) continue;
            if (s == room) add(c, next);
            else if (next.length == left.length) add(c + 0.3 * next.length, next);
            else if (room - s > 1 && next.length < 4) go(room - s, i + 1, next, c);
          }
      };
    go(n, 0, [], 0);
    const lv = Math.min(x ? top[x - 1] : Infinity, x + n < cols ? top[x + n] : Infinity);
    if (lv < Infinity && (!best || (best.c > 0.45 && lv - y < 4))) {
      out.forEach((p) => p.y + p.h == y && p.x >= x && p.x < x + n && (p.h += lv - y));
      top.fill(lv, x, x + n);
      continue;
    }
    let at = x;
    best.pick.forEach(([i, w]) => {
      const q = left[i];
      out.push({ q, x: at, y, w, h: q.h });
      top.fill(y + q.h, at, at + w);
      at += w;
    });
    left.splice(0, left.length, ...left.filter((_, i) => !best.pick.some((p) => p[0] == i)));
  }
  return out;
}

// ===== Schimbările (se cheamă din act(), ca să se poată anula) =====
// Fiecare întoarce false sau null, fără să atingă starea, când n-are ce schimba.
function UI() {
  const u = (S.ui = uiGet());
  if (!Array.isArray(u.wg)) u.wg = wgDefault();
  if (!Array.isArray(u.bd) || !u.bd.length) u.bd = bdList();
  return u;
}
const bdGet = (id) => bdList().find((q) => q.id == id) || null,
  // Câte widgeturi mai încap, pe toate panourile.
  wgRoom = () => WG_MAX - wgAll().length;
// Pune widgetul q între celelalte de pe panou (l), pe poziția `at`. Se schimbă doar ordinea lui: așa o mutare de aici și o
// ștergere de pe alt dispozitiv se combină fără să se strice una pe alta.
function wgPlace(q, l, at) {
  const a = l[at - 1],
    b = l[at];
  q.o = a && b ? (a.o + b.o) / 2 : a ? a.o + 1 : b ? b.o - 1 : 0;
  // Vecini cu aceeași ordine (după o combinare) sau prea apropiați: numerotăm din nou tot panoul.
  if (a && b && b.o - a.o < 1e-3) [...l.slice(0, at), q, ...l.slice(at)].forEach((y, i) => (y.o = i));
}
function wgAdd(t, b, at = null, x = null, w = 0, h = 0) {
  if (!Object.hasOwn(WG, t) || !bdGet(b) || wgRoom() < 1) return null;
  UI();
  const l = wgList(b),
    [cw, ch] = wgFit(t, w || WG[t].w, h || WG[t].h),
    q = { id: newId(), b: +b, t, w: cw, h: ch, o: 0 };
  if (x) q.x = JSON.parse(JSON.stringify(x));
  wgPlace(q, l, at == null ? l.length : at);
  uiGet().wg.push(q);
  return q;
}
function wgDel(id) {
  if (!wgGet(id)) return false;
  const u = UI();
  u.wg = u.wg.filter((q) => q.id != id);
}
// Mută widgetul pe poziția `at` (indicele din lista fără el) a panoului b.
function wgMove(id, at, b = null) {
  const was = wgGet(id),
    to = b == null ? was && was.b : +b;
  if (!was || !bdGet(to)) return false;
  const rest = () => wgList(to).filter((y) => y.id != id),
    i = Math.max(0, Math.min(rest().length, at));
  if (was.b == to && wgList(to).findIndex((y) => y.id == id) == i) return false;
  UI();
  const q = wgGet(id);
  q.b = to;
  wgPlace(q, rest(), i);
}
function wgSize(id, w, h) {
  const q = wgGet(id);
  if (!q) return false;
  const [cw, ch] = wgFit(q.t, w, h);
  if (q.w == cw && q.h == ch) return false;
  UI();
  Object.assign(wgGet(id), { w: cw, h: ch });
}
// Schimbă titlul (n), nuanța (c), lățimea pe telefon (p) sau o opțiune (x: { cheie: valoare }); null = ca la început.
// Ce e gol, nu mai e bun sau e la fel ca la început nu rămâne în date.
function wgSet(id, d) {
  const was = wgGet(id);
  if (!was) return false;
  const q = Object.assign({}, was, { x: Object.assign({}, was.x, d.x) });
  ["n", "c", "p"].forEach((k) => k in d && (q[k] = d[k]));
  ((WG[q.t] || {}).x || []).forEach((y) => y.k in (d.x || {}) && eq(q.x[y.k], y.d) && delete q.x[y.k]);
  const r = uiCleanW(q, 0);
  if (eq(r, was)) return false;
  const u = UI();
  u.wg = u.wg.map((y) => (y.id == was.id ? r : y));
}
// Dublează un widget care poate apărea de mai multe ori; copia stă imediat după el.
function wgCopy(id) {
  const q = wgGet(id);
  if (!q || !(WG[q.t] || {}).multi) return null;
  const n = wgAdd(q.t, q.b, wgList(q.b).findIndex((y) => y.id == q.id) + 1, q.x, q.w, q.h);
  if (n) ["n", "c", "p"].forEach((k) => q[k] != null && (n[k] = q[k]));
  return n;
}
// Potrivește mărimile și ordinea, ca să nu rămână goluri pe panou.
function wgTidy(b) {
  const l = wgList(b),
    r = wgFill(
      l.filter((q) => WG[q.t]),
      WG_COLS,
    ),
    ids = r.map((p) => p.q.id).concat(l.filter((q) => !WG[q.t]).map((q) => q.id));
  if (ids.join() == l.map((q) => q.id).join() && r.every((p) => p.q.w == p.w && p.q.h == p.h)) return false;
  UI();
  r.forEach((p) => Object.assign(wgGet(p.q.id), { w: p.w, h: Math.min(WG_MAXH, p.h) }));
  ids.forEach((id, i) => (wgGet(id).o = i));
}
const bdText = (n) => ttCut(String(n == null ? "" : n).trim(), 24).trim();
function bdAdd(name) {
  if (bdList().length >= BD_MAX) return null;
  const u = UI(),
    q = { id: newId(), n: bdText(name) || "Panou", o: Math.max(...u.bd.map((y) => y.o)) + 1 };
  u.bd.push(q);
  return q;
}
// Scoate panoul cu tot cu widgeturile lui; ultimul panou rămâne.
function bdDel(id) {
  if (!bdGet(id) || bdList().length < 2) return false;
  const u = UI();
  u.bd = u.bd.filter((q) => q.id != id);
  u.wg = u.wg.filter((q) => q.b != id);
}
function bdName(id, n) {
  const q = bdGet(id),
    t = bdText(n);
  if (!q || !t || q.n == t) return false;
  UI().bd.find((y) => y.id == id).n = t;
}
// Mută panoul cu un loc la stânga (-1) sau la dreapta (1).
function bdMove(id, n) {
  const i = bdList().findIndex((q) => q.id == id),
    j = i + n;
  if (i < 0 || j < 0 || j >= bdList().length) return false;
  UI();
  const l = bdList();
  [l[i], l[j]] = [l[j], l[i]];
  l.forEach((q, k) => (q.o = k));
}
// Pune pe panou un tablou gata făcut (cheia din WG_SETS) sau cel de la început (null).
function bdFill(id, key = null) {
  const set = key ? (Object.hasOwn(WG_SETS, key) ? WG_SETS[key].l : null) : wgDefault(),
    keep = wgAll().filter((q) => q.b != id);
  if (!bdGet(id) || !set || keep.length + set.length > WG_MAX) return false;
  // Singurul panou, adus la tabloul de la început: ca și cum n-ai fi schimbat nimic, deci urmează mereu ce folosești.
  if (!key && id == 1 && bdList().length == 1) {
    if (!Array.isArray(uiGet().wg)) return false;
    delete S.ui.wg;
    if (bdGet(1).n == "Azi") delete S.ui.bd;
    return;
  }
  const u = UI(),
    // Id-urile de la început sunt doar ale primului panou; pe altul, copiile primesc id-uri noi.
    used = new Set(keep.map((q) => q.id));
  u.wg = keep;
  if (key) set.forEach(([t, w, h, x]) => wgAdd(t, id, null, x || null, w, h));
  else set.forEach((q) => u.wg.push(Object.assign(q, { b: +id, id: id == 1 && !used.has(q.id) ? q.id : newId() })));
}

// ===== Paginile din navigare =====
// Azi și Setări rămân mereu; restul se pot ascunde. → { on: ordinea celor vizibile, off: cele ascunse }.
const UI_NAV = ["a", "t", "f", "w", "m", "g", "n", "j"];
function uiNav() {
  const v = uiGet().nav || {},
    o = (Array.isArray(v.o) ? v.o : []).filter((k) => UI_NAV.includes(k)),
    all = o.concat(UI_NAV.filter((k) => !o.includes(k))),
    off = (Array.isArray(v.h) ? v.h : []).filter((k) => k != "a" && UI_NAV.includes(k));
  return { on: all.filter((k) => !off.includes(k)), off: all.filter((k) => off.includes(k)), st: v.st || "" };
}

// ===== Validarea la import și sincronizare (din clean(), core/backup.js) =====
// Un widget pe care varianta asta nu-l cunoaște (pus de una mai nouă, pe alt dispozitiv) rămâne în date.
function uiCleanW(q, i) {
  if (!q || typeof q != "object" || !/^[a-z][a-z0-9]{1,15}$/.test(q.t)) return null;
  const known = Object.hasOwn(WG, q.t),
    size = [num(q.w, 1, WG_COLS, known ? WG[q.t].w : 3), num(q.h, 1, WG_MAXH, known ? WG[q.t].h : 2)],
    [w, h] = known ? wgFit(q.t, ...size) : size.map(Math.round),
    r = {
      id: Math.floor(num(q.id, 1, 9e15, 1e15 + 11000 + i)),
      b: Math.floor(num(q.b, 1, 9e15, 1)),
      t: q.t,
      w,
      h,
      o: num(q.o, -1e6, 1e6, i),
    },
    n = ttCut(String(q.n == null ? "" : q.n).trim(), 40).trim(),
    c = q.c == null || q.c === "" ? null : num(q.c, 0, 360, null);
  if (n) r.n = n;
  if (c != null) r.c = Math.round(c);
  if (q.p == 1 || q.p == 2 || q.p == 3) r.p = +q.p;
  const x = {};
  Object.keys(q.x && typeof q.x == "object" ? q.x : {})
    .filter((k) => /^[a-z0-9]{1,8}$/.test(k))
    .slice(0, 12)
    .forEach((k) => {
      const v = q.x[k];
      if (typeof v == "number" && isFinite(v)) x[k] = v;
      else if (typeof v == "string") x[k] = ttCut(v, 1000);
      else if (Array.isArray(v))
        x[k] = v.filter((y) => typeof y == "string" && /^[a-z0-9]{1,12}$/.test(y)).slice(0, 24);
    });
  if (Object.keys(x).length) r.x = x;
  return r;
}
function cleanUi(d) {
  const o = {},
    uniq = (l) => {
      const s = new Set();
      return l.filter((q) => q && !s.has(q.id) && s.add(q.id));
    };
  if (Array.isArray(d.bd)) {
    const l = uniq(
      d.bd.slice(0, BD_MAX).map((q, i) =>
        q && typeof q == "object"
          ? {
              id: Math.floor(num(q.id, 1, 9e15, 1e15 + 10000 + i)),
              n: bdText(q.n) || "Panou",
              o: Math.floor(num(q.o, 0, 1e4, i)),
            }
          : null,
      ),
    );
    if (l.length) o.bd = l;
  }
  if (Array.isArray(d.wg)) {
    const ids = new Set((o.bd || [{ id: 1 }]).map((q) => q.id));
    o.wg = uniq(d.wg.slice(0, WG_MAX).map(uiCleanW)).filter((q) => ids.has(q.b));
  }
  if (d.nav && typeof d.nav == "object") {
    const n = {},
      ks = (l) => [...new Set((Array.isArray(l) ? l : []).filter((k) => UI_NAV.includes(k)))];
    if (ks(d.nav.o).length) n.o = ks(d.nav.o);
    if (ks(d.nav.h).filter((k) => k != "a").length) n.h = ks(d.nav.h).filter((k) => k != "a");
    if (UI_NAV.includes(d.nav.st)) n.st = d.nav.st;
    if (Object.keys(n).length) o.nav = n;
  }
  const l = cleanLook(d.look);
  if (Object.keys(l).length) o.look = l;
  return o;
}
