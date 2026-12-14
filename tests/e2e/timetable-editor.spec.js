// Editorul orarului: adaugi un curs, îl vezi în grilă, scoți un curs implicit și restabilești orarul inițial.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  // Luni, 7 decembrie 2026 (săptămână didactică S1): pe mobil grila arată doar ziua de azi, luni.
  await page.clock.setSystemTime(new Date("2026-12-07T08:00:00+02:00"));
  await page.goto("/");
  await page.click("#sk");
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

test("adaugă un curs, scoate un curs implicit și restabilește orarul inițial", async ({ page }) => {
  const sheet = page.locator("#sh"),
    grid = page.locator("#G"),
    fbd = grid.locator('.b[data-x="2026-12-07|F:FBD:Curs:0:10"]'),
    name = "Robotică <b>&</b>";
  await expect(page.locator("#ttRst")).toBeDisabled();

  // 1. Curs nou, luni 12:00–13:30. Numele are HTML: trebuie afișat ca text, nu interpretat.
  await page.click("#ttAdd");
  await expect(sheet).toBeVisible();
  await sheet.getByLabel("Numele cursului", { exact: true }).fill(name);
  await sheet.getByLabel("Tipul", { exact: true }).selectOption({ label: "Laborator" });
  await sheet.getByLabel("Ziua", { exact: true }).selectOption({ label: "Luni" });
  await sheet.getByLabel("De la", { exact: true }).fill("12:00");
  await sheet.getByLabel("Până la", { exact: true }).fill("13:30");
  await sheet.getByLabel("Profesor", { exact: true }).fill("Pop A.");
  await sheet.getByLabel("Sala", { exact: true }).fill("C101");
  await sheet.getByRole("button", { name: "Adaugă cursul" }).click();
  await expect(sheet).toBeHidden();
  const added = grid.locator(".b.t-Laborator", { hasText: name });
  await expect(added).toBeVisible();
  await expect(added).toContainText("12:00–13:30");
  await expect(grid.locator(".b b i")).toHaveCount(0);
  await expect(page.locator("#ttL")).toContainText(name);

  // 2. Cursul implicit FBD (luni 10–12) se scoate din panoul lui.
  await expect(fbd).toBeVisible();
  await fbd.click();
  await sheet.getByRole("button", { name: /Șterge din orar/ }).click();
  await expect(fbd).toHaveCount(0);
  await expect(page.locator("#ttL")).toContainText("scos din orar");

  // Rămâne așa și după reîncărcare (S.cfg.tt e salvat).
  await page.reload();
  await page.click("#sk");
  await expect(fbd).toHaveCount(0);
  await expect(grid.locator(".b", { hasText: name })).toBeVisible();

  // 3. Restabilirea cere confirmare, apoi readuce orarul din data.js.
  await page.click("#ttRst");
  await expect(sheet).toContainText("Restabilești orarul inițial?");
  await sheet.getByRole("button", { name: "Da, restabilește orarul inițial" }).click();
  await expect(sheet).toBeHidden();
  await expect(fbd).toBeVisible();
  await expect(grid.locator(".b", { hasText: name })).toHaveCount(0);
  await expect(page.locator("#ttRst")).toBeDisabled();
});
