// Pornirea aplicației: legături finale, service worker, sesiunea Supabase, primul render.
const _render = render;
render = function () {
  _render();
  dlRender();
  if (mtab == "a") azRender();
  if (mtab == "g") gyRender();
  if (mtab == "m") mrender();
  if (mtab == "n") {
    nutRender();
    nutAIpending();
  }
};
setTab(mtab);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
if (cfgOK) {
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
} else {
  showLogin();
  $("le").textContent =
    "Configurează Supabase (config.js) ca să ai cont și sincronizare. Până atunci poți continua fără cont.";
}
render();
