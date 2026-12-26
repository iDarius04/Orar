// Starea aplicației (S), migrarea formatelor vechi și salvarea în localStorage.
// Versiunea formatului datelor. Crește la orice cheie sau câmp nou salvat, nu doar când se schimbă forma celor vechi:
// după ea își dă seama o versiune veche a aplicației că nu știe tot ce e în cont (vezi holdSync, sync/auth.js).
const DATA_V = 6,
  newer = (o) => !!o && +o.v > DATA_V;
// Migrare v2 -> v3: săptămânile nu mai sunt indici relativi la 26.10, ci data de luni (ex. "2026-10-26")
const wkOld = (i) => iso(new Date(OLDB0 + i * 7 * DAY));
function migrate(o) {
  if (!o || typeof o != "object") return o;
  if (!(o.v >= 3)) {
    const wp = {};
    for (const w in o.wp || {}) wp[/^\d+$/.test(w) ? wkOld(+w) : w] = o.wp[w];
    o.wp = wp;
    (o.ser || []).forEach((q) => {
      const ex = {};
      for (const w in q.ex || {}) ex[/^\d+$/.test(w) ? wkOld(+w) : w] = q.ex[w];
      q.ex = ex;
    });
    (o.one || []).forEach((q) => {
      if (typeof q.wk == "number") q.wk = wkOld(q.wk);
    });
    o.dx = {};
    o.v = 3;
  }
  if (o.v < 4) {
    o.dx = o.dx || {};
    o.v = 4;
  }
  if (o.v < 5) {
    o.exam = o.exam || {};
    o.v = 5;
  }
  if (o.v < DATA_V) o.v = DATA_V;
  return o;
}
// Starea goală: la prima pornire, la deconectare și la „fără cont”.
const freshState = () => ({
  v: DATA_V,
  dx: {},
  exam: {},
  par0: 1,
  struct: 1,
  showC: 1,
  col: {},
  base: {},
  wp: {},
  ser: [],
  one: [],
});
let S = freshState(),
  wk = 0;
try {
  const raw = localStorage.getItem("orar-v2"),
    j = JSON.parse(raw);
  if (j) {
    if (j.v == 3 && !localStorage.getItem("orar-backup-v3")) localStorage.setItem("orar-backup-v3", raw);
    if (!(j.v >= 3) && !localStorage.getItem("orar-backup-v2")) localStorage.setItem("orar-backup-v2", raw);
    S = Object.assign(S, migrate(j));
    if (!j.ts) S.ts = 1;
  }
} catch (e) {}
for (const c in L) if (S.base[c] == null) S.base[c] = DEF[c] || 0;
let UID = null,
  SB = null,
  wt = null,
  pt = null;
// Starea sincronizării, afișată în bara laterală și în Setări.
const SY = (x) => {
    $("sy").textContent = x;
  },
  SK = [
    "v",
    "dx",
    "exam",
    "par0",
    "struct",
    "showC",
    "col",
    "base",
    "wp",
    "ser",
    "one",
    "ts",
    "money",
    "dl",
    "food",
    "gym",
    "cfg",
    "zi",
    "fac",
    "work",
    "todo",
    "ui",
  ];
const pack = () => {
  const o = {};
  SK.forEach((k) => (o[k] = S[k]));
  return JSON.parse(JSON.stringify(o));
};
const loc = () => {
  try {
    localStorage.setItem("orar-v2", JSON.stringify(S));
  } catch (e) {}
};
