// Bani: categoriile de început, starea (S.money), validarea ei (cleanMoney) și calculele pe lună. Fără desenare.
const MDEF = [
  ["groc", "Alimente", "#4caf50"],
  ["out", "Mâncat în oraș", "#ff7043"],
  ["fun", "Distracție", "#ab47bc"],
  ["trans", "Transport", "#29b6f6"],
  ["bills", "Facturi și chirie", "#8d6e63"],
  ["health", "Sănătate", "#ec407a"],
  ["study", "Studii", "#5c6bc0"],
  ["shop", "Cumpărături", "#ffca28"],
  ["oth", "Altele", "#90a4ae"],
  ["sav", "Economii", "#26a69a", 1],
  ["inv", "Investiții", "#9ccc65", 1],
];
const MD = () => {
  const m = (S.money = S.money || { b: {}, tx: [], rec: [] });
  m.carry = m.carry || {};
  m.roll = m.roll || {};
  m.mv = m.mv || {};
  m.mv.cr = m.mv.cr || {};
  m.mv.tx = m.mv.tx || [];
  m.mv.tr = m.mv.tr || {};
  m.cn = m.cn || [];
  m.cl = m.cl || [];
  m.pl = m.pl || [];
  if (!m.cats) m.cats = MDEF.map((c) => ({ id: c[0], name: c[1], color: c[2], sav: c[3] ? 1 : 0, lim: null }));
  return m;
};
const mcat = (id) => MD().cats.find((c) => c.id == id) || { id, name: "Fără categorie", color: "#90a4ae", sav: 0 },
  // O sumă scrisă de om: „12,50”, „12.50”, dar și „1.200” sau „1.200,50”, unde punctul desparte miile.
  mnum = (x) => {
    if (typeof x != "number") {
      x = String(x).replace(/\s/g, "");
      if (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(x)) x = x.replace(/\./g, "");
      x = parseFloat(x.replace(",", "."));
    }
    return isFinite(x) && x > 0 && x < 1e9 ? Math.round(x * 100) / 100 : null;
  };
// Suma pusă într-un câmp: cu virgulă și fără punct la mii, ca să se citească înapoi la fel.
const mval = (x) => (x ? String(x).replace(".", ",") : "");
const ymk = (d) => d.slice(0, 7),
  mshift = (k, n) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5) - 1 + n, 1)).toISOString().slice(0, 7),
  mlabel = (k) => MONTHS[+k.slice(5) - 1] + " " + k.slice(0, 4);
// Suma, cu bani doar dacă are: „35 lei”, „12,50 lei”.
const lei = (x, d = Math.abs(x - Math.round(x)) > 0.004 ? 2 : 0) =>
    mhide ? "•••• lei" : x.toLocaleString("ro-RO", { minimumFractionDigits: d, maximumFractionDigits: d }) + " lei",
  mtoday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
let mhide = localStorage.getItem("orar-hide") == "1",
  mkey = ymk(mtoday()),
  mtab = "a";
