// Mâncare: starea (S.food), validarea (cleanFood) și calculele pe zi.
// S.food = { goal: {kcal,p,c,f,water}, items: [aliment], log: [intrare], water: {"AAAA-LL-ZZ": pahare} }
// aliment = { id, name, per: "100g" | "buc", kcal, p, c, f, fav?, del? }
// intrare = { id, d: "AAAA-LL-ZZ", meal: "b"|"l"|"d"|"s", item: id aliment, q: grame sau bucăți }
//        sau { id, d, meal, txt: "ce ai mâncat, în cuvinte", v?: {kcal,p,c,f} }: o masă scrisă liber;
//        fără `v` e „de calculat” (valorile le completezi tu sau AI-ul); `ai: 1` și `note` dacă le-a pus AI-ul.
const ND = () => {
  const f = (S.food = S.food || {});
  if (!f.goal) f.goal = Object.assign({}, NUT_GOAL);
  if (!Array.isArray(f.items))
    f.items = NUT_FOODS.map((x, i) => ({ id: i + 1, name: x[0], per: x[1], kcal: x[2], p: x[3], c: x[4], f: x[5] }));
  if (!Array.isArray(f.log)) f.log = [];
  if (!f.water || typeof f.water != "object") f.water = {};
  return f;
};
// Număr ≥ 0 (acceptă și virgulă), rotunjit la o zecimală; null dacă nu e valid.
const nutNum = (x, max = 1e5) => {
  x = parseFloat(String(x).replace(",", "."));
  return isFinite(x) && x >= 0 && x <= max ? Math.round(x * 10) / 10 : null;
};
let nutSeq = 0;
const nid = () => Date.now() * 100 + (nutSeq++ % 100),
  nshift = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8) + n)).toISOString().slice(0, 10),
  nutFood = (id) => ND().items.find((x) => x.id == id);
