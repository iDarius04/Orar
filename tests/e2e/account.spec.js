// Contul: deconectare și reconectare fără pierderi, date folosite întâi fără cont, două dispozitive.
const { test, expect, go, sheet } = require("./app.js");

// Un Supabase fals, în pagină: un singur rând în orar_data; ținem minte ce se trimite.
const fakeCloud = (page, row = null) =>
  page.evaluate((first) => {
    window.cloud = { row: first, writes: 0 };
    const q = (table) => {
      const f = { op: "select", where: {} },
        run = () => {
          const c = window.cloud;
          if (table != "orar_data") return { data: null, error: null };
          if (f.op == "select") return { data: c.row ? JSON.parse(JSON.stringify(c.row)) : null, error: null };
          if (f.op == "update" && (!c.row || (f.where.ts != null && +c.row.ts != +f.where.ts)))
            return { data: [], error: null };
          c.writes++;
          c.row = { state: f.val.state, ts: f.val.ts };
          return { data: [{ user_id: "u1" }], error: null };
        },
        b = {
          select: () => b,
          update: (v) => ((f.op = "update"), (f.val = v), b),
          insert: (v) => ((f.op = "insert"), (f.val = v), Promise.resolve(run())),
          eq: (k, v) => ((f.where[k] = v), b),
          maybeSingle: () => Promise.resolve(run()),
          then: (res, rej) => Promise.resolve(run()).then(res, rej),
        };
      return b;
    };
    SB = { from: q, auth: { signOut: async () => {} } };
  }, row);
const login = (page) =>
  page.evaluate(() => {
    UID = "u1";
    window.ready = onUser("test@example.com");
  });
const names = (page) => page.evaluate(() => S.one.map((x) => x.name));
const cloudNames = (page) =>
  page.evaluate(() => (window.cloud.row ? window.cloud.row.state.one.map((x) => x.name) : null));
const add = (page, name) =>
  page.evaluate((n) => {
    quickSave({ type: "own", name: n, d: "2026-12-12", s: 10, e: 11 });
    save();
    render();
  }, name);

test("după deconectare, reconectarea aduce datele înapoi și nu golește contul", async ({ app }) => {
  await fakeCloud(app);
  await login(app);
  await expect(app.locator("#lg")).toBeHidden();
  await add(app, "Curs important");
  await expect.poll(() => cloudNames(app)).toEqual(["Curs important"]);
  await go(app, "Setări");
  await expect(app.locator("#se-cont")).toContainText("test@example.com");
  await expect(app.locator("#se-cont")).toContainText("sincronizat ✓");
  // Renunță, apoi confirmă.
  await app.getByRole("button", { name: "Ieși din cont" }).click();
  await sheet(app).getByRole("button", { name: "Renunță" }).click();
  expect(await app.evaluate(() => UID)).toBe("u1");
  await app.getByRole("button", { name: "Ieși din cont" }).click();
  await sheet(app).getByRole("button", { name: "Ieși din cont" }).click();
  await expect(app.locator("#lg")).toBeVisible();
  expect(await names(app)).toEqual([]);
  const writes = await app.evaluate(() => window.cloud.writes);
  await login(app);
  await expect.poll(() => names(app)).toEqual(["Curs important"]);
  // Lasă timp unei eventuale trimiteri (are întârziere de 700 ms): nu trebuie să plece nimic.
  await app.waitForTimeout(1200);
  expect(await app.evaluate(() => window.cloud.writes)).toBe(writes);
  expect(await cloudNames(app)).toEqual(["Curs important"]);
});

for (const [answer, here, there] of [
  ["Adaugă-le în cont", ["Din cont", "De pe telefon"], ["Din cont", "De pe telefon"]],
  ["Lasă doar datele din cont", ["Din cont"], ["Din cont"]],
])
  test(`datele folosite fără cont: „${answer}”`, async ({ app }) => {
    // Un rând deja existent în cont.
    await add(app, "Din cont");
    const row = await app.evaluate(() => ({ state: strip(pack()), ts: 1000 }));
    await app.evaluate(() => {
      S.one = [];
    });
    await add(app, "De pe telefon");
    await fakeCloud(app, row);
    await login(app);
    await expect(sheet(app)).toContainText("Adaug în cont ce ai aici?");
    await sheet(app).getByRole("button", { name: answer }).click();
    await expect.poll(async () => (await names(app)).sort()).toEqual([...here].sort());
    await expect.poll(async () => (await cloudNames(app)).sort()).toEqual([...there].sort());
  });

