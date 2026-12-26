// Pornirea aplicației: prima desenare din datele locale, copia zilei, service worker-ul, sesiunea Supabase.
{
  // Linkul „parolă uitată” aduce sesiunea în adresă (#access_token=…): nu o atingem, o citește biblioteca Supabase.
  const fromLink = /access_token|error=/.test(location.hash),
    // Pagina din link (și la reîncărcare), apoi cea de pornire aleasă în Setări, apoi ultima deschisă.
    k = navFromHash() || uiNav().st || localStorage.getItem("orar-tab");
  mtab = "";
  setTab(k, false);
  // Pagina e desenată: conturul de la încărcare a stat destul.
  $("ld").remove();
  if (!fromLink) history.replaceState({ k: mtab }, "", "#" + PAGES[mtab].slug);
}
bkAuto(azIso(new Date()));
// Cadranul din ecranul de autentificare arată cât a trecut din zi.
$("lgd").setAttribute("stroke-dasharray", (nowH() / 24) * 100 + " 200");
// Versiunea nouă se instalează în fundal (sw.js). Pagina de față are deja toate fișierele, deci o poate lăsa să ia locul
// celei vechi; o vezi la următoarea deschidere.
if ("serviceWorker" in navigator) {
  // La prima vizită pagina nu e ținută de nicio versiune, deci preluarea nu înseamnă că a apărut una nouă.
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!had) return;
    swNew = true;
    if (syncHold) holdTell();
  });
  navigator.serviceWorker
    .register("sw.js")
    .then((r) => {
      const go = (w) => {
        if (!w) return;
        if (w.state == "installed") w.postMessage("skip");
        else w.addEventListener("statechange", () => w.state == "installed" && w.postMessage("skip"));
      };
      go(r.waiting);
      go(r.installing);
      r.addEventListener("updatefound", () => go(r.installing));
    })
    .catch(() => {});
}
// Fără sincronizare: cine are deja cont sau a ales „fără cont” intră direct în aplicație, cu datele de pe dispozitiv.
const noSync = (msg) => {
  if (localStorage.getItem("orar-user")) return SY("offline: se sincronizează la reconectare");
  if (isGuest()) return SY("doar pe acest dispozitiv");
  showLogin();
  $("le").textContent = msg;
};
function startSync() {
  SB = supabase.createClient(cfg.url, cfg.key);
  SB.auth.onAuthStateChange((ev, s) => {
    if (ev == "PASSWORD_RECOVERY") showNewPass();
    if (s && s.user) {
      if (UID !== s.user.id) {
        const typed = $("lg").contains(document.activeElement);
        UID = s.user.id;
        onUser(s.user.email).then(() => ev == "PASSWORD_RECOVERY" && showNewPass());
        // Formularul a dispărut: focusul trece în pagină.
        if (typed) $("main").focus({ preventScroll: true });
      }
    } else if (ev == "SIGNED_OUT" || ev == "INITIAL_SESSION") {
      UID = null;
      if (ev == "INITIAL_SESSION" && isGuest()) SY("doar pe acest dispozitiv");
      else {
        // Un panou deschis ar rămâne deasupra autentificării (ex. ai ieșit din cont în alt tab).
        sheetClose();
        showLogin();
      }
    }
  });
}
// Orarul e deja desenat; sesiunea pornește când sosește biblioteca Supabase (async).
function loadSync() {
  if (SB) return;
  if (!cfgOK) return noSync("Lipsește configurarea Supabase (config.js). Poți continua fără cont.");
  if (window.supabase) return startSync();
  // Scriptul e creat aici (nu în HTML), ca load/error să nu poată sosi înainte să le ascultăm.
  // URL-ul și integrity vin din preload-ul din <head>, care a pornit deja descărcarea.
  const pre = $("sbLib"),
    fail = () => noSync("Nu am putut încărca sincronizarea. Verifică internetul sau continuă fără cont.");
  if (!pre) return fail();
  const s = document.createElement("script");
  s.src = pre.href;
  s.integrity = pre.integrity;
  s.crossOrigin = "anonymous";
  s.onload = () => (window.supabase ? startSync() : fail());
  s.onerror = fail;
  document.body.appendChild(s);
}
// După „Continuă fără cont” butonul apăsat dispare: focusul trece în pagină.
$("sk").addEventListener("click", () => $("main").focus({ preventScroll: true }));
loadSync();
window.addEventListener("online", loadSync);
// Ce ai trimis din meniul Distribuie (sw.js) sau a rămas de verificat.
inBoot();
