// Service worker minimal: aplicația se deschide și offline (datele se sincronizează la reconectare).
const C = "orar-v1";
// Fișierele aplicației, ca să meargă offline din prima. Când adaugi/redenumești un fișier în index.html, adaugă-l și aici (testul tests/unit/precache.test.js verifică asta).
const PRECACHE = [
  "./",
  "manifest.webmanifest",
  "icon.svg",
  "config.js",
  "src/styles/base.css",
  "src/styles/mobile.css",
  "src/styles/sheet.css",
  "src/styles/month-calendar.css",
  "src/styles/fullscreen.css",
  "src/styles/colors.css",
  "src/styles/budget.css",
  "src/styles/nutrition.css",
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/sync/sync.js",
  "src/js/timetable/model.js",
  "src/js/timetable/view-state.js",
  "src/js/timetable/render.js",
  "src/js/timetable/editor.js",
  "src/js/timetable/grid-events.js",
  "src/js/timetable/sheet.js",
  "src/js/timetable/controls.js",
  "src/js/core/backup.js",
  "src/js/sync/auth.js",
  "src/js/budget/model.js",
  "src/js/budget/render.js",
  "src/js/budget/events.js",
  "src/js/budget/widgets.js",
  "src/js/timetable/deadlines.js",
  "src/js/timetable/ics-export.js",
  "src/js/nutrition/data.js",
  "src/js/nutrition/model.js",
  "src/js/nutrition/render.js",
  "src/js/nutrition/events.js",
  "src/js/nutrition/ai.js",
  "src/js/core/tabs.js",
  "src/js/main.js",
];
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then((c) => c.addAll(PRECACHE)));
});
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || /supabase\.co/.test(r.url)) return;
  e.respondWith(
    fetch(r)
      .then((x) => {
        const y = x.clone();
        caches.open(C).then((c) => c.put(r, y));
        return x;
      })
      .catch(() => caches.match(r).then((m) => m || caches.match("./"))),
  );
});
