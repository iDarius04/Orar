// Autentificare Supabase, pull() + migrarea din orar_state, deconectare.
const showLogin = () => $("lg").classList.add("on"),
  hideLogin = () => $("lg").classList.remove("on");
const blank = () => {
  S = {
    v: 6,
    dx: {},
    exam: {},
    par0: 1,
    struct: 1,
    showC: 1,
    col: {},
    base: {},
    wp: {},
    ser: [],
    one: [],
    scope: "all",
  };
  for (const c in L) S.base[c] = DEF[c] || 0;
};
async function pull() {
  if (!UID) return;
  try {
    const r = await SB.from(TBL).select("state,ts").eq("user_id", UID).maybeSingle();
    if (r.error) {
      if (/does not exist|schema cache|relation/i.test(r.error.message || "")) {
        SY("lipsește tabelul " + TBL + ": rulează schema.sql în Supabase");
        return;
      }
      throw r.error;
    }
    let d = r.data && r.data.state,
      rt = r.data ? +r.data.ts : 0;
    const need = !r.data;
    if (need) {
      const o = await SB.from("orar_state").select("state,ts").eq("user_id", UID).maybeSingle();
      if (!o.error && o.data && o.data.state) {
        d = migrate(JSON.parse(JSON.stringify(o.data.state)));
        rt = +o.data.ts || 0;
      }
    } else d = migrate(JSON.parse(JSON.stringify(d)));
    if (d) {
      const c = (() => {
        try {
          const z = clean(d);
          z.ts = d.ts;
          return z;
        } catch (e) {
          return null;
        }
      })();
      if (!c) {
        SY("datele de pe server sunt invalide; nu au fost aplicate");
        return;
      }
      d = c;
    }
    const lt = S.ts || 0;
    RT = rt;
    if (!d) {
      if (S.ts) push();
      else SY("sincronizat ✓");
      return;
    }
    const apply = (o) => {
        SK.forEach((k) => {
          if (o[k] != null) S[k] = JSON.parse(JSON.stringify(o[k]));
        });
        for (const c in L) if (S.base[c] == null) S.base[c] = DEF[c] || 0;
        loc();
        sel = null;
        ed = null;
        keepForm(render);
      },
      bs = getBase(),
      lc = strip(pack()),
      rs = strip(d);
    // Telefonul nu are încă nimic salvat (ex. imediat după reconectare): luăm datele din cloud și NU trimitem nimic înapoi.
    // Altfel o stare goală ar putea fi trimisă peste datele bune de pe server.
    if (!lt) {
      apply(d);
      setBase();
      SY("sincronizat ✓");
      return;
    }
    // Serverul are exact ce ai și tu: nu redesenăm nimic (altfel s-ar șterge ce scrii acum într-un formular).
    if (eq(rs, lc)) {
      setBase();
      if (rt > lt) {
        S.ts = rt;
        loc();
      }
      SY("sincronizat ✓");
      return;
    }
    if (!bs) {
      if (rt > lt) {
        apply(d);
        setBase();
        if (need) push();
        else SY("sincronizat ✓");
      } else if (rt < lt || need) push();
      else {
        setBase();
        SY("sincronizat ✓");
      }
      return;
    }
    const rch = !eq(rs, bs),
      lch = !eq(lc, bs);
    if (!rch) {
      if (lch) push();
      else SY("sincronizat ✓");
    } else if (!lch) {
      apply(d);
      setBase();
      SY("sincronizat ✓");
    } else {
      const mg = {};
      SK.forEach((k) => {
        if (k != "ts") mg[k] = m3(bs[k], lc[k], rs[k]);
      });
      apply(mg);
      S.ts = Math.max(Date.now(), rt + 1);
      loc();
      push();
      SY("combinat cu celălalt dispozitiv ✓");
    }
  } catch (e) {
    SY("offline");
  }
}
async function onUser(email) {
  hideLogin();
  $("us").textContent = " · " + email;
  if (localStorage.getItem("orar-user") !== UID) {
    blank();
    try {
      // Fără date locale, nici „ultima stare sincronizată” veche nu mai e valabilă.
      localStorage.removeItem("orar-base:" + UID);
      localStorage.setItem("orar-user", UID);
    } catch (e) {}
    loc();
  }
  sel = null;
  ed = null;
  render();
  SY("se sincronizează…");
  await pull();
  clearInterval(pt);
  pt = setInterval(() => {
    if (!document.hidden) pull();
  }, 20000);
}
const cfg = window.ORAR_CONFIG || {},
  cfgOK = !!(cfg.url && cfg.key && !/XXXXXXXX|PUNE-AICI/.test(cfg.url + cfg.key) && window.supabase);
async function auth(k) {
  const em = $("lu").value.trim(),
    pw = $("lp").value;
  $("le").textContent = "";
  if (!cfgOK) {
    $("le").textContent = "Lipsește configurarea Supabase (completează config.js).";
    return;
  }
  try {
    const r =
      k == "login"
        ? await SB.auth.signInWithPassword({ email: em, password: pw })
        : await SB.auth.signUp({ email: em, password: pw });
    if (r.error) {
      $("le").textContent = r.error.message;
      return;
    }
    if (k == "register" && !r.data.session) {
      $("le").textContent = "Cont creat. Confirmă emailul (linkul primit), apoi autentifică-te.";
      return;
    }
    $("lp").value = "";
  } catch (e) {
    $("le").textContent = "Nu mă pot conecta.";
  }
}
$("lf").onsubmit = (e) => {
  e.preventDefault();
  auth("login");
};
$("rb").onclick = () => auth("register");
$("sk").onclick = () => {
  hideLogin();
  SY("doar pe acest dispozitiv");
};
$("lo").onclick = async () => {
  if (
    !confirm(
      "Sigur te deconectezi? Datele rămân în cont, dar dispar de pe acest dispozitiv până te autentifici din nou cu același email.",
    )
  )
    return;
  const was = UID;
  clearTimeout(wt);
  let ok = true;
  if (SB && UID && S.ts) {
    try {
      const st = pack(),
        u = await SB.from(TBL)
          .update({ state: st, ts: st.ts, updated_at: new Date().toISOString() })
          .eq("user_id", UID)
          .eq("ts", RT)
          .select("user_id");
      if (u.error) throw u.error;
    } catch (e) {
      ok = false;
    }
  }
  if (
    !ok &&
    !confirm(
      "Ultimele modificări nu s-au putut sincroniza (ești offline?). Dacă te deconectezi, se pierd de pe acest dispozitiv. Continui?",
    )
  )
    return;
  try {
    if (SB) await SB.auth.signOut();
  } catch (e) {}
  UID = null;
  clearInterval(pt);
  try {
    if (was) localStorage.removeItem("orar-base:" + was);
    localStorage.removeItem("orar-user");
    localStorage.removeItem("orar-v2");
  } catch (e) {}
  blank();
  render();
  $("us").textContent = "";
  SY("deconectat");
  showLogin();
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && UID) pull();
});
