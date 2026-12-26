// Inbox (src/js/inbox/model.js): ce vine din afara aplicației și așteaptă confirmarea.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts, matchMedia, FILES } = require("../helpers/load-scripts");

const plain = (x) => JSON.parse(JSON.stringify(x));
const T = "2026-12-07";
const load = () => loadScripts(FILES, { globals: { matchMedia }, now: "2026-12-07T09:30:00+02:00" });

test("inClean: păstrează ce e valid, refuză restul", () => {
  const c = (x) => {
    const r = load().get("inClean")(x);
    return r && plain(r);
  };
  assert.equal(c(null), null);
  assert.equal(c({ id: "../x", txt: "a" }), null, "id-ul ajunge într-o adresă");
  assert.equal(c({ id: "a1", txt: "  " }), null);
  assert.deepEqual(c({ id: "a1", at: 5, txt: " 35 lei Lidl ", src: "Distribuit", fresh: 1, rău: 1 }), {
    id: "a1",
    at: 5,
    txt: "35 lei Lidl",
    src: "Distribuit",
    note: "",
    fresh: 1,
  });
  assert.equal(c({ id: "a1", txt: "", img: 1 }).img, 1);
  assert.equal(c({ id: "a1", txt: "x".repeat(5000) }).txt.length, 2000);
  assert.equal(c({ id: "a1", txt: "x", total: "abc" }).total, undefined);
});

test("inIsShifts: o listă de ture, nu o cheltuială sau o singură tură", () => {
  const f = load().get("inIsShifts");
  assert.equal(f({ txt: "2026-12-08 13:00-22:00\n2026-12-09 15:30-22:00" }, T), true);
  assert.equal(f({ txt: "tură mâine 15:30-22" }, T), false);
  assert.equal(f({ txt: "35 lei Lidl" }, T), false);
  assert.equal(f({ kind: "shifts", txt: "2026-12-08 13:00-22:00" }, T), true);
});

test("inGone: turele mutate sau scoase, doar între prima și ultima zi din listă", () => {
  const app = load();
  app.get('woAdd("2026-12-08", 13, 22); woAdd("2026-12-10", 9, 18); woAdd("2026-12-20", 8, 14.5)');
  const rows = app.get("woParse")("2026-12-08 13:00-22:00\n2026-12-12 9:00-18:00", T).rows;
  assert.deepEqual(
    plain(
      app
        .get("inGone")(rows)
        .map((q) => [q.d, q.s, q.e]),
    ),
    [["2026-12-10", 9, 18]],
  );
  assert.deepEqual(plain(app.get("inGone")([])), []);
});

test("textul citit din poză trece prin woParse, și cu sfârșit la miezul nopții", () => {
  const r = plain(load().get("woParse")("2027-01-05 15:30-22:00\n2027-01-31 18:00-24:00", T));
  assert.deepEqual(r, {
    rows: [
      { d: "2027-01-05", s: 15.5, e: 22 },
      { d: "2027-01-31", s: 18, e: 24 },
    ],
    bad: [],
  });
});
