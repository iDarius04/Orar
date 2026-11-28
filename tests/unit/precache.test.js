// Service worker-ul trebuie să știe de toate fișierele aplicației, altfel aplicația nu merge offline.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const precache = JSON.parse(sw.match(/const PRECACHE\s*=\s*(\[[\s\S]*?\]);/)[1].replace(/,\s*\]/, "]"));

const local = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((u) => !/^https?:/.test(u));

test("fiecare fișier local din index.html e în lista de precache din sw.js", () => {
  for (const f of local) assert.ok(precache.includes(f), `lipsește din sw.js: ${f}`);
});

test("fiecare fișier din precache există (altfel instalarea service worker-ului eșuează)", () => {
  for (const f of precache) if (f !== "./") assert.ok(fs.existsSync(path.join(ROOT, f)), `nu există: ${f}`);
});
