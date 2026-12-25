// Orarul: fișa unei ore (prezență, mutare, anulare), ore adăugate și scoase, suprapuneri, luna, trasul cu mouse-ul.
const { test, expect, go, part, view, sheet, toast, undo, phone } = require("./app.js");

const title = (page) => page.locator("#tt h1");
const block = (page, name) => page.locator("#tt").getByRole("button", { name });
// Deschide fișa unui bloc. Pe telefon, cel prea îngust pentru deget duce întâi la vederea de zi.
async function open(page, el) {
  const slim = phone(page) && (await el.evaluate((b) => b.offsetWidth)) < 36;
  await el.click();
  if (!slim) return;
  await expect(sheet(page)).toBeHidden();
  await expect(el).toBeFocused();
  await el.click();
}
// Coloana unei zile (0 = luni): poziția ei pe ecran, prima oră și înălțimea unei ore.
async function column(page, day) {
  const el = page.locator("#tt .dc").nth(day),
    [from, to] = await el.evaluate((c) => [+c.dataset.s, +c.dataset.e]),
    box = await el.boundingBox();
  return { el, from, x: box.x + box.width / 2, w: box.width, hr: box.height / (to - from) };
}

test.beforeEach(async ({ app }) => {
  await go(app, "Orar");
  await view(app, "Săptămână");
});

test("săptămânile se schimbă cu săgețile și din titlu", async ({ app }) => {
  await expect(title(app)).toContainText("7 – 13 decembrie");
  await expect(app.locator("#tt .sub")).toHaveText("Săptămâna 11, impară");
  await app.getByRole("button", { name: "Săptămâna următoare" }).click();
  await expect(title(app)).toContainText("14 – 20 decembrie");
  await app.getByLabel("Alege săptămâna").selectOption({ label: "21 dec – 27 dec, vacanță de Crăciun" });
  await expect(title(app)).toContainText("21 – 27 decembrie");
  await expect(app.locator("#tt")).toContainText("Vacanță de Crăciun, 21 dec – 3 ian");
  // În vacanță nu apar ore de la facultate.
  await expect(app.locator("#tt .bl")).toHaveCount(0);
  await app.locator("#tt").getByRole("button", { name: "Azi", exact: true }).click();
  await expect(title(app)).toContainText("7 – 13 decembrie");
});

test("absența marcată din fișa orei ajunge în registru și în bloc", async ({ app }) => {
  await block(app, /^Arhitectura calculatoarelor, laborator, marți/).click();
  await expect(sheet(app)).toContainText("DC508, Cantemir (T. Mihali 56)");
  await expect(sheet(app)).toContainText("Mai poți lipsi o dată la laborator");
  await sheet(app).getByRole("button", { name: "Voi lipsi" }).click();
  await expect(sheet(app)).toContainText("Nu mai poți lipsi la laborator în semestrul acesta (1 absență până acum).");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await expect(block(app, /^Arhitectura calculatoarelor, laborator, marți .*, absent/)).toBeVisible();
  await go(app, "Facultate");
  const row = app.locator("#fa section", { hasText: "Arhitectura calculatoarelor" });
  await expect(row).toContainText("Nu mai poți lipsi");
  await expect(row.locator(".q-a")).toHaveCount(1);
  await expect(app.locator("#fa .lead")).toContainText("Nu mai poți lipsi la laboratorul de AC.");
});

test("o oră se mută doar de data asta, se anulează și revine", async ({ app }) => {
  await open(app, block(app, /^Fundamentele bazelor de date, laborator, vineri/));
  await sheet(app).getByText("Mută, anulează sau schimbă ora").click();
  await sheet(app).getByRole("button", { name: "Mută doar de data asta" }).click();
  await sheet(app).getByLabel("Pe data de").fill("2026-12-12");
  await sheet(app).getByLabel("De la").fill("10:00");
  await sheet(app).getByLabel("Până la").fill("09:00");
  await sheet(app).getByRole("button", { name: "Mută doar de data asta" }).click();
  await expect(sheet(app)).toContainText("Ora de final trebuie să fie după ora de început.");
  await sheet(app).getByLabel("Până la").fill("12:00");
  await sheet(app).getByRole("button", { name: "Mută doar de data asta" }).click();
  await expect(toast(app)).toContainText("Mutat pe sâ, 12 dec, la 10:00");
  await view(app, "Săptămână");
  const moved = block(app, /^Fundamentele bazelor de date, laborator, sâmbătă 10:00–12:00, L321, mutat aici/);
  await expect(moved).toBeVisible();
  await expect(block(app, /^Fundamentele bazelor de date, laborator, vineri .*, mutat$/)).toBeVisible();
  await moved.click();
  await sheet(app).getByRole("button", { name: "Pune înapoi la ora obișnuită" }).click();
  await expect(moved).toHaveCount(0);
  // Anulată, apoi adusă înapoi din mesaj.
  await open(app, block(app, /^Fundamentele bazelor de date, laborator, vineri/));
  await sheet(app).getByText("Mută, anulează sau schimbă ora").click();
  await sheet(app).getByRole("button", { name: "Nu se ține de data asta" }).click();
  await expect(block(app, /^Fundamentele bazelor de date, laborator, vineri .*, anulat/)).toBeVisible();
  await undo(app);
  await expect(block(app, /anulat/)).toHaveCount(0);
});

