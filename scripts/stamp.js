// Scrie în sw.js amprenta fișierelor aplicației (VERSION), ca dispozitivele să afle că există o versiune nouă.
// Rulează: npm run stamp, după orice modificare la fișierele din PRECACHE.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = path.join(__dirname, "..");
const SW = path.join(ROOT, "sw.js");
const LINE = /const VERSION = "([^"]*)";/;

const precache = (sw) => JSON.parse(sw.match(/const PRECACHE\s*=\s*(\[[\s\S]*?\]);/)[1].replace(/,\s*\]/, "]"));

function stamp(sw) {
  const h = crypto.createHash("sha256");
  for (const f of precache(sw)) {
    // Sfârșitul de linie diferă între Windows și Linux, dar versiunea trebuie să fie aceeași.
    const text = fs.readFileSync(path.join(ROOT, f == "./" ? "index.html" : f), "utf8").replace(/\r\n/g, "\n");
    h.update(f + "\0" + text + "\0");
  }
  return h.digest("hex").slice(0, 12);
}

module.exports = { precache, stamp, current: (sw) => sw.match(LINE)[1] };

if (require.main === module) {
  const sw = fs.readFileSync(SW, "utf8"),
    v = stamp(sw);
  fs.writeFileSync(SW, sw.replace(LINE, `const VERSION = "${v}";`));
  console.log("sw.js: VERSION = " + v);
}
