// Echilibrul săptămânii (cardul din tabul Orar): observații, punctul pe grilă, ascunderea, Ajutor, setări, blocuri de studiu.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  // Miercuri 25.11.2026, 10:00: săptămâna 23–29 noiembrie.
  await page.clock.setSystemTime(new Date("2026-11-25T10:00:00+02:00"));
  await page.goto("/");
  await page.click("#sk");
  await page.click("#tT");
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

// Tură joi până la 22:30 și ceva vineri la 08:00 → 9,5 ore de odihnă.
async function seed(page, extra = () => {}) {
  await page.evaluate((x) => {
    /* global S, wkey, wk, save, render */
    S.one.push({ id: 101, wk: wkey(wk), name: "Muncă", kind: "work", days: [3], s: 15.5, e: 22.5, hue: null });
    S.one.push({ id: 102, wk: wkey(wk), name: "Sală", kind: "personal", days: [4], s: 8, e: 9, hue: null });
    if (x) S.dl = [{ id: 103, name: "Proiect", d: "2026-11-27" }];
    save();
    render();
  }, extra === true);
}
const REST = "Între joi seara (22:30) și vineri (08:00) rămân doar 9,5 ore.";

test("arată observația, punctul pe zi, și „✕” o ascunde doar în săptămâna aceasta", async ({ page }) => {
  await seed(page);
  const card = page.locator("#bal .bl-card");
  await expect(card).toContainText(REST);
  await expect(card).toContainText("Poți pregăti din timp lucrurile pentru dimineață.");
  await expect(page.locator(".bl-dot").first()).toBeAttached();
  await expect(page.locator(`.bl-dot[title*="joi seara"]`).first()).toBeAttached();
  await card.locator(".bl-obs", { hasText: REST }).locator(".bl-x").click();
  await expect(card).not.toContainText(REST);
  await expect(page.locator(`.bl-dot[title*="joi seara"]`)).toHaveCount(0);
  await page.reload();
  await page.click("#sk");
  await page.click("#tT");
  await expect(page.locator("#bal .bl-card")).toBeVisible();
  await expect(page.locator("#bal")).not.toContainText(REST);
  const dis = await page.evaluate(() => S.cfg.bal.dis);
  expect(dis).toEqual({ "2026-11-23": ["odihna-scurta@3"] });
});

test("Ajutor se deschide doar la click", async ({ page }) => {
  await seed(page);
  const help = page.locator("#bal details.bl-help");
  await expect(help).not.toHaveAttribute("open", "");
  await expect(page.locator("#bal")).not.toContainText("0800 801 200", { useInnerText: true });
  await help.locator("summary").click();
  await expect(help).toContainText("0800 801 200");
  await expect(help).toContainText("112");
  // rămâne deschis după o redesenare
  await page.evaluate(() => render());
  await expect(page.locator("#bal details.bl-help")).toHaveAttribute("open", "");
});

test("dezactivat din setări: fără card și fără puncte; se poate reactiva", async ({ page }) => {
  await seed(page);
  await page.locator("#bal details.bl-set summary").click();
  await page.uncheck("#balOn");
  await expect(page.locator("#bal .bl-card")).toHaveCount(0);
  await expect(page.locator(".bl-dot")).toHaveCount(0);
  await page.check("#balOn");
  await expect(page.locator("#bal .bl-card")).toContainText(REST);
});

test("pragurile se schimbă și se resetează la implicit", async ({ page }) => {
  await seed(page);
  await page.locator("#bal details.bl-set summary").click();
  await page.fill('#bal [data-th="rest"]', "9");
  await page.press('#bal [data-th="rest"]', "Enter");
  await expect(page.locator("#bal .bl-card")).not.toContainText(REST);
  expect(await page.evaluate(() => S.cfg.bal.th)).toEqual({ rest: 9 });
  await page.click("#balReset");
  await expect(page.locator("#bal .bl-card")).toContainText(REST);
  await expect(page.locator('#bal [data-th="rest"]')).toHaveValue("10");
});

test("bloc de studiu: „Adaugă bloc de studiu” îl pune în orar și devine „Adăugat ✓”", async ({ page }) => {
  await seed(page, true);
  const row = page.locator("#bal .bl-study").first();
  await expect(row).toContainText("Pentru Proiect (27.11):");
  await row.getByRole("button", { name: "Adaugă bloc de studiu" }).click();
  await expect(page.locator("#bal .bl-study").first().getByRole("button", { name: "Adăugat ✓" })).toBeVisible();
  const n = await page.evaluate(() => S.one.filter((q) => q.name == "Studiu · Proiect").length);
  expect(n).toBe(1);
});
