// Munca: turele puse din calendar cu tura ținută în mână, suprapunerile, cifrele și lista lunii, lipirea dintr-un text.
const { test, expect, go, sheet, toast, undo } = require("./app.js");

const wo = (page) => page.locator("#wo");
const day = (page, name) => wo(page).getByRole("button", { name: new RegExp("^[^,]+, " + name + "( |,|\\.|$)") });
const tpl = (page, name) => wo(page).getByRole("button", { name, exact: true });
// Cifra unui card din capul paginii, după numele lui.
const fig = (page, name) => wo(page).locator(".kpi").filter({ hasText: name }).locator(".vn");
const add = (page, list) =>
  page.evaluate((l) => {
    l.forEach((q) => woAdd(...q));
    save();
    render();
  }, list);

test.beforeEach(async ({ app }) => {
  await go(app, "Muncă");
});

test("alegi o tură, apeși pe zile și vezi orele plătite", async ({ app }) => {
  await expect(wo(app).locator(".sub")).toHaveText("Nicio tură în luna asta");
  await expect(wo(app).getByRole("heading", { name: "Cum pui ture" })).toBeVisible();
  const pen = tpl(app, "13–22");
  await pen.click();
  await expect(pen).toHaveAttribute("aria-pressed", "true");
  await expect(wo(app)).toContainText("Ții în mână tura 13:00–22:00.");
  await day(app, "10 decembrie").click();
  await day(app, "12 decembrie").click();
  // 2 × 9 h, cu o oră de pauză neplătită la fiecare.
  await expect(wo(app).locator(".sub")).toHaveText("2 ture, 18 h cu tot cu pauze");
  await expect(fig(app, "Ore plătite")).toHaveText("16h");
  await day(app, "12 decembrie").click();
  await expect(toast(app)).toContainText("Tură scoasă: sâ, 12 dec, 13:00–22:00");
  await expect(fig(app, "Ore plătite")).toHaveText("8h");
  await undo(app);
  await expect(fig(app, "Ore plătite")).toHaveText("16h");
  await wo(app).getByRole("button", { name: "Las-o jos" }).click();
  await expect(pen).toHaveAttribute("aria-pressed", "false");
  // Fără tură aleasă, o zi își arată detaliile.
  await day(app, "10 decembrie").click();
  await expect(sheet(app).getByRole("heading").first()).toHaveText("Joi, 10 decembrie");
  await expect(sheet(app)).toContainText("Tehnici avansate de programare curs");
  await sheet(app).getByRole("button", { name: "Scoate tura" }).click();
  await expect(fig(app, "Ore plătite")).toHaveText("8h");
  await sheet(app).getByRole("button", { name: "8:00–14:30" }).click();
  await expect(sheet(app)).toContainText("6 h 30 min, 6 h plătite");
  // Tura pusă nu mai apare printre cele de ales pentru aceeași zi.
  await expect(sheet(app).getByRole("button", { name: "8:00–14:30" })).toHaveCount(0);
});

test("o tură peste laborator e anunțată înainte, în zi și la suprapuneri", async ({ app }) => {
  await tpl(app, "13–22").click();
  const lab = "se suprapune cu laboratorul de Arhitectura calculatoarelor";
  await expect(day(app, "8 decembrie")).toHaveAttribute("aria-label", new RegExp("tura 13:00–22:00, care " + lab));
  await day(app, "8 decembrie").click();
  await expect(wo(app).getByRole("heading", { name: "O suprapunere" })).toBeVisible();
  await expect(day(app, "8 decembrie")).toHaveAttribute("aria-label", new RegExp("tură 13:00–22:00, " + lab));
  await expect(day(app, "8 decembrie").locator(".wox")).toContainText("AC");
  await wo(app).getByRole("button", { name: "Voi lipsi" }).click();
  await expect(wo(app).getByRole("heading", { name: "O suprapunere" })).toHaveCount(0);
  await expect(day(app, "8 decembrie").locator(".wox")).toHaveCount(0);
});

