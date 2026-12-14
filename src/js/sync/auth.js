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
// Înlocuiește datele din S cu cele primite (de pe server sau din alt tab) fără să închidă editarea în curs
// și fără să șteargă ce scrii într-un formular.
function adopt(o) {
  SK.forEach((k) => {
    if (o[k] != null) S[k] = JSON.parse(JSON.stringify(o[k]));
  });
  for (const c in L) if (S.base[c] == null) S.base[c] = DEF[c] || 0;
  loc();
  // Editarea rămâne deschisă cât timp programul editat încă există.
  if (ed && !((ed.one ? S.one : S.ser) || []).some((q) => q.id == ed.id)) ed = null;
  keepForm(render);
}
// Combină datele folosite fără cont cu cele din cont: se păstrează tot ce există în oricare parte,
// iar la valori diferite (setări) câștigă contul.
const mergeGuest = (remote, local) => {
  const mg = {};
  SK.forEach((k) => {
    if (k != "ts") mg[k] = m3(undefined, remote[k], local[k]);
  });
  return mg;
};
const guestMergeKey = () => "orar-merge:" + UID;
function pull() {
  if (!UID) return Promise.resolve();
  return lock(pullNow);
}
async function pullNow() {
  if (!UID) return;
  try {
    // Verificarea periodică: dacă serverul are tot versiunea știută (ts == RT) și nici local nu s-a schimbat nimic
    // față de ultima sincronizare, nu mai descărcăm toată starea (poate avea sute de KB cu Bani și Mâncare).
    if (RT && S.ts) {
      const bs = getBase();
      if (bs && eq(strip(pack()), bs)) {
        const h = await SB.from(TBL).select("ts").eq("user_id", UID).maybeSingle();
        if (!h.error && h.data && +h.data.ts === RT) {
          SY("sincronizat ✓");
          return;
        }
      }
    }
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
    const lt = S.ts || 0,
      guest = localStorage.getItem(guestMergeKey()) == "1";
    RT = rt;
    if (guest) {
      try {
        localStorage.removeItem(guestMergeKey());
      } catch (e) {}
      if (d) {
        adopt(mergeGuest(d, strip(pack())));
        setBase(d);
        S.ts = Math.max(Date.now(), rt + 1);
        loc();
        push();
        SY("datele de pe acest dispozitiv au fost adăugate în cont ✓");
        return;
      }
    }
    if (!d) {
      if (S.ts) push();
      else SY("sincronizat ✓");
      return;
    }
    // Fără nicio modificare locală (S.ts lipsește, ex. imediat după autentificare) nu avem bază: câștigă serverul.
    const bs = S.ts ? getBase() : null,
      lc = strip(pack()),
      rs = strip(d);
    // Telefonul nu are încă nimic salvat (ex. imediat după reconectare): luăm datele din cloud și NU trimitem nimic înapoi.
    // Altfel o stare goală ar putea fi trimisă peste datele bune de pe server.
    if (!lt) {
      adopt(d);
      setBase();
      SY("sincronizat ✓");
      return;
    }
    // Serverul are exact ce ai și tu: nu redesenăm nimic (altfel s-ar șterge ce scrii acum într-un formular).
    if (eq(rs, lc)) {
      setBase(d);
      if (rt > lt) {
        S.ts = rt;
        loc();
      }
      SY("sincronizat ✓");
      return;
    }
    if (!bs) {
      if (rt > lt) {
        adopt(d);
        setBase(d);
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
      adopt(d);
      setBase(d);
      SY("sincronizat ✓");
    } else {
      const mg = {};
      SK.forEach((k) => {
        if (k != "ts") mg[k] = m3(bs[k], lc[k], rs[k]);
      });
      adopt(mg);
      setBase(d);
      S.ts = Math.max(Date.now(), rt + 1);
      loc();
      push();
      SY("combinat cu celălalt dispozitiv ✓");
    }
  } catch (e) {
    console.warn(e);
    SY("offline");
  }
}
// Datele folosite „fără cont” au conținut (nu doar setările implicite)?
const hasGuestData = () =>
  !!S.ts &&
  !!(
    (S.ser || []).length ||
    (S.one || []).length ||
    Object.keys(S.wp || {}).length ||
    Object.keys(S.dx || {}).length ||
    (S.dl || []).length ||
    S.money ||
    S.food
  );
async function onUser(email) {
  hideLogin();
  $("us").textContent = " · " + email;
  const prev = localStorage.getItem("orar-user");
  if (prev !== UID) {
    dropBase();
    if (!prev && hasGuestData()) {
      const keep = confirm(
        "Ai date salvate pe acest dispozitiv, folosite fără cont. Le adaug în contul tău?\n\nOK = le combin cu datele din cont. Anulează = rămân doar datele din cont (o copie a celor locale se păstrează în acest browser).",
      );
      try {
        if (keep) localStorage.setItem(guestMergeKey(), "1");
        else localStorage.setItem("orar-backup-guest", JSON.stringify(S));
      } catch (e) {}
      if (!keep) blank();
    } else blank();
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
  // Biblioteca Supabase se încarcă async (index.html): aici verificăm doar configurarea; main.js așteaptă biblioteca.
  cfgOK = !!(cfg.url && cfg.key && !/XXXXXXXX|PUNE-AICI/.test(cfg.url + cfg.key));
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
      // Așteptăm orice sincronizare în curs; la conflict combinăm întâi cu serverul și mai încercăm o dată.
      let r = await lock(pushNow);
      if (r == "conflict") {
        await pull();
        clearTimeout(wt);
        r = await lock(pushNow);
      }
      ok = r == "ok";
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
  // Ștergem și baza: altfel, la următoarea autentificare, starea goală ar fi trimisă peste datele din cont.
  dropBase();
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
window.addEventListener("online", () => {
  if (UID) pull();
});
// Mai multe taburi deschise: fiecare preia imediat ce salvează celălalt (altfel un tab cu date vechi
// le-ar trimite peste modificările din celălalt tab).
window.addEventListener("storage", (e) => {
  if (e.key == "orar-user") {
    if (e.newValue !== (UID || null)) location.reload();
    return;
  }
  if (e.key != "orar-v2" || !e.newValue) return;
  try {
    const o = JSON.parse(e.newValue);
    if (o && typeof o == "object" && !eq(o, pack())) adopt(migrate(o));
  } catch (x) {}
});
