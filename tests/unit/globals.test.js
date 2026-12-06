// Fișierele din src/js împart scope-ul global: două declarații cu același nume la nivelul de sus
// opresc încărcarea paginii („Identifier ... has already been declared”). ESLint nu prinde asta între fișiere.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const espree = require("espree");

test("niciun nume de nivel înalt nu e declarat în două fișiere din src/js", () => {
  const seen = {};
  const dups = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (f.endsWith(".js")) {
        const ast = espree.parse(fs.readFileSync(f, "utf8"), { ecmaVersion: 2022, sourceType: "script" });
        for (const n of ast.body) {
          const names =
            n.type === "FunctionDeclaration"
              ? [n.id.name]
              : n.type === "VariableDeclaration"
                ? n.declarations.filter((v) => v.id.type === "Identifier").map((v) => v.id.name)
                : [];
          for (const x of names) {
            if (seen[x] && seen[x] !== f) dups.push(x + ": " + seen[x] + " și " + f);
            else seen[x] = f;
          }
        }
      }
    }
  };
  walk(path.join(__dirname, "..", "..", "src", "js"));
  assert.deepStrictEqual(dups, []);
});
