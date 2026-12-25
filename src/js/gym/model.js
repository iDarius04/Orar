// Sală: starea (S.gym), creată la prima folosire, și validarea ei (cleanGym). Vezi docs/agents/plan-data.md.
// S.gym = {
//   ex:  [{ id, name, mg, g?, bw?, fav?, del? }]   catalogul; primele SALA_EX.length au id-urile fixe 1..n
//   pl:  [{ id, name, note?, ser?, it: [{ id, e, n, r: [min, max], kg?, rs? }] }]   programe proprii
//   ses: [{ id, d, pl?, ser?, s, e?, note?, ex: [{ id, e, st: [[rep, kg, încălzire?], …] }] }]   (fără `e` = în curs)
//   sch: [{ id, dow: 0–6 (luni = 0), s: oră zecimală, dur: minute, pl }]   antrenamente planificate în orar
//   set: { tm: 1 | 0 }   cronometrul de pauză
// }
// Recordurile, sugestiile, volumul și progresul se calculează din `ses` la desenare; nu se salvează.
const GY_MG = ["push", "pull", "legs", "core", "cardio", "other"];
const GD = () => {
  const g = (S.gym = S.gym && typeof S.gym == "object" ? S.gym : {});
  // Același seed pe orice dispozitiv (id = poziție + 1), deci m3 vede două creări identice ca egale.
  if (!Array.isArray(g.ex)) g.ex = SALA_EX.map((x, i) => ({ id: i + 1, name: x[1], mg: GY_GR[x[2]][1] }));
  for (const k of ["pl", "ses", "sch"]) if (!Array.isArray(g[k])) g[k] = [];
  if (!g.set || typeof g.set != "object") g.set = { tm: 1 };
  return g;
};
// Număr în format românesc: 62,5 (fără zecimale inutile).
const gyKg = (x) => (Math.round(x * 100) / 100).toLocaleString("ro-RO", { maximumFractionDigits: 2 });
// ---- validare ----
const gyInt = (x, lo, hi) => (Number.isInteger(x) && x >= lo && x <= hi ? x : null),
  gyNumIn = (x, lo, hi) => (typeof x == "number" && isFinite(x) && x >= lo && x <= hi ? x : null),
  gyStr = (x, n) => (typeof x == "string" ? x.trim().slice(0, n) : ""),
  gyRefId = (x) => gyInt(x, 1, 9e15 - 1);
