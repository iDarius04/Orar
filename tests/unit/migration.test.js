// Migrarea formatelor vechi de date (src/js/core/state.js). Protejează datele salvate de versiunile anterioare.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, memoryStorage } = require("../helpers/load-scripts");

// Obiectele vin din alt context vm (alt Object.prototype), deci le comparăm ca JSON.
const plain = (x) => JSON.parse(JSON.stringify(x));
const FILES = ["src/js/timetable/data.js", "src/js/core/state.js"];

test("v2: săptămânile numerotate devin date de luni, relative la 26.10.2026", () => {
  const migrate = loadScripts(FILES).get("migrate");
  const o = migrate({
    wp: { 0: { SD: 1 }, "2026-11-02": { AC: 1 } },
    ser: [{ ex: { 1: { del: 1 } } }],
    one: [{ wk: 2 }],
  });
  assert.deepEqual(plain(Object.keys(o.wp)), ["2026-10-26", "2026-11-02"]);
  assert.deepEqual(plain(Object.keys(o.ser[0].ex)), ["2026-11-02"]);
  assert.equal(o.one[0].wk, "2026-11-09");
  assert.equal(o.v, 6);
  assert.deepEqual(plain(o.dx), {});
  assert.deepEqual(plain(o.exam), {});
});

test("v3+: păstrează cheile și adaugă doar câmpurile lipsă", () => {
  const migrate = loadScripts(FILES).get("migrate");
  const o = migrate({ v: 3, wp: { "2026-11-02": {} }, dx: { a: 1 } });
  assert.deepEqual(plain(o.wp), { "2026-11-02": {} });
  assert.deepEqual(plain(o.dx), { a: 1 });
  assert.deepEqual(plain(o.exam), {});
  assert.equal(o.v, 6);
});

test("la pornire, datele vechi din localStorage sunt migrate și se face o copie de siguranță", () => {
  const old = JSON.stringify({ wp: { 1: { SD: 1 } }, ser: [], one: [] });
  const ls = memoryStorage({ "orar-v2": old });
  const app = loadScripts(FILES, { localStorage: ls });
  const S = app.get("S");
  assert.equal(S.v, 6);
  assert.deepEqual(plain(S.wp), { "2026-11-02": { SD: 1 } });
  assert.equal(ls.getItem("orar-backup-v2"), old);
  assert.equal(S.ts, 1);
});