test("o oră scoasă din orar se pune înapoi din Materii", async ({ app }) => {
  const curs = block(app, /^Fundamentele bazelor de date, curs, luni/);
  await curs.click();
  await sheet(app).getByText("Mută, anulează sau schimbă ora").click();
  await sheet(app).getByRole("button", { name: "Scoate din orar în fiecare săptămână" }).click();
  await expect(curs).toHaveCount(0);
  await app.getByRole("button", { name: "Săptămâna următoare" }).click();
  await expect(curs).toHaveCount(0);
  await go(app, "Facultate");
  await part(app, "Materii");
  await app.locator("#fa").getByRole("button", { name: "Pune înapoi" }).click();
  await go(app, "Orar");
  await expect(curs).toBeVisible();
});

test("ora unei materii se schimbă în fiecare săptămână și se revine la orarul facultății", async ({ app }) => {
  await go(app, "Facultate");
  await part(app, "Materii");
  await app
    .locator("#fa")
    .getByRole("button", { name: /^Curs, luni 10:00–12:00/ })
    .click();
  await sheet(app).getByLabel("De la").fill("16:00");
  await expect(sheet(app).getByLabel("Până la")).toHaveValue("18:00");
  await sheet(app).getByRole("button", { name: "Marți" }).click();
  await sheet(app).getByLabel("Sala").fill("5/I");
  await sheet(app).getByRole("button", { name: "Salvează" }).click();
  await go(app, "Orar");
  await expect(block(app, /^Fundamentele bazelor de date, curs, marți 16:00–18:00, 5\/I/)).toBeVisible();
  await go(app, "Facultate");
  await app.locator("#fa").getByRole("button", { name: "Revino la orarul facultății" }).click();
  await go(app, "Orar");
  await expect(block(app, /^Fundamentele bazelor de date, curs, luni 10:00–12:00, 6\/II/)).toBeVisible();
});

test("apăsarea pe un loc liber deschide formularul cu ziua și ora de acolo", async ({ app }) => {
  const sat = await column(app, 5);
  await sat.el.click({ position: { x: sat.w / 2, y: (10.6 - sat.from) * sat.hr } });
  await expect(sheet(app).getByLabel("Data")).toHaveValue("2026-12-12");
  await sheet(app).getByRole("button", { name: "Personal", exact: true }).click();
  await expect(sheet(app).getByLabel("De la")).toHaveValue("10:30");
  await sheet(app).getByRole("button", { name: "Adaugă activitatea" }).click();
  await expect(sheet(app)).toContainText("Scrie un nume.");
  await sheet(app).getByLabel("Ce faci").fill("Dentist & <ceai>");
  await sheet(app).getByRole("button", { name: "Adaugă activitatea" }).click();
  await expect(block(app, /^Dentist & <ceai>, activitate, sâmbătă 10:30–11:30/)).toBeVisible();
  await app.reload();
  await expect(block(app, /^Dentist & <ceai>, activitate/)).toBeVisible();
});

test("o activitate repetată se schimbă doar într-o săptămână sau în toate", async ({ app }) => {
  await app.evaluate(() => DO.acNew({ dataset: { v: "own", d: "2026-12-12" } }));
  await sheet(app).getByLabel("Ce faci").fill("Înot");
  await sheet(app).getByLabel("Se repetă").selectOption({ label: "În fiecare săptămână" });
  await sheet(app).getByRole("button", { name: "Adaugă activitatea" }).click();
  const swim = block(app, /^Înot, activitate, sâmbătă/);
  await swim.click();
  await sheet(app).getByRole("button", { name: "Editează sau mută" }).click();
  await sheet(app).getByLabel("De la").fill("15:00");
  await sheet(app).getByRole("button", { name: "Salvează doar în săptămâna 7 dec" }).click();
  await expect(swim).toHaveAttribute("aria-label", /sâmbătă 15:00–16:00/);
  await app.getByRole("button", { name: "Săptămâna următoare" }).click();
  await expect(swim).toHaveAttribute("aria-label", /sâmbătă 10:00–11:00/);
  await swim.click();
  await sheet(app).getByRole("button", { name: "Șterge din toate săptămânile" }).click();
  await expect(swim).toHaveCount(0);
  await undo(app);
  await expect(swim).toHaveCount(1);
});

