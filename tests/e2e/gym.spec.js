// Sala: un antrenament din program (seturi, pauza, reluat după reîncărcare, salvat), cifrele paginii, zilele puse în orar.
const { test, expect, go, view, sheet, toast } = require("./app.js");

const gy = (page) => page.locator("#gy");
// Cardul exercițiului deschis și un rând din lista antrenamentului.
const ex = (page, name) =>
  gy(page)
    .locator("section")
    .filter({ has: page.getByRole("heading", { name }) });
const row = (page, name) => gy(page).locator(".gyln").getByRole("button", { name });
// Începe o zi de program sau un antrenament liber, trecând de regulile de siguranță.
const begin = async (page, prog, day) => {
  if (!prog) await gy(page).getByRole("button", { name: "Antrenament liber" }).click();
  else {
    await gy(page).getByText(prog).click();
    await gy(page)
      .getByRole("button", { name: "Începe " + day })
      .click();
  }
  await expect(sheet(page)).toContainText("Tehnica înaintea greutății");
  await sheet(page).getByRole("button", { name: "Am înțeles, începe" }).click();
};
const UL = "Upper/Lower, de 4 ori pe săptămână";

test.beforeEach(async ({ app }) => {
  await go(app, "Sală");
});

test("antrenament din program: seturi notate, reluat după reîncărcare și salvat", async ({ app }) => {
  await begin(app, UL, "Upper 1");
  await expect(gy(app).locator("h1")).toHaveText("Upper 1");
  // Butonul de adăugare lasă locul cronometrului.
  await expect(app.locator("#fab")).toBeHidden();
  const bench = ex(app, "Împins la orizontală cu haltera");
  for (let i = 0; i < 4; i++) await bench.getByRole("button", { name: "Kilograme: mai mult" }).click();
  await expect(bench.getByLabel("Kilograme", { exact: true })).toHaveValue("10");
  await bench.getByRole("button", { name: /^Gata setul 1/ }).click();
  await expect(bench.locator(".ok")).toHaveCount(1);
  await expect(bench.locator(".ok")).toContainText("5 × 10 kg");
  await expect(gy(app).getByRole("timer")).toContainText("Pauză");
  await expect(gy(app).getByRole("timer")).toContainText("apoi setul 2");
  await bench.getByRole("button", { name: "Repetă ultimul set" }).click();
  await expect(bench.locator(".ok")).toHaveCount(2);
  // Un set greșit se corectează.
  await bench.getByRole("button", { name: "5 × 10 kg" }).nth(1).click();
  await sheet(app).getByRole("button", { name: "Repetări: mai mult" }).click();
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await expect(bench.locator(".ok").nth(1)).toContainText("6 × 10 kg");
  // Ce ai scris pentru setul următor, fără să-l bifezi.
  await bench.getByLabel("Kilograme", { exact: true }).fill("12,5");
  await bench.getByLabel("Kilograme", { exact: true }).blur();
  // Aplicația închisă: antrenamentul continuă, cu pauza și valorile de dinainte.
  await app.reload();
  await expect(gy(app).locator("h1")).toHaveText("Upper 1");
  await expect(bench.locator(".ok")).toHaveCount(2);
  await expect(bench.getByLabel("Kilograme", { exact: true })).toHaveValue("12,5");
  await expect(gy(app).getByRole("timer")).toContainText(/[12]:\d\d/);
  await gy(app).getByRole("button", { name: "Termină antrenamentul" }).click();
  await expect(sheet(app)).toContainText("Antrenament salvat");
  await expect(sheet(app)).toContainText("2 seturi");
  await sheet(app).getByRole("button", { name: "Gata" }).click();
  await expect(gy(app).locator('.lane [data-do="gySes"]')).toContainText("Azi, 2 seturi");
  await gy(app).locator('[data-do="gyProg"]').first().click();
  await expect(sheet(app)).toContainText("Cel mai bun set: 6 × 10 kg.");
});

