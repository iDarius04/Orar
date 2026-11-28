// Trimiterea către Supabase (push), merge-ul în 3 căi (m3) și save().
function push() {
  if (!UID) return;
  clearTimeout(wt);
  wt = setTimeout(async () => {
    if (wbusy) {
      push();
      return;
    }
    wbusy = true;
    SY("se sincronizează…");
    try {
      const st = pack(),
        ts = st.ts || Date.now();
      const u = await SB.from(TBL)
        .update({ state: st, ts, updated_at: new Date().toISOString() })
        .eq("user_id", UID)
        .eq("ts", RT)
        .select("user_id");
      if (u.error) throw u.error;
      if (u.data && u.data.length) {
        RT = ts;
        setBase();
        SY("sincronizat ✓");
      } else {
        const e = await SB.from(TBL).select("ts").eq("user_id", UID).maybeSingle();
        if (e.error) throw e.error;
        if (!e.data) {
          const i = await SB.from(TBL).insert({ user_id: UID, state: st, ts });
          if (i.error) throw i.error;
          RT = ts;
          setBase();
          SY("sincronizat ✓");
        } else {
          wbusy = false;
          await pull();
          return;
        }
      }
    } catch (e) {
      SY("offline: se sincronizează la reconectare");
    }
    wbusy = false;
  }, 700);
}
let RT = 0;
const J = JSON.stringify,
  eq = (a, b) => J(a) === J(b),
  strip = (o) => {
    const c = { ...o };
    delete c.ts;
    return c;
  },
  bkey = () => "orar-base:" + UID,
  getBase = () => {
    try {
      return JSON.parse(localStorage.getItem(bkey()));
    } catch (e) {
      return null;
    }
  },
  setBase = () => {
    try {
      localStorage.setItem(bkey(), J(strip(pack())));
    } catch (e) {}
  };
// merge 3 căi (b = ultima stare sincronizată, l = local, r = server): adăugările din ambele părți se păstrează, ștergerile se respectă, la conflict câștigă varianta locală
function m3(b, l, r) {
  if (l === undefined) return r;
  if (r === undefined) return l;
  if (eq(l, r)) return l;
  if (eq(b, l)) return r;
  if (eq(b, r)) return l;
  const A = Array.isArray,
    O = (x) => x && typeof x == "object";
  if (A(l) && A(r) && [...l, ...r].every((x) => O(x) && x.id != null)) {
    const f = (a) => new Map((A(a) ? a : []).map((x) => [x.id, x])),
      bm = f(b),
      lm = f(l),
      rm = f(r),
      out = [];
    new Set([...lm.keys(), ...rm.keys()]).forEach((id) => {
      const bi = bm.get(id),
        li = lm.get(id),
        ri = rm.get(id);
      if (li && ri) out.push(m3(bi, li, ri));
      else {
        const x = li || ri;
        if (!bi || !eq(bi, x)) out.push(x);
      }
    });
    return out;
  }
  if (O(l) && O(r) && !A(l) && !A(r)) {
    const o = {};
    new Set([...Object.keys(l), ...Object.keys(r)]).forEach((k) => {
      const bi = O(b) ? b[k] : undefined,
        li = l[k],
        ri = r[k];
      if (li !== undefined && ri !== undefined) o[k] = m3(bi, li, ri);
      else {
        const x = li !== undefined ? li : ri;
        if (bi === undefined || !eq(bi, x)) o[k] = x;
      }
    });
    return o;
  }
  return l;
}
const save = () => {
  S.ts = Math.max(Date.now(), RT + 1);
  loc();
  push();
};
