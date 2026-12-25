// Fluxul de sincronizare (pull/push/deconectare) cu un Supabase fals, în memorie.
// Verifică bug-urile care pierdeau date: baza veche după deconectare, baza salvată greșit după push și
// datele „fără cont” la prima autentificare. Formularele deschise în timpul unui pull sunt în tests/e2e/account.spec.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { memoryStorage } = require("../helpers/load-scripts");

const ROOT = path.join(__dirname, "..", "..");

// Un rând orar_data pe server; update(...).eq("ts", RT) modifică doar dacă ts se potrivește (ca în aplicație).
function fakeSB(server) {
  const q = (table) => {
    const f = {},
      b = {
        _op: "select",
        select(cols) {
          // Ținem minte ce coloane cer citirile, ca testele să vadă când se descarcă toată starea.
          if (b._op == "select" && table == "orar_data") (server.selects = server.selects || []).push(cols);
          return b;
        },
        update(v) {
          b._op = "update";
          b._v = v;
          return b;
        },
        insert(v) {
          if (table == "orar_data") server.row = { state: v.state, ts: v.ts };
          return Promise.resolve({ error: null });
        },
        eq(k, v) {
          f[k] = v;
          return b;
        },
        maybeSingle() {
          if (table != "orar_data") return Promise.resolve({ data: null, error: null });
          return Promise.resolve({ data: server.row ? JSON.parse(JSON.stringify(server.row)) : null, error: null });
        },
        then(res, rej) {
          // update(...).eq(...).select(...) se termină aici
          let data = [];
          if (b._op == "update" && server.beforeUpdate) server.beforeUpdate();
          if (b._op == "update" && server.row && server.row.ts == f.ts) {
            server.row = { state: JSON.parse(JSON.stringify(b._v.state)), ts: b._v.ts };
            data = [{ user_id: "u1" }];
          }
          return Promise.resolve({ data, error: null }).then(res, rej);
        },
      };
    return b;
  };
  return { from: q, auth: { signOut: async () => {} } };
}

// answer = ce apasă utilizatorul în întrebările aplicației (true = primul buton).
function load({ storage = memoryStorage(), answer = true } = {}) {
  const el = () => ({
    classList: { add() {}, remove() {}, toggle() {} },
    querySelectorAll: () => [],
    textContent: "",
    value: "",
  });
  const els = {};
  const document = {
    getElementById: (id) => (els[id] = els[id] || el()),
    addEventListener() {},
    hidden: false,
    activeElement: null,
  };
  const ctx = vm.createContext({
    console: { ...console, warn() {} },
    localStorage: storage,
    document,
    window: { addEventListener() {} },
    __answer: answer,
    setTimeout: (fn) => (ctx.__pending.push(fn), 0),
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    location: { reload() {} },
    __asked: [],
    __pending: [],
  });
  for (const f of ["src/js/timetable/data.js", "src/js/core/state.js", "src/js/sync/sync.js"])
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  // Ce ar veni din alte fișiere: validarea completă (clean), desenarea și întrebările nu contează aici.
  vm.runInContext(
    `var clean = (d) => JSON.parse(JSON.stringify(d)), render = () => {}, toast = () => {};
     var ask = async (title) => (__asked.push(title), __answer);`,
    ctx,
  );
  vm.runInContext(fs.readFileSync(path.join(ROOT, "src/js/sync/auth.js"), "utf8"), ctx, { filename: "auth.js" });
  const run = (e) => vm.runInContext(e, ctx);
  // Rulează push-urile programate (debounce) până nu mai rămâne niciunul.
  const flush = async () => {
    for (let i = 0; i < 10 && ctx.__pending.length; i++) {
      const fns = ctx.__pending.splice(0);
      for (const fn of fns) await fn();
      await run("syncQ");
    }
  };
  return { run, flush, storage, els };
}

const remoteState = (ser) => ({ v: 6, ser, one: [], wp: {}, base: {}, ts: 500 });

