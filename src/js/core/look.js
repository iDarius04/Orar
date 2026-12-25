// Aspectul ales de tine: culoarea principală, fundalul, cardurile, colțurile, spațierea, culorile categoriilor.
// Se sincronizează în S.ui.look; o copie stă pe dispozitiv, în localStorage["orar-look"], ca core/theme.js să o aplice
// înainte să se deseneze pagina. Fișierul nu are interfață și nu depinde de altele: se încarcă primul, în <head>.
// Nuanțele sunt unghiuri OKLCH (0–360): la aceeași luminozitate, textul rămâne la fel de lizibil cu orice nuanță.
const LK_DEF = { ac: 160, bg: "aura", cd: "sticla", rd: 1, dn: 1, gl: 1 },
  LK_BG = { aura: "Aură", grila: "Grilă", simplu: "Simplu" },
  LK_CD = { sticla: "Sticlă", plin: "Pline", contur: "Contur" },
  LK_RD = ["Drepte", "Rotunjite", "Rotunde"],
  LK_DN = ["Compactă", "Normală", "Aerisită"],
  // Accentele propuse; -1 = fără culoare (alb pe întuneric, negru pe lumină). Se poate alege și orice altă nuanță.
  LK_AC = [
    [160, "Verde"],
    [192, "Turcoaz"],
    [228, "Albastru"],
    [266, "Indigo"],
    [302, "Violet"],
    [346, "Roz"],
    [28, "Coral"],
    [74, "Chihlimbar"],
    [-1, "Neutru"],
  ],
  // Fundalul accentului neutru: un gri rece, nu verdele de la început.
  LK_GREY = 255,
  // Aspecte gata făcute. Schimbă doar cele patru lucruri scrise aici; restul rămâne cum l-ai ales. Niciunul nu are
  // accentul lângă roșu, ca butonul principal să nu pară unul de ștergere.
  LK_SETS = [
    ["Smarald", { ac: 160, bg: "aura", cd: "sticla", rd: 1 }],
    ["Safir", { ac: 228, bg: "grila", cd: "plin", rd: 1 }],
    ["Ametist", { ac: 302, bg: "aura", cd: "sticla", rd: 2 }],
    ["Cuarț roz", { ac: 346, bg: "simplu", cd: "plin", rd: 2 }],
    ["Chihlimbar", { ac: 74, bg: "grila", cd: "contur", rd: 0 }],
    ["Grafit", { ac: -1, bg: "simplu", cd: "plin", rd: 0 }],
  ],
  // Categoriile din viața ta și nuanța lor de la început. Ordinea e cea din grafice: vecinele se deosebesc și de
  // cine nu vede bine culorile (verificat cu deltaE OKLab, în ambele teme).
  LK_K = {
    work: ["Ture", 80],
    study: ["Studiu", 224],
    gym: ["Sală", 4],
    own: ["Personal", 286],
    task: ["Termene", 42],
  };
// Un întreg între a și b, dintr-un număr sau un text cu cifre; altfel null.
const lkNum = (v, a, b) =>
  (typeof v == "number" || (typeof v == "string" && v.trim())) && +v >= a && +v <= b ? Math.round(+v) || 0 : null;
// Validarea la import și sincronizare. Păstrează doar ce diferă de valorile de la început, deci „înapoi la început”
// înseamnă că lipsește cheia.
function cleanLook(d) {
  d = d && typeof d == "object" ? d : {};
  const o = {},
    put = (k, v) => v != null && v !== LK_DEF[k] && (o[k] = v),
    one = (list, v) => (typeof v == "string" && Object.hasOwn(list, v) ? v : null);
  put("ac", lkNum(d.ac, -1, 360));
  put("bg", one(LK_BG, d.bg));
  put("cd", one(LK_CD, d.cd));
  put("rd", lkNum(d.rd, 0, 2));
  put("dn", lkNum(d.dn, 0, 2));
  put("gl", lkNum(d.gl, 0, 1));
  const k = {},
    dk = d.k && typeof d.k == "object" ? d.k : {};
  for (const c in LK_K) {
    const v = lkNum(dk[c], 0, 360);
    if (v != null && v != LK_K[c][1]) k[c] = v;
  }
  if (Object.keys(k).length) o.k = k;
  return o;
}
// Aspectul complet, cu valorile de la început unde n-ai ales nimic.
function lkFull(d) {
  const o = Object.assign({}, LK_DEF, cleanLook(d)),
    k = o.k || {};
  o.k = {};
  for (const c in LK_K) o.k[c] = k[c] != null ? k[c] : LK_K[c][1];
  return o;
}
// Cât de departe sunt două nuanțe pe cerc: 0–180.
const lkGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// Numele celei mai apropiate culori: scris lângă cursor, ca nuanța să nu fie spusă doar prin culoare.
const LK_NAMES = LK_AC.filter((q) => q[0] >= 0).concat([
  [4, "Zmeuriu"],
  [48, "Portocaliu"],
  [98, "Galben"],
  [126, "Verde crud"],
  [326, "Magenta"],
]);
const lkName = (h) =>
  h < 0 ? "Neutru" : LK_NAMES.reduce((a, b) => (lkGap(b[0], h) < lkGap(a[0], h) ? b : a), LK_NAMES[0])[1];
// Perechile de categorii cu nuanțe prea apropiate ca să se deosebească pe un grafic: [[„Ture”, „Termene”], …].
function lkTwins(k) {
  const ks = Object.keys(LK_K);
  return ks.flatMap((a, i) =>
    ks
      .slice(i + 1)
      .filter((b) => lkGap(k[a], k[b]) < 20)
      .map((b) => [LK_K[a][0], LK_K[b][0]]),
  );
}
