// Panoul „Adaugă” (text → tură, examen, activitate, temă, cheltuială) și căutarea.
const { test, expect, sheet, toast, phone } = require("./app.js");

const open = (page) =>
  (phone(page) ? page.locator("#fab") : page.locator("#top").getByRole("button", { name: "Adaugă" })).click();
const write = async (page, text) => {
  await open(page);
  await sheet(page).getByLabel("Scrie pe scurt ce și când").fill(text);
};
const type = (page) => sheet(page).getByRole("group", { name: "Ce adaugi" }).locator("[aria-pressed=true]");

test("recunoaște ce ai scris și salvează în locul potrivit", async ({ app }) => {
  await write(app, "tură mâine 15:30-22");
  await expect(type(app)).toHaveText("Tură");
  await expect(sheet(app).getByLabel("Ziua")).toHaveValue("2026-12-08");
  await expect(sheet(app).getByLabel("De la")).toHaveValue("15:30");
  await sheet(app).getByRole("button", { name: "Adaugă tura" }).click();
  await expect(toast(app)).toContainText("Tură adăugată: ma, 8 dec");

  await write(app, "examen statistică 20.01 la 9");
  await expect(type(app)).toHaveText("Examen");
  await expect(sheet(app).getByLabel("Materia")).toHaveValue("STAT");
  await sheet(app).getByRole("button", { name: "Adaugă examenul" }).click();

  await write(app, "tema 5 FBD vineri la 12");
  await expect(type(app)).toHaveText("De făcut");
  await sheet(app).getByRole("button", { name: "Adaugă la De făcut" }).click();

  await write(app, "dentist marți la 16");
  await expect(type(app)).toHaveText("Activitate");
  // Marți e deja tura de la 15:30.
  await expect(sheet(app)).toContainText("Se suprapune cu tura (15:30–22:00).");
  await sheet(app).getByLabel("De la").fill("11:00");
  await expect(sheet(app).getByLabel("Până la")).toHaveValue("12:00");
  await sheet(app).getByRole("button", { name: "Adaugă în orar" }).click();

  await write(app, "35,50 lei Lidl");
  await expect(type(app)).toHaveText("Cheltuială");
  await expect(sheet(app).getByLabel("Categoria")).toHaveValue("groc");
  await sheet(app).getByRole("button", { name: "Adaugă cheltuiala" }).click();
  await expect(toast(app)).toContainText("Cheltuială adăugată: 35,50 lei");

  const d = await app.evaluate(() => ({
    one: S.one.map((q) => [q.name, q.kind, q.exam, q.wk, q.days[0], q.s, q.e]),
    todo: S.todo.map((q) => [q.n, q.d, q.h, q.c]),
    tx: S.money.tx.map((q) => [q.note, q.amt, q.d, q.cat]),
  }));
  expect(d.one).toEqual([
    ["Muncă", "work", 0, "2026-12-07", 1, 15.5, 22],
    ["Examen statistică", "personal", 1, "2027-01-18", 2, 9, 11],
    ["Dentist", "personal", 0, "2026-12-07", 1, 11, 12],
  ]);
  expect(d.todo).toEqual([["Tema 5 FBD", "2026-12-11", 12, "FBD"]]);
  expect(d.tx).toEqual([["Lidl", 35.5, "2026-12-07", "groc"]]);
});

test("schimbi tipul recunoscut, iar ce ai corectat de mână rămâne", async ({ app }) => {
  await write(app, "colocviu engleză");
  await expect(type(app)).toHaveText("De făcut");
  await sheet(app).getByRole("group", { name: "Ce adaugi" }).getByRole("button", { name: "Examen" }).click();
  await sheet(app).getByLabel("Ziua").fill("2027-01-14");
  await sheet(app).getByLabel("De la").fill("08:00");
  await sheet(app).getByLabel("Scrie pe scurt ce și când").fill("colocviu engleză scris");
  await expect(sheet(app).getByLabel("Ziua")).toHaveValue("2027-01-14");
  await expect(sheet(app).getByLabel("Numele")).toHaveValue("Colocviu engleză scris");
  await sheet(app).getByRole("button", { name: "Adaugă examenul" }).click();
  await expect(toast(app)).toContainText("Examen adăugat: jo, 14 ian la 8:00");
  // Un exemplu apăsat completează câmpul.
  await open(app);
  await sheet(app).getByRole("button", { name: "35 lei Lidl" }).click();
  await expect(sheet(app).getByLabel("Suma (lei)")).toHaveValue("35");
});

test("căutarea găsește ore, teme, cheltuieli, zile și pagini", async ({ app }) => {
  await app.evaluate(() => {
    TD().push({ id: 5, n: "Referat la baze de date", d: "2026-12-10" });
    MD().tx.push({ id: 6, d: "2026-12-05", amt: 120, cat: "fun", note: "Cinema" });
    save();
    render();
  });
  const find = async (q) => {
    await app.evaluate(() => DO.search());
    await sheet(app).getByRole("searchbox").fill(q);
  };
  await find("baze");
  await expect(sheet(app)).toContainText("Fundamentele bazelor de date, curs");
  await expect(sheet(app)).toContainText("Referat la baze de date");
  await sheet(app)
    .getByRole("button", { name: /^Fundamentele bazelor de date, laborator/ })
    .click();
  await expect(app.locator("#tt h1")).toContainText("Vineri, 11 decembrie");
  await expect(sheet(app)).toContainText("Laborator, vineri, 11 decembrie");
  await find("cinema");
  await sheet(app)
    .getByRole("button", { name: /Cinema, 120 lei/ })
    .click();
  await expect(sheet(app).getByLabel("Pe ce")).toHaveValue("Cinema");
  await find("12 ianuarie");
  await app.keyboard.press("Enter");
  await expect(app.locator("#tt h1")).toContainText("Marți, 12 ianuarie");
  await find("parola");
  await sheet(app).getByRole("button", { name: "Setări: cont și sincronizare" }).click();
  await expect(app.locator("#se-cont")).toBeInViewport();
  await find("zzzz");
  await expect(sheet(app)).toContainText("Nimic pentru „zzzz”.");
});
