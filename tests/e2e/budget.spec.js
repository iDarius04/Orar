// Bani: bugetul, ce poți cheltui azi, graficul, cheltuielile, plățile fixe, bonurile, contoarele, planurile,
// categoriile, sumele ascunse, sfârșitul lunii.
const { test, expect, go, part, sheet, toast, undo } = require("./app.js");

const mn = (page) => page.locator("#mn");
// Cadranul bugetului (sau al bonurilor): propoziția citită de cititorul de ecran are sumele întregi.
const left = (page) => mn(page).getByRole("img", { name: /^(Mai ai|Au rămas|Ai depășit|Ai cheltuit cu)/ });
// Cifra unui card, după titlul lui.
const fig = (page, title) =>
  mn(page)
    .getByRole("heading", { name: title, exact: true })
    .locator("xpath=following-sibling::*[contains(@class, 'vn')]");
const spend = async (page, sum, what) => {
  const f = mn(page).locator('form[data-form="moAdd"]');
  await f.getByLabel("Suma (lei)").fill(sum);
  await f.getByLabel("Pe ce").fill(what);
  await f.getByRole("button", { name: "Adaugă", exact: true }).click();
};
const budget = async (page, sum) => {
  await mn(page).getByLabel("Bugetul lunii (lei)").fill(sum);
  await mn(page).getByRole("button", { name: "Pune bugetul" }).click();
};
// Pune date direct în stare, ca după o sincronizare.
const seed = (page, m) =>
  page.evaluate((d) => {
    Object.assign(MD(), d);
    save();
    render();
  }, m);

test.beforeEach(async ({ app }) => {
  await go(app, "Bani");
});

test("bugetul lunii, o cheltuială cu categoria ghicită, anularea și corectarea ei", async ({ app }) => {
  await expect(mn(app).getByRole("heading", { name: "Cum începi" })).toBeVisible();
  await mn(app).getByRole("button", { name: "Pune bugetul" }).click();
  await expect(mn(app)).toContainText("Scrie o sumă mai mare ca zero.");
  await budget(app, "2800");
  await expect(left(app)).toHaveAccessibleName(
    "Mai ai 2.800 lei din 2.800 lei; din lună au mai rămas 25 de zile din 31",
  );
  // 2.800 lei în 25 de zile.
  await expect(fig(app, "Azi mai poți cheltui")).toHaveText("112lei");
  await spend(app, "35,50", "Kaufland");
  await expect(left(app)).toHaveAccessibleName(/^Mai ai 2\.764,50 lei din 2\.800 lei/);
  await expect(fig(app, "Azi mai poți cheltui")).toHaveText("76lei");
  const row = mn(app)
    .locator("#mol")
    .getByRole("button", { name: /Kaufland/ });
  await expect(row).toContainText("Alimente");
  await undo(app);
  await expect(row).toHaveCount(0);
  await spend(app, "35,50", "Kaufland");
  await row.click();
  await sheet(app).getByLabel("Suma (lei)").fill("40");
  await sheet(app).getByText("Mâncat în oraș").click();
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await expect(row).toContainText("Mâncat în oraș");
  await expect(left(app)).toHaveAccessibleName(/^Mai ai 2\.760 lei din 2\.800 lei/);
  await app.reload();
  await expect(row).toContainText("40 lei");
  // Data trecută la același nume: categoria aleasă de tine.
  await mn(app).locator('form[data-form="moAdd"]').getByLabel("Pe ce").fill("kaufland");
  await expect(mn(app).locator('form[data-form="moAdd"]').getByLabel("Categoria")).toHaveValue("out");
});