test("din tastatură: săgețile mută ziua, Enter pune tura, Escape o lasă jos", async ({ app }) => {
  await tpl(app, "9–18").click();
  // Tab ajunge o singură dată în calendar, la ziua de azi.
  await expect(wo(app).locator('.wod[tabindex="0"]')).toHaveCount(1);
  await day(app, "7 decembrie").focus();
  await app.keyboard.press("ArrowDown");
  await app.keyboard.press("ArrowRight");
  await expect(day(app, "15 decembrie")).toBeFocused();
  await expect(wo(app).locator("h1")).toContainText("Ture, decembrie 2026");
  await app.keyboard.press("Enter");
  await expect(wo(app).locator(".sub")).toHaveText("1 tură, 9 h cu tot cu pauze");
  await expect(day(app, "15 decembrie")).toBeFocused();
  await app.keyboard.press("PageDown");
  await expect(day(app, "15 ianuarie")).toBeFocused();
  await expect(wo(app).locator("h1")).toContainText("Ture, ianuarie 2027");
  await app.keyboard.press("Escape");
  await expect(tpl(app, "9–18")).toHaveAttribute("aria-pressed", "false");
  // În afara calendarului, săgețile schimbă luna.
  await day(app, "15 ianuarie").blur();
  await app.keyboard.press("ArrowLeft");
  await expect(wo(app).locator("h1")).toContainText("Ture, decembrie 2026");
});

test("turele făcute și cele care urmează: cifrele, săptămânile și lista", async ({ app }) => {
  await add(app, [
    ["2026-11-12", 13, 22],
    ["2026-12-01", 15.5, 22],
    ["2026-12-10", 13, 22],
    ["2026-12-19", 9, 15.5],
  ]);
  await expect(fig(app, "Ture")).toHaveText("1din 3");
  await expect(wo(app).locator(".kpi").filter({ hasText: "Ore plătite" })).toContainText(
    "6 h făcute, în noiembrie au fost 8 h",
  );
  await expect(fig(app, "Următoarea tură")).toHaveText("13:00joi");
  await expect(wo(app).getByRole("img", { name: /^Ore de muncă pe săptămână/ })).toHaveAccessibleName(
    /7 dec – 13 dec: 9 h în 1 tură, 8 h plătite/,
  );
  await expect(wo(app).getByRole("button", { name: /^Jo, 10 dec/ })).toContainText("8 h plătite");
  await expect(wo(app).getByText("Făcute până acum: 1 tură, 6,5 h, din care 6 h plătite")).toBeVisible();
  // Un rând din listă deschide ziua, chiar și cu o tură în mână.
  await tpl(app, "9–18").click();
  await wo(app)
    .getByRole("button", { name: /^Sâ, 19 dec/ })
    .click();
  await expect(sheet(app).getByRole("heading").first()).toHaveText("Sâmbătă, 19 decembrie");
  await expect(wo(app).locator(".sub")).toHaveText("3 ture, 22 h cu tot cu pauze");
});

