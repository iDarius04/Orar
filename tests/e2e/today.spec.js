// Azi: propoziția zilei, programul, absența marcată de aici și widgeturile de program și unelte (src/js/dash/w-day.js).
const { test, expect, go, part, sheet, toast, undo } = require("./app.js");

const az = (page) => page.locator("#az"),
  wg = (page, t) => page.locator("#az .wg.w-" + t);
// Pune pe tablou doar widgeturile date: [felul, coloane, rânduri, opțiuni], pe toată lățimea și pe telefon.
const board = (page, list) =>
  page.evaluate((l) => {
    S.ui = { wg: l.map(([t, w, h, x], i) => Object.assign({ id: i + 1, b: 1, t, w, h, o: i, p: 2 }, x ? { x } : {})) };
    save();
    render();
  }, list);
// Schimbă ora și redesenează, ca ceasul care trece.
const at = async (page, iso) => {
  await page.clock.setSystemTime(new Date(iso));
  await page.evaluate(() => tick());
};

test("spune ce urmează și arată programul zilei", async ({ app }) => {
  await expect(az(app).locator("h1")).toHaveText("Luni, 7 decembrie");
  await expect(az(app).locator(".say")).toHaveText(
    "La 10:00 ai curs la Fundamentele bazelor de date, în 6/II, Clădirea Centrală. Termini la 18:00.",
  );
  await expect(az(app).locator(".ag")).toHaveCount(3);
  await expect(az(app).locator(".mvb").first()).toContainText("Schimbi clădirea: FSEGA");
  await at(app, "2026-12-07T14:20:00+02:00");
  await expect(az(app).locator(".say")).toContainText(
    "Acum ai seminar la Tehnici avansate de programare până la 16:00, în L001, FSEGA. Apoi laborator la Tehnici avansate de programare de la 16:00.",
  );
  await az(app).locator(".ag.on").getByRole("button", { name: "Am lipsit" }).click();
  await expect(toast(app)).toContainText("Absență marcată: TAP");
  await expect(az(app).locator(".ag.on")).toContainText("Absent, mai poți lipsi de 2 ori");
  await az(app).locator(".ag.on").getByRole("button", { name: "Am fost, de fapt" }).click();
  await expect(az(app).locator(".ag.on")).toContainText("Mai poți lipsi de 3 ori");
  await at(app, "2026-12-07T19:00:00+02:00");
  await expect(az(app).locator(".say")).toHaveText(
    "Ai terminat pe azi. Mâine începi la 8:00 cu laborator la Sisteme dinamice.",
  );
  // La miezul nopții pagina trece singură la ziua nouă.
  await at(app, "2026-12-08T00:01:00+02:00");
  await expect(az(app).locator("h1")).toHaveText("Marți, 8 decembrie");
});

test("în vacanță arată următoarea zi cu program", async ({ app }) => {
  await at(app, "2026-12-24T10:00:00+02:00");
  await expect(az(app).locator(".say")).toHaveText("Vacanță de Crăciun. Nimic în program.");
  await expect(wg(app, "zi").getByRole("heading", { name: "Luni, 4 ianuarie" })).toBeVisible();
  await expect(wg(app, "maine").getByRole("heading", { name: "Luni, 4 ianuarie peste 11 zile" })).toBeVisible();
  await wg(app, "zi").getByRole("button", { name: "Vezi ziua" }).click();
  await expect(app.locator("#tt h1")).toContainText("Luni, 4 ianuarie");
});

test("o temă adăugată aici ajunge și în Facultate; bugetul arată cât mai poți cheltui azi", async ({ app }) => {
  await az(app).getByLabel("Temă nouă").fill("de cumpărat caiet");
  await az(app).getByRole("button", { name: "Adaugă", exact: true }).click();
  await expect(az(app)).toContainText("De cumpărat caiet");
  await app.evaluate(() => {
    MD().b["2026-12"] = 1000;
    MD().tx.push({ id: 3, d: "2026-12-07", amt: 15, cat: "groc", note: "Lidl" });
    save();
    render();
  });
  // 1.000 lei în 25 de zile = 40 pe zi, minus 15 cheltuiți azi.
  await expect(az(app)).toContainText("Azi mai poți cheltui 25 lei.");
  await go(app, "Facultate");
  await part(app, "Teme");
  await expect(app.locator("#fa")).toContainText("Fără termen");
  await expect(app.locator("#fa")).toContainText("De cumpărat caiet");
});

