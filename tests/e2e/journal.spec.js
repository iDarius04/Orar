// Jurnal: prioritățile, măsurile zilei, starea, obiceiurile, obiectivele, notițele și zilele trecute.
const { test, expect, go, part, toast, undo } = require("./app.js");

const jr = (page) => page.locator("#jr");

test.beforeEach(async ({ app }) => {
  await go(app, "Jurnal");
});

test("ziua se completează direct în pagină și rămâne după reîncărcare", async ({ app }) => {
  await jr(app).getByLabel("Prioritatea 1", { exact: true }).fill("Tema <4>");
  await jr(app).getByLabel("Prioritatea 2", { exact: true }).fill("Mail");
  await jr(app).getByLabel("Prioritatea 2", { exact: true }).blur();
  await jr(app).getByRole("checkbox", { name: "Gata: prioritatea 1" }).check();
  // Prima apăsare pe + la somn pornește de la ținta ta.
  await jr(app).getByRole("button", { name: "Somn (ore): mai mult" }).click();
  await expect(jr(app).getByLabel("Somn (ore)", { exact: true })).toHaveValue("8");
  await jr(app).getByRole("button", { name: "Somn (ore): mai puțin" }).click();
  await expect(jr(app).getByLabel("Somn (ore)", { exact: true })).toHaveValue("7,5");
  await jr(app).getByLabel("Citit (pagini)", { exact: true }).fill("25");
  await jr(app).getByLabel("Citit (pagini)", { exact: true }).blur();
  await jr(app).getByRole("group", { name: "Starea" }).getByRole("button", { name: "Bine" }).click();
  await jr(app).getByLabel("Rândul zilei").fill("Zi lungă.");
  await jr(app).getByLabel("Rândul zilei").blur();
  await app.reload();
  await expect(jr(app).getByLabel("Prioritatea 1", { exact: true })).toHaveValue("Tema <4>");
  await expect(jr(app).getByRole("checkbox", { name: "Gata: prioritatea 1" })).toBeChecked();
  await expect(jr(app).getByLabel("Somn (ore)", { exact: true })).toHaveValue("7,5");
  await expect(jr(app).getByRole("group", { name: "Starea" }).locator("[aria-pressed=true]")).toHaveText("Bine");
  // A doua apăsare pe aceeași stare o șterge.
  await jr(app).getByRole("group", { name: "Starea" }).getByRole("button", { name: "Bine" }).click();
  await expect(jr(app).getByRole("group", { name: "Starea" }).locator("[aria-pressed=true]")).toHaveCount(0);
  // Prioritățile apar pe Azi, unde se pot bifa.
  await go(app, "Azi");
  const mail = app.locator("#az .w-prio li", { hasText: "Mail" });
  await mail.getByRole("checkbox", { name: "Gata: prioritatea 2" }).check();
  // A doua zi, ce n-ai terminat se poate aduce; ziua de ieri e în listă.
  await app.clock.setSystemTime(new Date("2026-12-08T08:00:00+02:00"));
  await app.evaluate(() => tick());
  await go(app, "Jurnal");
  await expect(jr(app)).toContainText("Zi lungă.");
  await expect(jr(app)).toContainText("7,5 ore de somn, 25 de pagini, 2 din 2 priorități");
  await jr(app)
    .getByRole("button", { name: /Luni, 7 decembrie/ })
    .click();
  await expect(jr(app).locator("h1")).toContainText("Jurnal, ieri");
});

