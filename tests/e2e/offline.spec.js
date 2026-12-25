// Deschiderea din copia de pe dispozitiv (sw.js), trecerea la o versiune nouă și conturul de la încărcare.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { test, expect, start } = require("./app.js");

test.use({ serviceWorkers: "allow" });

const ROOT = path.join(__dirname, "..", "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
// Un server doar al testului, pe 127.0.0.1: pe localhost, sw.js întreabă întâi rețeaua. `edit` = fișierele „publicate” altfel.
async function site() {
  const s = { edit: {}, asked: [], down: false };
  const srv = http.createServer((req, res) => {
    if (s.down) return req.socket.destroy();
    const f = new URL(req.url, "http://x").pathname.slice(1) || "index.html";
    s.asked.push(f);
    if (!fs.existsSync(path.join(ROOT, f))) return res.writeHead(404).end();
    const text = fs.readFileSync(path.join(ROOT, f), "utf8");
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/json" });
    res.end(s.edit[f] ? s.edit[f](text) : text);
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  s.url = `http://127.0.0.1:${srv.address().port}/`;
  s.close = () => {
    srv.closeAllConnections();
    return new Promise((ok) => srv.close(ok));
  };
  return s;
}
// Prima vizită: așteaptă ca service worker-ul să fi salvat tot și să țină pagina.
async function install(page, s) {
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await page.goto(s.url);
  await page.getByRole("button", { name: "Continuă fără cont" }).click();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
}
const caches_ = (page) => page.evaluate(() => caches.keys());
const brand = (page) => page.locator("#navb .nv span").first();

test("a doua deschidere nu mai cere fișierele aplicației și merge fără rețea", async ({ page }) => {
  const s = await site();
  try {
    await install(page, s);
    s.asked.length = 0;
    await page.reload();
    await expect(page.locator(".pg:visible h1")).toBeVisible();
    expect(s.asked.filter((f) => f != "sw.js")).toEqual([]);
    s.down = true;
    await page.reload();
    await expect(page.locator(".pg:visible h1")).toBeVisible();
    await expect(page.locator("#ld")).toHaveCount(0);
  } finally {
    await s.close();
  }
});

test("o versiune nouă se descarcă în fundal și apare întreagă la următoarea deschidere", async ({ page }) => {
  const s = await site();
  try {
    await install(page, s);
    const [old] = await caches_(page);
    s.edit = {
      "sw.js": (t) => t.replace(/const VERSION = "[^"]*"/, 'const VERSION = "test-nou"'),
      "index.html": (t) => t.replace("<html ", '<html data-v="nou" '),
      "src/js/core/nav.js": (t) => t.replace('name: "Azi"', 'name: "Azi nou"'),
    };
    await page.reload();
    await expect(brand(page)).toHaveText("Azi");
    await expect(page.locator("html")).not.toHaveAttribute("data-v", "nou");
    await expect.poll(() => caches_(page)).toEqual(["orar-test-nou"]);
    expect(old).not.toBe("orar-test-nou");
    await page.reload();
    await expect(brand(page)).toHaveText("Azi nou");
    await expect(page.locator("html")).toHaveAttribute("data-v", "nou");
  } finally {
    await s.close();
  }
});

test.describe("la încărcare", () => {
  test.use({ serviceWorkers: "block" });
  test("se vede conturul paginii până pornesc scripturile", async ({ page, now }) => {
    let go;
    const wait = new Promise((ok) => (go = ok));
    await page.route(/\/main\.js$/, async (r) => {
      await wait;
      await r.continue();
    });
    const open = start(page, now);
    await expect(page.locator("#ld .card").first()).toBeVisible();
    await expect(page.locator("#ld")).toHaveCSS("opacity", "1");
    // Încape în lățimea ecranului și nu e citit cu voce tare.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator("#ld")).toHaveAttribute("aria-hidden", "true");
    go();
    await open;
    await expect(page.locator("#ld")).toHaveCount(0);
    await expect(page.locator(".pg:visible h1")).toBeAttached();
  });
});
