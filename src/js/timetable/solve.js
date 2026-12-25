// Conflictele unei săptămâni și ce se poate face: ora celeilalte semigrupe, mutarea sau o absență din cele permise.
// Un conflict = două activități care se suprapun, în afară de cursuri (la care prezența nu e obligatorie).
function cxList(w) {
  const a = items(w).filter((x) => !x.g && !x.xc && (x.k == "Personal" || !off(w, x.d) || x.mv || cxExam(x))),
    r = [];
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++)
      if (clash(a[i], a[j])) {
        // Ora de la facultate prima: ea are alternative.
        const [x, y] = a[i].k == "Personal" && a[j].k != "Personal" ? [a[j], a[i]] : [a[i], a[j]];
        r.push({ w, x, y, d: x.d, s: Math.max(x.s, y.s), e: Math.min(x.e, y.e) });
      }
  return r.sort((p, q) => p.d - q.d || p.s - q.s);
}
const cxExam = (x) => !!x.xm || !!(S.exam || {})[x.od + "|" + x.key];
// Orele celeilalte semigrupe pentru același laborator/seminar, în săptămâna w sau în cele vecine:
// [{ w, d, s, e, r, t, k: ziua, busy: ce se suprapune acolo sau null }], cele libere primele.
function cxAlt(x, w, today) {
  const out = [],
    lab = !!x.lab,
    slots = lab
      ? [L[x.c][1 - x.i]].map((v) => ({ d: v[0], s: v[1], e: v[1] + 2, par: v[2], t: v[3], r: v[4] }))
      : x.uid != null && x.grp
        ? s2Get()
            .filter((u) => u.k == x.k && u.g && u.g != x.grp && fcSid(ttItem(u)) == fcSid(x))
            .map((u) => ({ d: u.d, s: u.s, e: u.e, par: u.par, t: u.t, r: u.r }))
        : [];
  slots.forEach((v) => {
    [w, w - 1, w + 1].forEach((v2) => {
      if (v2 < 0 || v2 >= NW || semOf(v2) != semOf(w) || wtype(v2) != "did") return;
      if (v.par && v.par != par(v2)) return;
      // Laboratorul săptămânal se recuperează doar în aceeași săptămână; cel la două săptămâni, și în cea vecină.
      if (v2 != w && !x.par) return;
      const k = dkey(v2, v.d);
      if (off(v2, v.d) || (today && k < today)) return;
      const c = { d: v.d, s: v.s, e: v.e, k: x.k },
        hit = items(v2).find(
          (q) =>
            !q.g &&
            !q.xc &&
            !(v2 == w && q.od == x.od && q.key == x.key) &&
            (q.k == "Personal" || !off(v2, q.d) || q.mv) &&
            q.k != "Curs" &&
            ovl(c, q),
        );
      out.push({ w: v2, d: v.d, s: v.s, e: v.e, r: v.r, t: v.t, k, busy: hit ? nm(hit) : null });
    });
  });
  return out.sort((a, b) => !!a.busy - !!b.busy || a.k.localeCompare(b.k));
}
// Mută o singură întâlnire la ora celeilalte semigrupe (cu sala și profesorul de acolo).
function cxTake(x, a) {
  S.dx[x.od + "|" + x.key] = { d: a.k, s: a.s, e: a.e, r: a.r || "", t: a.t || "", u: Date.now() };
}
// Toate conflictele dintre două zile, pentru Azi și Muncă.
function cxRange(from, to) {
  const a = Math.max(0, dayIndex(from)),
    b = Math.min(NW * 7 - 1, dayIndex(to)),
    r = [];
  for (let w = Math.floor(a / 7); a <= b && w <= Math.floor(b / 7); w++)
    cxList(w).forEach((c) => {
      const k = dkey(w, c.d);
      if (k >= from && k <= to) r.push(Object.assign(c, { k }));
    });
  return r;
}
