// Mâncare: mesajul afișat când funcția AI răspunde cu eroare (src/js/nutrition/ai.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const load = () =>
  loadScripts([
    "src/js/timetable/data.js",
    "src/js/core/state.js",
    "src/js/sync/sync.js",
    "src/js/budget/model.js",
    "src/js/nutrition/data.js",
    "src/js/nutrition/model.js",
    "src/js/nutrition/ai.js",
  ]);
const resp = (status, body) => ({ status, clone: () => ({ json: async () => body }) });

test("nutAIerrMsg: la 429 arată mesajul serverului, altfel mesajul general", async () => {
  const msg = load().get("nutAIerrMsg");
  const limit = "Ai atins limita zilnică de calcule cu AI. Încearcă mâine.";
  assert.equal(await msg({ context: resp(429, { error: limit }) }), limit);
  const generic = await msg(new Error("rețea"));
  assert.match(generic, /nu a mers acum/);
  assert.equal(await msg({ context: resp(500, { error: "intern" }) }), generic);
  assert.equal(await msg({ context: resp(429, {}) }), generic);
  const bad = { status: 429, json: async () => JSON.parse("nu e json") };
  assert.equal(await msg({ context: bad }), generic);
});