test("turele lipite dintr-un text se verifică înainte să intre în program", async ({ app }) => {
  await wo(app).getByRole("button", { name: "Lipește ture dintr-un text" }).click();
  await sheet(app).getByRole("button", { name: "Arată turele găsite" }).click();
  await expect(sheet(app)).toContainText("Nu am găsit nicio tură");
  await sheet(app)
    .getByLabel("Turele")
    .fill("08.12 13:00-22:00\nsâmbătă 12 dec 9-18\nceva de neînțeles\n2027-01-02 9:00 – 15:30");
  await sheet(app).getByRole("button", { name: "Arată turele găsite" }).click();
  await expect(sheet(app).getByRole("heading")).toHaveText("3 ture găsite");
  await expect(sheet(app)).toContainText("se suprapune cu laborator AC");
  await expect(sheet(app)).toContainText("Rânduri neînțelese: ceva de neînțeles.");
  await expect(sheet(app)).toContainText("În total 24,5 h, din care 22 h plătite.");
  await sheet(app).getByRole("checkbox").nth(0).uncheck();
  await expect(sheet(app)).toContainText("În total 15,5 h, din care 14 h plătite.");
  await sheet(app).getByRole("button", { name: "Pune 2 ture în program" }).click();
  await expect(wo(app).locator(".sub")).toHaveText("1 tură, 9 h cu tot cu pauze");
  await wo(app).getByRole("button", { name: "Luna următoare" }).click();
  await expect(wo(app).locator(".sub")).toHaveText("1 tură, 6,5 h cu tot cu pauze");
  await expect(day(app, "2 ianuarie")).toHaveAttribute("aria-label", /A doua zi de Anul Nou, tură 9:00–15:30/);
});

test("plata pe oră și o tură nouă se pun din Setări", async ({ app }) => {
  await wo(app).getByRole("button", { name: "Ture obișnuite, pauze și plată" }).click();
  const se = app.locator("#se-munca");
  await se.getByLabel("De la", { exact: true }).fill("10:00");
  await se.getByLabel("Până la").fill("14:00");
  await se.getByLabel("Nume, dacă vrei").fill("scurtă");
  await se.getByRole("button", { name: "Adaugă tura" }).click();
  await go(app, "Muncă");
  await tpl(app, "scurtă 10–14").click();
  await day(app, "12 decembrie").click();
  await expect(wo(app).locator(".sub")).toHaveText("1 tură, 4 h");
  // Fără plată pe oră, cardul te duce la locul unde o pui.
  await wo(app)
    .getByRole("button", { name: /Pune plata pe oră/ })
    .click();
  await se.getByLabel(/^Plata pe oră/).fill("25,5");
  await se.getByLabel(/^Plata pe oră/).blur();
  await go(app, "Muncă");
  await expect(fig(app, "Plata lunii")).toHaveText("102lei");
  await app.reload();
  await expect(fig(app, "Plata lunii")).toHaveText("102lei");
  // Sumele ascunse din Bani rămân ascunse și aici.
  await app.evaluate(() => DO.moHide());
  await expect(wo(app)).not.toContainText("102");
});

test("rândurile lipite de două ori sau de după sfârșitul calendarului nu se numără", async ({ app }) => {
  await wo(app).getByRole("button", { name: "Lipește ture dintr-un text" }).click();
  await sheet(app).getByLabel("Turele").fill("12.12 9-18\n12.12.2026 9:00-18:00\n15.11.2027 9-18");
  await sheet(app).getByRole("button", { name: "Arată turele găsite" }).click();
  await expect(sheet(app).getByRole("heading")).toHaveText("1 tură găsită");
  await expect(sheet(app)).toContainText("După sfârșitul calendarului: 15 noiembrie 2027.");
  await sheet(app).getByRole("button", { name: "Pune 1 tură în program" }).click();
  await expect(toast(app)).toContainText("1 tură pusă în program");
});

test("în fișa zilei focusul nu se pierde, iar zilele lunii vecine nu sunt estompate", async ({ app }) => {
  await day(app, "12 decembrie").click();
  await sheet(app).getByRole("button", { name: "9:00–18:00" }).press("Enter");
  await expect(sheet(app).getByRole("heading").first()).toBeFocused();
  await sheet(app).getByRole("button", { name: "Scoate tura" }).press("Enter");
  await expect(sheet(app).getByRole("heading").first()).toBeFocused();
  // Numele sărbătorii din luna vecină: text stins prin culoare (contrast 4,5:1), nu prin transparență.
  expect(
    await wo(app)
      .locator(".wod.out .woh")
      .first()
      .evaluate((e) => getComputedStyle(e).opacity),
  ).toBe("1");
});