// Id-uri: întregi pozitive < 9e15. Lipsă/greșit → 1e15 + poziție (determinist, ca cleanGym(cleanGym(x)) == cleanGym(x)).
// Un id repetat în aceeași listă e eliminat (m3 combină listele după id).
function gyList(a, max, fn) {
  const out = [],
    seen = new Set();
  (Array.isArray(a) ? a : []).forEach((x, i) => {
    if (!x || typeof x != "object" || Array.isArray(x)) return;
    const id = gyRefId(x.id) || 1e15 + i;
    if (seen.has(id)) return;
    const o = fn(x);
    if (!o) return;
    seen.add(id);
    out.push(Object.assign({ id }, o));
  });
  return max ? out.slice(0, max) : out;
}
const gyClock = (x) => (x == null ? null : gyNumIn(x, 0, 24) == null ? NaN : Math.round(x * 60) / 60);
function cleanGym(d) {
  d = d && typeof d == "object" ? d : {};
  const o = {};
  o.ex = gyList(d.ex, 300, (x) => {
    const e = { name: gyStr(x.name, 40) || "Exercițiu", mg: GY_MG.includes(x.mg) ? x.mg : "other" };
    if (GY_GR[x.g]) e.g = x.g;
    if (x.bw) e.bw = 1;
    if (x.fav) e.fav = 1;
    if (x.del) e.del = 1;
    return e;
  });
  o.pl = gyList(d.pl, 30, (x) => {
    const p = { name: gyStr(x.name, 40) || "Program" };
    const note = gyStr(x.note, 120);
    if (note) p.note = note;
    if (gyRefId(x.ser)) p.ser = x.ser;
    p.it = gyList(x.it, 20, (r) => {
      const e = gyRefId(r.e),
        n = gyInt(r.n, 1, 10),
        lo = Array.isArray(r.r) ? gyInt(r.r[0], 1, 100) : null,
        hi = Array.isArray(r.r) ? gyInt(r.r[1], 1, 100) : null;
      if (!e || !n || !lo || !hi || lo > hi) return null;
      const row = { e, n, r: [lo, hi] };
      if (gyNumIn(r.kg, 0, 1000) != null) row.kg = Math.round(r.kg * 4) / 4;
      if (gyInt(r.rs, 15, 600)) row.rs = r.rs;
      return row;
    });
    return p;
  });
  // Sesiunile valide, sortate stabil după dată; păstrăm doar cele mai noi 1500.
  const ses = gyList(d.ses, 0, (x) => {
    if (!isK(x.d) || x.d < "2000-01-01" || x.d > "2100-12-31") return null;
    const s = { d: x.d };
    if (gyRefId(x.pl)) s.pl = x.pl;
    if (gyRefId(x.ser)) s.ser = x.ser;
    const a = gyClock(x.s),
      b = gyClock(x.e);
    // `s` fără `e` = antrenamentul în curs; `e` singur sau e ≤ s nu are sens și se renunță la ore.
    if (a != null && !isNaN(a) && (b == null || (!isNaN(b) && b > a))) {
      s.s = a;
      if (b != null) s.e = b;
    }
    const note = gyStr(x.note, 200);
    if (note) s.note = note;
    s.ex = gyList(x.ex, 20, (r) => {
      const e = gyRefId(r.e),
        // exercițiile pe timp (planșa) țin secunde în loc de repetări: până la 600 s
        maxR = e && SALA_EX[e - 1] && SALA_EX[e - 1][6] ? 600 : 100,
        st = (Array.isArray(r.st) ? r.st : [])
          .filter((t) => Array.isArray(t) && gyInt(t[0], 0, maxR) != null && gyNumIn(t[1], 0, 1000) != null)
          .slice(0, 15)
          .map((t) => (t[2] ? [t[0], Math.round(t[1] * 4) / 4, 1] : [t[0], Math.round(t[1] * 4) / 4]));
      return e && st.length ? { e, st } : null;
    });
    return s.ex.length || s.note ? s : null;
  });
  o.ses = ses
    .map((x, i) => [x, i])
    .sort((a, b) => (a[0].d < b[0].d ? -1 : a[0].d > b[0].d ? 1 : a[1] - b[1]))
    .map((x) => x[0])
    .slice(-1500);
  o.sch = gyList(d.sch, 21, (x) => {
    const dow = gyInt(x.dow, 0, 6),
      s = gyClock(x.s),
      dur = gyInt(x.dur, 15, 240),
      pl = gyRefId(x.pl);
    if (dow == null || s == null || isNaN(s) || s >= 24 || !dur) return null;
    const r = { dow, s, dur };
    if (pl) r.pl = pl;
    return r;
  });
  o.set = { tm: d.set && d.set.tm === 0 ? 0 : 1 };
  return o;
}
// ---- catalog și programe ----
// Exercițiul cu tot ce știm despre el: numele din S.gym.ex, plus pasul, „greutatea corpului” etc. din SALA_EX.
function gyEx(id) {
  const c = SALA_EX[id - 1],
    x = GD().ex.find((y) => y.id == id);
  if (!c && !x) return null;
  return {
    id,
    name: (x && x.name) || (c ? c[1] : "Exercițiu"),
    g: (x && x.g) || (c && c[2]) || "",
    bw: c ? !!c[4] : !!(x && x.bw),
    inc: c ? c[3] : 2.5,
    comp: c ? !!c[5] : false,
    sec: c ? !!c[6] : false,
    fav: !!(x && x.fav),
    del: !!(x && x.del),
  };
}
const gyExName = (id) => {
  const x = gyEx(id);
  return x ? x.name : "Exercițiu șters";
};
// O zi de antrenament: din programele de pornire (id 1–9) sau din cele proprii (S.gym.pl).
function gyDay(id) {
  for (const p of GY_TPL) for (const d of p.days) if (d.id == id) return { id, n: d.n, it: d.it, own: 0, prog: p.n };
  const p = GD().pl.find((x) => x.id == id);
  return p ? { id, n: p.name, it: p.it, own: 1, prog: "Programul meu" } : null;
}
// ---- calcule din sesiuni ----
// Sesiunile încheiate, cea mai veche prima (ordinea din vector nu contează: m3 pune întâi elementele locale).
const gySesSorted = () =>
  GD()
    .ses.filter((x) => x.e != null || x.id != gyLiveId())
    .slice()
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.s || 0) - (b.s || 0)));
// 1RM estimat (Epley), doar pentru 1–10 repetări; peste e inexact. Nu se cere niciodată un test de maxim real.
const gyE1 = (reps, kg) => (reps >= 1 && reps <= 10 && kg > 0 ? kg * (1 + reps / 30) : null);
const gyWork = (st) => (st || []).filter((t) => !t[2]);
// Cel mai bun set de lucru: cel cu 1RM estimat maxim; la greutatea corpului / secunde, cele mai multe repetări.
function gyBest(st, x) {
  let b = null;
  for (const t of gyWork(st)) {
    const v = x && (x.bw || x.sec) ? t[0] + t[1] / 1000 : gyE1(t[0], t[1]) || t[1] / 1000;
    if (!b || v > b.v) b = { reps: t[0], kg: t[1], v, e1: x && (x.bw || x.sec) ? null : gyE1(t[0], t[1]) };
  }
  return b;
}
// Ultimele seturi la un exercițiu, dintr-o sesiune de dinainte de `skipId`.
function gyLast(e, skipId) {
  const a = gySesSorted();
  for (let i = a.length - 1; i >= 0; i--) {
    if (a[i].id == skipId) continue;
    const r = a[i].ex.find((y) => y.e == e);
    if (r && gyWork(r.st).length) return { d: a[i].d, st: gyWork(r.st) };
  }
  return null;
}
// Istoricul unui exercițiu: [{ d, id, best }] câte unul pe sesiune.
function gyHist(e) {
  const x = gyEx(e),
    out = [];
  gySesSorted().forEach((s) => {
    const r = s.ex.filter((y) => y.e == e);
    if (!r.length) return;
    const b = gyBest(
      r.flatMap((y) => y.st),
      x,
    );
    if (b) out.push({ d: s.d, id: s.id, best: b });
  });
  return out;
}
// Datele graficului: o singură măsură pe toată linia. Dacă vreun set de lucru are peste 10 repetări
// (1RM estimat nu e valid acolo), folosim greutatea maximă; altfel 1RM estimat. La greutatea corpului /
// secunde: cele mai multe repetări. → { m: "e1" | "kg" | "rep", pts: [{ d, v }] }
function gyChartData(e, from = "") {
  const x = gyEx(e) || {},
    ses = gySesSorted()
      .filter((s) => s.d >= from)
      .map((s) => ({ d: s.d, st: gyWork(s.ex.filter((y) => y.e == e).flatMap((y) => y.st)) }))
      .filter((s) => s.st.length),
    m = x.bw || x.sec ? "rep" : ses.some((s) => s.st.some((t) => t[0] > 10)) ? "kg" : "e1";
  return {
    m,
    pts: ses.map((s) => ({
      d: s.d,
      v: Math.max(...s.st.map((t) => (m == "rep" ? t[0] : m == "kg" ? t[1] : gyE1(t[0], t[1]) || 0))),
    })),
  };
}
// Recordurile (PR) dintr-o sesiune față de toate cele dinainte: 1RM estimat nou, cea mai mare greutate,
// sau cele mai multe repetări la o greutate. Se calculează, nu se salvează. → [{ e, t: "1RM"|"kg"|"rep", v }]
function gyPRs(ses) {
  const prev = gySesSorted().filter(
    (s) => s.id != ses.id && (s.d < ses.d || (s.d == ses.d && (s.s || 0) < (ses.s || 0))),
  );
  const out = [];
  ses.ex.forEach((r) => {
    const st = gyWork(r.st);
    if (!st.length) return;
    const old = prev.flatMap((s) => s.ex.filter((y) => y.e == r.e).flatMap((y) => gyWork(y.st)));
    if (!old.length) return; // prima dată nu e „record”, doar început
    const x = gyEx(r.e),
      e1 = (a) => Math.max(0, ...a.map((t) => gyE1(t[0], t[1]) || 0)),
      kg = (a) => Math.max(...a.map((t) => t[1])),
      repAt = (a, w) => Math.max(-1, ...a.filter((t) => t[1] == w).map((t) => t[0]));
    if (!(x && (x.bw || x.sec)) && e1(st) > e1(old) + 1e-9) out.push({ e: r.e, t: "1RM", v: e1(st) });
    else if (kg(st) > kg(old)) out.push({ e: r.e, t: "kg", v: kg(st) });
    else if (st.some((t) => repAt(old, t[1]) >= 0 && t[0] > repAt(old, t[1])))
      out.push({ e: r.e, t: "rep", v: Math.max(...st.map((t) => t[0])) });
  });
  return out;
}
// Sugestia (progresie dublă) pentru rândul unui program: [min, max] repetări, `n` serii.
// 1) toate seriile de lucru au atins maximul → +pas (la greutatea corpului: +1 repetare până la maxim, apoi încărcare);
// 2) altfel aceeași greutate, +1 repetare la seria cea mai slabă; 3) sub minim 2 sesiuni la rând → −10%.
// Doar un indiciu: ce scrii tu are întâietate. → { kg, reps: [..n], why } sau null fără istoric.
function gySuggest(e, lo, hi, n, skipId) {
  const x = gyEx(e) || { inc: 2.5 },
    a = gySesSorted().filter((s) => s.id != skipId),
    hist = [];
  for (let i = a.length - 1; i >= 0 && hist.length < 2; i--) {
    const st = gyWork(a[i].ex.filter((y) => y.e == e).flatMap((y) => y.st));
    if (st.length) hist.push(st);
  }
  if (!hist.length) return null;
  const last = hist[0],
    kg = Math.max(...last.map((t) => t[1])),
    top = last.filter((t) => t[1] == kg),
    inc = x.inc || 2.5,
    rnd = (v) => Math.max(0, Math.round(v / inc) * inc),
    below = (st) => Math.max(...st.map((t) => t[0])) < lo;
  if (hist.length == 2 && below(hist[0]) && below(hist[1]) && kg > 0)
    return { kg: rnd(kg * 0.9), reps: Array(n).fill(lo), why: "−10%, reconstruiești" };
  if (last.every((t) => t[0] >= hi))
    return { kg: Math.min(1000, kg + inc), reps: Array(n).fill(lo), why: "+" + gyKg(inc) + " kg" };
  const reps = Array.from({ length: n }, (_, i) => (top[i] ? top[i][0] : top[top.length - 1][0]));
  let w = 0;
  reps.forEach((r, i) => r < reps[w] && (w = i));
  reps[w] = Math.min(hi, reps[w] + 1);
  return { kg, reps, why: "aceeași greutate, +1 repetare" };
}
// Seturile de lucru pe grupă musculară în săptămâna (luni–duminică) care conține `dIso`.
function gyWeekVol(dIso) {
  const dow = (new Date(dIso + "T12:00:00Z").getUTCDay() + 6) % 7,
    a = nshift(dIso, -dow),
    b = nshift(a, 6),
    v = {};
  GD().ses.forEach((s) => {
    if (s.d < a || s.d > b) return;
    s.ex.forEach((r) => {
      const g = (gyEx(r.e) || {}).g || "";
      if (g) v[g] = (v[g] || 0) + gyWork(r.st).length;
    });
  });
  return v;
}
// ---- antrenamentul în curs (marcajul e doar pe acest dispozitiv; sesiunea însăși se sincronizează) ----
const GY_LIVE = "orar-gy-live";
function gyLiveGet() {
  try {
    const m = JSON.parse(localStorage.getItem(GY_LIVE) || "null");
    return m && typeof m == "object" && m.id ? m : null;
  } catch (e) {
    return null;
  }
}
const gyLiveId = () => (gyLiveGet() || {}).id || 0;
function gyLiveSet(m) {
  try {
    if (m) localStorage.setItem(GY_LIVE, JSON.stringify(m));
    else localStorage.removeItem(GY_LIVE);
  } catch (e) {}
}
// Sesiunea în curs; dacă sincronizarea a scos-o (fără seturi încă), o refacem din marcaj.
function gyLive() {
  const m = gyLiveGet();
  if (!m) return null;
  const g = GD();
  let s = g.ses.find((x) => x.id == m.id);
  if (s && s.e != null) {
    gyLiveSet(null);
    return null;
  }
  if (!s) {
    s = { id: m.id, d: m.d, s: m.s, ex: [] };
    if (m.pl) s.pl = m.pl;
    g.ses.push(s);
  }
  return s;
}
const gyHour = () => {
  const n = new Date();
  return Math.round((n.getHours() + n.getMinutes() / 60) * 60) / 60;
};
function gyStart(pl) {
  const id = nid(),
    s = { id, d: mtoday(), s: Math.min(23.9, gyHour()), ex: [] };
  if (pl) s.pl = pl;
  GD().ses.push(s);
  gyLiveSet({ id, d: s.d, s: s.s, pl: pl || 0, t0: Date.now(), add: [] });
  return s;
}
// Exercițiile din antrenamentul în curs, în ordine: cele din program, apoi cele adăugate, apoi orice altceva logat.
function gyLiveRows(s) {
  const m = gyLiveGet() || { add: [] },
    day = s.pl ? gyDay(s.pl) : null,
    rows = (day ? day.it : []).map((r) => ({ e: r.e, n: r.n, r: r.r, rs: r.rs || 90, kg: r.kg })),
    have = new Set(rows.map((r) => r.e));
  [...(m.add || []), ...s.ex.map((r) => r.e)].forEach((e) => {
    if (have.has(e)) return;
    have.add(e);
    const x = gyEx(e) || {};
    rows.push({ e, n: 3, r: x.sec ? [30, 60] : [8, 12], rs: x.comp ? 150 : 75 });
  });
  return rows;
}
// Adaugă un set (salvat imediat). `w` = încălzire.
function gyLog(s, e, reps, kg, w) {
  let r = s.ex.find((y) => y.e == e);
  if (!r) s.ex.push((r = { id: nid(), e, st: [] }));
  if (r.st.length >= 15) return false;
  r.st.push(w ? [reps, kg, 1] : [reps, kg]);
  return true;
}
function gyFinish(s) {
  const m = gyLiveGet(),
    dur = m && m.t0 ? (Date.now() - m.t0) / 3.6e6 : 0,
    g = GD();
  gyLiveSet(null);
  s.ex = s.ex.filter((r) => r.st.length);
  if (!s.ex.length && !s.note) {
    g.ses = g.ses.filter((x) => x !== s);
    return null;
  }
  if (s.s == null) s.s = Math.max(0, gyHour() - dur);
  s.e = Math.min(24, Math.max(s.s + 1 / 60, Math.round((s.s + dur) * 60) / 60));
  return s;
}
// ---- orar ----
// Contract pentru alte zone: antrenamentele planificate într-o zi ("AAAA-LL-ZZ") → [{ s, e, name, day }] (ore zecimale).
function gyPlanned(dIso) {
  if (!isK(dIso) || !S.gym) return [];
  const dow = (new Date(dIso + "T12:00:00Z").getUTCDay() + 6) % 7;
  return (Array.isArray(S.gym.sch) ? S.gym.sch : [])
    .filter((x) => x.dow == dow)
    .map((x) => {
      const day = x.pl ? gyDay(x.pl) : null;
      return {
        s: x.s,
        e: Math.min(24, x.s + x.dur / 60),
        name: "Sală" + (day ? ": " + day.n : ""),
        day: day ? day.n : "",
        id: x.id,
      };
    })
    .sort((a, b) => a.s - b.s);
}
// Contract pentru orar: blocurile de sală din săptămâna w, în formatul elementelor din items().
// Apar ca activități personale (k "Personal", kind "gym") cu cheia "G:<id>"; tabul Sală le prinde la click.
const GY_HUE = 285;
function gyItems(w) {
  if (!S.gym || !Array.isArray(S.gym.sch)) return [];
  const a = [];
  for (let d = 0; d < 7; d++)
    gyPlanned(dkey(w, d)).forEach((p) =>
      a.push({
        c: "X",
        k: "Personal",
        nm: esc(p.name),
        kind: "gym",
        hue: GY_HUE,
        d,
        s: p.s,
        e: p.e,
        gy: p.id,
        key: "G:" + p.id,
        od: dkey(w, d),
      }),
    );
  return a;
}
