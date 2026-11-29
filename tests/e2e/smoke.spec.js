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

test("tabul Mâncare: adaugi un aliment la o masă și rămâne după reîncărcare", async ({ page }) => {
  await page.click("#sk");
  await page.click("#tN");
  await expect(page.locator("#nt")).toBeVisible();
  await expect(page.locator("#tt")).toBeHidden();
  await page.click('#nt [data-act="add"][data-meal="b"]');
  await page.fill("#nq", "ou");
  await page.click('#nql [data-act="pick"] >> text=Ou');
  await page.fill("#nqq", "2");
  await expect(page.locator("#nqp")).toContainText("156 kcal");
  await page.click('#nsh [data-act="saveq"]');
  await expect(page.locator("#nsh")).toBeHidden();
  await expect(page.locator("#nt .nring")).toContainText("156");
  await page.reload();
  await expect(page.locator("#nt")).toBeVisible();
  await expect(page.locator("#nt")).toContainText("Ou");
});

test("tabul Mâncare: o masă scrisă în cuvinte apare „de calculat”", async ({ page }) => {
  await page.click("#sk");
  await page.click("#tN");
  await page.click('#nt [data-act="add"][data-meal="d"]');
  await page.click('#nsh [data-act="txt"]');
  await page.fill("#ntx", "2 sarmale cu mămăligă");
  await page.click('#nsh [data-act="savetxt"]');
  await expect(page.locator("#nt")).toContainText("2 sarmale cu mămăligă");
  await expect(page.locator("#nt .npend")).toHaveText("de calculat");
});
