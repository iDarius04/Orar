// Muncă: turele rămân activități în S.one/S.ser cu kind "work" (le vede și varianta veche a aplicației).
// S.work = { tpl: [{ id, s, e, n }] șabloane de ture, rate: lei pe oră, brk: [[de la câte ore, minute neplătite]] }.
const WO_TPL = [
    [15.5, 22],
    [13, 22],
    [9, 18],
    [9, 15.5],
    [8, 14.5],
    [18, 22],
  ],
  // Pauza neplătită: 30 de minute de la 6 ore, o oră de la 8 ore. Se schimbă din Setări.
  WO_BRK = [
    [6, 30],
    [8, 60],
  ];
const woTpl = () =>
    S.work && Array.isArray(S.work.tpl) && S.work.tpl.length
      ? S.work.tpl
      : WO_TPL.map(([s, e], i) => ({ id: i + 1, s, e, n: "" })),
  // Tura propusă când nu știm nimic despre oră: cea pe care ai avut-o cel mai des.
  woUsual = () => {
    const n = (t) => S.one.filter((q) => q.kind == "work" && q.s == t.s && q.e == t.e).length;
    return woTpl()
      .map((t) => [t, n(t)])
      .sort((a, b) => b[1] - a[1])[0][0];
  },
  woBrk = () => (S.work && Array.isArray(S.work.brk) ? S.work.brk : WO_BRK),
  woRate = () => (S.work && S.work.rate) || 0,
  WD = () => {
    const w = (S.work = S.work || {});
    w.tpl = Array.isArray(w.tpl) && w.tpl.length ? w.tpl : woTpl();
    return w;
  };
function cleanWork(d) {
  const o = {},
    ids = new Set(),
    tpl = [];
  (Array.isArray(d.tpl) ? d.tpl : []).slice(0, 20).forEach((q, i) => {
    const s = num(q && q.s, 0, 24, null),
      e = num(q && q.e, 0, 24, null),
      id = Math.floor(num(q && q.id, 1, 9e15, 1e15 + 9000 + i));
    if (s == null || e == null || e <= s || ids.has(id)) return;
    ids.add(id);
    tpl.push({ id, s, e, n: ttCut(String((q && q.n) || "").trim(), 30) });
  });
  if (tpl.length) o.tpl = tpl;
  const r = d.rate == null ? null : num(d.rate, 0, 10000, null);
  if (r) o.rate = Math.round(r * 100) / 100;
  if (Array.isArray(d.brk))
    o.brk = d.brk
      .filter((b) => Array.isArray(b))
      .map((b) => [num(b[0], 0, 24, null), num(b[1], 0, 240, null)])
      .filter((b) => b[0] != null && b[1] != null)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 6);
  return o;
}
// Orele plătite dintr-o tură de h ore: scade pauza celui mai mare prag atins.
function woPaid(h) {
  let m = 0;
  woBrk().forEach(([from, min]) => {
    if (h >= from - 1e-9) m = min;
  });
  return Math.max(0, h - m / 60);
}
// Turele dintre două zile (inclusiv), cu anulările și mutările aplicate: [{ d, s, e, h, paid, id, rec, name, key, od }].
function woList(from, to) {
  const out = [],
    a = Math.max(0, dayIndex(from)),
    b = Math.min(NW * 7 - 1, dayIndex(to));
  for (let w = Math.floor(a / 7); w <= Math.floor(b / 7) && b >= a; w++)
    items(w).forEach((x) => {
      const i = w * 7 + x.d;
      if (x.k != "Personal" || x.xc || x.gy != null || x.kind == "gym" || !isWorkShift(x) || i < a || i > b) return;
      const h = x.e - x.s;
      out.push({ d: dkey(w, x.d), s: x.s, e: x.e, h, paid: woPaid(h), id: x.pid, rec: x.rec, name: nm(x), x, w });
    });
  return out.sort((p, q) => p.d.localeCompare(q.d) || p.s - q.s);
}
const woSum = (list) => {
  const h = list.reduce((s, q) => s + q.h, 0),
    paid = list.reduce((s, q) => s + q.paid, 0);
  return { n: list.length, h, paid, pay: paid * woRate() };
};
// Adaugă o tură într-o zi. Întoarce false dacă ziua e în afara calendarului sau tura există deja.
function woAdd(k, s, e, name = "Muncă") {
  const i = dayIndex(k);
  if (i < 0 || i >= NW * 7) return false;
  if (woList(k, k).some((q) => q.s == s && q.e == e)) return false;
  S.one.push({
    id: newId(),
    wk: wkey(Math.floor(i / 7)),
    name: san(name, 80),
    kind: "work",
    exam: 0,
    days: [i % 7],
    s,
    e,
    hue: null,
  });
  return true;
}
// Scoate o tură: cea adăugată pe o singură zi dispare; dintr-un program repetat se anulează doar ziua aceea.
function woDel(q) {
  if (q.rec) {
    S.dx[q.x.od + "|" + q.x.key] = { del: 1, u: Date.now() };
    return;
  }
  delete S.dx[q.x.od + "|" + q.x.key];
  const o = S.one.find((y) => y.id == q.id);
  if (!o) return;
  const d = kDow(q.x.od);
  if (o.days.length > 1) o.days = o.days.filter((y) => y != d);
  else S.one = S.one.filter((y) => y !== o);
}
// Ture lipite ca text, câte una pe rând: „07.12 15:30-22:00”, „luni 7 dec 13-22”, „2026-12-07 9:00 – 18:00”.
// Anul lipsă e cel al zilei `today`, sau următorul dacă data ar fi cu peste 4 luni în urmă.
function woParse(text, today) {
  const rows = [],
    bad = [];
  String(text || "")
    .split(/\r\n|\r|\n/)
    .forEach((line) => {
      const t = fcAscii(line).replace(/\s+/g, " ").trim();
      if (!t) return;
      let k = null,
        rest = t,
        m = t.match(/\b(\d{4})-(\d\d)-(\d\d)\b/);
      if (m) k = m[0];
      else if ((m = t.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{4}|\d\d))?(?![\d:])/)))
        k = woKey(+m[1], +m[2], m[3], today);
      else if (
        (m = t.match(/\b(\d{1,2})\s+(ian|feb|mar|apr|mai|iun|iul|aug|sep|oct|noi|nov|dec)[a-z]*\.?(?:\s+(\d{4}))?/))
      )
        k = woKey(
          +m[1],
          ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "noi", "dec"].indexOf(
            m[2] == "nov" ? "noi" : m[2],
          ) + 1,
          m[3],
          today,
        );
      if (m) rest = t.slice(0, m.index) + " " + t.slice(m.index + m[0].length);
      const h = rest.match(/\b(\d{1,2})(?:[:.](\d\d))?\s*(?:[-–]|pana la|la)\s*(\d{1,2})(?:[:.](\d\d))?\b/),
        s = h ? +h[1] + (+h[2] || 0) / 60 : null,
        e = h ? +h[3] + (+h[4] || 0) / 60 : null;
      if (!k || dayIndex(k) < 0 || !h || !(e > s) || e > 24) bad.push(line.trim());
      else rows.push({ d: k, s, e });
    });
  return { rows, bad };
}
function woKey(d, mo, y, today) {
  const of = (yy) => yy + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  if (y) return of(+y < 100 ? 2000 + +y : +y);
  const k = of(+today.slice(0, 4));
  // Diferența în zile, fără azDiff, ca modulul să meargă și singur.
  return Date.parse(today) - Date.parse(k) > 120 * DAY ? of(+today.slice(0, 4) + 1) : k;
}