test("ultimele 14 zile: zilele nenotate sunt goluri; ce nu e număr nu șterge nimic", async ({ app }) => {
  expect(await app.evaluate(() => S.zi)).toBeUndefined();
  await app.evaluate(() => {
    ziSet("2026-12-06", "sl", 6);
    ziSet("2026-12-06", "en", 4);
    ziSet("2026-12-04", "sl", 7);
    ziSet("2026-12-06", "t0", { x: "Sunat la dentist", ok: 0 });
    ziSet("2026-12-06", "t1", { x: "Mail", ok: 0 });
    ziSet("2026-12-07", "t0", { x: "Mail", ok: 0 });
    ND().water["2026-12-05"] = 4;
    render();
  });
  const card = jr(app).locator(".jrc-sl"),
    h = jr(app).getByLabel("Somn (ore)", { exact: true });
  await expect(card).toContainText("în medie 6,5, în 2 zile");
  await expect(card.locator(".vb-c")).toHaveCount(14);
  await expect(card.locator(".vb-c > i")).toHaveCount(2);
  await expect(card.getByRole("img", { name: /5 dec: nenotat; Du, 6 dec: 6 ore; Azi: nenotat/ })).toBeVisible();
  await expect(jr(app).locator(".jrc-wt .vb-c > i")).toHaveCount(1);
  await expect(jr(app).getByRole("img", { name: /Du, 6 dec, energie: bună; Azi, nenotat/ })).toBeVisible();
  await h.fill("7:30");
  await h.blur();
  await expect(h).toHaveValue("7,5");
  await h.fill("mult");
  await h.blur();
  await expect(h).toHaveValue("7,5");
  // Ce ai scris deja azi nu se aduce încă o dată.
  await jr(app).getByRole("button", { name: "Adu de ieri: Sunat la dentist" }).click();
  await expect(jr(app).getByLabel("Prioritatea 2", { exact: true })).toHaveValue("Sunat la dentist");
  await expect(jr(app).getByLabel("Prioritatea 3", { exact: true })).toHaveValue("");
  await expect(jr(app)).toContainText("6 ore de somn, energie: bună, 0 din 2 priorități");
});

test("o notiță prea lungă pentru o temă nu se pierde", async ({ app }) => {
  await app.evaluate(() => {
    ZD().note.push({ id: 5, x: "a".repeat(180), d: "2026-12-07" });
    render();
  });
  await jr(app).getByRole("button", { name: "Mută la De făcut" }).click();
  await expect(toast(app)).toContainText("Notița întreagă rămâne aici");
  expect(await app.evaluate(() => [S.zi.note.length, S.todo[0].n.length])).toEqual([1, 120]);
});

test("obiceiuri, obiective și notițe", async ({ app }) => {
  await jr(app).getByLabel("Obicei nou").fill("10 minute de mers");
  await jr(app).getByLabel("Obicei nou").press("Enter");
  const hab = jr(app).locator(".jrh");
  await hab.getByRole("checkbox").check();
  await expect(hab.locator(".jrh-d")).toHaveAttribute("aria-label", "Făcut în 1 din ultimele 14 zile");
  await hab.getByRole("button", { name: "Șterge obiceiul 10 minute de mers" }).click();
  await expect(hab).toHaveCount(0);
  await undo(app);
  await expect(hab.getByRole("checkbox")).toBeChecked();

  await jr(app).getByLabel("Obiectiv nou").fill("Semimaraton");
  await jr(app).getByLabel("Obiectiv nou").press("Enter");
  await jr(app).getByRole("textbox", { name: "Pasul următor pentru Semimaraton" }).fill("Alerg 5 km");
  await jr(app).getByRole("textbox", { name: "Pasul următor pentru Semimaraton" }).blur();
  await jr(app).getByRole("checkbox", { name: "Pasul următor pentru Semimaraton e făcut" }).check();

  await jr(app).getByLabel("Notiță nouă").fill("cumpără flori");
  await jr(app).getByLabel("Notiță nouă").press("Enter");
  await jr(app).getByRole("button", { name: "Mută la De făcut" }).click();
  await expect(toast(app)).toContainText("Mutat la De făcut");
  await go(app, "Facultate");
  await part(app, "Teme");
  await expect(app.locator("#fa")).toContainText("cumpără flori");
  await go(app, "Jurnal");
  await expect(jr(app).getByRole("textbox", { name: "Pasul următor pentru Semimaraton" })).toHaveValue("Alerg 5 km");
});