test("deconectare + autentificare pe același dispozitiv nu golește datele din cont", async () => {
  const server = { row: { state: remoteState([{ id: 7, name: "Sală" }]), ts: 500 } };
  const a = load();
  a.run("x => SB = x")(fakeSB(server));
  a.run("UID = 'u1'");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  assert.equal(a.run("S.ser.length"), 1);
  assert.ok(a.storage.getItem("orar-base:u1"));
  await a.run("logout()");
  assert.equal(a.storage.getItem("orar-base:u1"), null, "baza trebuie ștearsă la deconectare");
  assert.equal(a.run("S.ser.length"), 0, "datele dispar de pe dispozitiv");
  // din nou autentificare
  a.run("UID = 'u1'");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  assert.equal(server.row.state.ser.length, 1, "serverul își păstrează datele");
  assert.equal(a.run("S.ser.length"), 1, "datele vin înapoi din cont");
});

test("baza salvată după push e starea trimisă, nu modificările făcute între timp", async () => {
  const server = { row: { state: remoteState([]), ts: 500 } };
  const a = load();
  a.run("x => SB = x")(fakeSB(server));
  a.run("UID = 'u1'; localStorage.setItem('orar-user', 'u1')");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  a.run("S.ser.push({ id: 1, name: 'A' }); save()");
  // pushNow rulează; imediat după ce pornește, mai adăugăm ceva (care încă n-a ajuns pe server)
  server.beforeUpdate = () => a.run("S.ser.push({ id: 2, name: 'B' })");
  assert.equal(await a.run("lock(pushNow)"), "ok");
  const base = JSON.parse(a.storage.getItem("orar-base:u1"));
  assert.deepEqual(
    base.ser.map((x) => x.id),
    [1],
  );
});

test("deconectarea cu conflict nu raportează succes fără să fi scris pe server", async () => {
  const server = { row: { state: remoteState([]), ts: 500 } };
  const a = load();
  a.run("x => SB = x")(fakeSB(server));
  a.run("UID = 'u1'; localStorage.setItem('orar-user', 'u1')");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  a.run("S.ser.push({ id: 1, name: 'Local' }); save()");
  // alt dispozitiv scrie între timp
  server.row = { state: remoteState([{ id: 9, name: "Remote" }]), ts: 900 };
  await a.run("logout()");
  assert.deepEqual([...a.run("__asked")], ["Ieși din cont?"], "nu mai întreabă dacă pierde ceva: totul e pe server");
  const ids = server.row.state.ser.map((x) => x.id).sort();
  assert.deepEqual(ids, [1, 9], "modificarea locală ajunge pe server, combinată cu cea de pe celălalt dispozitiv");
});

test("datele folosite fără cont sunt combinate cu contul la prima autentificare", async () => {
  const server = { row: { state: remoteState([{ id: 9, name: "Din cont" }]), ts: 500 } };
  const a = load({ answer: true });
  a.run("x => SB = x")(fakeSB(server));
  a.run("S.ser.push({ id: 1, name: 'Fără cont' }); S.ts = 100; loc()");
  a.run("UID = 'u1'");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  assert.deepEqual(JSON.parse(a.run("JSON.stringify(S.ser.map((x) => x.id).sort())")), [1, 9]);
  assert.deepEqual(server.row.state.ser.map((x) => x.id).sort(), [1, 9]);
});

test("fără acord, datele fără cont nu ajung în cont, dar rămâne o copie locală", async () => {
  const server = { row: { state: remoteState([{ id: 9, name: "Din cont" }]), ts: 500 } };
  const a = load({ answer: false });
  a.run("x => SB = x")(fakeSB(server));
  a.run("S.ser.push({ id: 1, name: 'Fără cont' }); S.ts = 100; loc()");
  a.run("UID = 'u1'");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  assert.deepEqual(JSON.parse(a.run("JSON.stringify(S.ser.map((x) => x.id))")), [9]);
  assert.ok(JSON.parse(a.storage.getItem("orar-backup-guest")).ser.length == 1);
});

