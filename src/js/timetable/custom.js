// Editorul orarului: cursuri adăugate, modificate sau scoase din orar, salvate în S.cfg.tt (sincronizat).
// Orarul din data.js rămâne cel implicit: tt.hide ascunde cursuri implicite (după cheie), tt.add adaugă cursuri noi.
// Modificarea unui curs implicit = cheia lui în hide + un element nou în add cu valorile noi.
const TT_KINDS = ["Curs", "Seminar", "Laborator"],
  TT_MAX = 100,
  // Cheile tuturor cursurilor implicite: doar acestea pot fi ascunse.
  TT_KEYS = new Set(
    F.map((f) => "F:" + f[0] + ":" + f[1] + ":" + f[2] + ":" + f[3]).concat(Object.keys(L).map((c) => "L:" + c)),
  );
// Validează S.cfg.tt la import/sincronizare (din cleanCfg). Textele ies escapate (san), ca la activitățile personale.
function cleanTT(d) {
  const o = { add: [], hide: [] },
    ids = new Set();
  (Array.isArray(d.add) ? d.add : []).slice(-TT_MAX).forEach((q, i) => {
    if (!q || typeof q != "object") return;
    const c = typeof q.c == "string" && Object.prototype.hasOwnProperty.call(C, q.c) ? q.c : "",
      name = typeof q.name == "string" ? san(q.name.trim(), 80) : "",
      day = num(q.d, 0, 6, null),
      s = num(q.s, 0, 24, null),
      e = num(q.e, 0, 24, null),
      id = Math.floor(num(q.id, 1, 9e15, 1e15 + 3000 + i));
    if ((!name && !c) || !Number.isInteger(day) || s == null || e == null || e <= s || ids.has(id)) return;
    ids.add(id);
    o.add.push({
      id,
      c,
      name,
      k: TT_KINDS.includes(q.k) ? q.k : "Curs",
      d: day,
      s,
      e,
      par: q.par == 1 || q.par == 2 ? +q.par : 0,
      t: typeof q.t == "string" ? san(q.t.trim(), 60) : "",
      r: typeof q.r == "string" ? san(q.r.trim(), 40) : "",
    });
    // of = cheia cursului implicit pe care îl înlocuiește (la editarea unui curs implicit).
    if (TT_KEYS.has(q.of)) o.add[o.add.length - 1].of = q.of;
  });
  if (Array.isArray(d.hide)) o.hide = [...new Set(d.hide.filter((k) => TT_KEYS.has(k)))];
  return o;
}
// S.cfg.tt, creat la prima modificare.
const ttCfg = () => {
    const c = CD();
    if (!c.tt || typeof c.tt != "object") c.tt = {};
    if (!Array.isArray(c.tt.add)) c.tt.add = [];
    if (!Array.isArray(c.tt.hide)) c.tt.hide = [];
    return c.tt;
  },
  // Cursurile implicite scoase din orar, cu datele lor (la laboratoare: grupa aleasă în săptămâna curentă).
  ttHidden = () =>
    ttGet()
      .hide.map((k) => {
        const p = k.split(":");
        if (p[0] == "L") {
          const v = L[p[1]] && L[p[1]][pk(p[1], wk)];
          return (
            v && {
              key: k,
              c: p[1],
              k: p[1] == "ENG" ? "Seminar" : "Laborator",
              d: v[0],
              s: v[1],
              e: v[1] + 2,
              par: v[2],
            }
          );
        }
        const f = F.find((f) => "F:" + f[0] + ":" + f[1] + ":" + f[2] + ":" + f[3] == k);
        return f && { key: k, c: f[0], k: f[1], d: f[2], s: f[3], e: f[3] + 2, par: f[4] };
      })
      .filter(Boolean);
// Salvează un curs din semestrul I. src = cursul editat ({ key, uid, c }) sau null (curs nou); v = valorile din formular.
// Întoarce elementul salvat sau null dacă datele nu sunt valide.
function ttUpsert(src, v) {
  const tt = ttCfg(),
    isNew = !src || src.uid == null;
  if (isNew && tt.add.length >= TT_MAX) return null;
  const rec = cleanTT({
    add: [
      Object.assign({}, v, {
        id: isNew ? newId() : src.uid,
        c: (src && src.c) || v.c || "",
        of: isNew ? src && src.key : (tt.add.find((q) => q.id == src.uid) || {}).of,
      }),
    ],
  }).add[0];
  if (!rec) return null;
  if (!isNew) tt.add = tt.add.map((q) => (q.id == rec.id ? rec : q));
  else {
    if (src && TT_KEYS.has(src.key) && !tt.hide.includes(src.key)) tt.hide.push(src.key);
    tt.add.push(rec);
  }
  return rec;
}
// Scoate un curs din orar (în fiecare săptămână).
function ttDrop(x) {
  const tt = ttCfg();
  if (x.uid != null) tt.add = tt.add.filter((q) => q.id != x.uid);
  else if (TT_KEYS.has(x.key) && !tt.hide.includes(x.key)) tt.hide.push(x.key);
}
// Readu: cursul implicit revine, iar copiile lui modificate (of == key) dispar, ca să nu apară de două ori.
function ttRestoreKey(key) {
  const tt = ttCfg();
  tt.hide = tt.hide.filter((k) => k != key);
  tt.add = tt.add.filter((q) => q.of != key);
}
// La fel pentru o oră din semestrul II (S.fac.s2).
function s2Upsert(src, v) {
  const f = FA(),
    id = src && src.uid != null ? src.uid : newId(),
    old = f.s2.find((q) => q.id == id),
    rec = cleanFac({ s2: [Object.assign({ g: old ? old.g : "" }, v, { id })] }).s2[0];
  if (!rec) return null;
  if (old) f.s2 = f.s2.map((q) => (q.id == id ? rec : q));
  else f.s2.push(rec);
  return rec;
}
