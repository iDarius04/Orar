// Logica orarului: paritatea săptămânilor, laboratoare, activități personale, excepții (anulat/mutat).
const par = (w) => {
    const f = S.par0 == 1 ? 0 : 1;
    let p = 0;
    for (let i = 0; i <= w; i++) p = TW[i] ? ((TW[i] - 1 + f) % 2) + 1 : p == 1 ? 2 : 1;
    return p;
  },
  pk = (c, w) => {
    const k = wkey(w);
    return S.wp[k] && S.wp[k][c] != null ? S.wp[k][c] : S.base[c];
  };
const wlab = (w) => {
  const p = perOf(wkey(w));
  return p[2] == "did" ? "S" + par(w) + " · sem. " + TW[w] : p[3];
};
const off = (w, d) => {
  if (!S.struct) return "";
  const t = wtype(w);
  if (t != "did") return perOf(wkey(w))[3];
  const f = FREE[dkey(w, d)];
  return f ? "zi liberă · " + f : "";
};
// Ora zecimală → „H:MM”. Rotunjim totalul de minute, altfel 9.9999 ar da „9:60”.
const hm = (t) => {
    const m = Math.round(t * 60);
    return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
  },
  esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]),
  nm = (x) => x.nm || C[x.c];
const guessKind = (n) =>
    /(munc|work|tura|shift)/.test(
      String(n || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase(),
    )
      ? "work"
      : "personal",
  kindOf = (x) => (x.kind == "work" || x.kind == "personal" ? x.kind : guessKind(x.name || x.nm)),
  isWorkShift = (x) => kindOf(x) == "work";
// Orarul editat de utilizator (S.cfg.tt): cursuri adăugate (add) și chei ale cursurilor implicite ascunse (hide).
const ttGet = () => {
    const t = S.cfg && S.cfg.tt;
    return {
      add: t && Array.isArray(t.add) ? t.add : [],
      hide: t && Array.isArray(t.hide) ? t.hide : [],
    };
  },
  // Un curs adăugat (element din S.cfg.tt.add) în forma folosită de grilă; cheia „U:id” e stabilă.
  ttItem = (u) => ({
    c: u.c || "",
    nm: u.name || C[u.c] || u.k,
    k: u.k,
    d: u.d,
    s: u.s,
    e: u.e,
    t: u.t || "",
    r: u.r || "",
    par: u.par || 0,
    uid: u.id,
    key: "U:" + u.id,
  }),
  // Numele unei chei de curs („F:…”, „L:…”, „U:id”), escapat; null dacă nu mai există în orar.
  ttKeyName = (k) => {
    const t = ttGet(),
      p = String(k).split(":");
    if (p[0] == "U") {
      const u = t.add.find((q) => "U:" + q.id == k);
      return u ? u.name || C[u.c] || u.k : null;
    }
    return t.hide.includes(k) ? null : C[p[1]] || null;
  };
const ovl = (a, b) => a !== b && a.d == b.d && a.s < b.e && b.s < a.e,
  clash = (a, b) => ovl(a, b) && a.k != "Curs" && b.k != "Curs";
function baseItems(w) {
  const p = par(w),
    a = [],
    tt = ttGet(),
    hid = new Set(tt.hide);
  F.forEach((f) => {
    const key = "F:" + f[0] + ":" + f[1] + ":" + f[2] + ":" + f[3];
    if ((!f[4] || f[4] == p) && !hid.has(key))
      a.push({ c: f[0], k: f[1], d: f[2], s: f[3], e: f[3] + 2, t: f[5], r: f[6], par: f[4], key });
  });
  for (const c in L)
    if (!hid.has("L:" + c))
      L[c].forEach((v, i) => {
        if (!v[2] || v[2] == p)
          a.push({
            c,
            k: c == "ENG" ? "Seminar" : "Laborator",
            d: v[0],
            s: v[1],
            e: v[1] + 2,
            t: v[3],
            r: v[4],
            par: v[2],
            lab: 1,
            i,
            g: i != pk(c, w),
            key: "L:" + c,
          });
      });
  // Cursurile adăugate de utilizator: textele sunt deja escapate (cleanTT / formularul), ca la activitățile personale.
  tt.add.forEach((u) => {
    if (!u.par || u.par == p) a.push(ttItem(u));
  });
  S.ser.forEach((q) => {
    if (q.par && q.par != p) return;
    const o = q.ex[wkey(w)];
    if (o && o.del) return;
    const z = o || q;
    z.days.forEach((d) =>
      a.push({
        c: "X",
        k: "Personal",
        nm: z.name,
        kind: z.kind || q.kind,
        hue: z.hue,
        d,
        s: z.s,
        e: z.e,
        pid: q.id,
        rec: 1,
        mod: !!o,
        key: "P:" + q.id,
      }),
    );
  });
  S.one.forEach((q) => {
    if (q.wk == wkey(w))
      q.days.forEach((d) =>
        a.push({
          c: "X",
          k: "Personal",
          nm: q.name,
          kind: q.kind,
          hue: q.hue,
          d,
          s: q.s,
          e: q.e,
          pid: q.id,
          xm: q.exam ? 1 : 0,
          key: "O:" + q.id,
        }),
      );
  });
  a.forEach((x) => (x.od = dkey(w, x.d)));
  return a;
}
function items(w) {
  // Sală: antrenamentele planificate (gyItems din gym/model.js) apar în grilă ca activități personale.
  const a = baseItems(w).concat(typeof gyItems == "function" ? gyItems(w) : []),
    r = [];
  a.forEach((x) => {
    if (x.g) {
      r.push(x);
      return;
    }
    const k = x.od + "|" + x.key,
      e = S.dx[k];
    if (!e) {
      r.push(x);
      return;
    }
    x.xc = 1;
    r.push(x);
    if (e.del) return;
    x.mvto = 1;
    const target = dayIndex(e.d);
    if (target < 0 || target >= NW * 7) return;
    if (Math.floor(target / 7) === w)
      r.push(Object.assign({}, x, { xc: 0, mvto: 0, mv: 1, d: target % 7, s: e.s, e: e.e }));
  });
  // Include date-specific moves whose destination is in this week, even when the source is in another week.
  Object.keys(S.dx).forEach((k) => {
    const e = S.dx[k];
    if (!e || e.del || !isK(e.d)) return;
    const source = k.slice(0, 10),
      key = k.slice(11),
      src = dayIndex(source),
      target = dayIndex(e.d);
    if (
      src < 0 ||
      src >= NW * 7 ||
      target < 0 ||
      target >= NW * 7 ||
      Math.floor(src / 7) === w ||
      Math.floor(target / 7) !== w
    )
      return;
    const sourceWeek = Math.floor(src / 7),
      sourceDay = src % 7,
      original = baseItems(sourceWeek).find((x) => x.d === sourceDay && x.key === key && !x.g);
    if (!original) return;
    r.push(Object.assign({}, original, { od: source, d: target % 7, s: e.s, e: e.e, mv: 1, fromException: 1 }));
  });
  return r;
}
function dayIndex(k) {
  if (!isK(k)) return -1;
  const t = Date.parse(k + "T00:00:00Z");
  if (!Number.isFinite(t)) return -1;
  const z = new Date(t);
  if (z.toISOString().slice(0, 10) !== k) return -1;
  return Math.round((t - B0) / DAY);
}
function setPick(c, i) {
  if (S.scope == "all") {
    S.base[c] = i;
    for (const w in S.wp) delete S.wp[w][c];
  } else (S.wp[wkey(wk)] = S.wp[wkey(wk)] || {})[c] = i;
  sel = null;
  save();
  render();
}
