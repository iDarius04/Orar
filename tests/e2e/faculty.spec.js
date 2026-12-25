// Facultate: temele, examenele și planul de studiu, notele, absențele fără dată, semestrul II.
const { test, expect, go, part, view, sheet, toast, undo } = require("./app.js");

const fa = (page) => page.locator("#fa");

test.beforeEach(async ({ app }) => {
  await go(app, "Facultate");
});

test("o temă scrisă într-un rând primește materia și termenul, se bifează și se poate anula", async ({ app }) => {
  await part(app, "Teme");
  await expect(fa(app)).toContainText("Nicio temă de făcut");
  await fa(app).getByLabel("Temă nouă").fill("tema 4 FBD vineri la 12");
  await app.keyboard.press("Enter");
  const row = fa(app).locator("li", { hasText: "Tema 4 FBD" });
  await expect(row).toContainText("FBD, vi, 11 dec la 12:00, peste 4 zile");
  await expect(fa(app).getByRole("heading", { name: "Săptămâna asta" })).toBeVisible();
  await expect(fa(app).locator("aside")).toContainText("Vi, 11 dec");
  // Bifată, trece la „Făcute”.
  await row.getByRole("checkbox").click();
  await expect(toast(app)).toContainText("Bifat ca făcut");
  await expect(fa(app).getByText("Făcute (1)")).toBeVisible();
  await undo(app);
  await expect(row.getByRole("checkbox")).not.toBeChecked();
  // Fișa temei: fără oră, altă zi.
  await row.getByRole("button", { name: /Tema 4 FBD/ }).click();
  await sheet(app).getByLabel("Până pe").fill("2026-12-06");
  await sheet(app).getByLabel("La ora", { exact: true }).fill("");
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await expect(row).toContainText("FBD, ieri");
  await expect(fa(app).getByRole("heading", { name: "Restante" })).toBeVisible();
  // Restanța se vede și pe butonul din navigare.
  await expect(app.locator("#nav .bdg")).toContainText("1");
  const badge = await app.locator("#nav .bdg").boundingBox();
  expect(badge.width).toBeLessThan(30);
  await row.getByRole("button", { name: /Tema 4 FBD/ }).click();
  await sheet(app).getByRole("button", { name: "Șterge" }).click();
  await expect(row).toHaveCount(0);
});

test("un examen primește dată și un plan de studiu în orele libere", async ({ app }) => {
  await part(app, "Examene");
  await expect(fa(app)).toContainText("Niciun examen cu dată");
  await fa(app).locator("li", { hasText: "Sisteme dinamice" }).getByRole("button", { name: "Pune data" }).click();
  await expect(sheet(app).getByLabel("Materia")).toHaveValue("SD");
  await expect(sheet(app).getByLabel("Data")).toHaveValue("2027-01-18");
  await sheet(app).getByRole("button", { name: "Adaugă examenul" }).click();
  const card = fa(app).locator("section", { has: app.getByRole("heading", { name: "Sisteme dinamice" }) });
  await expect(card).toContainText("42");
  await expect(card).toContainText("Luni, 18 ianuarie, 9:00–11:00");
  await expect(card.locator(".fafi")).toContainText("Puse la studiu0hnimic încă");
  await card.getByRole("button", { name: "Fă un plan de studiu" }).click();
  await sheet(app).getByRole("group", { name: "Câte sesiuni" }).getByRole("button", { name: "3", exact: true }).click();
  await expect(sheet(app).getByRole("checkbox")).toHaveCount(3);
  await sheet(app).getByRole("checkbox").first().uncheck();
  await sheet(app).getByRole("button", { name: "Pune în orar (2 × 2 h)" }).click();
  await expect(card.locator(".fafi")).toContainText("Puse la studiu4h2 sesiuni");
  await expect(card.locator(".stl button")).toHaveCount(2);
  await card.locator(".stl button").first().click();
  await expect(sheet(app)).toContainText("Studiu: Examen Sisteme dinamice");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await go(app, "Azi");
  await expect(app.locator("#az")).toContainText("Sisteme dinamice");
});