test("suprapunerea cu tura se rezolvă mergând la cealaltă semigrupă", async ({ app }) => {
  await app.evaluate(() => {
    woAdd("2026-12-08", 13, 22);
    save();
    render();
  });
  const cx = app.locator("#tt .cx");
  await expect(cx).toContainText("Laborator AC și tura 13:00–22:00");
  await expect(cx).toContainText("Liber la cealaltă semigrupă: mi, 9 dec, 18:00, DC508.");
  await cx.getByRole("button", { name: "Merg atunci" }).click();
  await expect(cx).toHaveCount(0);
  await expect(
    block(app, /^Arhitectura calculatoarelor, laborator, miercuri 18:00–20:00, DC508, mutat aici/),
  ).toBeVisible();
  await undo(app);
  await expect(cx).toHaveCount(1);
  await cx.getByRole("button", { name: "Voi lipsi" }).click();
  await expect(cx).toHaveCount(0);
});

test("luna arată turele, termenele și examenele; o zi apăsată deschide ziua", async ({ app }) => {
  await app.evaluate(() => {
    woAdd("2026-12-08", 13, 22);
    TD().push({ id: 5, n: "Referat", d: "2026-12-10" });
    save();
    render();
  });
  await view(app, "Lună");
  await expect(title(app)).toContainText("Decembrie 2026");
  await expect(block(app, /^marți, 8 decembrie, Muncă 13:00–22:00/)).toBeVisible();
  await block(app, /^joi, 10 decembrie, termen Referat/).click();
  await expect(title(app)).toContainText("Joi, 10 decembrie");
  await expect(app.locator("#tt").getByRole("button", { name: "Termen: Referat" })).toBeVisible();
});

test("un bloc tras cu mouse-ul se mută, iar Escape renunță", async ({ app }) => {
  test.skip(phone(app), "doar cu mouse");
  await app.evaluate(() => {
    quickSave({ type: "own", name: "Dentist", d: "2026-12-12", s: 10, e: 11 });
    save();
    render();
  });
  const drag = async (el, day, hours, end) => {
    // hover() așteaptă să se termine animația blocului.
    await el.hover();
    const a = await el.boundingBox(),
      col = await column(app, day);
    await app.mouse.move(a.x + a.width / 2, a.y + 6);
    await app.mouse.down();
    await app.mouse.move(col.x, a.y + 6 + hours * col.hr, { steps: 6 });
    await end();
  };
  const own = block(app, /^Dentist, activitate/);
  await drag(own, 6, 3, async () => {
    await expect(app.locator(".dgh")).toHaveText("Du 13:00–14:00");
    await app.keyboard.press("Escape");
    await app.mouse.up();
  });
  await expect(own).toHaveAttribute("aria-label", /sâmbătă 10:00–11:00/);
  await drag(own, 6, 3, () => app.mouse.up());
  await expect(own).toHaveAttribute("aria-label", /duminică 13:00–14:00/);
  await expect(sheet(app)).toBeHidden();
  expect(await app.evaluate(() => [S.one.length, Object.keys(S.dx).length])).toEqual([1, 0]);
  // O oră de la facultate se mută doar de data asta; trasă înapoi, excepția dispare.
  await drag(block(app, /^Tehnici avansate de programare, curs, joi/), 3, 2, () => app.mouse.up());
  await expect(toast(app)).toContainText(
    "Mutat doar de data asta: Tehnici avansate de programare, jo, 10 dec, la 12:00",
  );
  await drag(block(app, /^Tehnici avansate de programare, curs, joi .*mutat aici/), 3, -2, () => app.mouse.up());
  expect(await app.evaluate(() => Object.keys(S.dx).length)).toBe(0);
  // O apăsare simplă deschide tot fișa.
  await own.click();
  await expect(sheet(app)).toContainText("Dentist");
});

