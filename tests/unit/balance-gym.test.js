// Avertismentele pentru sală din Echilibru (spec-sala.md §4): suprapunere, după o tură târzie, < 8 h până la curs.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const FILES = [
  "src/js/timetable/data.js",
  "src/js/core/state.js",
  "src/js/timetable/model.js",
  "src/js/timetable/deadlines.js",
  "src/js/timetable/balance.js",
];
const W = 2;

function load() {
  const app = loadScripts(FILES);
  app.get(`globalThis.isK = (k) => typeof k == "string" && /^\\d{4}-\\d\\d-\\d\\d$/.test(k)`);
  app.get(`F.length = 0; for (const c in L) delete L[c]; S.struct = 0; S.dl = []; S.cfg = {}`);
  let id = 1;
  app.add = (w, d, s, e, extra = {}) =>
    app.get(
      `S.one.push(${JSON.stringify({ id: id++, name: "A", kind: "personal", exam: 0, days: [d], s, e, hue: null, ...extra })}); S.one[S.one.length - 1].wk = wkey(${w});`,
    );
  app.gym = (w, d, s, e) => app.add(w, d, s, e, { kind: "gym", name: "Sală · Upper 1" });
  app.work = (w, d, s, e) => app.add(w, d, s, e, { kind: "work", name: "Muncă" });
  // curs fix, 2 ore, în fiecare săptămână (F: disciplina, tip, zi, ora, săpt., profesor, sala)
  app.cls = (d, s) => app.get(`F.push(["FBD", "Seminar", ${d}, ${s}, 0, "Pop E.", "6/II"])`);
  app.find = (id, w = W) => JSON.parse(JSON.stringify(app.get(`balObs(${w})`))).find((x) => x.id == id);
  return app;
}

test("sala-suprapunere: cu un curs sau o tură da; capetele care se ating sau altă activitate personală nu", () => {
  let app = load();
  app.cls(0, 8);
  app.gym(W, 0, 10, 11);
  app.add(W, 0, 10.5, 11.5);
  assert.equal(app.find("sala-suprapunere"), undefined);
  app = load();
  app.cls(0, 8);
  app.gym(W, 0, 9.75, 11);
  const o = app.find("sala-suprapunere");
  assert.equal(o.sev, "atentie");
  assert.equal(o.d, 0);
  assert.equal(o.msg, "Luni, 09:45–11:00: sala se suprapune cu Fundamentele bazelor de date.");
  app = load();
  app.work(W, 2, 15.5, 22);
  app.gym(W, 2, 21.5, 23);
  assert.equal(app.find("sala-suprapunere").msg, "Miercuri, 21:30–23:00: sala se suprapune cu Muncă.");
});

test("sala-dupa-tura: tura până la ≥ 21:00 și sala la < 3 h după; 20:45 sau 3 h exact nu", () => {
  let app = load();
  app.work(W, 1, 14, 21);
  app.gym(W, 1, 23.75, 24);
  assert.equal(
    app.find("sala-dupa-tura").msg,
    "Marți, 23:45–24:00: sala începe la scurt timp după tura încheiată la 21:00.",
  );
  app = load();
  app.work(W, 1, 14, 20.75);
  app.gym(W, 1, 21, 22);
  assert.equal(app.find("sala-dupa-tura"), undefined);
  // peste noapte: tura luni până la 22:00, sala marți la 01:00 = exact 3 h → nu; la 00:45 → da
  app = load();
  app.work(W, 0, 15, 22);
  app.gym(W, 1, 1, 2);
  assert.equal(app.find("sala-dupa-tura"), undefined);
  app = load();
  app.work(W, 0, 15, 22);
  app.gym(W, 1, 0.75, 1.75);
  assert.equal(app.find("sala-dupa-tura").d, 1);
});

test("sala-curs-devreme: sub 8 h până la primul curs de a doua zi; exact 8 h nu; duminică → luni", () => {
  let app = load();
  app.cls(2, 7);
  app.gym(W, 1, 22, 23);
  assert.equal(app.find("sala-curs-devreme"), undefined);
  app = load();
  app.cls(2, 7);
  app.gym(W, 1, 22, 23.5);
  const o = app.find("sala-curs-devreme");
  assert.equal(o.d, 1);
  assert.equal(o.tip, "Dacă se poate, mută antrenamentul mai devreme, ca să rămână timp de somn.");
  assert.equal(o.msg, "Între sala de marți (23:30) și cursul de miercuri (07:00) rămân doar 7,5 ore.");
  app = load();
  app.cls(0, 7);
  app.gym(W, 6, 22, 23.5);
  assert.equal(app.find("sala-curs-devreme").d, 6);
  // o activitate personală (nu un curs) a doua zi nu contează
  app = load();
  app.add(W, 2, 6, 7);
  app.gym(W, 1, 22, 23.5);
  assert.equal(app.find("sala-curs-devreme"), undefined);
});
