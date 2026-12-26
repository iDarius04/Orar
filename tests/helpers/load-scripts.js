// Încarcă fișiere din src/js într-un context izolat (node:vm), exact ca browserul:
// scripturi clasice, în ordine, care împart același scope global.
// Întoarce o funcție `get(expr)` care evaluează o expresie în acel scope (ex. get("m3")).
//
// Opțiuni:
//   localStorage  stocare în memorie (implicit goală), vezi memoryStorage()
//   globals       variabile globale în plus, ex. { matchMedia, SB, MIN_DAY: "2026-09-28" }
//   now           ora fixă (număr, string ISO sau Date): Date.now() și new Date() întorc mereu acest moment
//
// document.getElementById(id) întoarce același obiect pentru același id (vezi `elements` / `el`), deci
// handlerele puse la încărcare (ex. $("ex").onclick = ...) pot fi apelate din teste.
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
    key: (i) => Object.keys(data)[i] ?? null,
    get length() {
      return Object.keys(data).length;
    },
    dump: () => ({ ...data }),
  };
}

// Un element DOM minimal: suficient pentru codul care rulează la încărcare și pentru handlere simple.
function stubElement(id = "") {
  const classes = new Set();
  const attrs = {};
  return {
    id,
    value: "",
    checked: false,
    hidden: false,
    disabled: false,
    textContent: "",
    innerHTML: "",
    style: {},
    dataset: {},
    files: [],
    children: [],
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle(c, force) {
        const on = force === undefined ? !classes.has(c) : !!force;
        if (on) classes.add(c);
        else classes.delete(c);
        return on;
      },
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => {
      attrs[k] = String(v);
    },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    removeAttribute: (k) => {
      delete attrs[k];
    },
    addEventListener() {},
    removeEventListener() {},
    appendChild(c) {
      this.children.push(c);
      return c;
    },
    remove() {},
    focus() {},
    blur() {},
    click() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
  };
}

// Înlocuiește Date în context cu o variantă cu ora fixă (fără argumente = momentul ales).
function freezeDate(context, now) {
  const ms = now instanceof Date ? now.getTime() : typeof now == "number" ? now : Date.parse(now);
  if (!Number.isFinite(ms)) throw new Error("loadScripts: `now` invalid: " + now);
  vm.runInContext(
    `(() => {
      const Real = Date, NOW = ${ms};
      class FixedDate extends Real {
        constructor(...a) { a.length ? super(...a) : super(NOW); }
        static now() { return NOW; }
      }
      globalThis.Date = FixedDate;
    })()`,
    context,
  );
}

function loadScripts(files, { localStorage = memoryStorage(), globals = {}, now } = {}) {
  const elements = new Map();
  const getElementById = (id) => {
    if (!elements.has(id)) elements.set(id, stubElement(id));
    return elements.get(id);
  };
  const document = {
    getElementById,
    createElement: (tag) => Object.assign(stubElement(), { tagName: String(tag).toUpperCase() }),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    body: stubElement("body"),
    documentElement: stubElement("html"),
  };
  const context = vm.createContext({ console, localStorage, document, window: {}, ...globals });
  if (now !== undefined) freezeDate(context, now);
  for (const f of files) {
    const file = path.join(ROOT, f);
    vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
  }
  return {
    get: (expr) => vm.runInContext(expr, context),
    localStorage,
    elements,
    el: getElementById,
    context,
  };
}

// matchMedia fals, pentru scripturi care îl apelează la încărcare (ex. view-state.js).
const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });

// Toată logica aplicației, fără interfață, în ordinea din index.html. Testele care au nevoie de mai multe zone
// o încarcă întreagă; cele pe o singură zonă își aleg fișierele.
const FILES = [
  "src/js/core/look.js",
  "src/js/timetable/data.js",
  "src/js/core/util.js",
  "src/js/core/state.js",
  "src/js/sync/sync.js",
  "src/js/timetable/model.js",
  "src/js/timetable/view-state.js",
  "src/js/core/backup.js",
  "src/js/faculty/model.js",
  "src/js/faculty/import.js",
  "src/js/tasks/model.js",
  "src/js/work/model.js",
  "src/js/timetable/solve.js",
  "src/js/timetable/custom.js",
  "src/js/timetable/ics-export.js",
  "src/js/budget/model.js",
  "src/js/nutrition/data.js",
  "src/js/nutrition/model.js",
  "src/js/timetable/balance.js",
  "src/js/gym/data.js",
  "src/js/gym/model.js",
  "src/js/core/cfg.js",
  "src/js/faculty/exams.js",
  "src/js/today/model.js",
  "src/js/journal/model.js",
  "src/js/dash/model.js",
  "src/js/core/quick.js",
  "src/js/inbox/model.js",
  "src/js/search/find.js",
];

module.exports = { loadScripts, memoryStorage, stubElement, matchMedia, FILES };
