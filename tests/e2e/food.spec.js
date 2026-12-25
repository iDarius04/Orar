// Mâncare: ziua față de țintă, mesele, apa, ideile, masa scrisă în cuvinte, săptămâna, obiectivele, alimentele tale.
const { test, expect, go, sheet, toast } = require("./app.js");

test.use({ now: "2026-12-06T10:00:00+02:00" });
const nt = (page) => page.locator("#nt");
const meal = (page, name) => nt(page).locator("section", { has: page.getByRole("heading", { name, exact: true }) });

test.beforeEach(async ({ app }) => {
  await go(app, "Mâncare");
});

test("un aliment ales din listă se adună la ziua lui și rămâne după reîncărcare", async ({ app }) => {
  await nt(app).getByRole("button", { name: "Adaugă la mic dejun" }).click();
  await sheet(app).getByRole("searchbox").fill("ou (l");
  await sheet(app)
    .getByRole("button", { name: /^Ou \(L, ~50 g\)/ })
    .click();
  await sheet(app).getByLabel("Bucăți").fill("2");
  await expect(sheet(app)).toContainText("144 kcal, 13 g proteine");
  await sheet(app).getByRole("button", { name: "Adaugă", exact: true }).click();
  await expect(nt(app).locator(".sub")).toHaveText("Mai ai 2.356 kcal și 137 g de proteine.");
  await expect(nt(app).getByRole("img", { name: "144 din 2.500 kcal" })).toBeVisible();
  // Ideile apar după prima masă; una apăsată deschide cantitatea propusă.
  await nt(app)
    .getByRole("heading", { name: /^Idei cu multe/ })
    .waitFor();
  await nt(app).locator('[data-do="nuSug"]').first().click();
  await expect(sheet(app).getByRole("spinbutton")).not.toHaveValue("");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(nt(app)).toContainText("Ai notat 1 zi. Rezumatul apare de la trei zile.");
  await app.reload();
  const row = nt(app).getByRole("button", { name: /^Ou/ });
  await expect(row).toContainText("144 kcal");
  // Peste țintă, mesajul rămâne neutru.
  await row.click();
  await sheet(app).getByLabel("Bucăți").fill("40");
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await expect(nt(app).locator(".sub")).toContainText("Ai trecut de țintă cu 380 kcal");
  await row.click();
  await sheet(app).getByRole("button", { name: "Șterge din ziua asta" }).click();
  await expect(nt(app).locator(".sub")).toHaveText("Nimic notat încă.");
});

test("o masă scrisă în cuvinte rămâne fără valori până le scrii tu (fără cont)", async ({ app }) => {
  await nt(app).getByRole("button", { name: "Adaugă la cină" }).click();
  await sheet(app).getByRole("button", { name: "Scrie în cuvinte ce ai mâncat" }).click();
  await expect(sheet(app)).toContainText("Calculul cu AI merge doar cu cont.");
  await sheet(app).getByLabel("Ce ai mâncat").fill("2 sarmale cu mămăligă");
  await sheet(app).getByRole("button", { name: "Adaugă" }).click();
  const row = nt(app).getByRole("button", { name: /2 sarmale cu mămăligă/ });
  await expect(row).toContainText("fără valori");
  await expect(row).toContainText("Apasă ca să scrii valorile.");
  // Fără valori nu înseamnă zero.
  await expect(nt(app).locator(".sub")).toHaveText("Ce ai notat nu are încă valori.");
  await expect(meal(app, "Cină")).not.toContainText("0 kcal");
  await row.click();
  await sheet(app).getByLabel("Calorii (kcal)").fill("450");
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await expect(row).toContainText("450 kcal");
});

test("cu cont, valorile le calculează AI-ul; fără internet, masa așteaptă până revine", async ({ app, context }) => {
  await app.evaluate(() => {
    UID = "test";
    SB = {
      functions: { invoke: async () => ({ data: { kcal: 640, p: 30, c: 50, f: 35, note: "două bucăți" } }) },
      from: () => ({ update: () => ({ eq: () => ({ eq: () => ({ select: async () => ({ data: [1] }) }) }) }) }),
    };
  });
  await context.setOffline(true);
  await nt(app).getByRole("button", { name: "Adaugă la prânz" }).click();
  await sheet(app).getByRole("button", { name: "Scrie în cuvinte ce ai mâncat" }).click();
  await expect(sheet(app)).toContainText("Nu ai internet acum.");
  await sheet(app).getByLabel("Ce ai mâncat").fill("shaorma mare");
  await sheet(app).getByRole("button", { name: "Adaugă" }).click();
  const row = nt(app).getByRole("button", { name: /shaorma mare/ });
  await expect(row).toContainText("Se calculează când ai din nou internet.");
  await context.setOffline(false);
  await expect(row).toContainText("cam 640 kcal");
  await row.click();
  await expect(sheet(app)).toContainText("Cum a calculat AI-ul: două bucăți");
});

