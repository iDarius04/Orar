// Logica orarului: paritatea săptămânilor, laboratoare, activități personale, excepții (anulat/mutat).
// Paritatea (1 = impară, 2 = pară) se numără separat în fiecare semestru; în al doilea, S.fac.p2 spune cu ce începe.
const par = (w) => {
    const sem = semOf(w),
      f = (sem == 1 ? S.par0 : (S.fac && S.fac.p2) || 1) == 2 ? 1 : 0;
    let p = 0;
    for (let i = semWeeks(sem)[0]; i <= w; i++) p = TW[i] ? ((TW[i] - 1 + f) % 2) + 1 : p == 1 ? 2 : 1;
    return p;
  },
  pk = (c, w) => {
    const k = wkey(w);
    return S.wp[k] && S.wp[k][c] != null ? S.wp[k][c] : S.base[c];
  };
const parName = (p) => (p == 1 ? "impară" : "pară"),
  wlab = (w) => {
    const p = perOf(wkey(w));
    return p[2] == "did" ? "săptămâna " + TW[w] + ", " + parName(par(w)) : p[3];
  };
const off = (w, d) => {
  if (!S.struct) return "";
  const t = wtype(w);
  if (t != "did") return perOf(wkey(w))[3];
  const f = FREE[dkey(w, d)];
  return f ? "zi liberă (" + f + ")" : "";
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
  isWorkShift = (x) => kindOf(x) == "work",
  // Antrenamentele din Sală apar în orar ca activități personale cu gy = ziua planificată.
  isGym = (x) => x.kind == "gym" || x.gy != null,
  // „15:30–22:00” și varianta scurtă, „15:30–22”.
  hs = (h) => (h % 1 ? hm(h) : String(h)),
  ttTime = (x) => hm(x.s) + "–" + hm(x.e),
  ttShort = (x) => hs(x.s) + "–" + hs(x.e);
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
  // Orele din semestrul II, lipite din tabelul facultății (faculty/import.js).
  s2Get = () => (S.fac && Array.isArray(S.fac.s2) ? S.fac.s2 : []),
  // Semigrupa aleasă pentru o oră din semestrul II: alegerea pentru materia ei sau cea generală.
  s2Pick = (u) => {
    const f = S.fac || {};
    return String((f.pick || {})[s2PickKey(u)] || f.sg || 2);
  },
  s2PickKey = (u) => (u.name || u.c) + "|" + u.k,
  // Numele unei chei de curs („F:…”, „L:…”, „U:id”), escapat; null dacă nu mai există în orar.
  ttKeyName = (k) => {
    const t = ttGet(),
      p = String(k).split(":");
    if (p[0] == "U") {
      const u = t.add.concat(s2Get()).find((q) => "U:" + q.id == k);
      return u ? u.name || C[u.c] || u.k : null;
    }
    return t.hide.includes(k) ? null : C[p[1]] || null;
  };
const ovl = (a, b) => a !== b && a.d == b.d && a.s < b.e && b.s < a.e,
  // La un curs prezența e la alegere, deci nu e un conflict decât dacă atunci e examen.
  clash = (a, b) => ovl(a, b) && [a, b].every((x) => x.k != "Curs" || cxExam(x));
function baseItems(w) {
  const p = par(w),
    a = [];
  if (semOf(w) == 1) sem1Items(w, p, a);
  // Semestrul II: orele celeilalte semigrupe rămân în listă marcate g, ca laboratoarele din semestrul I.
  else
    s2Get().forEach((u) => {
      if (!u.par || u.par == p) a.push(Object.assign(ttItem(u), { grp: u.g || "", g: !!u.g && u.g != s2Pick(u) }));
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
// Orarul din data.js (semestrul I), fără cursurile scoase, plus cele adăugate de utilizator.
function sem1Items(w, p, a) {
  const tt = ttGet(),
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
      r.push(Object.assign({}, x, { xc: 0, mvto: 0, mv: 1, d: target % 7, s: e.s, e: e.e }, dxPlace(e)));
  });
  // Mutările venite din altă săptămână, cu ținta în aceasta.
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
    r.push(
      Object.assign({}, original, { od: source, d: target % 7, s: e.s, e: e.e, mv: 1, fromException: 1 }, dxPlace(e)),
    );
  });
  return r;
}
// Întâlnirea din orar după cheia ei („data|curs”): mutarea întâi, apoi cea obișnuită, apoi cea anulată.
function ttFind(key, w) {
  const a = items(w).filter((y) => !y.g && y.od + "|" + y.key == key);
  return a.find((y) => y.mv) || a.find((y) => !y.xc) || a[0] || null;
}
// O mutare la cealaltă semigrupă poate schimba și sala, și profesorul.
function dxPlace(e) {
  const o = {};
  if (e.r) o.r = e.r;
  if (e.t) o.t = e.t;
  return o;
}
function dayIndex(k) {
  if (!isK(k)) return -1;
  const t = Date.parse(k + "T00:00:00Z");
  if (!Number.isFinite(t)) return -1;
  const z = new Date(t);
  if (z.toISOString().slice(0, 10) !== k) return -1;
  return Math.round((t - B0) / DAY);
}
// Alege grupa de laborator: pentru tot semestrul (all) sau doar pentru săptămâna w. Nu salvează; o face apelantul.
function setPick(c, i, all, w = wk) {
  if (all) {
    S.base[c] = i;
    for (const k in S.wp) {
      delete S.wp[k][c];
      if (!Object.keys(S.wp[k]).length) delete S.wp[k];
    }
  } else (S.wp[wkey(w)] = S.wp[wkey(w)] || {})[c] = i;
}
