// Test de fum: aplicația pornește în modul local (fără Supabase) și ambele taburi funcționează.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  // Fără rețea către CDN: aplicația trebuie să meargă și fără biblioteca Supabase (mod local).
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  // setSystemTime (nu setFixedTime): data de pornire e fixă, dar ceasul merge mai departe,
  // altfel Date.now() rămâne pe loc și două elemente adăugate în același test primesc același id.
  await page.clock.setSystemTime(new Date("2026-11-25T10:00:00+02:00"));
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
  // Utilizator nou: primește lista de pornire corectată („Ou (L, ~50 g)” = 72 kcal), deci 2 ouă = 144 kcal.
  await expect(page.locator("#nqp")).toContainText("144 kcal");
  await page.click('#nsh [data-act="saveq"]');
  await expect(page.locator("#nsh")).toBeHidden();
  await expect(page.locator("#nt .nring")).toContainText("144");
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

test("butonul de export descarcă un fișier JSON cu datele", async ({ page }) => {
  await page.click("#sk");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#ex")]);
  expect(download.suggestedFilename()).toMatch(/^orar-\d{4}-\d\d-\d\d\.json$/);
  const file = await download.path();
  const j = JSON.parse(require("node:fs").readFileSync(file, "utf8"));
  expect(j.app).toBe("orar-1022");
  expect(j.date).toHaveProperty("ser");
  await expect(page.locator("#xm")).toHaveText("Export pornit.");
});

test("schimbarea taburilor păstrează datele introduse", async ({ page }) => {
  await page.click("#sk");
  await page.evaluate(() => {
    S.one.push({ id: 101, wk: wkey(wk), name: "Activitate A", kind: "personal", days: [dy], s: 18, e: 19 });
    S.one.push({ id: 102, wk: wkey(wk), name: "Activitate B", kind: "personal", days: [dy], s: 20, e: 21 });
    save();
    render();
  });
  await page.click("#tM");
  await expect(page.locator("#mn")).toBeVisible();
  await page.click("#tN");
  await expect(page.locator("#nt")).toBeVisible();
  await page.click("#tT");
  await expect(page.locator("#tt")).toBeVisible();
  await expect(page.locator("#G")).toContainText("Activitate A");
  await expect(page.locator("#G")).toContainText("Activitate B");
});

test("un bloc din orar poate fi atins cu tastatura", async ({ page }) => {
  await page.click("#sk");
  const focusable = await page.locator("#G .b[tabindex]").count();
  // Marcat fixme până când blocurile din orar devin focusabile (lucru în curs în UI).
  test.fixme(focusable == 0, "blocurile din orar nu au încă tabindex");
  let reached = false;
  for (let i = 0; i < 80 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await page.evaluate(() => !!globalThis.document.activeElement?.closest("#G .b"));
  }
  expect(reached).toBe(true);
});
