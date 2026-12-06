// Trimiterea către Supabase (push), merge-ul în 3 căi (m3) și save().
// pull() și push() rulează pe rând (lock), altfel un pull vechi putea readuce date de dinainte de un push.
let syncQ = Promise.resolve();
const lock = (fn) => {
  const p = syncQ.then(fn, fn);
  syncQ = p.catch(() => {});
  return p;
};
// Trimite starea acum (se apelează doar din lock). Întoarce "ok" sau "conflict" (serverul are o versiune mai nouă).
async function pushNow() {
  const st = pack(),
    ts = st.ts || Date.now();
  const u = await SB.from(TBL)
    .update({ state: st, ts, updated_at: new Date().toISOString() })
    .eq("user_id", UID)
    .eq("ts", RT)
    .select("user_id");
  if (u.error) throw u.error;
  if (!(u.data && u.data.length)) {
    const e = await SB.from(TBL).select("ts").eq("user_id", UID).maybeSingle();
    if (e.error) throw e.error;
    if (e.data) return "conflict";
    const i = await SB.from(TBL).insert({ user_id: UID, state: st, ts });
    if (i.error) throw i.error;
  }
  RT = ts;
  // Baza = exact ce a ajuns pe server, nu S de acum (care poate avea modificări făcute între timp).
  setBase(st);
  return "ok";
}
function push() {
  if (!UID) return;
  clearTimeout(wt);
  wt = setTimeout(async () => {
    const r = await lock(async () => {
      if (!UID) return "";
      SY("se sincronizează…");
      try {
        const x = await pushNow();
        if (x == "ok") SY("sincronizat ✓");
        return x;
      } catch (e) {
        console.warn(e);
        SY("offline: se sincronizează la reconectare");
        return "";
      }
    });
    if (r == "conflict") pull();
  }, 700);
}
let RT = 0;
const J = JSON.stringify,
  // Comparăm după conținut, nu după ordinea cheilor: serverul (prin clean) poate întoarce aceleași date cu cheile în altă ordine.
  canon = (x) =>
    Array.isArray(x)
      ? x.map(canon)
      : x && typeof x == "object"
        ? Object.keys(x)
            .sort()
            .reduce((o, k) => ((o[k] = canon(x[k])), o), {})
        : x,
  eq = (a, b) => a === b || J(canon(a)) === J(canon(b)),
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
  setBase = (st) => {
    try {
      localStorage.setItem(bkey(), J(strip(st || pack())));
    } catch (e) {}
  },
  dropBase = () => {
    try {
      localStorage.removeItem(bkey());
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
// Păstrează ce ai scris într-un formular (text, categoria aleasă, cursorul) când pagina se redesenează din cauza sincronizării.
function keepForm(fn) {
  const roots = ["mn", "nt", "nsc"].map((id) => document.getElementById(id)).filter(Boolean),
    saved = [],
    act = document.activeElement,
    key = (e) => (e.type == "radio" ? "r:" + e.name + ":" + e.value : e.id ? "i:" + e.id : null);
  let focus = null;
  roots.forEach((r) =>
    r.querySelectorAll("input,textarea,select").forEach((e) => {
      const k = key(e);
      if (!k || e.type == "file") return;
      saved.push([k, e.type == "radio" || e.type == "checkbox" ? e.checked : e.value]);
      if (e === act) {
        let s = null;
        try {
          s = [e.selectionStart, e.selectionEnd];
        } catch (x) {}
        focus = [k, s];
      }
    }),
  );
  fn();
  const find = (k) => {
    for (const r of roots) for (const e of r.querySelectorAll("input,textarea,select")) if (key(e) === k) return e;
    return null;
  };
  saved.forEach(([k, v]) => {
    const e = find(k);
    if (!e) return;
    if (e.type == "radio" || e.type == "checkbox") e.checked = v;
    else if (e.value !== v) e.value = v;
  });
  if (focus) {
    const e = find(focus[0]);
    if (e && document.activeElement !== e) {
      try {
        e.focus({ preventScroll: true });
        if (focus[1] && focus[1][0] != null) e.setSelectionRange(focus[1][0], focus[1][1]);
      } catch (x) {}
    }
  }
}
