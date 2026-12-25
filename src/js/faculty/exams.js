// Sesiunea: lista examenelor și planul de studiu din orele cu adevărat libere.
// Examen = activitate cu bifa „examen” (S.one) sau o oră din orar marcată ca examen (S.exam).
function exList(from, to = MAX_DAY) {
  const out = [],
    a = Math.max(0, dayIndex(from)),
    b = Math.min(NW * 7 - 1, dayIndex(to));
  for (let w = Math.floor(a / 7); a <= b && w <= Math.floor(b / 7); w++)
    items(w).forEach((x) => {
      const k = dkey(w, x.d);
      if (x.g || x.xc || k < from || k > to || !cxExam(x)) return;
      out.push({ d: k, s: x.s, e: x.e, name: nm(x), r: x.r || "", key: x.od + "|" + x.key, w, x });
    });
  return out.sort((p, q) => p.d.localeCompare(q.d) || p.s - q.s);
}
const exIsStudy = (x) => x.k == "Personal" && /^Studiu(:| ·) /.test(x.nm || "");
// Intervalele libere de cel puțin `len` ore dintr-o zi (j = indice de zi): între 8:00 și 21:00, cu 15 minute de rezervă
// în jurul activităților, iar după o seară lungă abia de la 12:00. Zilele prea pline dau lista goală.
function exFree(j, len, nowH = null) {
  if (j < 0 || j >= NW * 7) return [];
  const t = balTh(),
    day = (i) => (i < 0 ? [] : balDays(Math.floor(i / 7))[i % 7]),
    q4 = (x) => Math.ceil(x * 4 - 1e-9) / 4,
    iv = day(j),
    prev = day(j - 1),
    out = [];
  if (balLoad(iv) > t.day) return [];
  let cur = nowH == null ? 8 : Math.max(8, q4(nowH));
  if (prev.length && Math.max(...prev.map((x) => x[1])) >= t.late) cur = Math.max(cur, 12);
  balMerge(
    iv.map(([s, e]) => [s - 0.25, e + 0.25]),
    0,
  )
    .concat([[21, 24]])
    .forEach(([s, e]) => {
      const end = Math.min(21, Math.floor(s * 4 + 1e-9) / 4);
      if (end - cur >= len - 1e-9) out.push([cur, end]);
      cur = Math.max(cur, q4(e));
    });
  return out;
}
// Propune n sesiuni de câte `len` ore înainte de ziua examenului (di), de azi (T) încolo: întâi câte una pe zi,
// în zilele cele mai ușoare, apoi a doua, cel mult `perDay`. → [{ j, s, e }], în ordinea datei.
function exPlan(di, T, nowH, n, len, perDay = 2) {
  const days = [];
  for (let j = Math.max(0, T); j < di; j++) {
    const slots = [];
    exFree(j, len, j == T ? nowH : null).forEach(([a, b]) => {
      // O oră de pauză între două sesiuni din același interval.
      for (let s = a; s + len <= b + 1e-9; s += len + 1) slots.push({ j, s, e: s + len });
    });
    if (slots.length) days.push({ j, slots, load: balLoad(balDays(Math.floor(j / 7))[j % 7]) });
  }
  const out = [];
  for (let p = 0; p < perDay && out.length < n; p++) {
    const left = n - out.length,
      cand = days.filter((d) => d.slots.length > p).sort((a, b) => a.load - b.load || b.j - a.j);
    cand.slice(0, left).forEach((d) => out.push(d.slots[p]));
  }
  return out.sort((a, b) => a.j - b.j || a.s - b.s);
}
// Câte ore libere (în bucăți de cel puțin o oră) sunt până în ziua dinaintea examenului.
function exFreeHours(di, T, nowH) {
  let h = 0;
  for (let j = Math.max(0, T); j < di; j++) exFree(j, 1, j == T ? nowH : null).forEach(([a, b]) => (h += b - a));
  return Math.round(h);
}
// Sesiunile de studiu deja puse în program pentru un examen: [{ d, s, e }].
function exStudy(name, from, to) {
  const out = [],
    n = ttUnesc(name);
  for (let w = Math.max(0, Math.floor(dayIndex(from) / 7)); w <= Math.min(NW - 1, Math.floor(dayIndex(to) / 7)); w++)
    items(w).forEach((x) => {
      const k = dkey(w, x.d);
      if (exIsStudy(x) && !x.xc && k >= from && k <= to && ttUnesc(x.nm).replace(/^Studiu(:| ·) /, "") == n)
        out.push({ d: k, s: x.s, e: x.e, x });
    });
  return out;
}