test("bugetul se schimbă pe loc, iar o zi sau o lună depășită e spusă în cuvinte", async ({ app }) => {
  await budget(app, "1000");
  await mn(app).getByRole("button", { name: "Schimbă bugetul" }).click();
  await expect(mn(app).getByLabel("Bugetul lunii (lei)")).toBeFocused();
  await expect(mn(app).getByLabel("Bugetul lunii (lei)")).toHaveValue("1000");
  await app.keyboard.press("Escape");
  await expect(mn(app).getByRole("button", { name: "Schimbă bugetul" })).toBeFocused();
  await mn(app).getByRole("button", { name: "Schimbă bugetul" }).click();
  await app.keyboard.type("250");
  await app.keyboard.press("Enter");
  await expect(left(app)).toHaveAccessibleName(/^Mai ai 250 lei din 250 lei/);
  // 10 lei pe zi; ai cheltuit 60.
  await spend(app, "60", "Cinema");
  await expect(fig(app, "Azi ai depășit cu")).toHaveText("50lei");
  await expect(mn(app)).toContainText("Aveai 10 lei pe azi și ai cheltuit 60 lei. De mâine, cam 7 lei pe zi.");
  await expect(mn(app).locator(".sub")).toContainText("În ritmul de până acum, banii ajung până pe");
  await spend(app, "300", "Haine");
  await expect(fig(app, "Ai depășit bugetul cu")).toHaveText("110lei");
  await expect(left(app)).toHaveAccessibleName("Ai depășit bugetul de 250 lei cu 110 lei");
  await expect(mn(app)).toContainText("Mai sunt 25 de zile din lună.");
});

test("o plată fixă se scade din fiecare lună și se bifează când e plătită", async ({ app }) => {
  await part(app, "Plăți fixe");
  const f = mn(app).locator('form[data-form="moRecAdd"]');
  await f.getByLabel("Numele").fill("Chirie");
  await f.getByLabel("Suma (lei)").fill("850");
  await f.getByLabel("Ziua din lună").fill("9");
  await f.getByRole("button", { name: "Adaugă din decembrie" }).click();
  await expect(fig(app, "În decembrie")).toHaveText("850lei");
  await expect(fig(app, "Mai ai de plătit")).toHaveText("850lei");
  await expect(mn(app)).toContainText("urmează Chirie, peste 2 zile");
  // Pe firul lunii, ziua de azi stă înaintea plății din 9.
  await expect(mn(app).locator(".mofl > li")).toHaveText([/^7azi$/, /^9Chiriepeste 2 zile, Facturi și chirie850 lei$/]);
  // Scadența apropiată cere o decizie și în Luna.
  await part(app, "Luna");
  await mn(app).getByRole("button", { name: "Am plătit" }).click();
  await expect(mn(app).getByRole("button", { name: "Am plătit" })).toHaveCount(0);
  await part(app, "Plăți fixe");
  await expect(mn(app).getByRole("checkbox", { name: "Plătită: Chirie" })).toBeChecked();
  await expect(mn(app)).toContainText("toate sunt plătite");
  await part(app, "Luna");
  await budget(app, "1000");
  await expect(left(app)).toHaveAccessibleName(/^Mai ai 150 lei din 1\.000 lei/);
  // Luna viitoare: prețul nou se aplică de acolo înainte.
  await mn(app).getByRole("button", { name: "Luna următoare" }).click();
  await part(app, "Plăți fixe");
  await mn(app)
    .getByRole("button", { name: /^Chirie/ })
    .click();
  await expect(sheet(app)).toContainText("Ce schimbi se aplică din ianuarie");
  await sheet(app).getByLabel("Suma (lei)").fill("900");
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await expect(fig(app, "În ianuarie")).toHaveText("900lei");
  await mn(app).getByRole("button", { name: "Luna dinainte" }).click();
  await expect(fig(app, "În decembrie")).toHaveText("850lei");
  // Sărită luna asta: rămâne pe listă, dar nu se mai adună.
  await mn(app)
    .getByRole("button", { name: /^Chirie/ })
    .click();
  await sheet(app).getByRole("button", { name: "Sari peste decembrie" }).click();
  await expect(mn(app).getByRole("button", { name: /^Chirie/ })).toContainText("sărită luna asta");
});