test("apa, ziua dinainte copiată, un aliment nou și cele obișnuite", async ({ app }) => {
  await nt(app).getByRole("button", { name: "3 pahare" }).click();
  await expect(nt(app)).toContainText("3 din 8 pahare");
  await nt(app).getByRole("button", { name: "3 pahare" }).click();
  await expect(nt(app)).toContainText("2 din 8 pahare");
  await nt(app).getByRole("button", { name: "Încă un pahar" }).click();
  await nt(app).getByRole("button", { name: "Un pahar mai puțin" }).click();
  await expect(nt(app)).toContainText("2 din 8 pahare");
  await nt(app).getByRole("button", { name: "Adaugă la prânz" }).click();
  await sheet(app).getByRole("searchbox").fill("humus de casă");
  await expect(sheet(app)).toContainText("Niciun aliment cu numele acesta");
  await sheet(app).getByRole("button", { name: "Aliment nou" }).click();
  await expect(sheet(app).getByLabel("Numele")).toHaveValue("humus de casă");
  await sheet(app).getByLabel("Calorii (kcal)").fill("250");
  await sheet(app).getByRole("button", { name: "Adaugă alimentul" }).click();
  // Trece direct la cantitate; una obișnuită se alege dintr-o apăsare.
  await sheet(app).getByRole("button", { name: "150 g" }).click();
  await expect(sheet(app).getByLabel("Grame")).toHaveValue("150");
  await sheet(app).getByLabel("Grame").fill("80");
  await sheet(app).getByRole("button", { name: "Adaugă", exact: true }).click();
  await expect(toast(app)).toContainText("Adăugat: humus de casă");
  await expect(nt(app).getByRole("button", { name: /^humus de casă/ })).toContainText("200 kcal");
  await nt(app).getByRole("button", { name: "Ziua următoare" }).click();
  await nt(app).getByRole("button", { name: "Copiază ziua dinainte (1 aliment)" }).click();
  await expect(meal(app, "Prânz")).toContainText("200 kcal");
  // În altă zi, ce ai mâncat la prânz se adaugă la fel, cu aceeași cantitate.
  await nt(app).getByRole("button", { name: "Ziua următoare" }).click();
  await meal(app, "Prânz").getByRole("button", { name: "Adaugă humus de casă, 80 g" }).click();
  await expect(meal(app, "Prânz")).toContainText("200 kcal");
  await expect(meal(app, "Cină")).toContainText("Nimic notat.");
});

test("obiectivele calculate din profil se salvează; sub 18 ani nu se calculează", async ({ app }) => {
  await nt(app)
    .getByRole("button", { name: /^Obiectivele zilnice/ })
    .click();
  const goals = sheet(app);
  await goals.getByRole("button", { name: "Calculează-le" }).click();
  await goals.getByLabel("Obiectivul").selectOption("gain");
  await goals.getByLabel("Greutatea (kg)").fill("75");
  await goals.getByLabel("Înălțimea (cm)").fill("180");
  await goals.getByLabel("Vârsta").fill("16");
  await goals.getByLabel("Vârsta").blur();
  await expect(goals).toContainText("Sub 18 ani, vorbește despre ținte cu un medic.");
  await goals.getByLabel("Vârsta").fill("21");
  await goals.getByLabel("Vârsta").blur();
  await goals.getByLabel("Sexul").selectOption("m");
  await goals.getByLabel("Câtă mișcare faci").selectOption("1.55");
  await expect(goals).toContainText("3.050 kcal, 135 g proteine, 435 g carbohidrați, 85 g grăsimi.");
  await goals.getByRole("button", { name: "Folosește țintele astea" }).click();
  await expect(nt(app)).toContainText("din 3.050 kcal");
  await expect(goals).toContainText("nu sfat medical");
  await app.reload();
  expect(await app.evaluate(() => S.cfg.body)).toMatchObject({
    mode: "auto",
    goal: "gain",
    w: 75,
    h: 180,
    a: 21,
    sex: "m",
    act: 1.55,
  });
});

// Patru zile notate în săptămâna 30 noiembrie – 6 decembrie, cu piept de pui la prânz.
const week = (page, q) =>
  page.evaluate((g) => {
    ND().log.push(
      ...["2026-11-30", "2026-12-01", "2026-12-03", "2026-12-06"].map((d, i) => ({
        id: 900 + i,
        d,
        meal: "l",
        item: 2,
        q: g,
      })),
    );
    save();
    render();
  }, q);

