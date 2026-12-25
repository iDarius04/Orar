// Cifrele și graficele (src/js/core/viz.js): ce ajunge în HTML pentru valori obișnuite, la margine și ascunse.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, memoryStorage, FILES } = require("../helpers/load-scripts");

const load = (ls = {}) =>
  loadScripts([...FILES, "src/js/core/viz.js"], {
    localStorage: memoryStorage(ls),
    globals: { matchMedia, innerWidth: 1000, innerHeight: 800 },
    now: "2026-12-07T09:30:00+02:00",
  });
const all = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

test("vzNum: zecimalele și unitatea sunt separate de întreg", () => {
  const { get } = load();
  assert.equal(get(`vzNum(77.32, "%", 2)`), '<span class="vn">77<i>,32</i><u>%</u></span>');
  assert.equal(get(`vzNum(8, "h")`), '<span class="vn">8<u>h</u></span>');
  assert.equal(get(`vzNum("1.234,50")`), '<span class="vn">1.234<i>,50</i></span>');
});

test("vzLei: sumele ascunse nu apar nicăieri în HTML", () => {
  assert.match(load().get("vzLei(41.35)"), /41<i>,35<\/i><u>lei</);
  const h = load({ "orar-hide": "1" }).get("vzLei(41.35)");
  assert.doesNotMatch(h, /41|35/);
  assert.match(h, /••••/);
});

test("vzGauge: progresul rămâne între 0 și 1, iar descrierea e text curat", () => {
  const { get } = load();
  const dash = (p) => (get(`vzGauge(${p}, { a: "x" })`).match(/stroke-dasharray="([\d.]+) 200"/) || [])[1];
  assert.equal(dash("0.5"), "50");
  assert.equal(dash("1.7"), "100");
  assert.equal(dash("0"), undefined);
  assert.equal(dash("-3"), undefined);
  assert.equal(dash("NaN"), undefined);
  const h = get(`vzGauge(0.5, { a: '<b>Bani</b> "azi" & mâine' })`);
  assert.match(h, /aria-label="Bani &quot;azi&quot; &amp; mâine"/);
});

test("vzBars: coloanele sunt raportate la cea mai mare valoare sau la țintă; explicațiile sunt escapate", () => {
  const { get } = load();
  const h = get(
    `vzBars([{ v: 5, l: "Lu", tip: 'Luni: "5" <h>' }, { v: 0 }, { v: 10, on: 1 }], { goal: 20, gl: "20", a: "Ore" })`,
  );
  assert.deepEqual(all(h, /--v:([\d.]+)%/g), ["25", "0", "50"]);
  assert.equal(all(h, /<i>(<\/i>)/g).length, 2, "o zi fără valoare nu primește coloană");
  assert.match(h, /data-tip="Luni: &quot;5&quot; "/);
  assert.match(h, /bottom:100%/);
  assert.match(h, /aria-label="Ore; Luni/);
  assert.match(get(`vzBars([{ v: 0 }, { v: 0 }], {})`), /--v:0%/);
});

test("vzDots: rândurile pline nu trec de numărul coloanei", () => {
  const { get } = load();
  const h = get(`vzDots([{ l: "Lu", p: [["class", 6], ["work", 7]] }, { l: "Ma", p: [["gym", 0.4]] }], { rows: 10 })`);
  assert.deepEqual(all(h, /--n:(\d+)/g), ["6", "4"]);
  assert.match(h, /--k-work/);
  // Coloane pe care se apasă: butoane cu nume, nu o imagine.
  const b = get(`vzDots([{ l: "Lu", tip: "Luni: 6 h", p: [] }], { at: () => 'data-do="x"' })`);
  assert.match(b, /<button class="vd-c" type="button" data-do="x"[^>]*aria-label="Luni: 6 h"/);
  assert.doesNotMatch(b, /role="img"/);
});

test("vzCurve: curba nu trece peste valorile date", () => {
  const { get } = load();
  const d = get(`vzCurve([[0, 100], [25, 100], [50, 20], [75, 20], [100, 0]])`);
  const ys = d
    .slice(1)
    .split(/[CL ]/)
    .map(Number)
    .filter((_, i) => i % 2);
  assert.ok(ys.length > 8);
  // Pe porțiunile plate, punctele de control rămân pe linie.
  assert.deepEqual(ys.slice(0, 4), [100, 100, 100, 100]);
  assert.ok(
    ys.every((y) => y >= 0 && y <= 100),
    d,
  );
  assert.equal(get("vzCurve([])"), "");
  assert.equal(get("vzCurve([[5, 5]])"), "M5 5");
});

test("vzLine: zilele fără valoare nu sunt desenate ca zero, iar etichetele stau sub puncte", () => {
  const { get } = load();
  const h = get(
    `vzLine([{ v: 7, l: "1", tip: "1: 7 h" }, { v: null, l: "2" }, { v: 9, l: "3", tip: "3: 9 h" }], { a: "Somn" })`,
  );
  assert.equal(all(h, /class="(no)"/g).length, 1);
  assert.deepEqual(all(h, /<span class="z?" style="left:([\d.]+)%/g), ["0", "50", "100"]);
  assert.match(h, /class="vl-e" style="left:100%;top:0%"/);
  // Seria stinsă mai lungă întinde axa; etichetele date separat rămân aliniate la ea.
  const g = get(`vzLine([{ v: 1 }, { v: 2 }], { ghost: [1, 2, 3, 4, 5], xs: ["1", "", "3", "", "5"] })`);
  assert.deepEqual(all(g, /<span class="z?" style="left:([\d.]+)%/g), ["0", "50", "100"]);
  assert.match(g, /class="vl-e" style="left:25%/);
  // Fără nicio valoare nu apare NaN.
  assert.doesNotMatch(get("vzLine([{ v: null }], {})"), /NaN|Infinity/);
});

test("vzSplit și vzKey: părțile goale nu se desenează, culorile alese de tine merg ca #hex", () => {
  const { get } = load();
  const h = get(`vzSplit([["work", 3, "Ture", "3 h"], ["gym", 0, "Sală"], ["#4caf50", 1, "Alimente"]], "Total")`);
  assert.deepEqual(all(h, /flex-grow:([\d.]+)/g), ["3", "1"]);
  assert.match(h, /--tn:#4caf50/);
  assert.match(h, /aria-label="Total; Ture 3 h; Alimente 1"/);
});