test("bonurile de masă, contoarele și planurile", async ({ app }) => {
  await part(app, "Bonuri de masă");
  await mn(app).getByLabel("Valoarea bonurilor (lei)").fill("600");
  await mn(app).getByRole("button", { name: "Salvează" }).click();
  const bon = mn(app).locator('form[data-form="moBon"]');
  await bon.getByLabel("Suma (lei)").fill("158");
  await bon.getByLabel("Unde").fill("Lidl");
  await bon.getByRole("button", { name: "Adaugă" }).click();
  await expect(left(app)).toHaveAccessibleName("Au rămas 442 lei din 600 lei");
  await mn(app).getByRole("checkbox", { name: "Trece restul în ianuarie" }).check();
  await expect(toast(app)).toContainText("Restul trece în ianuarie");
  await mn(app).getByRole("button", { name: "Luna următoare" }).click();
  await expect(mn(app)).toContainText("Aduse din decembrie442 lei");
  await mn(app).getByRole("button", { name: "Luna dinainte" }).click();

  await part(app, "Contoare");
  await mn(app).getByLabel("Ce numeri").fill("Cafea");
  await mn(app).getByLabel("Prețul unei bucăți (lei)").fill("12");
  await mn(app).getByRole("button", { name: "Adaugă contorul" }).click();
  await mn(app).getByRole("button", { name: "Încă un Cafea" }).click();
  await mn(app).getByRole("button", { name: "Încă un Cafea" }).click();
  await expect(fig(app, "Adunat în decembrie")).toHaveText("24lei");
  await mn(app).getByRole("button", { name: "Scoate un Cafea" }).click();
  await expect(fig(app, "Adunat în decembrie")).toHaveText("12lei");

  await part(app, "Planuri");
  await mn(app).getByLabel("Ce vrei să cumperi").fill("Căști");
  await mn(app).getByLabel("Cât costă (lei)").fill("300");
  await mn(app).getByRole("button", { name: "Adaugă planul" }).click();
  await expect(fig(app, "Planurile bifate costă")).toHaveText("300lei");
  await seed(app, { b: { "2026-12": 1000 } });
  await expect(fig(app, "Cu planurile bifate rămân")).toHaveText("700lei");
  await mn(app).getByRole("checkbox", { name: "Pune la socoteală: Căști" }).uncheck();
  await expect(fig(app, "Fără niciun plan rămân")).toHaveText("1.000lei");
  await expect(mn(app).getByRole("button", { name: /^Căști/ })).toContainText("cu el rămân 700 lei");
  await mn(app).getByRole("button", { name: "Am cumpărat" }).click();
  await part(app, "Luna");
  await expect(mn(app).locator("#mol").getByRole("button", { name: /Căști/ })).toContainText("300 lei");
});

test("restul lunii trece mai departe", async ({ app }) => {
  await app.clock.setSystemTime(new Date("2026-12-30T10:00:00+02:00"));
  await seed(app, {
    b: { "2026-12": 1000 },
    tx: [{ id: 3, d: "2026-12-05", amt: 700, cat: "groc", note: "Lidl" }],
  });
  await expect(mn(app)).toContainText("Ce faci cu restul de 300 lei?");
  await mn(app).getByRole("button", { name: "Trece-l în ianuarie" }).click();
  await expect(mn(app)).toContainText("300 lei au trecut în bugetul din ianuarie.");
  await mn(app).getByRole("button", { name: "Luna următoare" }).click();
  await expect(mn(app)).toContainText("La el se adaugă 300 lei, aduși din decembrie.");
  await budget(app, "1000");
  await expect(left(app)).toHaveAccessibleName(/^Mai ai 1\.300 lei din 1\.300 lei/);
  await expect(mn(app)).toContainText("Adus din decembrie");
});

