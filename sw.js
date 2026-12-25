// Service worker minimal: aplicația se deschide și offline (datele se sincronizează la reconectare).
// Schimbă versiunea la fiecare lansare: cache-ul vechi e șters la activare, ca pagina să nu amestece fișiere vechi și noi.
const VERSION = "2026-12-25a";
const C = "orar-" + VERSION;
const TIMEOUT = 4000; // după atât, dacă rețeaua nu răspunde, folosim copia din cache
// Fișierele aplicației, ca să meargă offline din prima. Când adaugi/redenumești un fișier în index.html, adaugă-l și aici (testul tests/unit/precache.test.js verifică asta).
const PRECACHE = [
  "./",
  "manifest.webmanifest",
  "icon.svg",
  "icon-maskable.svg",
  "src/js/core/look.js",
  "src/js/core/theme.js",
  "src/styles/base.css",
  "src/styles/viz.css",
  "src/styles/shell.css",
  "src/styles/parts.css",
  "src/styles/dash.css",
  "src/styles/w-day.css",
  "src/styles/w-study.css",
  "src/styles/w-life.css",
  "src/styles/timetable.css",
  "src/styles/faculty.css",
  "src/styles/work.css",
  "src/styles/budget.css",
  "src/styles/nutrition.css",
  "src/styles/gym.css",
  "src/styles/journal.css",
  "src/styles/settings.css",
  "src/styles/print.css",
  "config.js",
  "src/js/timetable/data.js",
  "src/js/core/util.js",
  "src/js/core/state.js",
  "src/js/sync/sync.js",
  "src/js/timetable/model.js",
  "src/js/timetable/view-state.js",
  "src/js/core/backup.js",
  "src/js/faculty/model.js",
  "src/js/faculty/import.js",
  "src/js/tasks/model.js",
  "src/js/work/model.js",
  "src/js/timetable/solve.js",
  "src/js/timetable/custom.js",
  "src/js/timetable/ics-export.js",
  "src/js/budget/model.js",
  "src/js/nutrition/data.js",
  "src/js/nutrition/model.js",
  "src/js/nutrition/targets.js",
  "src/js/timetable/balance.js",
  "src/js/gym/data.js",
  "src/js/gym/model.js",
  "src/js/core/cfg.js",
  "src/js/faculty/exams.js",
  "src/js/today/model.js",
  "src/js/journal/model.js",
  "src/js/dash/model.js",
  "src/js/core/quick.js",
  "src/js/search/find.js",
  "src/js/core/ui.js",
  "src/js/core/viz.js",
  "src/js/core/nav.js",
  "src/js/timetable/grid.js",
  "src/js/timetable/render.js",
  "src/js/timetable/drag.js",
  "src/js/timetable/sheet.js",
  "src/js/timetable/activity.js",
  "src/js/today/render.js",
  "src/js/tasks/render.js",
  "src/js/faculty/render.js",
  "src/js/faculty/subjects.js",
  "src/js/work/render.js",
  "src/js/budget/render.js",
  "src/js/budget/parts.js",
  "src/js/nutrition/render.js",
  "src/js/nutrition/sheets.js",
  "src/js/nutrition/ai.js",
  "src/js/gym/render.js",
  "src/js/gym/sheets.js",
  "src/js/journal/render.js",
  "src/js/dash/board.js",
  "src/js/dash/edit.js",
  "src/js/dash/options.js",
  "src/js/dash/gallery.js",
  "src/js/dash/w-day.js",
  "src/js/dash/w-study.js",
  "src/js/dash/w-life.js",
  "src/js/settings/render.js",
  "src/js/settings/look.js",
  "src/js/search/search.js",
  "src/js/core/quick-sheet.js",
  "src/js/sync/auth.js",
  "src/js/main.js",
];
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then((c) => c.addAll(PRECACHE)));
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("orar-") && k !== C).map((k) => caches.delete(k))))
      .then(() => clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || /supabase\.co/.test(r.url)) return;
  const u = new URL(r.url),
    same = u.origin === self.location.origin;
  // Doar fișierele aplicației și biblioteca de pe CDN; restul trece direct la rețea.
  if (!same && u.hostname !== "cdn.jsdelivr.net") return;
  const nav = r.mode === "navigate",
    // Fără parametri în cheie (?v=...), altfel cache-ul ar crește la nesfârșit.
    key = same ? u.origin + u.pathname : r.url;
  e.respondWith(
    (async () => {
      const net = fetch(r).then((x) => {
        // Păstrăm doar răspunsurile bune: o eroare 404/500 nu înlocuiește copia bună din cache.
        if (x.ok && (x.type === "basic" || x.type === "cors")) {
          const y = x.clone();
          e.waitUntil(caches.open(C).then((c) => c.put(key, y)));
        }
        return x;
      });
      const fromCache = async () => (await caches.match(key)) || (nav ? await caches.match("./") : undefined);
      let timer;
      const slow = new Promise((res) => (timer = setTimeout(() => res(null), TIMEOUT)));
      try {
        const x = await Promise.race([net, slow]);
        if (x) return x;
        // Rețeaua e prea lentă: copia din cache, dacă există; altfel așteptăm totuși rețeaua.
        return (await fromCache()) || (await net);
      } catch {
        const m = await fromCache();
        if (m) return m;
        return Response.error();
      } finally {
        clearTimeout(timer);
      }
    })(),
  );
});
