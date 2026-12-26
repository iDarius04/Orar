// Fluxul de sincronizare (pull/push/deconectare) cu un Supabase fals, în memorie.
// Verifică bug-urile care pierdeau date: baza veche după deconectare, baza salvată greșit după push și
// datele „fără cont” la prima autentificare. Formularele deschise în timpul unui pull sunt în tests/e2e/account.spec.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { memoryStorage, matchMedia, FILES } = require("../helpers/load-scripts");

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
// real = cu toată logica aplicației, deci și cu validarea adevărată (clean). edit = { fișier: (text) => text }, o altă versiune.
function load({ storage = memoryStorage(), answer = true, real = false, edit = {} } = {}) {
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
    window: { addEventListener: (type, fn) => (ctx.__on[type] = fn) },
    __on: {},
    __answer: answer,
    setTimeout: (fn) => (ctx.__pending.push(fn), 0),
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    location: { reload: () => ctx.__reloads++ },
    matchMedia,
    __reloads: 0,
    __asked: [],
    __pending: [],
  });
  const src = (f) => {
    const text = fs.readFileSync(path.join(ROOT, f), "utf8"),
      out = edit[f] ? edit[f](text) : text;
    assert.ok(!edit[f] || out != text, "edit nu a schimbat nimic în " + f);
    vm.runInContext(out, ctx, { filename: f });
  };
  (real ? FILES : ["src/js/timetable/data.js", "src/js/core/state.js", "src/js/sync/sync.js"]).forEach(src);
  // Ce ar veni din alte fișiere: validarea completă (clean), desenarea și întrebările nu contează aici.
  if (!real) vm.runInContext("var clean = (d) => JSON.parse(JSON.stringify(d));", ctx);
  vm.runInContext(
    `var render = () => {}, toast = () => {};
     var inShow = () => {}, inPull = () => {}, inWipe = () => {};
     var ask = async (title) => (__asked.push(title), __answer);`,
    ctx,
  );
  src("src/js/sync/auth.js");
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

// ===== O versiune veche a aplicației, pornită din copia de pe dispozitiv, cu date scrise deja de cea nouă =====
// Versiunea următoare, inventată aici: o temă are și prioritate (pri), iar formatul datelor crește.
const NEXT = {
  "src/js/core/state.js": (t) => t.replace("DATA_V = 6,", "DATA_V = 7,"),
  "src/js/tasks/model.js": (t) => t.replace("if (isK(q.d)) {", "if (q.pri) o.pri = 1;\n      if (isK(q.d)) {"),
};
const task = (o) => ({ id: 1, n: "Proiect", d: "2026-12-10", ...o });
async function device(server, opt = {}) {
  const a = load({ real: true, ...opt });
  a.run("x => SB = x")(fakeSB(server));
  a.run("UID = 'u1'; if (!" + !!opt.first + ") localStorage.setItem('orar-user', 'u1')");
  await a.run("onUser('a@b.ro')");
  await a.flush();
  return a;
}
const js = (a, e) => JSON.parse(a.run("JSON.stringify(" + e + ")"));

test("versiunea veche nu șterge câmpurile adăugate de versiunea nouă și nu pierde ce modifici în ea", async () => {
  const server = { row: { state: { v: 6, one: [], ser: [], todo: [task()] }, ts: 500 } },
    phoneStore = memoryStorage(),
    phone = await device(server, { storage: phoneStore }),
    laptop = await device(server, { edit: NEXT });
  laptop.run("S.todo[0].pri = 1; save()");
  await laptop.flush();
  assert.equal(server.row.state.v, 7);
  // Telefonul rulează încă versiunea veche și adaugă o temă: abia la trimitere află că în cont sunt date mai noi.
  phone.run("S.todo.push({ id: 2, n: 'De pe telefon' }); save()");
  await phone.flush();
  assert.equal(server.row.state.todo[0].pri, 1, "câmpul nou rămâne în cont");
  assert.equal(server.row.state.v, 7, "formatul nu e coborât");
  assert.deepEqual(js(phone, "S.todo.map((q) => q.id)"), [1, 2], "modificarea făcută între timp rămâne pe telefon");
  assert.match(phone.els.sy.textContent, /versiune/);
  // Și de aici încolo nu mai trimite nimic, orice ai modifica.
  const ts = server.row.ts;
  phone.run("S.todo[1].n = 'Tot de pe telefon'; save()");
  await phone.flush();
  await phone.run("pull()");
  assert.equal(server.row.ts, ts);
  // La următoarea deschidere telefonul are versiunea nouă, cu aceleași date locale: totul se combină.
  const phone2 = await device(server, { storage: phoneStore, edit: NEXT });
  for (const l of [js(phone2, "S.todo"), server.row.state.todo]) {
    assert.deepEqual(l.map((q) => q.id).sort(), [1, 2]);
    assert.equal(l.find((q) => q.id == 1).pri, 1);
    assert.equal(l.find((q) => q.id == 2).n, "Tot de pe telefon");
  }
});

test("prima autentificare pe versiunea veche: ce adaugi nu înlocuiește datele din cont", async () => {
  const one = { id: 9, wk: "2026-12-07", name: "Din cont", kind: "own", days: [0], s: 8, e: 9 },
    server = { row: { state: { v: 7, one: [one], ser: [], todo: [task({ pri: 1 })] }, ts: 500 } },
    storage = memoryStorage(),
    a = await device(server, { storage, first: true });
  a.run("S.todo = [{ id: 2, n: 'Nouă' }]; save()");
  await a.flush();
  assert.equal(server.row.ts, 500, "versiunea veche nu trimite nimic");
  const b = await device(server, { storage, edit: NEXT });
  for (const st of [js(b, "S"), server.row.state]) {
    assert.equal(st.one.length, 1);
    assert.deepEqual(st.todo.map((q) => q.id).sort(), [1, 2]);
    assert.equal(st.todo.find((q) => q.id == 1).pri, 1);
  }
});

test("ieșirea din cont cu sincronizarea oprită întreabă doar dacă s-ar pierde ceva", async () => {
  const server = { row: { state: { v: 6, one: [], ser: [], todo: [task()] }, ts: 500 } },
    newer = { state: { v: 7, one: [], ser: [], todo: [task({ pri: 1 })] }, ts: 900 };
  for (const [edit, asked] of [
    ["", ["Ieși din cont?"]],
    ["S.todo[0].n = 'Altceva'; save()", ["Ieși din cont?", "Ultimele modificări nu s-au salvat în cont"]],
  ]) {
    server.row = { state: { v: 6, one: [], ser: [], todo: [task()] }, ts: 500 };
    const a = await device(server);
    server.row = JSON.parse(JSON.stringify(newer));
    await a.run("pull()");
    a.run(edit);
    await a.run("logout()");
    assert.deepEqual([...a.run("__asked")], asked);
    assert.deepEqual(server.row, newer, "contul rămâne neatins");
    assert.equal(a.run("syncHold"), false);
    assert.equal(a.storage.getItem("orar-merge:u1"), null);
  }
});

test("alt tab cu versiunea nouă: tabul vechi se reîncarcă, nu îi preia datele cu lipsuri", async () => {
  const a = await device({ row: null }),
    on = a.run("__on").storage,
    send = (v) => on({ key: "orar-v2", newValue: JSON.stringify({ v, one: [], ser: [], todo: [task({ id: 5 })] }) });
  send(7);
  assert.equal(a.run("__reloads"), 1);
  assert.equal(a.run("(S.todo || []).length"), 0);
  send(6);
  assert.equal(a.run("__reloads"), 1);
  assert.equal(a.run("S.todo.length"), 1);
});