test("exercițiul următor, încălzirea, pauza sărită și terminatul din greșeală", async ({ app }) => {
  await begin(app, UL, "Upper 1");
  const bench = ex(app, "Împins la orizontală cu haltera"),
    timer = gy(app).getByRole("timer");
  // Încălzirea nu se numără la seturile de lucru.
  await bench.getByRole("button", { name: "Încălzire", exact: true }).click();
  await bench.getByRole("button", { name: /^Gata încălzirea/ }).click();
  await expect(bench.locator(".ok")).toContainText("încălzire");
  await expect(gy(app).locator(".sub")).toContainText("mai ai 19 seturi");
  await timer.getByRole("button", { name: "Sari peste pauză" }).click();
  await expect(timer).toBeHidden();
  // O apăsare dublă nu notează două seturi, deci între ele trece puțin timp.
  for (let i = 1; i < 4; i++) {
    await app.waitForTimeout(320);
    await bench.getByRole("button", { name: `Gata setul ${i}` }).dblclick();
    await expect(bench.locator(".ok")).toHaveCount(i + 1);
  }
  await bench.getByRole("button", { name: "Repetă ultimul set" }).click();
  await expect(timer).toContainText("apoi Ramat cu haltera");
  await bench.getByRole("button", { name: "Următorul: Ramat cu haltera" }).click();
  await expect(ex(app, "Ramat cu haltera").getByRole("button", { name: /^Gata setul 1/ })).toBeVisible();
  await expect(row(app, "Împins la orizontală cu haltera")).toContainText("4 din 4");
  // Orice exercițiu se deschide din listă, nu doar cel care urmează.
  await row(app, "Flexii ciocan").click();
  await ex(app, "Flexii ciocan").getByRole("button", { name: "Încă o serie" }).click();
  await expect(row(app, "Flexii ciocan")).toContainText("0 din 3");
  await gy(app).getByRole("button", { name: "Termină antrenamentul" }).click();
  await sheet(app).getByRole("button", { name: "Nu terminasem, continuă" }).click();
  await expect(gy(app).locator("h1")).toHaveText("Upper 1");
  await expect(row(app, "Flexii ciocan")).toContainText("0 din 3");
  expect(await app.evaluate(() => S.gym.ses.length)).toBe(1);
});

test("propunerea vine din istoric, cu motivul ei, și cifrele paginii se văd", async ({ app }) => {
  await app.evaluate(() => {
    const set = (id, d, kg) => ({ id, d, pl: 3, s: 18, e: 19, ex: [{ id: id + 1, e: 1, st: Array(4).fill([8, kg]) }] });
    GD().ses.push(set(100, "2026-11-30", 50), set(200, "2026-12-07", 52.5));
    GD().sch.push({ id: 300, dow: 0, s: 18, dur: 60, pl: 3 }, { id: 301, dow: 3, s: 18, dur: 60, pl: 4 });
    save();
    render();
  });
  const kpi = (l) => gy(app).locator(".kpi", { has: app.locator(".kl", { hasText: new RegExp(`^${l}$`) }) });
  await expect(kpi("Antrenamente")).toContainText("1 din 2");
  await expect(kpi("Seturi")).toContainText("săptămâna asta, 4 în cea trecută");
  await expect(kpi("Ultimul antrenament")).toContainText("Upper 1, 4 seturi, 1 h");
  await expect(kpi("Record recent")).toContainText("Împins la orizontală cu haltera, azi");
  // Azi ai fost deja, deci urmează ziua de joi.
  await expect(gy(app).getByRole("button", { name: "Începe Lower 1", exact: true }).first()).toHaveClass(/pri/);
  await expect(gy(app).locator(".gynx")).toContainText("Joi, 18:00, 60 min");
  await gy(app).getByRole("button", { name: "Alt antrenament" }).click();
  await sheet(app).getByRole("button", { name: "Am înțeles, începe" }).click();
  await expect(sheet(app).getByRole("button", { name: /^Lower 1/ })).toContainText("la rând");
  await sheet(app)
    .getByRole("button", { name: /^Upper 1/ })
    .click();
  const bench = ex(app, "Împins la orizontală cu haltera");
  await expect(bench).toContainText("Data trecută52,5 kg: 8, 8, 8, 8");
  await expect(bench).toContainText("Ai atins maximul la toate seturile: +2,5 kg.");
  await expect(bench.getByLabel("Kilograme", { exact: true })).toHaveValue("52,5");
  await bench.getByRole("button", { name: "Pune propunerea în seturile rămase" }).click();
  await expect(bench.getByLabel("Kilograme", { exact: true })).toHaveValue("55");
  await expect(bench.getByLabel("Repetări", { exact: true })).toHaveValue("5");
});

test("recordul arată setul care l-a făcut, iar o zi anulată în orar nu se mai anunță", async ({ app }) => {
  await app.evaluate(() => {
    const ses = (id, d, st) => ({ id, d, s: 18, e: 19, ex: [{ id: id + 1, e: 1, st }] });
    // Record la repetări cu 40 kg; cel mai bun set al zilei e altul, la fel ca data trecută.
    GD().ses.push(ses(100, "2026-11-30", [[8, 60], [8, 40]]), ses(200, "2026-12-06", [[8, 60], [10, 40]])); // prettier-ignore
    GD().sch.push({ id: 300, dow: 0, s: 18, dur: 60, pl: 3 });
    save();
    render();
  });
  await expect(gy(app).locator(".kpi", { hasText: "Record recent" })).toContainText("10 × 40");
  await expect(gy(app).locator(".sub")).toHaveText("Azi la 18:00: Upper 1");
  await expect(gy(app).locator(".gynx")).toContainText("Azi, 18:00, 60 min");
  await app.evaluate(() => {
    const x = items(dayIndex("2026-12-07") / 7 | 0).find((q) => q.gy == 300); // prettier-ignore
    S.dx[x.od + "|" + x.key] = { del: 1 };
    render();
  });
  await expect(gy(app).locator(".sub")).toHaveText("Nimic planificat azi");
  await expect(gy(app).locator(".gynx")).not.toContainText("Azi, 18:00");
  // Seara, după ora ei, urmează săptămâna viitoare.
  await app.evaluate(() => ((S.dx = {}), render()));
  await app.clock.setSystemTime(new Date("2026-12-07T21:00:00+02:00"));
  await app.evaluate(() => render());
  await expect(gy(app).locator(".gynx")).not.toContainText("Azi, 18:00");
});