test("schimbările făcute între timp pe alt dispozitiv se combină cu cele de aici", async ({ app }) => {
  await fakeCloud(app);
  await login(app);
  await add(app, "Prima");
  await expect.poll(() => cloudNames(app)).toEqual(["Prima"]);
  // Celălalt dispozitiv adaugă ceva; aici adaugi altceva înainte să afli.
  await app.evaluate(() => {
    const r = window.cloud.row;
    r.state.one.push(Object.assign({}, r.state.one[0], { id: 77, name: "De pe laptop" }));
    r.ts = +r.ts + 5;
  });
  await add(app, "De pe telefon");
  await expect.poll(async () => (await names(app)).sort()).toEqual(["De pe laptop", "De pe telefon", "Prima"]);
  await expect.poll(async () => (await cloudNames(app)).sort()).toEqual(["De pe laptop", "De pe telefon", "Prima"]);
});

test("datele noi venite în fundal nu șterg ce scrii și nu închid formularul", async ({ app }) => {
  await fakeCloud(app);
  await login(app);
  await add(app, "Prima");
  await expect.poll(() => cloudNames(app)).toEqual(["Prima"]);
  const remote = (fn) =>
    app.evaluate((name) => {
      const r = window.cloud.row;
      if (name) r.state.one.push(Object.assign({}, r.state.one[0], { id: 77, name }));
      else r.state.one = r.state.one.filter((q) => q.id == 77);
      r.ts = +r.ts + 5;
      return pull();
    }, fn);
  await app.evaluate(() => DO.acNew({ dataset: { v: "own", d: "2026-12-12" } }));
  await sheet(app).getByLabel("Ce faci").fill("Den");
  await remote("De pe laptop");
  expect(await names(app)).toEqual(["Prima", "De pe laptop"]);
  await expect(sheet(app).getByLabel("Ce faci")).toHaveValue("Den");
  await sheet(app).getByLabel("Ce faci").pressSequentially("tist");
  await expect(sheet(app).getByLabel("Ce faci")).toHaveValue("Dentist");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  // Fișa unei activități ștearse pe celălalt dispozitiv se închide singură.
  await app.evaluate(() => DO.ttGo({ dataset: { v: "2026-12-12" } }));
  await app
    .locator("#tt")
    .getByRole("button", { name: /^Prima, activitate/ })
    .click();
  await expect(sheet(app)).toContainText("Prima");
  await remote("");
  await expect(sheet(app)).toBeHidden();
});

test("aspectul pus înapoi la început rămâne așa și pe celelalte dispozitive", async ({ app }) => {
  await fakeCloud(app);
  await login(app);
  await app.evaluate(() => act("Aspect", () => (S.ui = { look: { ac: 228 } })));
  const ui = () => app.evaluate(() => (window.cloud.row ? window.cloud.row.state.ui : null));
  await expect.poll(ui).toEqual({ look: { ac: 228 } });
  // Celălalt dispozitiv ține minte starea de acum ca ultima sincronizată.
  const other = await app.evaluate(() => getBase());
  await go(app, "Setări");
  await app.getByRole("button", { name: "Înapoi la aspectul de la început" }).click();
  await expect.poll(ui).toEqual({});
  expect(
    await app.evaluate((b) => fromOld(window.cloud.row.state, b), other),
    "nu pare scris de varianta veche",
  ).toBeNull();
  // La fel „Anulează” și un import fără aspect.
  await app.evaluate(() => {
    delete S.ui;
    act("Aspect", () => (S.ui = { look: { ac: 28 } }));
    $("toast").querySelector("button").click();
  });
  expect(await app.evaluate(() => S.ui)).toEqual({});
  await app.evaluate(() => {
    S.ui = { look: { ac: 28 } };
    act("Import", () => bkApply(clean({ v: 6, one: [] })));
  });
  expect(await app.evaluate(() => [S.ui, document.documentElement.style.getPropertyValue("--ah")])).toEqual([
    {},
    "160",
  ]);
});

test("la deconectare aspectul revine la cel de la început, și în copia de pe dispozitiv", async ({ app }) => {
  await fakeCloud(app);
  await login(app);
  await app.evaluate(() => act("Aspect", () => (S.ui = { look: { ac: 228 } })));
  expect(await app.evaluate(() => localStorage.getItem("orar-look"))).toContain("228");
  await go(app, "Setări");
  await app.getByRole("button", { name: "Ieși din cont" }).click();
  await sheet(app).getByRole("button", { name: "Ieși din cont" }).click();
  await expect(app.locator("#lg")).toBeVisible();
  expect(
    await app.evaluate(() => [
      localStorage.getItem("orar-look"),
      document.documentElement.style.getPropertyValue("--ah"),
    ]),
  ).toEqual(["{}", "160"]);
});
