// ESLint (flat config). Rulează: npm run lint
const js = require("@eslint/js");
const globals = require("globals");
const fs = require("node:fs");
const path = require("node:path");
const espree = require("espree");

// Fișierele din src/js sunt scripturi clasice care împart scope-ul global (vezi docs/ARCHITECTURE.md).
// Strângem numele declarate la nivelul de sus în toate fișierele, ca no-undef să știe de ele
// și să prindă în continuare greșelile de scriere.
function sharedGlobals(dir) {
  const names = {};
  const walk = (d) =>
    fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return walk(f);
      if (!f.endsWith(".js")) return;
      const ast = espree.parse(fs.readFileSync(f, "utf8"), { ecmaVersion: 2022, sourceType: "script" });
      for (const n of ast.body) {
        if (n.type === "FunctionDeclaration") names[n.id.name] = "writable";
        if (n.type === "VariableDeclaration")
          n.declarations.forEach((v) => v.id.type === "Identifier" && (names[v.id.name] = "writable"));
      }
    });
  walk(dir);
  return names;
}

module.exports = [
  { ignores: ["node_modules/", "playwright-report/", "test-results/"] },
  js.configs.recommended,
  {
    // Codul aplicației: scripturi clasice încărcate în ordine din index.html, care împart scope-ul global.
    files: ["src/js/**/*.js", "config.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, ...sharedGlobals(path.join(__dirname, "src/js")), supabase: "readonly" },
    },
    rules: {
      // Numele de nivel înalt sunt folosite din alte fișiere, deci verificăm doar variabilele locale.
      "no-unused-vars": ["error", { vars: "local", args: "none", caughtErrors: "none" }],
      "no-redeclare": ["error", { builtinGlobals: false }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    files: ["sw.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.serviceworker } },
  },
  {
    files: ["tests/**/*.js", "scripts/**/*.js", "*.config.js", "eslint.config.js"],
    languageOptions: { sourceType: "commonjs", globals: { ...globals.node } },
  },
  {
    // Codul din page.evaluate() rulează în pagină, unde starea și funcțiile aplicației sunt globale.
    files: ["tests/e2e/**/*.js"],
    languageOptions: { globals: { ...globals.browser, ...sharedGlobals(path.join(__dirname, "src/js")) } },
  },
];
