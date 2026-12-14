// Bani: categorii implicite, starea bugetului, cleanMoney și listarea tranzacțiilor.
// ===== Bani v2: donut, categorii editabile, plafoane, recurente, export =====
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
  mnum = (x) => {
    x = parseFloat(String(x).replace(",", "."));
    return isFinite(x) && x > 0 && x < 1e9 ? Math.round(x * 100) / 100 : null;
  };
const ymk = (d) => d.slice(0, 7),
  mshift = (k, n) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5) - 1 + n, 1)).toISOString().slice(0, 7),
  mlabel = (k) => MONTHS[+k.slice(5) - 1] + " " + k.slice(0, 4);
const lei = (x, d = 2) =>
    mhide ? "•••• lei" : x.toLocaleString("ro-RO", { minimumFractionDigits: d, maximumFractionDigits: d }) + " lei",
  mtoday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
let mq = 0,
  mcn = 0,
  mhide = localStorage.getItem("orar-hide") == "1",
  mleft = 0,
  mkey = ymk(mtoday()),
  medit = 0,
  mfl = null,
  medt = null,
  mco = 0,
  mtab = localStorage.getItem("orar-tab") || "t";
function cleanMoney(d) {
  const o = { b: {}, tx: [], rec: [], carry: {}, roll: {} },
    mk = /^\d{4}-\d\d$/,
    dk = /^\d{4}-\d\d-\d\d$/,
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
    if (v != null && dk.test(t.d))
      o.tx.push({ id: id(t.id, i), d: t.d, amt: v, cat: ct(t.cat), note: String(t.note || "").slice(0, 60) });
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
      if (x != null && dk.test(t.d))
        mv.tx.push({ id: id(t.id, i + 2e4), d: t.d, amt: x, note: String(t.note || "").slice(0, 60) });
    });
    o.cn = (Array.isArray(d.cn) ? d.cn : []).slice(-60).map((c, i) => ({
      id: id(c && c.id, i + 3e4),
      name: String((c && c.name) || "Contor").slice(0, 40),
      price: mnum(c && c.price) || 0,
      cat: ct(c && c.cat),
    }));
    o.cl = (Array.isArray(d.cl) ? d.cl : [])
      .filter((l) => l && dk.test(l.d))
      .slice(-2e4)
      .map((l, i) => ({ id: id(l.id, i + 4e4), c: Math.floor(+l.c), d: l.d, p: mnum(l.p) || 0 }));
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