test("săptămâna: media, graficul și zilele care se deschid", async ({ app }) => {
  await week(app, 500);
  await expect(nt(app)).toContainText("În medie 825 kcal din 2.500 și 155 g de proteine din 150, în 4 zile notate.");
  await expect(nt(app).getByRole("img", { name: /^Calorii pe zile/ })).toHaveAttribute(
    "aria-label",
    /Miercuri, 2 decembrie: nimic notat; Joi, 3 decembrie: 825 kcal/,
  );
  await nt(app).getByRole("button", { name: "Joi, 3 decembrie: proteine la țintă" }).click();
  await expect(nt(app).locator("h1")).toContainText("Mâncare, 3 decembrie");
  await nt(app).getByRole("button", { name: "Săptămâna dinainte" }).click();
  await expect(nt(app).getByRole("heading", { name: "Săptămâna trecută" })).toBeVisible();
  await expect(nt(app)).toContainText("Nicio zi notată.");
});

test("fără calorii: nicio cifră în kcal, nici în pagină, nici în panouri", async ({ app }) => {
  await week(app, 200);
  await nt(app)
    .getByRole("button", { name: /^Obiectivele zilnice/ })
    .click();
  await sheet(app).getByLabel("Fără calorii").check();
  await expect(sheet(app)).not.toContainText(/kcal|calorii \(/i);
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(nt(app).locator(".sub")).toHaveText("Mai ai 88 g de proteine până la țintă.");
  await expect(nt(app)).toContainText("din 150 g de proteine");
  await expect(nt(app)).not.toContainText("kcal");
  expect(await nt(app).evaluate((el) => /kcal/.test(el.innerHTML))).toBe(false);
  await nt(app).getByRole("button", { name: "Adaugă la cină" }).click();
  await expect(sheet(app)).not.toContainText("kcal");
  // Un aliment nou își primește caloriile din macronutrienți, ca zilele să rămână corecte dacă le arăți din nou.
  await sheet(app).getByRole("button", { name: "Aliment nou" }).click();
  await sheet(app).getByLabel("Numele").fill("Batoane");
  await sheet(app).getByLabel("Proteine (g)").fill("20");
  await sheet(app).getByLabel("Carbohidrați (g)").fill("40");
  await sheet(app).getByLabel("Grăsimi (g)").fill("10");
  await sheet(app).getByRole("button", { name: "Adaugă alimentul" }).click();
  await expect(sheet(app)).toContainText("20 g proteine");
  await expect(sheet(app)).not.toContainText("kcal");
  expect(await app.evaluate(() => ND().items.find((x) => x.name == "Batoane").kcal)).toBe(330);
});

test("deschisă doar ca să te uiți, pagina nu salvează nimic; exact la țintă, mesajul nu spune că ai trecut", async ({
  app,
}) => {
  expect(await app.evaluate(() => /"food"/.test(JSON.stringify(Object.entries(localStorage))))).toBe(false);
  await app.evaluate(() => {
    ND().log.push({ id: 1, d: nday, meal: "l", txt: "prânz", v: { kcal: 2500, p: 150, c: 0, f: 0 } });
    render();
  });
  await expect(nt(app).locator(".sub")).toHaveText("Ai ajuns la ținta de calorii.");
});

test("paharele de apă: niciodată unul singur pe al doilea rând", async ({ app }) => {
  for (const n of [8, 9, 11, 13, 17, 25]) {
    await app.evaluate((g) => ((ND().goal.water = g), render()), n);
    const last = await nt(app)
      .locator(".nug button")
      .evaluateAll((l) => {
        const y = l.map((b) => b.offsetTop);
        return y.filter((t) => t == y[y.length - 1]).length;
      });
    expect(last, n + " pahare").toBeGreaterThan(1);
  }
});

test("alimentele tale: căutate, corectate, apoi înapoi la listă", async ({ app }) => {
  await nt(app)
    .getByRole("button", { name: /^Alimentele tale/ })
    .click();
  await sheet(app).getByRole("searchbox").fill("orez");
  await sheet(app)
    .getByRole("button", { name: /^Orez fiert/ })
    .click();
  await sheet(app).getByLabel("Calorii (kcal)").fill("140");
  await sheet(app).getByLabel("Favorit, apare printre primele").check();
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await expect(sheet(app).getByRole("heading", { name: "Alimentele tale" })).toBeVisible();
  await expect(sheet(app).getByRole("button", { name: /^Orez fiert favorit/ })).toContainText("140 kcal");
});