test("notele: ce îți trebuie la examen și media ponderată", async ({ app }) => {
  await part(app, "Note");
  await expect(fa(app)).toContainText("Trece prima notă");
  await fa(app).getByRole("button", { name: "Sisteme dinamice" }).click();
  await sheet(app).getByRole("button", { name: "Adaugă o parte" }).click();
  // Apăsat imediat după ce ai scris nota: calculul se schimbă, dar butonul nu fuge de sub cursor.
  await sheet(app).getByLabel("Nota", { exact: true }).fill("10");
  await sheet(app).getByRole("button", { name: "Adaugă o parte" }).click();
  await expect(sheet(app).getByLabel("Pondere %").nth(1)).toHaveValue("60");
  // 10 × 40% = 4; ca să ajungi la 9 mai trebuie 5 puncte din 60% → 8,34.
  await expect(sheet(app)).toContainText("Ai strâns 4. Ca să ajungi la 9 îți trebuie cel puțin 8,34 la restul de 60%.");
  await sheet(app).getByRole("group", { name: "Vreau nota" }).getByRole("button", { name: "5", exact: true }).click();
  await expect(sheet(app)).toContainText("Ca să ajungi la 5 îți trebuie cel puțin 1,67 la restul de 60%.");
  await sheet(app).getByLabel("Nota finală").fill("9");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await fa(app).getByLabel("Notă presupusă la Limba engleză").selectOption("5");
  // (9 × 5 + 5 × 3) / 8 = 7,5
  await expect(fa(app).getByRole("img", { name: "Media ponderată 9" })).toBeVisible();
  await expect(fa(app).locator(".fafi")).toContainText("Credite cu notă5din 33din 1 materie");
  await expect(fa(app).locator(".fafi")).toContainText("Cu notele presupuse7,5din 2 materii");
});

test("absențele de dinainte se trec fără dată; limita se poate schimba", async ({ app }) => {
  const lead = fa(app).locator(".lead");
  await expect(lead).toHaveText("La laboratoarele de BLFP, SD și STAT nu ai voie nicio absență.");
  await fa(app)
    .locator("section", { hasText: "Bazele programării logice și funcționale" })
    .getByRole("button", { name: /^Laborator/ })
    .click();
  await sheet(app).getByLabel("Câte absențe", { exact: true }).fill("1");
  await sheet(app).getByLabel("Din ele, recuperate").fill("0");
  await sheet(app).getByLabel("Din ele, recuperate").blur();
  await expect(sheet(app)).toContainText("Peste limită cu 1");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(lead).toContainText("Ești peste limită la laboratorul de BLFP.");
  await fa(app)
    .getByRole("button", { name: /Peste limită cu 1/ })
    .click();
  // Profesorul permite una: limita scrisă de tine câștigă.
  await sheet(app).getByLabel("Câte absențe ai voie").fill("1");
  await sheet(app).getByLabel("Câte absențe ai voie").blur();
  await expect(sheet(app)).toContainText("Nu mai poți lipsi");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(lead).toContainText("Nu mai poți lipsi la laboratorul de BLFP.");
});

test("orarul semestrului II se lipește din tabel și apare în săptămânile lui", async ({ app }) => {
  await part(app, "Materii");
  await fa(app).getByRole("button", { name: "Adaugă orarul semestrului II" }).click();
  await sheet(app).getByRole("button", { name: "Arată orele găsite" }).click();
  await expect(sheet(app)).toContainText("Nu am găsit nicio oră");
  await sheet(app)
    .getByLabel("Rândurile din tabel")
    .fill(
      [
        "Ziua\tOrele\tFrecventa\tSala\tFormatia\tTipul\tDisciplina\tCadrul didactic",
        "Luni\t8-10\t\tC310\tIA2\tCurs\tMetaheuristics\tProf. A. Popescu",
        "Marti\t10-12\tsapt. 1\tL001\t1022/1\tLaborator\tMetaheuristics\tAsist. B. Ionescu",
        "Marti\t12-14\tsapt. 1\tL001\t1022/2\tLaborator\tMetaheuristics\tAsist. B. Ionescu",
        "Joi\t16-18\t\t5/I\t1021\tSeminar\tNumerical Analysis\tLect. C. Marin",
      ].join("\n"),
    );
  await sheet(app).getByRole("button", { name: "Arată orele găsite" }).click();
  await expect(sheet(app).getByRole("heading", { level: 2 })).toHaveText("Ore găsite: 4");
  // Ora altei grupe e în listă, dar nebifată.
  await expect(sheet(app).getByRole("checkbox", { name: /Analiză numerică/ })).not.toBeChecked();
  await sheet(app).getByRole("button", { name: "Pune 3 ore în orar" }).click();
  await expect(fa(app).getByRole("heading", { name: "Metaeuristici" })).toBeVisible();
  await part(app, "Note");
  await expect(fa(app).locator(".grl li", { hasText: "Metaeuristici" })).toContainText("6 credite");
  await go(app, "Orar");
  await view(app, "Săptămână");
  await app.getByLabel("Alege săptămâna").selectOption({ label: "22 feb – 28 feb, săptămâna 1, impară" });
  const lab = app.locator("#tt").getByRole("button", { name: /^Metaeuristici, laborator, marți/ });
  // Doar semigrupa ta.
  await expect(lab).toHaveCount(1);
  await expect(lab).toHaveAttribute("aria-label", /12:00–14:00, L001/);
  await lab.click();
  await expect(sheet(app)).toContainText("Marți, 23 februarie, 10:00–12:00");
  // 7 laboratoare în semestru: regula de 90% nu lasă nicio absență.
  await expect(sheet(app)).toContainText("Nu poți lipsi la laborator");
});