test("o apăsare dublă pe „Repetă ultimul set” notează unul singur", async ({ app }) => {
  await begin(app, UL, "Upper 1");
  const bench = ex(app, "Împins la orizontală cu haltera");
  await bench.getByRole("button", { name: /^Gata setul 1/ }).click();
  await bench.getByRole("button", { name: "Repetă ultimul set" }).dblclick();
  await expect(bench.locator(".ok")).toHaveCount(2);
});

test("un antrenament gol nu se salvează; un program propriu se poate schimba", async ({ app }) => {
  await begin(app);
  await gy(app).getByRole("button", { name: "Termină antrenamentul" }).click();
  await expect(toast(app)).toContainText("Antrenamentul era gol");
  await gy(app).getByRole("button", { name: "Program nou" }).click();
  await sheet(app).getByLabel("Numele").fill("Acasă");
  await sheet(app).getByRole("button", { name: "Adaugă un exercițiu" }).click();
  await sheet(app).getByRole("searchbox").fill("tracțiuni");
  await sheet(app).locator('[data-do="gyAdd"]').first().click();
  await expect(sheet(app)).toContainText("3 × 8–12");
  await sheet(app).getByRole("button", { name: "O serie în plus" }).click();
  await expect(sheet(app)).toContainText("4 × 8–12");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(gy(app).getByRole("button", { name: "Începe Acasă" })).toBeVisible();
});

test("un exercițiu care nu e în listă se adaugă cu numele căutat", async ({ app }) => {
  await begin(app);
  await gy(app).getByRole("button", { name: "Adaugă un exercițiu" }).click();
  await sheet(app).getByRole("searchbox").fill("Vâslit la aparat");
  await expect(sheet(app)).toContainText("Niciun exercițiu cu numele acesta");
  await expect(sheet(app).getByLabel("Numele")).toHaveValue("Vâslit la aparat");
  await sheet(app).getByRole("button", { name: "Adaugă exercițiul" }).click();
  await expect(gy(app).getByRole("heading", { name: "Vâslit la aparat" })).toBeVisible();
});

test("o zi de sală pusă în orar apare acolo și deschide antrenamentul", async ({ app }) => {
  await gy(app).getByText("Adaugă o zi").click();
  const f = gy(app).locator('form[data-form="gyPlan"]');
  await f.getByLabel("Ziua").selectOption({ label: "Luni" });
  await f.getByLabel("Ora").fill("18:30");
  await f.getByLabel("Antrenamentul").selectOption({ label: "Upper 1" });
  await f.getByRole("button", { name: "Pune în orar" }).click();
  await expect(gy(app).locator(".sub")).toHaveText("Azi la 18:30: Upper 1");
  await go(app, "Orar");
  await view(app, "Săptămână");
  await app
    .locator("#tt")
    .getByRole("button", { name: /^Sală: Upper 1, sală, luni 18:30–19:45/ })
    .click();
  await sheet(app).getByRole("button", { name: "Deschide antrenamentul" }).click();
  await expect(gy(app).locator("h1")).toHaveText("Sală");
  await expect(sheet(app).getByRole("heading")).toHaveText("Upper 1");
});

test("un set șters nu ia cu el valorile scrise pentru setul următor", async ({ app }) => {
  await begin(app, UL, "Upper 1");
  const bench = ex(app, "Împins la orizontală cu haltera"),
    kg = bench.getByLabel("Kilograme", { exact: true });
  await kg.fill("40");
  await kg.blur();
  await bench.getByRole("button", { name: /^Gata setul 1/ }).click();
  await kg.fill("47,5");
  await kg.blur();
  await bench
    .getByRole("button", { name: /× 40 kg/ })
    .first()
    .click();
  await sheet(app).getByRole("button", { name: "Șterge setul" }).click();
  await expect(bench.locator(".ok")).toHaveCount(0);
  await expect(kg).toHaveValue("47,5");
});