test("ce ascunseseși pe pagina veche lipsește și din tabloul de la început", async ({ app }) => {
  await expect(wg(app, "maine")).toBeVisible();
  await app.evaluate(() => {
    S.cfg = Object.assign(S.cfg || {}, { azi: { hide: ["next"] } });
    save();
    render();
  });
  await expect(wg(app, "maine")).toHaveCount(0);
  await app.reload();
  await expect(az(app).locator(".ag").first()).toBeVisible();
  await expect(wg(app, "maine")).toHaveCount(0);
});

test("un rând din program deschide fișa orei", async ({ app }) => {
  await wg(app, "zi")
    .getByRole("button", { name: /Fundamentele bazelor de date/ })
    .click();
  await expect(sheet(app)).toContainText("Curs, luni, 7 decembrie, 10:00–12:00");
  await sheet(app).getByLabel("Notiță pentru ora asta").fill("De adus <fișa 3>");
  await sheet(app).getByLabel("Notiță pentru ora asta").blur();
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(az(app).locator(".ag").first()).toContainText("De adus <fișa 3>");
});

test("„Acum”: urmează, în curs, gata pe azi, zi liberă și nimic în două săptămâni", async ({ app }) => {
  await board(app, [["acum", 3, 4]]);
  const w = wg(app, "acum");
  await expect(w.locator("header")).toContainText("Urmeazătermini la 18:00");
  await expect(w.getByRole("img", { name: "Începe peste 30 min" }).first()).toBeAttached();
  await expect(w.locator(".wa-x")).toContainText("Fundamentele bazelor de date");
  // La 10:00 fix ora a început.
  await at(app, "2026-12-07T10:00:00+02:00");
  await expect(w.locator("header")).toContainText("Acum");
  await at(app, "2026-12-07T14:20:00+02:00");
  await expect(w.getByRole("img", { name: "Mai ai 1 h 40 min" }).first()).toBeAttached();
  await w.getByRole("button", { name: "Am lipsit" }).click();
  await expect(w).toContainText("Absent, mai poți lipsi de 2 ori");
  await undo(app);
  await expect(w).toContainText("Mai poți lipsi de 3 ori");
  await at(app, "2026-12-07T18:00:00+02:00");
  await expect(w.locator("header")).toContainText("Gata pe azi");
  await expect(w.getByRole("img", { name: "Mâine începi la 8:00" }).first()).toBeAttached();
  await at(app, "2026-12-24T10:00:00+02:00");
  await expect(w.locator("header")).toContainText("Azi e liberVacanță de Crăciun");
  await expect(w.getByRole("img", { name: "Mai sunt 11 zile" }).first()).toBeAttached();
  await at(app, "2027-01-19T10:00:00+02:00");
  await expect(w).toContainText("Nimic în program în următoarele două săptămâni.");
  await expect(w.getByRole("button", { name: "Adaugă în orar" })).toBeVisible();
});

test("o absență pusă dinainte e spusă la viitor", async ({ app }) => {
  await app.evaluate(() => {
    fcMark(
      fcStand(1)
        .find((q) => q.id == "TAP|Seminar")
        .sq.find((m) => m.d == "2026-12-07"),
      1,
    );
    save();
    render();
  });
  const row = az(app).locator(".ag", { hasText: "14:00" });
  await expect(row).toContainText("Vei lipsi, mai poți lipsi de 2 ori");
  await row.getByRole("button", { name: "Merg, totuși" }).click();
  await expect(row).toContainText("Mai poți lipsi de 3 ori");
});

