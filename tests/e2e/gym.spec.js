// Tabul Sală: un antrenament din program (seturi logate, reluat după reîncărcare, salvat în istoric)
// și un antrenament planificat care apare în orar.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await page.clock.setSystemTime(new Date("2026-11-25T10:00:00+02:00"));
  await page.goto("/");
  await page.click("#sk");
  await page.click("#tG");
  await expect(page.locator("#gy")).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

test("Sală: antrenament din program, seturi logate, reluat după reîncărcare și salvat", async ({ page }) => {
  const gy = page.locator("#gy");
  await gy.locator("summary", { hasText: "Upper/Lower" }).click();
  await gy.locator('[data-act="start"][data-id="3"]').click();
  // Prima dată: notele de siguranță.
  await expect(page.locator("#gysh")).toContainText("Tehnica înaintea greutății");
  await page.click('#gysh [data-act="safeok"]');
  await expect(gy.locator(".gy-live-h")).toContainText("Upper 1");
  const bench = gy.locator("section.gy-ex").first();
  await expect(bench).toContainText("Împins la orizontală cu haltera");
  // 5 repetări × 0 kg propus → +2,5 kg de 4 ori = 10 kg, apoi ✓.
  for (let i = 0; i < 4; i++) await bench.locator('[data-act="inc"][data-n="k"]').first().click();
  await bench.locator('[data-act="log"]').first().click();
  await expect(bench.locator(".gy-set.done")).toHaveCount(1);
  await expect(bench.locator(".gy-set.done")).toContainText("5 × 10 kg");
  await expect(gy.locator(".gy-rest")).toBeVisible();
  await bench.locator('[data-act="again"]').click();
  await expect(bench.locator(".gy-set.done")).toHaveCount(2);
  // Aplicația închisă: antrenamentul continuă.
  await page.reload();
  if (await page.locator("#lg.on").isVisible()) await page.click("#sk");
  await expect(gy.locator(".gy-live-h")).toContainText("Upper 1");
  await expect(gy.locator("section.gy-ex").first().locator(".gy-set.done")).toHaveCount(2);
  await gy.locator('[data-act="finish"]').click();
  await expect(page.locator("#gysh")).toContainText("Antrenament salvat");
  await expect(page.locator("#gysh")).toContainText("2 seturi de lucru");
  await page.click('#gysh [data-act="close"]');
  await expect(gy).toContainText("Recente");
  await expect(gy.locator('[data-act="ses"]').first()).toContainText("Upper 1");
  // Progres: exercițiul are acum un istoric.
  await gy.locator('[data-act="prog"]').first().click();
  await expect(page.locator("#gysh")).toContainText("Cel mai bun set");
});

test("Sală: un antrenament planificat apare în orar și deschide tabul Sală", async ({ page }) => {
  const gy = page.locator("#gy");
  await page.selectOption("#gyw", "2"); // miercuri (25.11.2026)
  await page.fill("#gyt", "18:00");
  await page.selectOption("#gyp", "3");
  await gy.locator('[data-act="sch"]').click();
  await expect(gy).toContainText("Miercuri 18:00");
  await expect(gy.locator(".gy-today")).toContainText("Azi: Upper 1 · 18:00");
  await page.click("#tT");
  const block = page.locator("#G .b", { hasText: "Sală · Upper 1" });
  await expect(block).toBeVisible();
  await block.click();
  await expect(gy).toBeVisible();
  await expect(page.locator("#gysh")).toContainText("Upper 1");
  await expect(page.locator("#sh")).toBeHidden();
});
