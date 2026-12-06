// Mâncare, etapa 2: lista de pornire corectată, sugestii, rezumatul săptămânii și ținte personalizate.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await page.clock.setSystemTime(new Date("2026-12-06T10:00:00+02:00"));
  await page.goto("/");
  await page.click("#sk");
  await page.click("#tN");
  await expect(page.locator("#nt")).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

test("Mâncare: valori de pornire corectate, idei pentru restul zilei și rezumatul săptămânii", async ({ page }) => {
  await page.click('#nt [data-act="add"][data-meal="b"]');
  await page.fill("#nq", "ou (l");
  await page.click('#nql [data-act="pick"] >> text=Ou (L, ~50 g)');
  await page.fill("#nqq", "2");
  await expect(page.locator("#nqp")).toContainText("144 kcal");
  await page.click('#nsh [data-act="saveq"]');
  await expect(page.locator("#nt .nring")).toContainText("144");
  // Sugestiile apar azi, după prima intrare; apăsarea deschide cantitatea propusă.
  const sug = page.locator("#nt .nsug");
  await expect(sug).toContainText("Idei pentru restul zilei");
  await sug.locator('[data-act="sug"]').first().click();
  await expect(page.locator("#nsh")).toBeVisible();
  await expect(page.locator("#nqq")).not.toHaveValue("");
  await page.click('#nsh [data-act="close"]');
  await expect(page.locator("#nt .nweek")).toContainText("Ai notat 1 zi; rezumatul apare de la 3 zile.");
  await expect(page.locator("#nt .nweek")).toContainText("nu sfat medical");
  // Peste țintă: mesaj neutru, fără „Peste obiectiv”.
  await page.click('#nt [data-act="add"][data-meal="l"]');
  await page.fill("#nq", "ulei");
  await page.click('#nql [data-act="pick"]');
  await page.fill("#nqq", "300");
  await page.click('#nsh [data-act="saveq"]');
  await expect(page.locator("#nt .nrest")).toContainText("Ai trecut de țintă cu");
  await expect(page.locator("#nt")).not.toContainText("Peste obiectiv");
  await expect(page.locator("#nt .nsug")).toHaveCount(0);
});

test("Mâncare: ținte calculate din profil, salvate și fără calcul sub 18 ani", async ({ page }) => {
  await page.click("#nt .ngoal summary");
  await page.check('#nt input[name="nbmode"][value="auto"]');
  await page.selectOption("#nbgoal", "gain");
  await page.fill("#nbw", "75");
  await page.fill("#nbh", "180");
  await page.fill("#nba", "16");
  await page.locator("#nba").blur();
  await expect(page.locator("#nt .ngoal")).toContainText("Pentru vârste sub 18 ani, discută ținte cu un medic.");
  await page.fill("#nba", "21");
  await page.selectOption("#nbsex", "m");
  await page.selectOption("#nbact", "1.55");
  await expect(page.locator("#nt .ngoal .nprev")).toContainText("3.050 kcal · P 135 g · C 435 g · G 85 g");
  await page.click('#nt [data-act="applyt"]');
  await expect(page.locator('#nt [data-goal="kcal"]')).toHaveValue("3050");
  await expect(page.locator("#nt .nring")).toContainText("din 3.050");
  await page.reload();
  await page.click("#sk");
  // Rulează în pagină, unde starea aplicației (S) e globală.
  /* global S */
  const body = await page.evaluate(() => S.cfg.body);
  expect(body).toMatchObject({ mode: "auto", goal: "gain", w: 75, h: 180, a: 21, sex: "m", act: 1.55 });
});
