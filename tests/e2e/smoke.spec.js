// Test de fum: aplicația pornește în modul local (fără Supabase) și ambele taburi funcționează.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  // Fără rețea către CDN: aplicația trebuie să meargă și fără biblioteca Supabase (mod local).
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await page.clock.setFixedTime(new Date("2026-11-25T10:00:00+02:00"));
  await page.goto("/");
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

test("pornește și se poate continua fără cont", async ({ page }) => {
  await expect(page.locator("#lg")).toHaveClass(/on/);
  await page.click("#sk");
  await expect(page.locator("#lg")).not.toHaveClass(/on/);
  await expect(page.locator("#sy")).toContainText("doar pe acest dispozitiv");
  await expect(page.locator("#G .b").first()).toBeVisible();
});

test("navigarea între săptămâni schimbă săptămâna selectată", async ({ page }) => {
  await page.click("#sk");
  const before = await page.locator("#ws").inputValue();
  await page.click("#nx");
  await expect(page.locator("#ws")).not.toHaveValue(before);
  await page.click("#td");
  await expect(page.locator("#ws")).toHaveValue(before);
});

test("tabul Bani se deschide și rămâne ales după reîncărcare", async ({ page }) => {
  await page.click("#sk");
  await page.click("#tM");
  await expect(page.locator("#mn")).toBeVisible();
  await expect(page.locator("#tt")).toBeHidden();
  await page.reload();
  await expect(page.locator("#mn")).toBeVisible();
});

test("o activitate personală adăugată rămâne salvată după reîncărcare", async ({ page }) => {
  await page.click("#sk");
  // Rulează în pagină, unde starea aplicației (S, save, render…) e globală.
  await page.evaluate(() => {
    /* global S, wkey, wk, dy, save, render */
    S.one.push({ id: 1, wk: wkey(wk), name: "Test e2e", kind: "personal", days: [dy], s: 20, e: 21 });
    save();
    render();
  });
  await expect(page.locator("#G")).toContainText("Test e2e");
  await page.reload();
  await page.click("#sk");
  await expect(page.locator("#G")).toContainText("Test e2e");
});