test("verificarea periodică nu descarcă toată starea când nimic nu s-a schimbat", async () => {
  const server = { row: { state: remoteState([{ id: 9, name: "A" }]), ts: 500 } };
  const a = load();
  a.run("x => SB = x")(fakeSB(server));
  a.run("UID = 'u1'; localStorage.setItem('orar-user', 'u1')");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  server.selects = [];
  await a.run("pull()");
  assert.deepEqual(server.selects, ["ts"], "doar ts, fără state");
  // altcineva scrie pe server (ts nou): se descarcă starea și se aplică
  server.row = {
    state: remoteState([
      { id: 9, name: "A" },
      { id: 10, name: "B" },
    ]),
    ts: 600,
  };
  server.selects = [];
  await a.run("pull()");
  assert.deepEqual(server.selects, ["ts", "state,ts"]);
  assert.equal(a.run("S.ser.length"), 2);
  // o modificare locală nesincronizată: pull-ul complet rulează (și trimite modificarea)
  a.run("S.ser.push({ id: 11, name: 'C' }); S.ts = Date.now()");
  server.selects = [];
  await a.run("pull()");
  await a.flush();
  assert.equal(server.selects[0], "state,ts");
  assert.deepEqual(server.row.state.ser.map((x) => x.id).sort(), [10, 11, 9]);
});

test("offline la deconectare: întreabă și, dacă rămâi, nu șterge nimic", async () => {
  const server = { row: { state: remoteState([{ id: 9, name: "A" }]), ts: 500 } };
  const a = load();
  a.run("x => SB = x")(fakeSB(server));
  a.run("UID = 'u1'; localStorage.setItem('orar-user', 'u1')");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  a.run("S.ser.push({ id: 1, name: 'Nesalvat' }); save()");
  // Rețeaua cade: orice cerere aruncă eroare. Utilizatorul confirmă ieșirea, apoi alege să rămână.
  a.run("SB = { from: () => { throw new Error('offline'); }, auth: { signOut: async () => {} } }");
  a.run("ask = async (title) => (__asked.push(title), __asked.length == 1)");
  await a.run("logout()");
  assert.deepEqual([...a.run("__asked")], ["Ieși din cont?", "Ultimele modificări nu s-au salvat în cont"]);
  assert.equal(a.run("UID"), "u1");
  assert.equal(a.run("S.ser.length"), 2);
});

test("„fără cont” e ținut minte până intri într-un cont", async () => {
  const a = load();
  a.run("$('sk').onclick()");
  assert.equal(a.run("isGuest()"), true);
  a.run("x => SB = x")(fakeSB({ row: null }));
  a.run("UID = 'u1'");
  await a.run("onUser('a@b.ro')");
  assert.equal(a.run("isGuest()"), false);
});

test("varianta veche a aplicației a scris ultima: absențele, temele și mutările din semestrul II nu se pierd", async () => {
  const dx = { "2027-03-01|U:5": { del: 1, u: 1 }, "2026-12-07|F:FBD:Curs:0:10": { del: 1, u: 1 } },
    mine = Object.assign(remoteState([{ id: 9, name: "A" }]), {
      dx,
      fac: { abs: [{ id: 1, k: "x" }] },
      todo: [{ id: 2, n: "T" }],
    }),
    server = { row: { state: mine, ts: 500 } },
    a = load();
  a.run("x => SB = x")(fakeSB(server));
  a.run("UID = 'u1'; localStorage.setItem('orar-user', 'u1')");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  // Telefonul cu varianta veche: adaugă ceva, șterge o anulare din semestrul I; cheile noi și semestrul II lipsesc.
  server.row = {
    state: remoteState([
      { id: 9, name: "A" },
      { id: 10, name: "De pe telefon" },
    ]),
    ts: 900,
  };
  await a.run("pull()");
  await a.flush();
  const st = JSON.parse(a.run("JSON.stringify(S)"));
  assert.deepEqual(
    st.ser.map((x) => x.id),
    [9, 10],
    "ce a adăugat telefonul ajunge aici",
  );
  assert.equal(st.fac.abs.length, 1);
  assert.equal(st.todo.length, 1);
  assert.deepEqual(
    Object.keys(st.dx),
    ["2027-03-01|U:5"],
    "ștergerea din semestrul I se respectă, semestrul II rămâne",
  );
  // Și ajung înapoi în cont.
  assert.equal(server.row.state.fac.abs.length, 1);
  assert.deepEqual(Object.keys(server.row.state.dx), ["2027-03-01|U:5"]);
});
