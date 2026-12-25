// Export, import și copii automate: bkJson, bkRead, bkApply, bkWhat, bkAuto (src/js/core/backup.js) și ajutoarele de text.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, memoryStorage, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const load = (o = {}) => loadScripts(FILES, Object.assign({ globals: { matchMedia }, now: "2026-12-07T09:00:00Z" }, o));
const fill = (app) => {
  app.get(`woAdd("2026-12-08", 13, 22); TD().push({ id: 1, n: "Temă", d: "2026-12-10" });`);
  app.get(`MD().tx.push({ id: 5, d: "2026-12-05", amt: 12, cat: "groc", note: "Lidl" }); S.ts = 5;`);
};

test("ce exporți se citește înapoi la fel", () => {
  const app = load();
  fill(app);
  const f = plain(app.get("bkRead(bkJson())"));
  assert.equal(f.at, "2026-12-07");
  assert.equal(f.money, false);
  assert.equal(f.p.one[0].name, "Muncă");
  assert.deepEqual(f.p.todo, [{ id: 1, n: "Temă", d: "2026-12-10" }]);
  assert.equal(app.get("bkWhat(pack())"), "1 activitate, 1 cheltuială, 1 temă, 0 absențe");
});

test("un fișier străin sau stricat e refuzat, ca să nu golească datele", () => {
  const read = load().get("bkRead");
  assert.throws(() => read("nu e json"));
  assert.throws(() => read("null"), /format necunoscut/);
  assert.throws(() => read('{"a":1}'), /format necunoscut/);
  assert.throws(() => read('{"date":{"nume":"altceva"}}'), /format necunoscut/);
});

test("exportul vechi doar cu banii înlocuiește doar banii", () => {
  const app = load();
  fill(app);
  const f = app.get("bkRead")(
    JSON.stringify({ kind: "money", at: "2026-11-01T10:00:00Z", money: { b: { "2026-11": 900 }, tx: [], rec: [] } }),
  );
  assert.equal(f.money, true);
  app.get("bkApply")(f.p, f.money);
  assert.equal(app.get('S.money.b["2026-11"]'), 900);
  assert.equal(app.get("S.money.tx.length"), 0);
  assert.equal(app.get("S.one.length"), 1, "orarul rămâne");
});

test("importul complet scoate și ce lipsește din fișier", () => {
  const app = load();
  fill(app);
  app.get("bkApply")(app.get("bkRead")('{"date":{"v":6,"one":[],"ser":[]}}').p);
  assert.deepEqual([app.get("S.one.length"), app.get("S.money"), app.get("S.todo")], [0, undefined, undefined]);
  assert.equal(app.get("S.ts"), 5, "ora ultimei salvări nu vine din fișier");
});

test("o copie automată pe zi, cel mult șapte; una stricată nu blochează restul", () => {
  const old = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => ["orar-auto:2026-11-0" + d, "{}"]));
  const app = load({ localStorage: memoryStorage(old) });
  app.get('bkAuto("2026-12-07")');
  assert.equal(app.localStorage.getItem("orar-auto:2026-12-07"), null, "fără date nu are ce copia");
  fill(app);
  app.get('bkAuto("2026-12-07")');
  const list = plain(app.get("bkList()"));
  assert.equal(list.length, 7);
  assert.equal(list[0], "2026-12-07");
  assert.ok(!list.includes("2026-11-01"), "cea mai veche dispare");
  app.get('S.one = []; bkAuto("2026-12-07")');
  assert.equal(JSON.parse(app.localStorage.getItem("orar-auto:2026-12-07")).one.length, 1, "copia zilei nu se rescrie");
});

test("texte: plural, enumerare, numere, date", () => {
  const app = load();
  const plural = app.get("plural");
  assert.deepEqual(
    [0, 1, 2, 19, 20, 101, 119, 120].map((n) => plural(n, "tură", "ture")),
    ["0 ture", "1 tură", "2 ture", "19 ture", "20 de ture", "101 ture", "119 ture", "120 de ture"],
  );
  const and = app.get("andList");
  assert.deepEqual([and([]), and(["a"]), and(["a", "b"]), and(["a", "b", "c"])], ["", "a", "a și b", "a, b și c"]);
  assert.equal(app.get("nr(6.5)"), "6,5");
  assert.equal(app.get("nr(1234.567, 2)"), "1.234,57");
  assert.equal(app.get('kLong("2026-12-07")'), "luni, 7 decembrie");
  assert.equal(app.get('kMid("2026-12-07")'), "lu, 7 dec");
});