test("într-o zi fără program se văd totuși termenele ei", async ({ app }) => {
  await app.evaluate(() => {
    TD().push({ id: 1, n: "Proiect <final>", d: "2026-12-24", h: 12 });
    save();
  });
  await board(app, [["zi", 6, 5]]);
  await at(app, "2026-12-24T10:00:00+02:00");
  await expect(wg(app, "zi")).toContainText("Zi fără program.");
  await wg(app, "zi")
    .getByRole("button", { name: /Proiect <final>/ })
    .click();
  await expect(sheet(app).getByLabel("Ce ai de făcut")).toHaveValue("Proiect <final>");
});

test("„Adaugă rapid”: un rând clar se salvează direct și se poate anula", async ({ app }) => {
  await board(app, [["scrie", 12, 1]]);
  const w = wg(app, "scrie"),
    f = w.getByLabel("Scrie ce adaugi");
  await f.fill("dentist marți la 16");
  await expect(w.getByRole("status")).toContainText("Activitate Dentist, mâine, 16:00–17:00");
  await app.keyboard.press("Enter");
  await expect(toast(app)).toContainText("Adăugat în orar: ma, 8 dec la 16:00");
  await expect(f).toHaveValue("");
  await expect(sheet(app)).toHaveCount(0);
  expect(await app.evaluate(() => S.one.map((q) => q.name))).toEqual(["Dentist"]);
  await undo(app);
  expect(await app.evaluate(() => S.one.length)).toBe(0);
});

test("„Adaugă rapid”: un rând neclar deschide panoul completat; textul rămâne până salvezi", async ({ app }) => {
  await board(app, [["scrie", 12, 1]]);
  const w = wg(app, "scrie"),
    f = w.getByLabel("Scrie ce adaugi");
  // Marți la 12:00 e laboratorul de AC.
  await f.fill("dentist marți la 12");
  await expect(w.getByRole("status")).toContainText("se suprapune cu");
  await w.getByRole("button", { name: "Verifică" }).click();
  await expect(sheet(app).getByLabel("Numele")).toHaveValue("Dentist");
  await expect(sheet(app).getByLabel("Ziua")).toHaveValue("2026-12-08");
  await expect(sheet(app).getByLabel("De la")).toHaveValue("12:00");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(f).toHaveValue("dentist marți la 12");
  await w.getByRole("button", { name: "Verifică" }).click();
  await sheet(app).getByRole("button", { name: "Adaugă în orar" }).click();
  await expect(f).toHaveValue("");
  // Un examen fără oră nu devine pe tăcute o temă.
  await f.fill("examen statistică 20.01");
  await expect(w.getByRole("status")).toContainText("scrie și ora");
});

test("„Adaugă rapid”: ce scrii rămâne la redesenare și nu pornește Bani", async ({ app }) => {
  await board(app, [["scrie", 12, 1]]);
  const f = wg(app, "scrie").getByLabel("Scrie ce adaugi");
  const was = await app.evaluate(() => JSON.stringify(pack()));
  await f.pressSequentially("35 lei Lidl");
  await at(app, "2026-12-07T09:31:00+02:00");
  await expect(f).toHaveValue("35 lei Lidl");
  await expect(f).toBeFocused();
  await expect(wg(app, "scrie").getByRole("status")).toContainText("Cheltuială la");
  expect(await app.evaluate(() => JSON.stringify(pack()))).toBe(was);
});

test("„Săptămâna”: o zi apăsată se deschide în Orar; cea viitoare are zilele ei", async ({ app }) => {
  await board(app, [["sapt", 3, 3]]);
  const w = wg(app, "sapt");
  await expect(w.locator("header")).toContainText("7–13 dec, 30 h");
  await w.getByRole("button", { name: "Miercuri, 9 decembrie: facultate 8 h" }).click();
  await expect(app.locator("#tt h1")).toContainText("Miercuri, 9 decembrie");
  await go(app, "Azi");
  await board(app, [["sapt", 3, 3, { wk: "1" }]]);
  await expect(w.locator("header")).toContainText("Săptămâna viitoare14–20 dec");
  // Duminica dinaintea anului universitar: săptămâna viitoare e prima.
  await at(app, "2026-09-27T10:00:00+03:00");
  await expect(w.locator("header")).toContainText("Săptămâna viitoare28 sep–4 oct");
});

