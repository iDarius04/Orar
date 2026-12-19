// Pornirea aplicației: legături finale, service worker, sesiunea Supabase, primul render.
const _render = render;
render = function () {
  _render();
  dlRender();
  if (mtab == "a") azRender();
  if (ziIsPage(mtab)) ziPageRender(mtab.slice(2));
  if (mtab == "g") gyRender();
  if (mtab == "m") mrender();
  if (mtab == "n") {
    nutRender();
    nutAIpending();
  }
};
ziRestore();
setTab(mtab);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
const noSync = (msg) => {
  showLogin();
  $("le").textContent = msg;
};
function startSync() {
  SB = supabase.createClient(cfg.url, cfg.key);
  SB.auth.onAuthStateChange((ev, s) => {
    if (s && s.user) {
      if (UID !== s.user.id) {
        UID = s.user.id;
        onUser(s.user.email);
      }
    } else if (ev == "SIGNED_OUT" || ev == "INITIAL_SESSION") {
      UID = null;
      showLogin();
    }
  });
}
// Orarul se desenează imediat din datele locale; sesiunea pornește când a sosit biblioteca Supabase (async).
render();
if (!cfgOK)
  noSync("Configurează Supabase (config.js) ca să ai cont și sincronizare. Până atunci poți continua fără cont.");
else if (window.supabase) startSync();
else {
  // Scriptul e creat aici (nu în HTML), ca load/error să nu poată sosi înainte să le ascultăm.
  // URL-ul și integrity vin din preload-ul din <head>, care a pornit deja descărcarea.
  const pre = $("sbLib"),
    fail = () => noSync("Nu am putut încărca sincronizarea (ești offline?). Poți continua fără cont.");
  if (!pre) fail();
  else {
    const s = document.createElement("script");
    s.src = pre.href;
    s.integrity = pre.integrity;
    s.crossOrigin = "anonymous";
    s.onload = () => (window.supabase ? startSync() : fail());
    s.onerror = fail;
    document.body.appendChild(s);
  }
}
