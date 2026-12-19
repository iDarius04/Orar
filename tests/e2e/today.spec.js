// Tabul Azi: cu ceasul fixat pe o zi de curs, arată prima oră, programul, un termen adăugat și navighează în taburi.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  // Luni, 7 decembrie 2026, 09:30: prima oră (Curs FBD) începe la 10:00.
  await page.clock.setSystemTime(new Date("2026-12-07T09:30:00+02:00"));
  await page.goto("/");
  await page.click("#sk");
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

test("Azi arată următoarea oră, programul zilei și un termen din S.dl", async ({ page }) => {
  await page.evaluate(() => {
    /* global S, save */
    S.dl = [{ id: 1, name: "Proiect BD", d: "2026-12-08" }];
    save();
  });
  await page.click("#tA");
  const az = page.locator("#az");
  await expect(az).toBeVisible();
  await expect(page.locator("#tt")).toBeHidden();
  await expect(az.locator(".az-next")).toContainText("Fundamentele bazelor de date");
  await expect(az.locator(".az-cd")).toHaveText("în 30 min");
  // Fără sală și fără obiective de mâncare, rezumatul are doar următoarea oră.
  await expect(az.locator(".az-line")).toHaveText("Azi: curs la 10:00");
  await expect(az.locator(".az-ti")).toHaveCount(3);
  await expect(az.locator(".az-dl")).toContainText("Proiect BD");
  await expect(az.locator(".az-due")).toHaveText("mâine");
  // Fără obiective de mâncare (nutToday() == null) cardul Mâncare lipsește.
  await expect(az.locator(".az-food")).toHaveCount(0);
});

test("countdown-ul se actualizează după un minut, iar tabul Azi rămâne ales după reîncărcare", async ({ page }) => {
  await page.click("#tA");
  await expect(page.locator(".az-cd")).toHaveText("în 30 min");
  // azTick() e ce rulează la fiecare minut (setInterval); îl chemăm direct după ce mutăm ceasul.
  await page.clock.setSystemTime(new Date("2026-12-07T09:31:00+02:00"));
  await page.evaluate(() => azTick()); /* global azTick */
  await expect(page.locator(".az-cd")).toHaveText("în 29 min");
  await page.reload();
  await page.click("#sk");
  await expect(page.locator("#az")).toBeVisible();
});

test("atingerea unei ore deschide Orarul, iar „Bani” deschide bugetul", async ({ page }) => {
  await page.evaluate(() => {
    S.money = { b: { "2026-12": 1000 }, tx: [], rec: [] };
    save();
  });
  await page.click("#tA");
  await expect(page.locator(".az-money")).toContainText("Azi poți cheltui");
  await page.locator(".az-ti").first().click();
  await expect(page.locator("#tt")).toBeVisible();
  await expect(page.locator("#az")).toBeHidden();
  await page.click("#tA");
  await page.locator(".az-c-money h2 button").click();
  await expect(page.locator("#mn")).toBeVisible();
});

test("un card ascuns din „Personalizează” rămâne ascuns", async ({ page }) => {
  await page.click("#tA");
  await page.locator(".az-cfg summary").click();
  await page.locator('input[data-az="tl"]').uncheck();
  await expect(page.locator(".az-ti")).toHaveCount(0);
  await expect(page.locator(".az-next")).toBeVisible();
  await page.reload();
  await page.click("#sk");
  await expect(page.locator("#az")).toBeVisible();
  await expect(page.locator(".az-ti")).toHaveCount(0);
});