test("„Luna”: mergi la altă lună, iar examenele, turele și zilele libere sunt spuse în cuvinte", async ({ app }) => {
  await app.evaluate(() => {
    woAdd("2027-01-09", 9, 18);
    S.one.push({ id: 9, wk: "2027-01-18", name: "Examen SD", kind: "personal", exam: 1, days: [0], s: 9, e: 11 });
  });
  await board(app, [["luna", 3, 4]]);
  const w = wg(app, "luna");
  await expect(w.locator("header")).toContainText("Decembrie 2026");
  await w.getByRole("button", { name: "Luna următoare" }).click();
  await expect(w.locator("header")).toContainText("Ianuarie 2027");
  await expect(w.getByRole("button", { name: "sâmbătă, 9 ianuarie, tură 9:00–18:00" })).toBeVisible();
  await expect(w.getByRole("button", { name: /^miercuri, 6 ianuarie, Boboteaza/ })).toBeVisible();
  await w.getByRole("button", { name: "luni, 18 ianuarie, Examen SD" }).click();
  await expect(app.locator("#tt h1")).toContainText("Luni, 18 ianuarie");
  await go(app, "Azi");
  // Înapoi doar cât ține anul universitar.
  for (let i = 0; i < 4; i++) await w.getByRole("button", { name: "Luna dinainte" }).click();
  await expect(w.locator("header")).toContainText("Septembrie 2026");
  await expect(w.getByRole("button", { name: "Luna dinainte" })).toBeDisabled();
});

test("„Notiță”: se scrie direct în widget, se anulează și păstrează HTML-ul ca text", async ({ app }) => {
  await board(app, [["nota", 3, 2, { txt: "Cod 4821" }]]);
  const f = wg(app, "nota").getByLabel("Textul notiței");
  await expect(f).toHaveValue("Cod 4821");
  await f.fill("Cod <b>99</b> & altele");
  await at(app, "2026-12-07T09:31:00+02:00");
  await expect(f).toHaveValue("Cod <b>99</b> & altele");
  await f.blur();
  await expect(toast(app)).toContainText("Notița e salvată");
  expect(await app.evaluate(() => S.ui.wg[0].x.txt)).toBe("Cod <b>99</b> & altele");
  await undo(app);
  await expect(f).toHaveValue("Cod 4821");
});

test("„Numărătoare”: fără dată, înainte, în ziua ei și după", async ({ app }) => {
  await board(app, [["pana", 3, 3]]);
  const w = wg(app, "pana");
  await w.getByRole("button", { name: "Alege data" }).click();
  await expect(sheet(app).getByLabel("Data", { exact: true })).toBeVisible();
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await board(app, [["pana", 3, 3, { nm: "Vacanță & <schi>", dt: "2026-12-21", de: "2026-12-01" }]]);
  await expect(w.locator("header")).toContainText("Vacanță & <schi>");
  await expect(w.getByRole("img", { name: "Mai sunt 14 zile din 20" })).toBeVisible();
  await at(app, "2026-12-21T09:00:00+02:00");
  await expect(w.locator(".vn")).toHaveText("azi");
  await at(app, "2027-01-20T09:00:00+02:00");
  await expect(w).toContainText("30de zile");
  await expect(w).toContainText("de la lu, 21 dec 2026");
});

test("„Scurtături”: butoanele alese duc unde spun; fără niciunul, le alegi", async ({ app }) => {
  await board(app, [["scurt", 3, 2, { l: ["chelt", "prez", "tura"] }]]);
  const w = wg(app, "scurt");
  await expect(w.locator(".wa-go button")).toHaveText(["Cheltuială", "Prezență", "Tură nouă"]);
  await w.getByRole("button", { name: "Prezență" }).click();
  await expect(app.locator('#fa .subs [aria-current="page"]')).toHaveText("Prezență");
  await go(app, "Azi");
  await w.getByRole("button", { name: "Cheltuială" }).click();
  await expect(app.locator('#mn input[name="a"]').first()).toBeFocused();
  await go(app, "Azi");
  await board(app, [["scurt", 3, 2, { l: [] }]]);
  await expect(w.getByRole("button", { name: "Alege butoanele" })).toBeVisible();
});
