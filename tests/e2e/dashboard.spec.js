// Azi ca tablou: fiecare card se deschide în tabul lui, iar datele zilei se salvează.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await page.clock.setSystemTime(new Date("2026-12-07T09:30:00+02:00"));
  await page.goto("/");
  await page.click("#sk");
  await page.click("#tA");
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

test("fiecare card se deschide în tabul lui", async ({ page }) => {
  const cards = await page.locator("#az .az-ttl").evaluateAll((a) => a.map((b) => b.dataset.go));
  expect(cards.length).toBe(16);
  const panel = { t: "#tt", g: "#gy", n: "#nt", m: "#mn" };
  for (const go of cards) {
    await page.click("#tA");
    await page.locator(`#az .az-ttl[data-go="${go}"]`).first().click();
    await expect(page.locator(panel[go] || "#" + go)).toBeVisible();
    await expect(page.locator("#az")).toBeHidden();
    await expect(page.locator('#tabs [aria-selected="true"]')).toHaveCount(1);
  }
});

test("tabul deschis rămâne după reîncărcare și se închide din ✕", async ({ page }) => {
  await page.locator(".az-c-sleep h2 button").click();
  await page.reload();
  await page.click("#sk");
  await expect(page.locator("#p-sleep")).toBeVisible();
  await page.getByRole("button", { name: "Închide tabul Somn" }).click();
  await expect(page.locator("#az")).toBeVisible();
  await expect(page.locator("#p-sleep")).toHaveCount(0);
});

test("butoanele și câmpurile din card nu deschid tabul și se salvează", async ({ page }) => {
  await page.getByRole("button", { name: "Mai mult: ore de somn" }).click();
  await expect(page.locator(".az-c-sleep .az-big")).toHaveText("8");
  await page.getByRole("button", { name: "Mai puțin: ore de somn" }).click();
  await expect(page.locator(".az-c-sleep .az-big")).toHaveText("7,5");
  await page.fill("#a-t0", 'Proiect "BD" <1>');
  // Apăsarea imediat după scris trebuie să bifeze, nu să se piardă.
  await page.getByRole("checkbox", { name: "Gata: prioritatea 1" }).click();
  await expect(page.locator("#az")).toBeVisible();
  await page.reload();
  await page.click("#sk");
  await expect(page.locator("#a-t0")).toHaveValue('Proiect "BD" <1>');
  await expect(page.getByRole("checkbox", { name: "Gata: prioritatea 1" })).toHaveAttribute("aria-checked", "true");
});

test("ce schimbi în tab apare și pe card", async ({ page }) => {
  await page.fill("#a-t0", "vechi");
  await page.locator(".az-c-top h2 button").click();
  await page.fill("#p-t0", "nou");
  await page.click("#tA");
  await expect(page.locator("#a-t0")).toHaveValue("nou");
});

test("golește-ți mintea: orar, termen, notiță și anulare", async ({ page }) => {
  const add = async (t) => {
    await page.fill("#a-new-in", t);
    await page.keyboard.press("Enter");
  };
  await add("dentist azi la 18");
  await expect(page.locator("#undo")).toContainText("În orar: dentist");
  await expect(page.locator(".az-tl")).toContainText("dentist");
  await page.click("#undo button");
  await expect(page.locator(".az-tl")).not.toContainText("dentist");
  await add("proiect BD miercuri");
  await expect(page.locator(".az-dl")).toContainText("proiect BD");
  await add("cumpără flori");
  await page.locator(".az-c-inbox h2 button").click();
  await expect(page.locator("#p-inbox")).toContainText("cumpără flori");
});

test("niciun card nu iese din ecran, nici în Azi, nici în taburi", async ({ page }) => {
  const width = page.viewportSize().width,
    right = () => page.locator(".az-card:visible").evaluateAll((a) => a.map((e) => e.getBoundingClientRect().right));
  for (const go of [null, "p-hab", "p-sleep", "p-mood", "p-dl"]) {
    if (go) {
      await page.click("#tA");
      if (go == "p-hab") {
        await page.fill("#a-new-hab", "Un obicei cu un nume destul de lung");
        await page.keyboard.press("Enter");
      }
      await page.locator(`.az-ttl[data-go="${go}"]`).click();
    }
    const r = await right();
    expect(r.length).toBeGreaterThan(0);
    expect(Math.max(...r)).toBeLessThanOrEqual(width);
  }
});
