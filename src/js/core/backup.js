// Validarea datelor (clean), export/import JSON și setări.
// Escapează pentru HTML și taie la n caractere vizibile. Textul deja escapat e întâi readus la forma brută,
// ca san(san(x)) == san(x) și să nu se taie niciodată o entitate („&amp;”) la jumătate.
const san = (s, n = 80) =>
  String(s == null ? "" : s)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .slice(0, n)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const num = (v, a, b, d) => {
  v = +v;
  return isFinite(v) && v >= a && v <= b ? v : d;
};
const isK = (k) => typeof k == "string" && /^\d{4}-\d\d-\d\d$/.test(k);
function clean(d) {
  if (!d || typeof d != "object") throw new Error("format necunoscut");
  // Validarea păstrează doar câmpurile pe care le știe, deci datele mai noi ar ieși de aici cu lipsuri.
  if (newer(d)) throw Object.assign(new Error("versiune mai nouă"), { newer: true });
  d = migrate(JSON.parse(JSON.stringify(d)));
  const o = {
    v: DATA_V,
    dx: {},
    exam: {},
    par0: d.par0 == 2 ? 2 : 1,
    struct: d.struct == 0 ? 0 : 1,
    showC: d.showC == 0 ? 0 : 1,
    col: {},
    base: {},
    wp: {},
    ser: [],
    one: [],
  };
  for (const c in L) o.base[c] = d.base && d.base[c] == 1 ? 1 : 0;
  if (d.col && typeof d.col == "object")
    for (const c in C) {
      const h = d.col[c];
      if (h != null && isFinite(+h) && +h >= 0 && +h <= 360) o.col[c] = +h;
    }
  if (d.dx && typeof d.dx == "object")
    for (const k in d.dx) {
      const m = /^\d{4}-\d\d-\d\d\|[FLPOU]:[\w:.-]{1,60}$/.test(k),
        e = d.dx[k],
        source = k.slice(0, 10);
      if (!m || source < MIN_DAY || source > MAX_DAY || dayIndex(source) < 0 || !e || typeof e != "object") continue;
      if (e.del) o.dx[k] = { del: 1, u: num(e.u, 0, 9e15, 0) };
      else if (isK(e.d) && e.d >= MIN_DAY && e.d <= MAX_DAY && dayIndex(e.d) >= 0) {
        const a = num(e.s, 0, 24, null),
          b = num(e.e, 0, 24, null);
        if (a != null && b != null && b > a) {
          o.dx[k] = { d: e.d, s: a, e: b, u: num(e.u, 0, 9e15, 0) };
          // Mutat la cealaltă semigrupă: sala și profesorul de acolo.
          if (typeof e.r == "string" && e.r) o.dx[k].r = san(e.r, 40);
          if (typeof e.t == "string" && e.t) o.dx[k].t = san(e.t, 60);
        }
      }
    }
  if (d.exam && typeof d.exam == "object")
    for (const k in d.exam)
      if (/^\d{4}-\d\d-\d\d\|[FLU]:[\w:.-]{1,60}$/.test(k) && d.exam[k])
        o.exam[k] = { u: num(d.exam[k].u, 0, 9e15, 0) };
  if (d.wp && typeof d.wp == "object")
    for (const k in d.wp) {
      if (!isK(k)) continue;
      for (const c in L) {
        const v = d.wp[k] && d.wp[k][c];
        if (v === 0 || v === 1) (o.wp[k] = o.wp[k] || {})[c] = v;
      }
    }
  const itm = (q) => {
    q = q || {};
    const s = num(q.s, 0, 24, null),
      e = num(q.e, 0, 24, null),
      dd = Array.isArray(q.days)
        ? [...new Set(q.days.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < 7))]
        : [],
      name = san(q.name || "Program personal"),
      kind = q.kind == "work" || q.kind == "personal" ? q.kind : guessKind(name);
    return s == null || e == null || e <= s || !dd.length
      ? null
      : { name, kind, exam: q.exam ? 1 : 0, days: dd, s, e, hue: q.hue == null ? null : num(q.hue, 0, 360, null) };
  };
  // La prea multe elemente le păstrăm pe cele mai noi (de la final).
  (Array.isArray(d.ser) ? d.ser : []).slice(-200).forEach((q, i) => {
    const b = itm(q);
    if (!b) return;
    const ex = {};
    if (q.ex && typeof q.ex == "object")
      for (const k in q.ex) {
        if (!isK(k)) continue;
        const x = q.ex[k];
        if (x && x.del) ex[k] = { del: 1 };
        else {
          const y = itm(x);
          if (y) ex[k] = y;
        }
      }
    o.ser.push(
      Object.assign({ id: Math.floor(num(q.id, 1, 9e15, 1e15 + i)), par: Math.floor(num(q.par, 0, 2, 0)), ex }, b),
    );
  });
  (Array.isArray(d.one) ? d.one : []).slice(-500).forEach((q, i) => {
    const b = itm(q),
      k = (q || {}).wk;
    if (!b || !isK(k)) return;
    o.one.push(Object.assign({ id: Math.floor(num(q.id, 1, 9e15, 1e15 + 1000 + i)), wk: k }, b));
  });
  if (d.money && typeof d.money == "object") o.money = cleanMoney(d.money);
  if (d.food && typeof d.food == "object") o.food = cleanFood(d.food);
  if (d.gym && typeof d.gym == "object") o.gym = cleanGym(d.gym);
  if (d.cfg && typeof d.cfg == "object") o.cfg = cleanCfg(d.cfg);
  if (d.zi && typeof d.zi == "object") o.zi = cleanZi(d.zi);
  if (d.fac && typeof d.fac == "object") o.fac = cleanFac(d.fac);
  if (d.work && typeof d.work == "object") o.work = cleanWork(d.work);
  if (Array.isArray(d.todo)) o.todo = cleanTodo(d.todo);
  if (d.ui && typeof d.ui == "object") o.ui = cleanUi(d.ui);
  if (Array.isArray(d.dl))
    o.dl = d.dl
      .filter((q) => q && /^\d{4}-\d\d-\d\d$/.test(q.d))
      .slice(-300)
      .map((q, i) => ({
        id: Math.floor(+q.id > 0 && +q.id < 9e15 ? +q.id : 1e15 + 2000 + i),
        name: san(q.name || "Termen", 60),
        d: q.d,
      }));
  return o;
}
// ===== Export, import și copiile automate =====
const bkJson = () =>
  JSON.stringify({ app: "orar-1022", versiune: DATA_V, exportat: new Date().toISOString(), date: pack() }, null, 1);
