// Mâncare: obiective personalizate (opționale), rezumatul săptămânii și sugestii (vezi docs/agents/spec-mancare.md).
// Toate calculele sunt funcții pure (testate în tests/unit/nut-*.test.js); render.js doar le afișează.
// Valorile sunt estimări orientative, nu sfat medical.
const NUT_ACT = [
  [1.2, "Sedentar"],
  [1.375, "Ușor activ (1–3 antrenamente/săpt.)"],
  [1.55, "Moderat (3–5)"],
  [1.725, "Foarte activ (6–7)"],
];
const NUT_GOALS = [
  ["cut", "Slăbire"],
  ["keep", "Menținere"],
  ["gain", "Masă musculară"],
];
const NUT_SEX = [
  ["m", "Bărbat"],
  ["f", "Femeie"],
  ["x", "Prefer să nu spun"],
];
// Pragul minim de calorii pentru țintele calculate.
const NUT_FLOOR = { m: 1500, f: 1200, x: 1350 };
const nutR5 = (x) => 5 * Math.round(x / 5),
  nutR10 = (x) => 10 * Math.round(x / 10),
  nutClamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
// Profilul opțional (S.cfg.body). Câmpurile invalide sunt scoase; câmpurile necunoscute nu se copiază.
// { mode: "manual"|"auto", goal: "cut"|"keep"|"gain", w: kg, h: cm, a: ani, sex: "m"|"f"|"x", act, pkg,
//   gymCarbs: 1, hk: 1 (ascunde caloriile), ckw: "AAAA-LL-ZZ" (săptămâna în care ai închis mesajul de check-in) }
function nutCleanBody(d) {
  const o = {},
    num = (x, lo, hi, dec) => {
      const v = typeof x == "number" || typeof x == "string" ? parseFloat(String(x).replace(",", ".")) : NaN;
      if (!isFinite(v) || v < lo || v > hi) return null;
      return dec ? Math.round(v * 10) / 10 : Math.round(v);
    };
  if (!d || typeof d != "object") return o;
  if (d.mode == "auto" || d.mode == "manual") o.mode = d.mode;
  const goal = d.goal == "bulk" ? "gain" : d.goal;
  if (NUT_GOALS.some((g) => g[0] == goal)) o.goal = goal;
  const w = num(d.w, 35, 250, 1),
    h = num(d.h, 130, 220),
    a = num(d.a, 18, 90);
  if (w != null) o.w = w;
  if (h != null) o.h = h;
  if (a != null) o.a = a;
  if (NUT_SEX.some((s) => s[0] == d.sex)) o.sex = d.sex;
  if (NUT_ACT.some((x) => x[0] === +d.act)) o.act = +d.act;
  const pkg = num(d.pkg, 1.6, 2.2, 1);
  if (pkg != null) o.pkg = pkg;
  if (d.gymCarbs) o.gymCarbs = 1;
  if (d.hk) o.hk = 1;
  if (typeof d.ckw == "string" && /^\d{4}-\d\d-\d\d$/.test(d.ckw)) o.ckw = d.ckw;
  return o;
}
// Profilul curent (fără să-l creeze).
const nutBody = () => (S.cfg && S.cfg.body) || {};
// Mifflin-St Jeor → ținte de pornire. null dacă lipsesc date sau vârsta e sub 18 ani.
// p = { goal, w, h, a, sex, act, pkg? } → { bmr, tdee, kcal, p, c, f, note? }
function nutCalc(p) {
  if (!p || !(p.a >= 18) || !(p.w > 0) || !(p.h > 0) || !NUT_FLOOR[p.sex] || !(p.act > 0)) return null;
  const goal = NUT_GOALS.some((g) => g[0] == p.goal) ? p.goal : "keep",
    bmr = 10 * p.w + 6.25 * p.h - 5 * p.a + { m: 5, f: -161, x: -78 }[p.sex],
    tdee = bmr * p.act,
    lo = Math.max(NUT_FLOOR[p.sex], bmr);
  let kcal = 50 * Math.round(Math.max(tdee * { cut: 0.85, keep: 1, gain: 1.1 }[goal], lo) / 50);
  // Rotunjirea la 50 nu are voie să coboare sub prag sau sub BMR.
  if (kcal < lo) kcal += 50;
  // Pentru IMC ≥ 30, proteinele și grăsimile se raportează la o greutate de referință.
  const wr = p.w / Math.pow(p.h / 100, 2) >= 30 ? 25 * Math.pow(p.h / 100, 2) : p.w,
    pkg = p.pkg >= 1.6 && p.pkg <= 2.2 ? p.pkg : goal == "cut" ? 2 : 1.8,
    P = nutR5(pkg * wr);
  let F = nutR5(Math.max(0.6 * wr, (0.25 * kcal) / 9)),
    C = nutR5((kcal - 4 * P - 9 * F) / 4);
  let note = "";
  if (C < 100) {
    // Grăsimile coboară la minimul de 0,6 g/kg (greutatea de referință) înainte de carbohidrați.
    F = nutR5(0.6 * wr);
    C = nutR5((kcal - 4 * P - 9 * F) / 4);
  }
  if (C < 0) {
    // Proteinele + grăsimile depășesc singure caloriile: urcăm caloriile cât să se potrivească macro-urile.
    kcal = 50 * Math.ceil((4 * P + 9 * F) / 50);
    C = Math.max(0, nutR5((kcal - 4 * P - 9 * F) / 4));
    note = "Caloriile au fost mărite ca să acopere proteinele și grăsimile minime.";
  }
  const r = { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, p: P, c: C, f: F };
  if (note) r.note = note;
  return r;
}
// Zi de sală: antrenament planificat (gyPlanned, de la tabul Sală) sau deja notat în S.gym.ses.
function nutGymDay(d) {
  try {
    if (typeof gyPlanned == "function" && (gyPlanned(d) || []).length) return true;
  } catch (x) {}
  return !!(S.gym && Array.isArray(S.gym.ses) && S.gym.ses.some((s) => s && s.d == d));
}
// Plusul de carbohidrați într-o zi de sală (opțiunea „Mai mulți carbohidrați în zilele de sală”).
const nutGymBump = (c) => nutR5(0.15 * c);
// Țintele unei zile: obiectivele din S.food.goal, plus carbohidrați în zilele de sală (dacă ai ales).
function nutTargets(d) {
  const g = Object.assign({}, ND().goal),
    gc = nutBody().gymCarbs && nutGymDay(d) ? nutGymBump(g.c) : 0;
  g.gym = gc;
  g.c += gc;
  g.kcal += 4 * gc;
  return g;
}
// Ziua în format compact pentru rezumat: { t: totaluri, n: câte intrări cu valori, w: apă }.
// Mesele „de calculat” (fără valori) nu se numără.
function nutDayStat(d) {
  const { by, t } = nutDay(d);
  let n = 0;
  for (const k in by) by[k].forEach((r) => (n += (r.e.txt ? r.e.v : r.it) ? 1 : 0));
  return { d, t, n, w: ND().water[d] || 0 };
}
// Lunea din săptămâna care conține data d.
const nutMonday = (d) => nshift(d, -((new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7));
// Rezumatul săptămânii (funcție pură). days = 7 × { d, t, n, w, g: ținta zilei }.
// floor = pragul pentru check-in; hk = „Ascunde caloriile” (fără observația despre calorii).
// Întoarce statistici + ≤3 observații neutre și `check` (mesajul blând).
function nutWeekSum(days, floor = 1200, hk = false) {
  const L = days.filter((x) => x.n > 0),
    n = L.length,
    pOk = (x) => x.g.p > 0 && x.t.p >= 0.9 * x.g.p,
    dots = days.map((x) => (x.n > 0 ? (pOk(x) ? 1 : 0) : -1)),
    o = { n, dots, ins: [], check: false };
  if (n < 3) return o;
  const avg = (fn) => L.reduce((s, x) => s + fn(x), 0) / n;
  o.kcal = Math.round(avg((x) => x.t.kcal));
  o.tk = Math.round(avg((x) => x.g.kcal));
  o.p = Math.round(avg((x) => x.t.p));
  o.tp = Math.round(avg((x) => x.g.p));
  o.pOk = L.filter(pOk).length;
  // Check-in: ≥3 zile cu ≥3 intrări și sub 60% din țintă (sau sub prag).
  o.check = L.filter((x) => x.n >= 3 && (x.t.kcal < 0.6 * x.g.kcal || x.t.kcal < floor)).length >= 3;
  const ins = [];
  if (o.pOk < n / 2)
    ins.push(
      "Proteina a fost sub țintă în " + (n - o.pOk) + " din " + n + " zile notate. Idee: un iaurt sau ton la o masă.",
    );
  if (n < 5) ins.push("Ai notat " + n + " zile. Rezumatul e mai precis cu mai multe zile (fără presiune).");
  const dk = o.tk ? (o.kcal - o.tk) / o.tk : 0;
  // Cu „Ascunde caloriile” pornit nu vorbim deloc despre calorii.
  if (!hk && Math.abs(dk) > 0.1)
    ins.push(
      "Media caloriilor a fost cu ~" + Math.round(Math.abs(dk) * 100) + "% " + (dk > 0 ? "peste" : "sub") + " țintă.",
    );
  const wAvg = avg((x) => x.w),
    wT = avg((x) => x.g.water || 0);
  if (wT && wAvg < 0.75 * wT) ins.push("Apa: în medie " + Math.round(wAvg) + " din " + Math.round(wT) + " pahare.");
  if (o.pOk >= n / 2 && o.pOk >= Math.ceil(0.7 * n))
    ins.push("Proteina a fost la țintă în " + o.pOk + " din " + n + " zile.");
  o.ins = ins.slice(0, 3);
  return o;
}
// Rezumatul săptămânii care începe lunea `mon`, din jurnal.
function nutWeek(mon) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = nshift(mon, i);
    days.push(Object.assign(nutDayStat(d), { g: nutTargets(d) }));
  }
  return nutWeekSum(days, NUT_FLOOR[nutBody().sex] || 1200, !!nutBody().hk);
}
// „Ce să mai mănânc”: până la 3 idei din alimentele tale pentru ce a rămas din zi (funcție pură).
// items = lista de alimente, goal = ținta zilei, t = totalul zilei, fav = Set cu id-urile recente.
// → [{ it, q: porția, a: valorile porției, k: macro-ul urmărit }]
function nutSuggest(items, goal, t, fav = new Set(), n = 3) {
  const rem = {};
  ["kcal", "p", "c", "f"].forEach((k) => (rem[k] = (goal[k] || 0) - (t[k] || 0)));
  if (rem.kcal < 150) return [];
  // Macro-ul cu cel mai mare rest relativ; la egalitate, proteinele.
  let k = "p",
    best = -Infinity;
  ["p", "c", "f"].forEach((m) => {
    const r = goal[m] ? rem[m] / goal[m] : -Infinity;
    if (r > best + 1e-9) {
      best = r;
      k = m;
    }
  });
  const mul = { p: 4, c: 4, f: 9 }[k];
  return items
    .filter((it) => it && !it.del && it.kcal > 0 && !(it.per != "buc" && it.kcal > 800))
    .map((it) => {
      const q = it.per == "buc" ? 1 : nutClamp(nutR10((Math.min(rem.kcal * 0.6, 400) / it.kcal) * 100), 30, 200),
        a = nutAmt(it, q),
        s = ((mul * it[k]) / it.kcal) * (it.fav || fav.has(it.id) ? 1.15 : 1);
      return { it, q, a, k, s };
    })
    .filter((x) => x.a.kcal <= rem.kcal && x.s > 0)
    .sort((x, y) => y.s - x.s || x.it.name.localeCompare(y.it.name, "ro"))
    .slice(0, n);
}
// Contract pentru Azi: totalurile de azi și țintele → { kcal, p, c, f, tk, tp, tc, tf } (tk.. = ținte).
// null dacă tabul Mâncare n-a fost folosit încă (nu creează S.food).
function nutToday() {
  if (!S.food || typeof S.food != "object") return null;
  const d = mtoday(),
    { t } = nutDay(d),
    g = nutTargets(d),
    r = (x) => Math.round(x || 0);
  return { kcal: r(t.kcal), p: r(t.p), c: r(t.c), f: r(t.f), tk: r(g.kcal), tp: r(g.p), tc: r(g.c), tf: r(g.f) };
}
