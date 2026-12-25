// Setări: copia de siguranță (fișier și automată), calendarul (.ics), turele obișnuite, pragurile de echilibru.
const fs = require("node:fs");
const { test, expect, go, sheet, toast, undo } = require("./app.js");

const se = (page) => page.locator("#se");
const seed = (page) =>
  page.evaluate(() => {
    quickSave({ type: "own", name: "Dentist", d: "2026-12-12", s: 10, e: 11 });
    quickSave({ type: "exam", name: "Examen Statistică", d: "2027-01-20", s: 9, e: 11 });
    MD().tx.push({ id: 3, d: "2026-12-07", amt: 15, cat: "groc", note: "Lidl" });
    save();
    render();
  });
const names = (page) => page.evaluate(() => S.one.map((q) => q.name));

test.beforeEach(async ({ app }) => {
  await seed(app);
  await go(app, "Setări");
});

test("copia descărcată se pune la loc și spune întâi ce înlocuiește", async ({ app }) => {
  const [file] = await Promise.all([
    app.waitForEvent("download"),
    se(app).getByRole("button", { name: "Descarcă o copie" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("orar-2026-12-07.json");
  const text = fs.readFileSync(await file.path(), "utf8"),
    j = JSON.parse(text);
  expect(j.app).toBe("orar-1022");
  expect(j.date.one).toHaveLength(2);
  await app.evaluate(() => {
    S.one = [];
    save();
    render();
  });
  const pick = (name, body) =>
    se(app)
      .getByLabel("Pune la loc dintr-un fișier")
      .setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(body) });
  await pick("altceva.json", '{"a":1}');
  await expect(se(app)).toContainText("Fișierul nu e o copie făcută de aplicație");
  await pick("orar.json", text);
  await expect(sheet(app)).toContainText("Copie din 7 decembrie 2026.");
  await expect(sheet(app)).toContainText("2 activități, 1 cheltuială");
  await sheet(app).getByRole("button", { name: "Înlocuiește datele de acum" }).click();
  await expect(toast(app)).toContainText("Datele sunt puse la loc");
  expect(await names(app)).toEqual(["Dentist", "Examen Statistică"]);
  await undo(app);
  expect(await names(app)).toEqual([]);
  // Starea de dinainte de import e și în lista copiilor de pe dispozitiv.
  await se(app).getByText("Copiile automate de pe dispozitiv").click();
  await expect(se(app)).toContainText("Înainte de ultimul import");
});

test("se face o copie automată pe zi și se poate reveni la ea", async ({ app }) => {
  await app.reload();
  await app.evaluate(() => {
    S.one = [];
    save();
    render();
  });
  await se(app).getByText("Copiile automate de pe dispozitiv").click();
  const row = se(app).locator("li", { hasText: "Luni, 7 decembrie" });
  await expect(row).toContainText("2 activități");
  await row.getByRole("button", { name: "Pune la loc" }).click();
  await sheet(app).getByRole("button", { name: "Înlocuiește datele de acum" }).click();
  expect(await names(app)).toEqual(["Dentist", "Examen Statistică"]);
});

test("calendarul descărcat are alarmele alese", async ({ app }) => {
  await se(app).locator("#se-cal").getByLabel("Personal și sală").selectOption({ label: "cu o oră înainte" });
  const [file] = await Promise.all([
    app.waitForEvent("download"),
    se(app).getByRole("button", { name: "Descarcă de azi înainte" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("orar.ics");
  const ics = fs.readFileSync(await file.path(), "utf8"),
    ev = (name) => ics.split("BEGIN:VEVENT").find((x) => x.includes("SUMMARY:" + name));
  expect(ics).toContain("BEGIN:VCALENDAR");
  expect(ev("Dentist")).toContain("TRIGGER:-PT1H");
  // La examene alarma e pusă de la început, cu o zi înainte.
  expect(ev("Examen Statistică")).toContain("BEGIN:VALARM");
  await expect(toast(app)).toContainText("în orar.ics");
  await app.reload();
  await expect(se(app).locator("#se-cal").getByLabel("Personal și sală")).toHaveValue("60");
});

test("pauza neplătită și o tură scoasă din listă", async ({ app }) => {
  const m = se(app).locator("#se-munca");
  await m.getByLabel("Minute neplătite").nth(1).fill("45");
  await m.getByLabel("Minute neplătite").nth(1).blur();
  expect(await app.evaluate(() => woPaid(9))).toBe(8.25);
  await m.getByRole("button", { name: "Scoate tura 18:00–22:00" }).click();
  await expect(m.locator(".hl-work")).toHaveCount(5);
  await undo(app);
  await expect(m.locator(".hl-work")).toHaveCount(6);
});

// ===== Paginile din meniu =====
const pages = (page) => se(page).locator("#se-pagini");
const nav = (page) => page.evaluate(() => (S.ui || {}).nav || null);
// Paginile din bară, în ordinea lor (pe telefon, doar cele care încap jos).
const menu = (page) => page.locator("#nav ul .nv:visible").allInnerTexts();
const on = (page, name) => pages(page).getByRole("checkbox", { name, exact: true });
const mv = (page, name, where) => pages(page).getByRole("button", { name: `Mută ${name} mai ${where}`, exact: true });

test("ordinea paginilor se schimbă din butoane, cu focusul rămas pe rândul mutat", async ({ app }) => {
  await mv(app, "Bani", "sus").focus();
  await app.keyboard.press("Enter");
  await expect(toast(app)).toContainText("Bani e pe locul 4");
  await expect(mv(app, "Bani", "sus")).toBeFocused();
  for (let i = 0; i < 3; i++) await app.keyboard.press("Enter");
  // Ajuns primul, butonul de sus nu mai are ce face: focusul trece pe celălalt.
  await expect(mv(app, "Bani", "sus")).toBeDisabled();
  await expect(mv(app, "Bani", "jos")).toBeFocused();
  expect(await nav(app)).toEqual({ o: ["m", "a", "t", "f", "w", "g", "n", "j"] });
  expect((await menu(app))[0]).toContain("Bani");
  await mv(app, "Bani", "jos").click();
  await undo(app);
  expect(await nav(app)).toEqual({ o: ["m", "a", "t", "f", "w", "g", "n", "j"] });
  await pages(app).getByRole("button", { name: "Paginile de la început" }).click();
  expect(await nav(app)).toBeNull();
  expect((await menu(app))[0]).toContain("Azi");
});

test("o pagină se trage de mâner la locul ei", async ({ app }) => {
  const row = (k) => pages(app).locator(`li[data-p=${k}]`),
    grip = row("j").locator(".grip");
  await pages(app).evaluate((e) => e.scrollIntoView({ block: "center" }));
  const from = await grip.boundingBox(),
    to = await row("t").boundingBox();
  const x = from.x + from.width / 2,
    y = from.y + from.height / 2;
  await app.mouse.move(x, y);
  await app.mouse.down();
  await app.mouse.move(x, to.y + to.height / 2 - 6, { steps: 8 });
  // Cât tragi nu se salvează nimic.
  expect(await nav(app)).toBeNull();
  await app.mouse.up();
  await expect(toast(app)).toContainText("Jurnal e pe locul 2");
  expect(await nav(app)).toEqual({ o: ["a", "j", "t", "f", "w", "m", "g", "n"] });
  expect((await menu(app))[1]).toContain("Jurnal");
  // Un gest pe loc nu schimbă nimic.
  await row("a").locator(".grip").click();
  expect(await nav(app)).toEqual({ o: ["a", "j", "t", "f", "w", "m", "g", "n"] });
});

test("o pagină ascunsă dispare din meniu și revine la locul ei", async ({ app }) => {
  await expect(on(app, "Azi")).toBeDisabled();
  await expect(pages(app)).toContainText("Pe telefon, sub „Mai mult”");
  await on(app, "Facultate").uncheck();
  await expect(toast(app)).toContainText("Facultate nu mai apare în meniu");
  expect((await menu(app)).join()).not.toContain("Facultate");
  await expect(mv(app, "Facultate", "sus")).toHaveCount(0);
  for (const n of ["Sală", "Mâncare"]) await on(app, n).uncheck();
  // Acum toate încap în bara telefonului.
  await expect(pages(app)).not.toContainText("sub „Mai mult”");
  await mv(app, "Muncă", "sus").click();
  expect(await nav(app)).toEqual({ o: ["a", "w", "f", "t", "m", "g", "n", "j"], h: ["f", "g", "n"] });
  await on(app, "Facultate").check();
  expect(await menu(app)).toHaveLength(6 - (app.viewportSize().width < 900 ? 1 : 0));
  expect((await menu(app))[2]).toContain("Facultate");
});

test("aplicația pornește cu pagina aleasă; dacă o ascunzi, cu ultima deschisă", async ({ app }) => {
  const st = pages(app).getByLabel("Aplicația pornește cu");
  await st.selectOption({ label: "Bani" });
  await expect(toast(app)).toContainText("Aplicația pornește cu Bani");
  await app.goto("/");
  await expect(app.locator("#mn h1")).toBeVisible();
  await go(app, "Setări");
  await expect(st).toHaveValue("m");
  await on(app, "Bani").uncheck();
  await expect(st).toHaveValue("");
  await app.goto("/");
  await expect(se(app)).toBeVisible();
});

test("lista părților duce la fiecare și arată unde ești", async ({ app }) => {
  const list = se(app).getByRole("navigation"),
    here = (name) => expect(list.getByRole("button", { name, exact: true })).toHaveAttribute("aria-current", "true");
  await here("Cont");
  for (const [name, id] of [
    ["Calendar", "se-cal"],
    ["Copie de siguranță", "se-date"],
    ["Aspect", "se-aspect"],
  ]) {
    await list.getByRole("button", { name, exact: true }).click();
    await expect(app.locator("#" + id + " h2")).toBeInViewport();
    await expect(app.locator("#" + id + " h2")).toBeFocused();
    await here(name);
    await expect(list.locator("[aria-current]")).toHaveCount(1);
    // Titlul nu e acoperit de șirul de sus al telefonului.
    const [h, l] = [await app.locator("#" + id + " h2").boundingBox(), await list.boundingBox()];
    if (app.viewportSize().width < 900) expect(h.y).toBeGreaterThanOrEqual(l.y + l.height - 1);
  }
  // La derulare, partea marcată se schimbă singură.
  await app.evaluate(() => window.scrollTo(0, 0));
  await here("Cont");
});

test("din Setări, Azi se deschide gata de aranjat, la panoul ales", async ({ app }) => {
  await app.evaluate(() => act("", () => bdAdd("Weekend <b>")));
  const azi = se(app).locator("#se-azi"),
    now = () => app.evaluate(() => [mtab, DSH.ed, bdList().findIndex((q) => q.id == dshBoard())]);
  await expect(azi.getByRole("button", { name: "Weekend <b>" })).toContainText("0 widgeturi");
  await azi.getByRole("button", { name: "Weekend <b>" }).click();
  await expect(app.locator("#az")).toBeVisible();
  expect(await now()).toEqual(["a", true, 1]);
  await go(app, "Setări");
  await azi.getByRole("button", { name: /^Azi/ }).click();
  expect(await now()).toEqual(["a", true, 0]);
  await go(app, "Setări");
  await azi.getByRole("button", { name: "Personalizează pagina Azi" }).click();
  expect(await now()).toEqual(["a", true, 0]);
});

test("ultima tură din listă nu se scoate, iar aplicația spune de ce", async ({ app }) => {
  await app.evaluate(() => {
    WD().tpl = [{ id: 1, s: 9, e: 17, n: "" }];
    save();
    render();
  });
  await se(app).getByRole("button", { name: "Scoate tura 9:00–17:00" }).click();
  await expect(toast(app)).toContainText("Lista are nevoie de cel puțin o tură");
  await expect(se(app).locator("#se-munca .hl-work")).toHaveCount(1);
});
