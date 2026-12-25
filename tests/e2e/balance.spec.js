// Echilibrul săptămânii: observațiile, ascunderea lor, ajutorul, pragurile și blocurile de studiu.
const { test, expect, go, view, toast } = require("./app.js");

test.use({ now: "2026-11-25T10:00:00+02:00" });
const REST = "Între joi seara (22:30) și vineri (8:00) rămân doar 9,5 ore.";
const box = (page) =>
  page.locator("#tt aside section").filter({ has: page.getByRole("heading", { name: "Echilibru" }) });

test.beforeEach(async ({ app }) => {
  await go(app, "Orar");
  await view(app, "Săptămână");
  // Tură joi până la 22:30 și ceva vineri la 8:00 → 9,5 ore de odihnă.
  await app.evaluate(() => {
    S.one.push({ id: 101, wk: wkey(wk), name: "Muncă", kind: "work", days: [3], s: 15.5, e: 22.5, hue: null });
    S.one.push({ id: 102, wk: wkey(wk), name: "Fizioterapie", kind: "personal", days: [4], s: 8, e: 9, hue: null });
    save();
    render();
  });
});

test("o observație ascunsă lipsește doar săptămâna aceasta", async ({ app }) => {
  await expect(box(app)).toContainText(REST);
  await box(app).locator("li", { hasText: REST }).getByRole("button", { name: "Ascunde săptămâna asta" }).click();
  await expect(box(app)).not.toContainText(REST);
  await app.reload();
  await expect(box(app)).toBeVisible();
  await expect(box(app)).not.toContainText(REST);
  expect(await app.evaluate(() => S.cfg.bal.dis)).toEqual({ "2026-11-23": ["odihna-scurta@3"] });
});

test("ajutorul e mereu acolo și se deschide doar la apăsare", async ({ app }) => {
  const help = box(app).locator("details");
  await expect(help).not.toHaveAttribute("open", "");
  await help.getByText("Ajutor").click();
  await expect(help.getByRole("link", { name: "0800 801 200" })).toHaveAttribute("href", "tel:0800801200");
  await expect(help.getByRole("link", { name: "112" })).toBeVisible();
  // Rămâne deschis la redesenare și e la fel într-o săptămână fără observații.
  await app.evaluate(() => render());
  await expect(help).toHaveAttribute("open", "");
  await app.getByLabel("Alege săptămâna").selectOption({ label: "28 dec – 3 ian, vacanță de Crăciun" });
  await expect(box(app).getByText("Ajutor")).toBeVisible();
});

test("pragurile se schimbă din Setări, iar verificarea se poate opri", async ({ app }) => {
  await go(app, "Setări");
  const se = app.locator("#se-bal");
  await se.getByText("Ce înseamnă „prea”").click();
  await se.getByLabel("Odihnă între două zile, cel puțin (ore)").fill("9");
  await se.getByLabel("Odihnă între două zile, cel puțin (ore)").blur();
  await go(app, "Orar");
  await expect(box(app)).not.toContainText(REST);
  await go(app, "Setări");
  await se.getByRole("button", { name: "Înapoi la valorile de început" }).click();
  await go(app, "Orar");
  await expect(box(app)).toContainText(REST);
  await go(app, "Setări");
  await se.getByLabel(/^Spune-mi când o zi e prea plină/).uncheck();
  // Ajutorul rămâne și în Setări, chiar cu verificarea oprită.
  await expect(se.getByText("Ajutor")).toBeVisible();
  await go(app, "Orar");
  await expect(box(app)).toHaveCount(0);
});

test("un bloc de studiu propus pentru un termen se pune în orar", async ({ app }) => {
  await app.evaluate(() => {
    TD().push({ id: 103, n: "Proiect", d: "2026-11-27" });
    save();
    render();
  });
  const study = app.locator("#tt aside section").filter({ has: app.getByRole("heading", { name: "Timp de studiu" }) });
  await study.getByRole("button", { name: "Pune în orar" }).first().click();
  await expect(toast(app)).toContainText("Pus în orar: mi, 25 noi");
  await expect(app.locator("#tt").getByRole("button", { name: /^Studiu: Proiect, studiu, miercuri/ })).toBeVisible();
});