// Valorile nutriționale pentru o cantitate dintr-un aliment.
function nutAmt(it, q) {
  const k = it.per == "buc" ? q : q / 100;
  return { kcal: it.kcal * k, p: it.p * k, c: it.c * k, f: it.f * k };
}
// Totalul zilei și intrările grupate pe mese.
function nutDay(d) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 },
    by = {};
  NUT_MEALS.forEach((m) => (by[m[0]] = []));
  ND()
    .log.filter((e) => e.d == d)
    .forEach((e) => {
      const it = e.txt ? null : nutFood(e.item),
        a = e.txt
          ? Object.assign({ kcal: 0, p: 0, c: 0, f: 0 }, e.v)
          : it
            ? nutAmt(it, e.q)
            : { kcal: 0, p: 0, c: 0, f: 0 };
      for (const k in t) t[k] += a[k];
      (by[e.meal] || by.s).push({ e, it, a });
    });
  return { t, by };
}
// Alimentele folosite recent, cel mai nou primul.
function nutRecent(n = 10) {
  const out = [],
    seen = new Set(),
    log = ND().log;
  for (let i = log.length - 1; i >= 0 && out.length < n; i--) {
    const it = nutFood(log[i].item);
    if (it && !it.del && !seen.has(it.id)) {
      seen.add(it.id);
      out.push(it);
    }
  }
  return out;
}
// Mesele scrise liber care nu au încă valori.
const nutPending = () => ND().log.filter((e) => e.txt && !e.v);
// Valorile unei mese scrise liber, validate; null dacă lipsesc sau sunt toate 0.
function nutVals(v) {
  if (!v || typeof v != "object") return null;
  const o = {};
  ["kcal", "p", "c", "f"].forEach((k) => (o[k] = nutNum(v[k], 20000) || 0));
  return o.kcal || o.p || o.c || o.f ? o : null;
}
// Copiază toate intrările dintr-o zi în alta. Întoarce câte au fost copiate.
function nutCopyDay(from, to) {
  const f = ND(),
    src = f.log.filter((e) => e.d == from);
  src.forEach((e) => f.log.push(Object.assign(JSON.parse(JSON.stringify(e)), { id: nid(), d: to })));
  return src.length;
}
// Aplică NUT_FIX / NUT_FOODS_NEW (vezi data.js). Doar alimentele încă neatinse (aceleași valori ca la
// pornire) sunt corectate; nu schimbă niciodată `per` și nici totalurile zilelor deja notate.
// dry = true doar numără ce s-ar schimba. Întoarce numărul de schimbări.
function nutSeedFix(f, dry) {
  const same = (it, x) =>
    it.name == x[0] && it.per == x[1] && it.kcal == x[2] && it.p == x[3] && it.c == x[4] && it.f == x[5];
  let n = 0;
  NUT_FIX.forEach(([oid, name, kcal, p, c, fat]) => {
    const i = f.items.findIndex((x) => x.id == oid),
      it = f.items[i];
    if (!it || it.del || !same(it, NUT_FOODS[oid - 1])) return;
    if (kcal == null) {
      n++;
      if (!dry) it.name = name;
      return;
    }
    if (f.items.some((x) => x.id == oid + 100)) return;
    n++;
    if (dry) return;
    const nu = { id: oid + 100, name, per: it.per, kcal, p, c, f: fat };
    if (it.fav) nu.fav = 1;
    if (f.log.some((e) => e.item == oid)) {
      it.del = 1;
      f.items.splice(i + 1, 0, nu);
    } else f.items.splice(i, 1, nu);
  });
  // Alimentele noi vin doar împreună cu o corectură (ca să nu reapară după ce le-ai șters).
  if (n)
    NUT_FOODS_NEW.forEach(([id, name, per, kcal, p, c, fat]) => {
      if (f.items.some((x) => x.id == id)) return;
      n++;
      if (!dry) f.items.push({ id, name, per, kcal, p, c, f: fat });
    });
  return n;
}
function cleanFood(d) {
  const o = { goal: Object.assign({}, NUT_GOAL), items: [], log: [], water: {} },
    dk = /^\d{4}-\d\d-\d\d$/,
    meals = NUT_MEALS.map((m) => m[0]),
    // Id de rezervă stabil (aceeași poziție → același id), ca sincronizarea să nu creeze dubluri.
    id = (x, i, base) => Math.floor(+x > 0 && +x < 9e15 ? +x : base + i),
    items = Array.isArray(d.items) ? d.items : null,
    log = Array.isArray(d.log) ? d.log : [],
    iOff = items ? Math.max(0, items.length - 2000) : 0,
    lOff = Math.max(0, log.length - 30000),
    g = (d && d.goal) || {};
  for (const k in NUT_GOAL) {
    const v = nutNum(g[k], 20000);
    if (v != null) o.goal[k] = v;
  }
  // Păstrăm cele mai noi 2000 de alimente (cele de la sfârșitul listei).
  if (!items) o.items = undefined;
  else
    items.slice(-2000).forEach((x, i) => {
      if (!x || typeof x != "object") return;
      const it = {
        id: id(x.id, iOff + i, 1e15),
        name: String(x.name || "Aliment").slice(0, 60),
        per: x.per == "buc" ? "buc" : "100g",
      };
      ["kcal", "p", "c", "f"].forEach((k) => (it[k] = nutNum(x[k], 10000) || 0));
      if (x.fav) it.fav = 1;
      if (x.del) it.del = 1;
      o.items.push(it);
    });
  log.slice(-30000).forEach((e, i) => {
    if (!e || !dk.test(e.d)) return;
    const b = { id: id(e.id, lOff + i, 2e15), d: e.d, meal: meals.includes(e.meal) ? e.meal : "s" },
      q = nutNum(e.q, 10000),
      txt = typeof e.txt == "string" ? e.txt.trim().slice(0, 300) : "";
    if (txt) {
      b.txt = txt;
      const v = nutVals(e.v);
      if (v) {
        b.v = v;
        if (e.ai) b.ai = 1;
        if (e.note) b.note = String(e.note).slice(0, 200);
      }
    } else if (+e.item > 0 && q) Object.assign(b, { item: +e.item, q });
    else return;
    o.log.push(b);
  });
  for (const k in d.water || {}) {
    const v = Math.floor(+d.water[k]);
    if (dk.test(k) && v > 0 && v <= 50) o.water[k] = v;
  }
  if (!o.items) delete o.items;
  return o;
}
let nday = mtoday(),
  nsheet = null;