test("sumele ascunse nu se văd nicăieri: nici în explicații, nici în câmpuri", async ({ app }) => {
  await seed(app, {
    b: { "2026-11": 5111, "2026-12": 8222 },
    carry: { "2026-12": 1333 },
    tx: [
      { id: 1, d: "2026-12-05", amt: 2444.5, cat: "groc", note: "Lidl" },
      { id: 2, d: "2026-12-07", amt: 3555, cat: "sav", note: "" },
      { id: 3, d: "2026-11-05", amt: 1666, cat: "out", note: "" },
    ],
    rec: [{ id: 4, name: "Chirie", amt: 1777, cat: "bills", from: "2026-10", to: null, off: [], paid: [], day: 9 }],
    mv: { cr: { "2026-12": 1888 }, tx: [{ id: 5, d: "2026-12-03", amt: 1999, note: "Mega" }], tr: {} },
    cn: [{ id: 6, name: "Cafea", price: 1212, cat: "out" }],
    cl: [{ id: 7, c: 6, d: "2026-12-07", p: 1212 }],
    pl: [{ id: 8, name: "Căști", amt: 4343, cat: "shop", mo: "2026-12", on: 1 }],
  });
  await app.evaluate(() => {
    MD().cats.find((c) => c.id == "groc").lim = 2020;
    render();
  });
  await mn(app).getByRole("button", { name: "Ascunde sumele" }).click();
  // Tot ce poate vedea sau auzi cineva: textul, numele citite, explicațiile de la cursor, valorile din câmpuri.
  const seen = () =>
    app.evaluate(() =>
      [...$("mn").querySelectorAll("*")]
        .flatMap((e) => [e.getAttribute("aria-label"), e.dataset.tip, e.title, e.matches("input") ? e.value : ""])
        .concat($("mn").innerText)
        .filter(Boolean)
        .join("\n"),
    );
  for (const p of ["Luna", "Plăți fixe", "Bonuri de masă", "Contoare", "Planuri", "Categorii"]) {
    await part(app, p);
    for (const g of p == "Luna" ? ["Pe zile", "Adunat"] : [""]) {
      if (g) await mn(app).getByRole("button", { name: g, exact: true }).click();
      const all = await seen();
      expect(all, p).not.toMatch(/\d\s*lei/);
      expect(all, p).not.toMatch(/\d[.\d]{3,},\d|\b[1-9]\.?\d{3}\b(?<!202[67])/);
      expect(all, p).toContain("••••");
    }
  }
  await app.reload();
  await expect(mn(app).getByRole("button", { name: "Arată sumele" })).toBeVisible();
  await part(app, "Luna");
  await mn(app).getByRole("button", { name: "Arată sumele" }).click();
  await expect(mn(app)).toContainText("2.444,50 lei");
});

test("graficul pe zile sau adunat, față de luna trecută", async ({ app }) => {
  await seed(app, {
    b: { "2026-12": 1000 },
    tx: [
      { id: 1, d: "2026-12-05", amt: 80, cat: "groc", note: "Lidl" },
      { id: 2, d: "2026-12-07", amt: 20, cat: "out", note: "Prânz" },
      { id: 3, d: "2026-11-04", amt: 150, cat: "out", note: "Prânz" },
    ],
  });
  await expect(mn(app).getByRole("img", { name: /^Cheltuieli pe zile/ })).toHaveAccessibleName(
    "Cheltuieli pe zile, decembrie 2026; Sâmbătă, 5 decembrie: 80 lei, Lidl; Luni, 7 decembrie: 20 lei, Prânz",
  );
  await expect(mn(app)).toContainText("mai puțin, până în ziua asta−50 lei");
  await mn(app).getByRole("button", { name: "Adunat", exact: true }).click();
  const sum = mn(app).getByRole("img", { name: /^Cheltuieli adunate/ });
  await expect(sum).toHaveAccessibleName(/7 decembrie: 100 lei, în noiembrie 150 lei$/);
  // Alegerea rămâne și data viitoare.
  await app.reload();
  await expect(sum).toBeVisible();
});

