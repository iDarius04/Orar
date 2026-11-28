// Încarcă fișiere din src/js într-un context izolat (node:vm), exact ca browserul:
// scripturi clasice, în ordine, care împart același scope global.
// Întoarce o funcție `get(expr)` care evaluează o expresie în acel scope (ex. get("m3")).
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..", "..");

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
    dump: () => ({ ...data }),
  };
}

function loadScripts(files, { localStorage = memoryStorage() } = {}) {
  // Un document minimal: getElementById întoarce un obiect gol, suficient pentru codul care rulează la încărcare.
  const document = { getElementById: () => ({ classList: { add() {}, remove() {}, toggle() {} } }) };
  const context = vm.createContext({ console, localStorage, document, window: {} });
  for (const f of files) {
    const file = path.join(ROOT, f);
    vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
  }
  return { get: (expr) => vm.runInContext(expr, context), localStorage };
}

module.exports = { loadScripts, memoryStorage };