// Descarcă un text ca fișier.
function saveFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// Fișierul ales → { p: datele validate, at: data exportului, money: doar banii (exporturile vechi din Bani) }.
// Aruncă eroare dacă nu e un export de-al aplicației, ca un fișier oarecare să nu golească datele.
function bkRead(text) {
  const j = JSON.parse(text);
  if (!j || typeof j != "object") throw new Error("format necunoscut");
  const at = String(j.exportat || j.at || "").slice(0, 10);
  if (j.kind == "money" && j.money && typeof j.money == "object")
    return { p: { money: cleanMoney(j.money) }, at, money: true };
  const d = j.date || j;
  if (!["one", "ser", "base", "money"].some((k) => d[k] && typeof d[k] == "object"))
    throw new Error("format necunoscut");
  return { p: clean(d), at, money: false };
}
// Ce conține un set de date, pe scurt, ca să știi ce înlocuiești.
function bkWhat(p) {
  const m = p.money || {},
    f = p.fac || {};
  return [
    plural((p.one || []).length + (p.ser || []).length, "activitate", "activități"),
    plural((m.tx || []).length, "cheltuială", "cheltuieli"),
    plural((p.todo || []).length + (p.dl || []).length, "temă", "teme"),
    plural((f.abs || []).length, "absență", "absențe"),
  ].join(", ");
}
// Înlocuire completă: ce lipsește din fișier (ex. mâncare) dispare și din datele curente. money = doar banii.
function bkApply(p, money = false) {
  if (!money)
    SK.forEach((k) => {
      if (k != "ts" && !(k in p)) delete S[k];
    });
  Object.assign(S, p);
}
// Copii automate pe acest dispozitiv: una pe zi, ultimele 7, în localStorage["orar-auto:AAAA-LL-ZZ"].
const BK_KEEP = 7,
  bkList = () => {
    const r = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("orar-auto:")) r.push(k.slice(10));
    }
    return r.filter(isK).sort().reverse();
  };
function bkAuto(k) {
  try {
    if (!S.ts || localStorage.getItem("orar-auto:" + k)) return;
    localStorage.setItem("orar-auto:" + k, JSON.stringify(pack()));
  } catch (e) {}
  // Și când spațiul s-a umplut: ștergem copiile vechi, ca salvarea obișnuită să aibă loc.
  bkList()
    .slice(BK_KEEP)
    .forEach((d) => localStorage.removeItem("orar-auto:" + d));
}
