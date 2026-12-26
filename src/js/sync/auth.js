// Contul Supabase: autentificare, parolă uitată, folosire fără cont, pull() + migrarea din orar_state, deconectare.
// Ecranul de autentificare acoperă aplicația, deci cât e deschis restul paginii nu primește nici focus, nici cititor de ecran.
const lgOpen = (on) => {
    $("lg").classList.toggle("on", on);
    ["skip", "nav", "bar", "top", "main", "fab"].forEach((id) => ($(id).inert = on));
  },
  showLogin = () => {
    lgOpen(true);
    $("lf").hidden = false;
    $("np").hidden = true;
  },
  hideLogin = () => lgOpen(false),
  // „Continuă fără cont” e ținut minte pe dispozitiv, ca ecranul de autentificare să nu apară la fiecare pornire.
  isGuest = () => localStorage.getItem("orar-guest") == "1";
let umail = "",
  // Cât timp te întrebăm ce facem cu datele de pe dispozitiv, sincronizarea așteaptă.
  authAsk = false;
const blank = () => {
  S = freshState();
  for (const c in L) S.base[c] = DEF[c] || 0;
};
// Înlocuiește datele din S cu cele primite (de pe server sau din alt tab). Redesenarea păstrează ce scrii în formulare.
function adopt(o) {
  SK.forEach((k) => {
    if (o[k] != null) S[k] = JSON.parse(JSON.stringify(o[k]));
  });
  for (const c in L) if (S.base[c] == null) S.base[c] = DEF[c] || 0;
  loc();
  render();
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
// Varianta veche a aplicației nu știe de S.fac, S.work, S.todo și S.ui și scoate mutările de după semestrul I. Dacă ea a scris
// ultima în cont, ce lipsește de acolo nu înseamnă că ai șters tu: îl punem la loc din ultima stare sincronizată (bs).
// Întoarce starea completată sau null, dacă nu e nimic de pus la loc.
const OLD_KEYS = ["fac", "work", "todo", "ui"],
  OLD_END = dkey(SEM2W - 1, 6);
function fromOld(d, bs) {
  if (!bs || !OLD_KEYS.some((k) => bs[k] !== undefined && d[k] === undefined)) return null;
  const o = JSON.parse(JSON.stringify(d));
  OLD_KEYS.forEach((k) => {
    if (o[k] === undefined) o[k] = bs[k];
  });
  ["dx", "exam"].forEach((f) =>
    Object.keys(bs[f] || {}).forEach((k) => {
      if (k.slice(0, 10) > OLD_END && !(k in (o[f] = o[f] || {}))) o[f][k] = bs[f][k];
    }),
  );
  return o;
}
// ===== Date dintr-o versiune mai nouă a aplicației =====
// Aplicația se deschide din copia de pe dispozitiv (sw.js), deci după o lansare versiunea veche mai rulează o dată, poate cu
// date scrise deja de cea nouă pe alt dispozitiv. Ar șterge câmpurile pe care nu le știe, așa că nu mai ia și nu mai
// trimite nimic: ce modifici rămâne pe dispozitiv și se combină cu contul după reîncărcare.
let syncHold = false,
  // Versiunea nouă s-a instalat cât pagina era deschisă (main.js), deci o reîncărcare o pornește.
  swNew = false;
const swc = () => window.navigator && navigator.serviceWorker;
function holdTell() {
  const ready = swNew || !(swc() && swc().controller);
  SY(ready ? "versiune nouă: reîncarcă aplicația" : "în pauză: contul are date dintr-o versiune mai nouă a aplicației");
  if (ready) toast("Aplicația are o versiune nouă. Ce ai modificat e salvat.", () => location.reload(), "Reîncarcă");
}
function holdSync() {
  clearTimeout(wt);
  syncHold = true;
  // Fără bază (ex. prima autentificare), starea de aici ar trece drept mai nouă și ar înlocui contul: cerem combinarea.
  if (!getBase())
    try {
      localStorage.setItem(guestMergeKey(), "1");
    } catch (e) {}
  holdTell();
  // Caută versiunea nouă acum, nu la următoarea deschidere.
  if (swc())
    swc()
      .getRegistration()
      .then((r) => r && r.update())
      .catch(() => {});
}
function pull() {
  if (!UID || authAsk || syncHold) return Promise.resolve();
  return lock(pullNow);
}
async function pullNow() {
  if (!UID || syncHold) return;
  try {
    // Datele de pe dispozitiv sunt mai noi: le-a salvat aici o versiune care între timp a fost retrasă.
    if (newer(S)) return holdSync();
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
    if (r.data && newer(r.data.state)) return holdSync();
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
      // full = ce e în cont, plus ce nu știe varianta veche; diferența ajunge înapoi în cont (put).
      old = fromOld(d, bs),
      full = old || d,
      put = () => old && push(),
      rs = strip(full);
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
      put();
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
      adopt(full);
      setBase(d);
      SY("sincronizat ✓");
      put();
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
const hasGuestData = () => {
  const n = (x) => (x ? (Array.isArray(x) ? x.length : Object.keys(x).length) : 0),
    f = S.fac || {};
  return (
    !!S.ts &&
    !!(
      ["ser", "one", "wp", "dx", "dl", "todo", "exam", "work"].some((k) => n(S[k])) ||
      ["abs", "s2", "gr", "note", "ini"].some((k) => n(f[k])) ||
      S.money ||
      S.food ||
      S.gym ||
      S.zi
    )
  );
};
async function onUser(email) {
  hideLogin();
  umail = email || "";
  const prev = localStorage.getItem("orar-user");
  if (prev !== UID) {
    dropBase();
    if (!prev && hasGuestData()) {
      authAsk = true;
      const keep = await ask(
        "Adaug în cont ce ai aici?",
        "Pe dispozitivul acesta ai date salvate fără cont. Le pot combina cu cele din cont. Dacă nu, rămân doar cele din cont, iar o copie a celor de aici se păstrează în browser.",
        "Adaugă-le în cont",
        "Lasă doar datele din cont",
        { danger: false, dismiss: true },
      );
      authAsk = false;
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
      localStorage.removeItem("orar-guest");
    } catch (e) {}
    loc();
  }
  render();
  SY("se sincronizează…");
  await pull();
  inShow();
  inPull();
  clearInterval(pt);
  pt = setInterval(() => {
    if (!document.hidden) pull();
  }, 20000);
}
const cfg = window.ORAR_CONFIG || {},
  // Biblioteca Supabase se încarcă async (index.html): aici verificăm doar configurarea; main.js așteaptă biblioteca.
  cfgOK = !!(cfg.url && cfg.key && !/XXXXXXXX|PUNE-AICI/.test(cfg.url + cfg.key));
// Mesajele Supabase, pe înțeles.
const AUTH_MSG = [
  [/invalid login/i, "Emailul sau parola nu se potrivesc."],
  [/not confirmed/i, "Confirmă întâi emailul: deschide linkul primit la crearea contului."],
  [/already registered/i, "Există deja un cont cu emailul acesta. Intră în cont sau cere o parolă nouă."],
  [/at least \d+|weak/i, "Parola trebuie să aibă cel puțin 6 caractere."],
  [/different from the old/i, "Alege o parolă diferită de cea veche."],
  [/rate limit|too many|security purposes/i, "Prea multe încercări. Mai încearcă peste un minut."],
  [/invalid.*email|email.*invalid|valid email/i, "Scrie o adresă de email validă."],
  [/fetch|network/i, "Nu mă pot conecta. Verifică internetul și încearcă din nou."],
];
const authMsg = (m) => (AUTH_MSG.find((q) => q[0].test(m || "")) || [0, m || "Ceva n-a mers. Încearcă din nou."])[1];
async function auth(k) {
  const em = $("lu").value.trim(),
    pw = $("lp").value,
    say = (t) => ($("le").textContent = t);
  say("");
  if (!cfgOK) return say("Lipsește configurarea Supabase (completează config.js).");
  if (!SB) return say("Sincronizarea nu s-a încărcat încă. Verifică internetul și încearcă din nou.");
  if (!em) return say("Scrie emailul.");
  if (k != "reset" && pw.length < 6) return say("Parola are cel puțin 6 caractere.");
  $("lb").disabled = true;
  try {
    const r =
      k == "login"
        ? await SB.auth.signInWithPassword({ email: em, password: pw })
        : k == "register"
          ? await SB.auth.signUp({ email: em, password: pw })
          : await SB.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
    if (r.error) return say(authMsg(r.error.message));
    if (k == "reset") return say("Dacă există un cont cu emailul acesta, ai primit un link pentru parola nouă.");
    if (k == "register" && !r.data.session)
      return say("Cont creat. Deschide linkul primit pe email, apoi intră în cont.");
    $("lp").value = "";
  } catch (e) {
    say("Nu mă pot conecta. Verifică internetul și încearcă din nou.");
  } finally {
    $("lb").disabled = false;
  }
}
$("lf").onsubmit = (e) => {
  e.preventDefault();
  auth("login");
};
$("rb").onclick = () => auth("register");
$("fp").onclick = () => auth("reset");
$("sk").onclick = () => {
  try {
    localStorage.setItem("orar-guest", "1");
  } catch (e) {}
  hideLogin();
  SY("doar pe acest dispozitiv");
  render();
};
// Ai venit din linkul „parolă uitată”: sesiunea e deja deschisă, mai lipsește parola nouă.
const showNewPass = () => {
  lgOpen(true);
  $("lf").hidden = true;
  $("np").hidden = false;
  $("npw").focus();
};
$("np").onsubmit = async (e) => {
  e.preventDefault();
  $("npe").textContent = "";
  try {
    const r = await SB.auth.updateUser({ password: $("npw").value });
    if (r.error) return ($("npe").textContent = authMsg(r.error.message));
    $("npw").value = "";
    hideLogin();
    $("main").focus({ preventScroll: true });
    toast("Parola nouă e salvată");
  } catch (x) {
    $("npe").textContent = "Nu mă pot conecta. Verifică internetul și încearcă din nou.";
  }
};
async function logout() {
  if (
    !(await ask(
      "Ieși din cont?",
      "Datele rămân în cont, dar dispar de pe dispozitivul acesta până intri din nou cu același email.",
      "Ieși din cont",
    ))
  )
    return;
  const was = UID;
  clearTimeout(wt);
  let ok = true;
  if (SB && UID && S.ts && !syncHold) {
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
  // Cu sincronizarea oprită nu se trimite nimic: se pierde ceva doar dacă ai modificat de la ultima sincronizare.
  if (syncHold) ok = !S.ts || eq(strip(pack()), getBase());
  if (
    !ok &&
    !(await ask(
      "Ultimele modificări nu s-au salvat în cont",
      syncHold
        ? "Contul are date dintr-o versiune mai nouă a aplicației. Reîncarcă aplicația ca să se salveze. Dacă ieși acum, se pierd de pe dispozitivul acesta."
        : "Probabil ești offline. Dacă ieși acum, se pierd de pe dispozitivul acesta.",
      "Ieși și pierde-le",
      "Rămân în cont",
    ))
  )
    return;
  try {
    if (SB) await SB.auth.signOut();
  } catch (e) {}
  // Ștergem și baza: altfel, la următoarea autentificare, starea goală ar fi trimisă peste datele din cont.
  dropBase();
  inWipe();
  syncHold = false;
  UID = null;
  umail = "";
  clearInterval(pt);
  try {
    if (was) ["orar-base:", "orar-merge:"].forEach((k) => localStorage.removeItem(k + was));
    localStorage.removeItem("orar-user");
    localStorage.removeItem("orar-v2");
    // Și copiile automate de pe dispozitiv.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith("orar-auto:")) localStorage.removeItem(k);
    }
  } catch (e) {}
  blank();
  render();
  SY("deconectat");
  showLogin();
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && UID) syncHold ? holdSync() : pull();
});
window.addEventListener("online", () => {
  if (UID) syncHold ? holdSync() : pull();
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
    // Celălalt tab rulează deja versiunea nouă: o pornim și aici, altfel am salva peste datele lui.
    if (newer(o)) return location.reload();
    if (o && typeof o == "object" && !eq(o, pack())) adopt(migrate(o));
  } catch (x) {}
});