test("o lună trecută peste buget și săgețile care schimbă luna", async ({ app }) => {
  await seed(app, {
    b: { "2026-11": 500 },
    tx: [{ id: 1, d: "2026-11-10", amt: 700, cat: "groc", note: "Lidl" }],
  });
  await mn(app).locator("h1").click({ trial: true });
  await app.keyboard.press("ArrowLeft");
  await expect(mn(app).locator("h1")).toContainText("Bani, noiembrie 2026");
  await expect(fig(app, "Ai depășit bugetul cu")).toHaveText("200lei");
  await expect(left(app)).toHaveAccessibleName("Ai depășit bugetul de 500 lei cu 200 lei");
  await expect(mn(app)).toContainText("Luna s-a încheiat.");
  await mn(app).getByLabel("Alege luna").selectOption("2026-12");
  await expect(mn(app).locator("h1")).toContainText("Bani, decembrie 2026");
  // Bugetul de luna trecută, dintr-o apăsare.
  await mn(app).getByRole("button", { name: "Ca în noiembrie: 500 lei" }).click();
  await expect(left(app)).toHaveAccessibleName(/^Mai ai 500 lei din 500 lei/);
});

test("plafonul unei categorii, filtrul, numele folosite des și tabelul descărcat", async ({ app }) => {
  for (const s of ["40", "40", "40"]) await spend(app, s, "Lidl");
  await spend(app, "50", "Cinema");
  // Un nume folosit des se pune singur, cu categoria lui.
  await mn(app).getByRole("button", { name: "Lidl", exact: true }).click();
  const f = mn(app).locator('form[data-form="moAdd"]');
  await expect(f.getByLabel("Pe ce")).toHaveValue("Lidl");
  await expect(f.getByLabel("Suma (lei)")).toBeFocused();
  await part(app, "Categorii");
  const groc = mn(app)
    .locator(".mocf li")
    .filter({ has: app.locator('input[value="Alimente"]') });
  await groc.getByLabel("Plafon pe lună").fill("100");
  await groc.getByLabel("Plafon pe lună").blur();
  const [file] = await Promise.all([
    app.waitForEvent("download"),
    mn(app).getByRole("button", { name: "Descarcă tabelul" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("bani-2026-12.csv");
  expect(require("node:fs").readFileSync(await file.path(), "utf8")).toContain(
    '"2026-12-07","Alimente","Lidl","40","0"',
  );
  await part(app, "Luna");
  const cat = mn(app)
    .locator("aside")
    .getByRole("button", { name: /Alimente/ });
  await expect(cat).toContainText("peste plafonul de 100 lei cu 20 lei");
  await cat.click();
  await expect(cat).toHaveAttribute("aria-pressed", "true");
  await expect(mn(app).locator("#mol")).toContainText("Lidl");
  await expect(mn(app).locator("#mol")).not.toContainText("Cinema");
  await mn(app).getByRole("button", { name: "Arată toate" }).click();
  await expect(mn(app).locator("#mol")).toContainText("Cinema");
  await expect(toast(app)).toBeVisible();
});

test("cu sumele ascunse, panourile nu arată suma, iar salvarea o lasă neschimbată", async ({ app }) => {
  await seed(app, {
    b: { "2026-12": 8222 },
    tx: [{ id: 1, d: "2026-12-05", amt: 2444.5, cat: "stearsa", note: "Lidl" }],
    rec: [{ id: 4, name: "Chirie", amt: 1777, cat: "bills", from: "2026-12", to: null, off: [], paid: [], day: 9 }],
  });
  await mn(app).getByRole("button", { name: "Ascunde sumele" }).click();
  await mn(app).getByRole("button", { name: "Schimbă bugetul" }).click();
  await expect(mn(app).getByLabel("Bugetul lunii (lei)")).toHaveValue("");
  await mn(app).getByRole("button", { name: "Pune bugetul" }).click();
  await expect(mn(app).getByRole("button", { name: "Schimbă bugetul" })).toBeFocused();
  await mn(app).locator("#mol").getByRole("button", { name: /Lidl/ }).click();
  await expect(sheet(app).getByLabel("Suma (lei)")).toHaveValue("");
  await sheet(app).getByLabel("Pe ce").fill("Mega");
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await part(app, "Plăți fixe");
  await mn(app)
    .getByRole("button", { name: /^Chirie/ })
    .click();
  await expect(sheet(app).getByLabel("Suma (lei)")).toHaveValue("");
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  // Categoria ștearsă între timp rămâne și ea cum era.
  expect(await app.evaluate(() => [MD().b["2026-12"], MD().tx[0], MD().rec[0].amt])).toEqual([
    8222,
    { id: 1, d: "2026-12-05", amt: 2444.5, cat: "stearsa", note: "Mega" },
    1777,
  ]);
});

test("ce apare sau dispare pe pagină nu ia focusul și nici textul scris", async ({ app }) => {
  await part(app, "Bonuri de masă");
  const f = mn(app).locator('form[data-form="moBon"]');
  await f.getByLabel("Unde").fill("Mega");
  // Ca după o sincronizare: apar cifrele, dispare explicația de la început.
  await seed(app, { mv: { cr: { "2026-12": 400 }, tx: [], tr: {} } });
  await expect(f.getByLabel("Unde")).toBeFocused();
  await expect(f.getByLabel("Unde")).toHaveValue("Mega");
  await part(app, "Luna");
  await seed(app, {
    tx: [{ id: 1, d: "2026-12-05", amt: 80, cat: "groc", note: "Lidl" }],
    rec: [{ id: 4, name: "Chirie", amt: 850, cat: "bills", from: "2026-12", to: null, off: [], paid: [], day: 9 }],
  });
  const row = mn(app).locator("#mol").getByRole("button", { name: /Lidl/ });
  await row.focus();
  await seed(app, {
    tx: [
      { id: 1, d: "2026-12-05", amt: 80, cat: "groc", note: "Lidl" },
      { id: 2, d: "2026-12-07", amt: 20, cat: "out", note: "Prânz" },
    ],
  });
  await expect(row).toBeFocused();
  await mn(app).getByRole("button", { name: "Am plătit" }).press("Enter");
  await expect(mn(app).locator(".subs [aria-current]")).toBeFocused();
});

test("firul plăților arată ziua de azi și după ultima plată; o dată greșită nu strică pagina", async ({ app }) => {
  await seed(app, {
    tx: [{ id: 1, d: "2026-12-99", amt: 80, cat: "groc", note: "Lidl" }],
    rec: [{ id: 4, name: "Chirie", amt: 850, cat: "bills", from: "2026-12", to: null, off: [], paid: [], day: 5 }],
  });
  await expect(mn(app).getByRole("heading", { name: "Cheltuieli pe zile" })).toBeVisible();
  await part(app, "Plăți fixe");
  await expect(mn(app).locator(".mofl > li")).toHaveText([/^5Chirie/, /^7azi$/]);
});

test("planurile spun diferența și când bugetul era deja depășit", async ({ app }) => {
  await seed(app, {
    b: { "2026-12": 100 },
    tx: [{ id: 1, d: "2026-12-05", amt: 150, cat: "groc", note: "Lidl" }],
    pl: [{ id: 8, name: "Căști", amt: 300, cat: "shop", mo: "2026-12", on: 1 }],
  });
  await part(app, "Planuri");
  await expect(fig(app, "Cu planurile bifate depășești bugetul cu")).toHaveText("350lei");
  await expect(mn(app)).toContainText("în loc de 50 lei");
  await mn(app).getByRole("checkbox", { name: "Pune la socoteală: Căști" }).uncheck();
  await expect(fig(app, "Ai depășit bugetul cu")).toHaveText("50lei");
});
