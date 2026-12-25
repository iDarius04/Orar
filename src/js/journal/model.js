// Jurnal: datele de zi cu zi (S.zi), validarea lor și șirurile de obiceiuri. Pagina e în journal/render.js.
// S.zi = {
//   d: { "AAAA-LL-ZZ": { t0,t1,t2: {x, ok}, sl: ore de somn, rd: pagini, md: stare 1–5, en: energie 1–5, ln: rândul zilei, hb: {id: 1} } },
//   hab: [{id, n}], goal: [{id, n, next, ok}], note: [{id, x, d}], rdg: ținta de pagini, slg: ținta de somn, bk: cartea curentă
// }
// Textele se salvează escapate (san), ca numele din orar. Apa rămâne în S.food.water, comună cu tabul Mâncare.
const ZD = () => {
    const z = (S.zi = S.zi || {});
    z.d = z.d || {};
    ["hab", "goal", "note"].forEach((k) => (z[k] = Array.isArray(z[k]) ? z[k] : []));
    return z;
  },
  // Citirea nu creează nimic în stare; doar scrierea (ziSet) adaugă ziua.
  ziDay = (k) => ((S.zi && S.zi.d) || {})[k] || {},
  ziList = (k) => (S.zi && Array.isArray(S.zi[k]) ? S.zi[k] : []),
  ziSet = (k, f, v) => {
    const d = ZD().d,
      o = (d[k] = d[k] || {});
    if (v == null || v === "") delete o[f];
    else o[f] = v;
    if (!Object.keys(o).length) delete d[k];
  },
  ziToday = () => azIso(new Date()),
  ziReadGoal = () => (S.zi && S.zi.rdg) || 20,
  ziSleepGoal = () => (S.zi && S.zi.slg) || 8,
  ziWaterGoal = () => (S.food && S.food.goal && S.food.goal.water) || 8,
  ziWater = (k) => ((S.food && S.food.water) || {})[k] || 0,
  ziN = (v) => String(v).replace(".", ",");
const ZI_MOOD = ["Greu", "Așa-așa", "Ok", "Bine", "Super"],
  ZI_EN = ["Gol", "Puțină", "Medie", "Bună", "Plin"];
// Validarea datelor la import și sincronizare (chemată din clean(), core/backup.js).
function cleanZi(d) {
  const o = { d: {}, hab: [], goal: [], note: [] },
    ds = d.d && typeof d.d == "object" ? d.d : {},
    arr = (a, n) => (Array.isArray(a) ? a : []).filter((q) => q && num(q.id, 1, 9e15, null) != null).slice(-n),
    id = (q) => Math.floor(+q.id);
  Object.keys(ds)
    .filter((k) => isK(k) && ds[k] && typeof ds[k] == "object")
    .sort()
    .slice(-800)
    .forEach((k) => {
      const q = ds[k],
        r = {};
      ["t0", "t1", "t2"].forEach((t) => {
        const x = q[t] && san(q[t].x, 80);
        if (x) r[t] = { x, ok: q[t].ok ? 1 : 0 };
      });
      const n = (f, a, b) => {
        const v = q[f] == null ? null : num(q[f], a, b, null);
        if (v != null) r[f] = v;
      };
      n("sl", 0, 16);
      n("rd", 0, 2000);
      n("md", 1, 5);
      n("en", 1, 5);
      if (q.ln) r.ln = san(q.ln, 280);
      const hb = {};
      for (const h in q.hb || {}) if (/^\d{1,16}$/.test(h) && q.hb[h]) hb[h] = 1;
      if (Object.keys(hb).length) r.hb = hb;
      if (Object.keys(r).length) o.d[k] = r;
    });
  arr(d.hab, 30).forEach((q) => q.n && o.hab.push({ id: id(q), n: san(q.n, 60) }));
  arr(d.goal, 30).forEach(
    (q) => q.n && o.goal.push({ id: id(q), n: san(q.n, 80), next: san(q.next, 80), ok: q.ok ? 1 : 0 }),
  );
  arr(d.note, 300).forEach(
    (q) => q.x && o.note.push({ id: id(q), x: san(q.x, 200), d: isK(q.d) ? q.d : "2026-01-01" }),
  );
  const rdg = num(d.rdg, 1, 500, null),
    slg = num(d.slg, 4, 12, null);
  if (d.rdg != null && rdg != null) o.rdg = rdg;
  if (d.slg != null && slg != null) o.slg = slg;
  if (d.bk) o.bk = san(d.bk, 80);
  return o;
}
// Câte zile la rând ai bifat un obicei (azi nebifat încă nu rupe șirul).
function ziStreak(id, k) {
  let n = 0,
    d = (ziDay(k).hb || {})[id] ? k : azAdd(k, -1);
  while ((ziDay(d).hb || {})[id]) {
    n++;
    d = azAdd(d, -1);
  }
  return n;
}
