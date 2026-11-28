// Merge-ul în 3 căi folosit la sincronizarea între dispozitive (src/js/sync/sync.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const app = loadScripts(["src/js/timetable/data.js", "src/js/core/state.js", "src/js/sync/sync.js"]);
const m3 = app.get("m3");
const J = JSON.stringify;

test("merge: adăugări + ștergeri din ambele părți", () => {
  const b = { one: [{ id: 1 }, { id: 2 }], exam: { x: 1 }, money: { tx: [{ id: 5, amt: 1 }] } };
  const l = {
    one: [{ id: 1 }, { id: 3 }],
    exam: { x: 1, y: 1 },
    money: {
      tx: [
        { id: 5, amt: 1 },
        { id: 6, amt: 2 },
      ],
    },
  };
  const r = { one: [{ id: 1 }, { id: 2 }, { id: 4 }], exam: {}, money: { tx: [{ id: 5, amt: 9 }] } };
  assert.equal(
    J(m3(b, l, r)),
    J({
      one: [{ id: 1 }, { id: 3 }, { id: 4 }],
      exam: { y: 1 },
      money: {
        tx: [
          { id: 5, amt: 9 },
          { id: 6, amt: 2 },
        ],
      },
    }),
  );
});

test("conflict: câștigă varianta locală", () => {
  assert.equal(m3({ a: 1 }, { a: 2 }, { a: 3 }).a, 2);
});

test("ștergere pe server fără modificare locală", () => {
  assert.equal(J(m3({ z: [{ id: 1, n: "a" }] }, { z: [{ id: 1, n: "a" }] }, { z: [] })), J({ z: [] }));
});

test("editarea locală bate ștergerea de pe server", () => {
  assert.equal(J(m3({ z: [{ id: 1, n: "a" }] }, { z: [{ id: 1, n: "b" }] }, { z: [] })), J({ z: [{ id: 1, n: "b" }] }));
});