test("un bloc cu altă oră decât la jumătate și sala schimbată rămân exacte când îl tragi", async ({ app }) => {
  test.skip(phone(app), "doar cu mouse");
  await app.evaluate(() => {
    quickSave({ type: "own", name: "Autobuz", d: "2026-12-12", s: 15 + 40 / 60, e: 16.5 });
    const x = ttFind("2026-12-08|L:AC", wk);
    cxTake(x, cxAlt(x, wk, "2026-12-07")[0]);
    S.dx["2026-12-08|L:AC"].r = "DC999";
    save();
    render();
  });
  const drag = async (el, day, hours) => {
    await el.hover();
    const a = await el.boundingBox(),
      col = await column(app, day);
    await app.mouse.move(a.x + a.width / 2, a.y + 6);
    await app.mouse.down();
    await app.mouse.move(col.x, a.y + 6 + hours * col.hr, { steps: 6 });
    await app.mouse.up();
  };
  await drag(block(app, /^Autobuz/), 6, 0);
  await expect(block(app, /^Autobuz, activitate, duminică 15:40–16:30/)).toBeVisible();
  await drag(block(app, /^Arhitectura calculatoarelor, laborator, miercuri .*mutat aici/), 5, -8);
  await expect(
    block(app, /^Arhitectura calculatoarelor, laborator, sâmbătă 10:00–12:00, DC999, mutat aici/),
  ).toBeVisible();
});

test("grila cuprinde și ce e anulat seara, iar o tură până la miezul nopții se poate muta", async ({ app }) => {
  await app.evaluate(() => {
    S.ser.push({ id: 71, name: "Muncă", kind: "work", days: [6], s: 16, e: 24, par: 0, ex: {}, hue: null });
    S.dx["2026-12-13|P:71"] = { del: 1, u: 1 };
    save();
    render();
  });
  const shift = block(app, /^Muncă, tură, duminică 16:00–24:00/),
    fits = () => shift.evaluate((b) => b.offsetTop + b.offsetHeight <= b.closest(".dc").offsetHeight);
  await expect(shift).toHaveAttribute("aria-label", /anulat/);
  expect(await fits()).toBe(true);
  await app.getByRole("button", { name: "Săptămâna următoare" }).click();
  await shift.click();
  await sheet(app).getByRole("button", { name: "Mută doar de data asta" }).click();
  await expect(sheet(app).getByLabel("Până la")).toHaveValue("00:00");
  // Fără nicio schimbare, tura rămâne la ora ei și nu apare o excepție degeaba.
  await sheet(app).getByRole("button", { name: "Mută doar de data asta" }).click();
  await expect(toast(app)).toBeHidden();
  expect(await app.evaluate(() => Object.keys(S.dx))).toEqual(["2026-12-13|P:71"]);
});

test("focusul rămâne pe loc când apare un termen și nu se pierde după o acțiune", async ({ app }) => {
  const lab = block(app, /^Arhitectura calculatoarelor, laborator, marți/);
  await lab.focus();
  await app.evaluate(() => {
    TD().push({ id: 72, n: "Referat", d: "2026-12-10" });
    woAdd("2026-12-08", 13, 22);
    save();
    render();
  });
  await expect(lab).toBeFocused();
  await app.locator("#tt .cx").getByRole("button", { name: "Voi lipsi" }).press("Enter");
  await expect(app.locator("#tt .cx")).toHaveCount(0);
  await expect(app.getByLabel("Alege săptămâna")).toBeFocused();
  await app.getByRole("button", { name: /^Vezi ziua: joi/ }).press("Enter");
  await expect(app.getByRole("button", { name: /^Joi 10 decembrie/ })).toBeFocused();
});

test("la o oră de la facultate rămâne aleasă o singură zi", async ({ app }) => {
  await app.evaluate(() => DO.acNew({ dataset: { v: "own", d: "2026-12-08" } }));
  const repeat = sheet(app).getByLabel("Se repetă");
  await repeat.selectOption({ label: "În fiecare săptămână" });
  await sheet(app).getByRole("button", { name: "Joi" }).click();
  await repeat.focus();
  await repeat.selectOption({ label: "O singură dată" });
  await expect(repeat).toBeFocused();
  await repeat.selectOption({ label: "În fiecare săptămână" });
  await sheet(app).getByRole("button", { name: "Joi" }).click();
  await sheet(app).getByRole("button", { name: "Oră la facultate" }).click();
  await expect(sheet(app).locator('.acw [aria-pressed="true"]')).toHaveCount(1);
});

test("săptămâna se tipărește pe o singură foaie A4 culcată", async ({ app }) => {
  await app.evaluate(() => {
    woAdd("2026-12-10", 15.5, 24);
    TD().push({ id: 73, n: "Referat", d: "2026-12-10" });
    save();
    render();
  });
  await app.emulateMedia({ media: "print" });
  await expect(app.locator("#nav")).toBeHidden();
  await expect(app.locator("#tt .notes")).toBeHidden();
  const pdf = (await app.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  const [, w, h] = pdf.match(/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
  expect([Math.round(w), Math.round(h)]).toEqual([842, 595]);
});