function cleanMoney(d) {
  const o = { b: {}, tx: [], rec: [], carry: {}, roll: {} },
    mk = /^\d{4}-\d\d$/,
    // O zi care nu există („2026-02-31”) trece în ultima zi a lunii ei, ca suma să nu se piardă; altfel null.
    day = (d) => {
      const m = /^(\d{4}-(?:0[1-9]|1[0-2]))-(\d\d)$/.exec(d);
      if (!m) return null;
      const n = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
      return m[1] + "-" + String(Math.max(1, Math.min(n, +m[2]))).padStart(2, "0");
    },
    hx = /^#[0-9a-f]{6}$/i,
    // id-uri de rezervă stabile (aceleași la fiecare curățare), ca m3() să nu vadă elemente „noi” la fiecare sincronizare.
    id = (x, i) => Math.floor(+x > 0 && +x < 9e15 ? +x : 1e15 + i),
    ct = (c) => String(c || "oth").slice(0, 20);
  for (const k in d.b || {}) {
    const v = mnum(d.b[k]);
    if (mk.test(k) && v != null) o.b[k] = v;
  }
  {
    const r = mnum(d.rate);
    if (r) o.rate = r;
    for (const k in d.carry || {}) {
      const v = mnum(d.carry[k]);
      if (mk.test(k) && v != null) o.carry[k] = v;
    }
    for (const k in d.roll || {}) {
      const q = d.roll[k],
        v = mnum(q && q.a);
      if (mk.test(k) && v != null && (q.t == "b" || q.t == "s"))
        o.roll[k] = { t: q.t, a: v, id: Math.floor(+q.id > 0 ? +q.id : 0) };
    }
  }
  if (Array.isArray(d.cats))
    o.cats = d.cats.slice(0, 40).map((c, i) => ({
      id: ct((c && c.id) || "c" + i),
      name: String((c && c.name) || "Categorie").slice(0, 30),
      color: c && hx.test(c.color) ? c.color : "#90a4ae",
      sav: c && c.sav ? 1 : 0,
      lim: mnum(c && c.lim),
    }));
  // La prea multe elemente le păstrăm pe cele mai noi (de la final).
  (Array.isArray(d.tx) ? d.tx : []).slice(-5000).forEach((t, i) => {
    const v = mnum(t && t.amt);
    if (v != null && day(t.d))
      o.tx.push({ id: id(t.id, i), d: day(t.d), amt: v, cat: ct(t.cat), note: String(t.note || "").slice(0, 60) });
  });
  (Array.isArray(d.rec) ? d.rec : []).slice(-200).forEach((r, i) => {
    const v = mnum(r && r.amt);
    if (v != null && mk.test(r.from))
      o.rec.push({
        id: id(r.id, i + 9000),
        name: String(r.name || "").slice(0, 60),
        amt: v,
        cat: ct(r.cat),
        from: r.from,
        to: mk.test(r.to) ? r.to : null,
        off: Array.isArray(r.off) ? r.off.filter((x) => mk.test(x)).slice(0, 120) : [],
        paid: Array.isArray(r.paid) ? r.paid.filter((x) => mk.test(x)).slice(0, 120) : [],
        day: ((q) => (q >= 1 && q <= 31 ? q : 0))(Math.floor(+r.day)),
      });
  });
  {
    const v = d.mv || {},
      mv = (o.mv = { cr: {}, tx: [], tr: {} });
    for (const k in v.cr || {}) {
      const x = mnum(v.cr[k]);
      if (mk.test(k) && x != null) mv.cr[k] = x;
    }
    for (const k in v.tr || {}) if (mk.test(k) && v.tr[k]) mv.tr[k] = 1;
    (Array.isArray(v.tx) ? v.tx : []).slice(-3000).forEach((t, i) => {
      const x = mnum(t && t.amt);
      if (x != null && day(t.d))
        mv.tx.push({ id: id(t.id, i + 2e4), d: day(t.d), amt: x, note: String(t.note || "").slice(0, 60) });
    });
    o.cn = (Array.isArray(d.cn) ? d.cn : []).slice(-60).map((c, i) => ({
      id: id(c && c.id, i + 3e4),
      name: String((c && c.name) || "Contor").slice(0, 40),
      price: mnum(c && c.price) || 0,
      cat: ct(c && c.cat),
    }));
    o.cl = (Array.isArray(d.cl) ? d.cl : [])
      .filter((l) => l && day(l.d))
      .slice(-2e4)
      .map((l, i) => ({ id: id(l.id, i + 4e4), c: Math.floor(+l.c), d: day(l.d), p: mnum(l.p) || 0 }));
    o.pl = (Array.isArray(d.pl) ? d.pl : [])
      .filter((p) => p && mk.test(p.mo))
      .slice(-200)
      .map((p, i) => ({
        id: id(p.id, i + 5e4),
        name: String(p.name || "Plan").slice(0, 60),
        amt: mnum(p.amt) || 0,
        cat: ct(p.cat),
        mo: p.mo,
        on: p.on ? 1 : 0,
      }));
  }
  return o;
}
function mitems(k, all) {
  const m = MD(),
    it = [];
  m.rec
    .filter((r) => r.from <= k && (!r.to || r.to >= k))
    .forEach((r) => {
      const off = (r.off || []).includes(k);
      if (!off || all)
        it.push({
          n: r.name,
          a: r.amt,
          c: r.cat,
          id: r.id,
          rec: 1,
          off: off ? 1 : 0,
          day: r.day || 0,
          pd: (r.paid || []).includes(k) ? 1 : 0,
        });
    });
  m.tx.filter((t) => ymk(t.d) == k).forEach((t) => it.push({ n: t.note, a: t.amt, c: t.cat, id: t.id, d: t.d }));
  return it;
}
// ===== Calcule pe lună =====
// Bonuri de masă: ci = aduse din luna trecută (dacă ai ales asta), cr = primite, sp = cheltuite, left = rămase.
const mvBal = (m, k, d = 0) => {
  const v = m.mv,
    p = mshift(k, -1),
    ci = d < 60 && v.tr[p] ? mvBal(m, p, d + 1).left : 0,
    cr = v.cr[k] || 0,
    sp = v.tx.filter((t) => ymk(t.d) == k).reduce((s, t) => s + t.amt, 0);
  return { ci, cr, sp, left: Math.round((ci + cr - sp) * 100) / 100 };
};
// Luna pe scurt. bud = bugetul cu ce ai adus din luna trecută (null = nu l-ai pus), days = zile rămase cu tot cu azi.
function moSum(k, today = mtoday()) {
  const m = MD(),
    it = mitems(k),
    sav = (x) => !!mcat(x.c).sav,
    sum = (f) => Math.round(it.filter(f).reduce((s, x) => s + x.a, 0) * 100) / 100,
    bud = m.b[k] == null ? null : m.b[k] + (m.carry[k] || 0),
    spent = sum((x) => !sav(x)),
    put = sum(sav),
    dim = new Date(+k.slice(0, 4), +k.slice(5), 0).getDate(),
    cur = k == ymk(today),
    day = cur ? +today.slice(8) : k < ymk(today) ? dim : 0;
  return {
    k,
    it,
    bud,
    spent,
    put,
    fix: sum((x) => !sav(x) && x.rec),
    left: Math.round(((bud || 0) - spent - put) * 100) / 100,
    dim,
    cur,
    day,
    days: cur ? dim - day + 1 : k > ymk(today) ? dim : 0,
  };
}
// Unde ajungi la sfârșitul lunii în ritmul de până acum: plățile fixe o dată, restul proporțional cu zilele trecute.
function moPace(z) {
  if (z.bud == null || !z.cur || z.day < 3) return null;
  const rate = (z.spent - z.fix) / z.day;
  return { rate, left: Math.round(z.bud - z.put - z.fix - rate * z.dim) };
}
// Cât cheltuiseși luna trecută până în aceeași zi; null dacă atunci n-ai notat nimic.
function moSame(z) {
  const p = moSum(mshift(z.k, -1), z.k + "-01");
  if (!z.cur || !p.spent) return null;
  return p.it.filter((x) => !mcat(x.c).sav && (x.rec || +x.d.slice(8) <= z.day)).reduce((s, x) => s + x.a, 0);
}
// Plățile fixe ale lunii, în ordinea zilei: dd = zile până la scadență (null fără zi sau în altă lună).
function moDue(k, today = mtoday()) {
  const z = moSum(k, today);
  return mitems(k)
    .filter((x) => x.rec)
    .map((x) => Object.assign(x, { dd: x.day && z.cur ? Math.min(x.day, z.dim) - z.day : null }))
    .sort((a, b) => a.pd - b.pd || (a.day || 99) - (b.day || 99) || a.id - b.id);
}
// „azi”, „peste 3 zile”, „trebuia plătită acum 2 zile”, „pe 15”.
const moDueText = (x) =>
  x.dd == null
    ? x.day
      ? "pe " + x.day
      : "fără zi anume"
    : x.dd < 0
      ? "trebuia plătită " + azWhen(x.dd)
      : azWhen(x.dd);