test("textul care n-a dat nicio oră nu lasă eroarea pentru data viitoare", async ({ app }) => {
  await part(app, "Materii");
  const open = () => fa(app).getByRole("button", { name: "Adaugă orarul semestrului II" }).click();
  await open();
  await sheet(app).getByRole("button", { name: "Arată orele găsite" }).click();
  await expect(sheet(app).getByRole("alert")).toContainText("Nu am găsit nicio oră");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await open();
  await expect(sheet(app).getByRole("alert")).toHaveCount(0);
});

test("o temă cu o sumă sau cu „munca” în text își păstrează cuvintele", async ({ app }) => {
  await part(app, "Teme");
  for (const t of ["de dat 50 lei lui Ana", "munca la proiect vineri 10-12"]) {
    await fa(app).getByLabel("Temă nouă").fill(t);
    await app.keyboard.press("Enter");
  }
  expect(await app.evaluate(() => S.todo.map((q) => [q.n, q.d, q.h]))).toEqual([
    ["De dat 50 lei lui Ana", undefined, undefined],
    ["Munca la proiect", "2026-12-11", 10],
  ]);
});

test("registrul: o oră de azi care n-a început încă nu e trecută ca prezență", async ({ app }) => {
  const now = fa(app).locator('[data-k="rgTAP|Seminar"] .td');
  await expect(now).toHaveClass(/q-v/);
  await app.clock.setSystemTime(new Date("2026-12-07T14:05:00+02:00"));
  await app.evaluate(() => render());
  await expect(now).toHaveClass(/q-p/);
});

test("în sesiune: fără nicio dată arată cât mai ține, iar în ziua examenului, ora lui", async ({ app }) => {
  const at = async (iso) => {
    await app.clock.setSystemTime(new Date(iso));
    await app.evaluate(() => render());
  };
  await part(app, "Examene");
  await at("2027-01-19T10:00:00+02:00");
  await expect(fa(app).getByRole("img", { name: "Sesiunea mai ține 20 de zile" })).toBeVisible();
  await app.evaluate(() => {
    S.one.push({
      id: 1,
      wk: "2027-01-18",
      name: "Examen Sisteme dinamice",
      kind: "personal",
      exam: 1,
      days: [1],
      s: 14,
      e: 16,
    });
    save();
    render();
  });
  const card = fa(app).locator(".fah");
  await expect(card).toContainText("Examenul de azi");
  await expect(card).toContainText("Baftă!");
  await expect(card).not.toContainText("nimic încă");
  await at("2027-01-19T14:30:00+02:00");
  await expect(card.getByRole("img", { name: "Examen acum, până la 16:00" })).toBeVisible();
});

test("culoarea unei materii se alege din punctul de lângă numele ei", async ({ app }) => {
  await part(app, "Materii");
  const card = fa(app).locator("section", { has: app.getByRole("heading", { name: "Sisteme dinamice" }) }),
    dot = card.getByRole("button", { name: "Culoarea în orar la Sisteme dinamice" });
  await expect(dot).toHaveAttribute("aria-expanded", "false");
  await dot.click();
  await card.getByRole("button", { name: "Culoarea 2", exact: true }).click();
  await expect(card.getByRole("button", { name: "Culoarea 2", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await app.evaluate(() => [S.col.SD, HUES[1]])).toEqual([20, 20]);
  await card.getByRole("button", { name: "Fără" }).click();
  await dot.click();
  await expect(card.getByRole("group", { name: "Culoarea în orar la Sisteme dinamice" })).toHaveCount(0);
  expect(await app.evaluate(() => "SD" in S.col)).toBe(false);
});

test("cu toate orele semestrului I scoase, pagina nu vorbește despre semestrul II", async ({ app }) => {
  await app.evaluate(() => {
    ttCfg().hide = F.map((f) => "F:" + f[0] + ":" + f[1] + ":" + f[2] + ":" + f[3]).concat(
      Object.keys(L).map((c) => "L:" + c),
    );
    save();
    render();
  });
  await expect(fa(app)).toContainText("Nu mai ai nicio materie în orarul semestrului I");
  await fa(app).getByRole("button", { name: "Vezi materiile" }).click();
  await expect(fa(app).getByRole("button", { name: "Revino la orarul facultății" })).toBeVisible();
});
