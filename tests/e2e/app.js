// Ajutoare pentru testele din browser: aplicația pornită fără rețea, cu ceasul fixat și fără cont.
// Datele din teste sunt inventate; aici nu ajung niciodată date reale.
const { test: base, expect } = require("@playwright/test");

const test = base.extend({
  // Ora la care pornește aplicația; un fișier o schimbă cu test.use({ now: "…" }).
  now: ["2026-12-07T09:30:00+02:00", { option: true }],
  // Pagina deschisă, trecută de ecranul de autentificare. La final verifică și că n-a fost nicio eroare JavaScript.
  app: async ({ page, now }, use) => {
    await start(page, now);
    await page.getByRole("button", { name: "Continuă fără cont" }).click();
    await use(page);
    expect(page.errors, "erori JavaScript în pagină").toEqual([]);
  },
});

async function start(page, now, hash = "") {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  // render() prinde erorile și le scrie în consolă, ca pagina să nu rămână goală.
  page.on("console", (m) => m.type() == "error" && !/ERR_FAILED/.test(m.text()) && page.errors.push(m.text()));
  // Fără rețea către CDN: aplicația trebuie să meargă și fără biblioteca Supabase.
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  // setSystemTime, nu setFixedTime: data de pornire e fixă, dar ceasul merge mai departe.
  await page.clock.setSystemTime(new Date(now));
  await page.goto("/" + hash);
}
// Deschide o pagină din navigare; pe telefon, cele folosite mai rar sunt sub „Mai mult”.
async function go(page, name) {
  const b = page.locator("#nav").getByRole("button", { name: new RegExp("^" + name) });
  if (await b.isVisible()) return b.click();
  await page.getByRole("button", { name: /^Mai mult/ }).click();
  await sheet(page).getByRole("button", { name, exact: true }).click();
}
// O parte a unei pagini (Facultate, Bani).
const part = (page, name) => page.locator(".pg:visible .subs").getByRole("button", { name, exact: true }).click();
// Vederea din Orar: „Zi”, „Săptămână” sau „Lună”.
const view = (page, name) =>
  page.getByRole("group", { name: "Ce vezi" }).getByRole("button", { name, exact: true }).click();
const sheet = (page) => page.getByRole("dialog");
const toast = (page) => page.locator("#toast");
const undo = (page) => toast(page).getByRole("button", { name: "Anulează" }).click();
const phone = (page) => page.viewportSize().width < 900;

module.exports = { test, expect, start, go, part, view, sheet, toast, undo, phone };
