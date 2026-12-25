// Widgeturile de sănătate și jurnal: scrise, bifate și numărate direct pe Azi, la orice mărime, cu date și fără.
const { test, expect, go, sheet, toast, undo, phone } = require("./app.js");

const wg = (page, t) => page.locator(`#az .w-${t}`);
// Un tablou doar cu widgeturile date: [felul, coloane, rânduri, pe telefon]; `fn` pune datele, tot în pagină.
async function board(page, list, fn = () => {}) {
  await page.evaluate(fn);
  await page.evaluate((l) => {
    S.ui = { wg: l.map(([t, w, h, p], i) => Object.assign({ id: i + 1, b: 1, t, w, h, o: i }, p ? { p } : {})) };
    save();
    render();
  }, list);
}

test("prioritățile se scriu una după alta, se bifează și se aduc de ieri", async ({ app }) => {
  await board(app, [["prio", 3, 3]], () => ziSet("2026-12-06", "t0", { x: "Sunat la dentist", ok: 0 }));
  const w = wg(app, "prio");
  await w.getByLabel("Prioritatea 1", { exact: true }).fill("Tema <4>");
  await w.getByLabel("Prioritatea 1", { exact: true }).press("Enter");
  // Enter duce direct pe rândul următor.
  await expect(w.getByLabel("Prioritatea 2", { exact: true })).toBeFocused();
  await app.keyboard.type("Mail");
  await app.keyboard.press("Enter");
  await expect(w.getByLabel("Prioritatea 3", { exact: true })).toBeFocused();
  await w.getByRole("checkbox", { name: "Gata: prioritatea 1" }).check();
  await w.getByRole("button", { name: "Adu ce a rămas de ieri" }).click();
  await expect(w.getByLabel("Prioritatea 3", { exact: true })).toHaveValue("Sunat la dentist");
  await expect(w.getByRole("button", { name: /^Adu/ })).toHaveCount(0);
  await undo(app);
  await expect(w.getByLabel("Prioritatea 3", { exact: true })).toHaveValue("");
  await app.reload();
  await expect(w.getByLabel("Prioritatea 1", { exact: true })).toHaveValue("Tema <4>");
  await expect(w.getByRole("checkbox", { name: "Gata: prioritatea 1" })).toBeChecked();
  await expect(w.getByRole("checkbox", { name: "Gata: prioritatea 3" })).toBeDisabled();
  await expect(w).toContainText("Mail");
});

test("ce scrii rămâne acolo când pagina se redesenează", async ({ app }) => {
  await board(app, [
    ["prio", 3, 3],
    ["rand", 4, 2],
    ["obic", 3, 3],
    ["somn", 3, 3],
    ["obiect", 3, 3],
  ]);
  for (const [t, name, text] of [
    ["prio", "Prioritatea 2", "Scriu încă"],
    ["rand", "Rândul de azi", "Zi lungă, dar"],
    ["obic", "Obicei nou", "10 minute de"],
    ["somn", "Ore de somn", "6,"],
    ["obiect", "Obiectiv nou", "Semi"],
  ]) {
    const f = wg(app, t).getByLabel(name, { exact: true });
    await f.click();
    await app.keyboard.type(text);
    // Ceasul paginii redesenează tabloul în fiecare minut; la fel, orice vine de pe alt dispozitiv.
    await app.evaluate(() => tick());
    await expect(f, name).toHaveValue(text);
    await expect(f, name).toBeFocused();
  }
});

test("un obicei adăugat din widgetul gol se bifează și își numără zilele", async ({ app }) => {
  await board(app, [["obic", 3, 3]]);
  const w = wg(app, "obic");
  await w.getByLabel("Obicei nou").fill("Mers <pe jos>");
  await w.getByRole("button", { name: "Adaugă" }).click();
  await expect(w.getByRole("img", { name: "Făcut în 0 din ultimele 14 zile" })).toBeVisible();
  await w.getByLabel("Mers <pe jos>").check();
  await expect(w.getByRole("img", { name: "Făcut în 1 din ultimele 14 zile" })).toBeVisible();
  await app.evaluate(() => {
    const id = S.zi.hab[0].id;
    ["2026-12-06", "2026-12-05"].forEach((d) => ziSet(d, "hb", { [id]: 1 }));
    render();
  });
  await expect(w).toContainText("3 zile la rând");
});

test("mâncarea: adăugată pentru azi, din orice zi ai fi rămas; fără calorii rămân proteinele", async ({ app }) => {
  await board(app, [["manc", 3, 3]]);
  await go(app, "Mâncare");
  await app.locator("#nt").getByRole("button", { name: "Ziua dinainte" }).click();
  await go(app, "Azi");
  const w = wg(app, "manc");
  await w.getByRole("button", { name: "Adaugă o masă" }).click();
  // La 9:30 e vorba de micul dejun.
  await expect(sheet(app).getByRole("heading", { level: 2 })).toHaveText("Adaugă la mic dejun");
  await sheet(app).getByRole("searchbox").fill("ou (l");
  await sheet(app)
    .getByRole("button", { name: /^Ou \(L, ~50 g\)/ })
    .click();
  await sheet(app).getByLabel("Bucăți").fill("3");
  await sheet(app).getByRole("button", { name: "Adaugă", exact: true }).click();
  await expect(w.getByRole("img", { name: "216 kcal din 2.500" })).toBeVisible();
  await expect(w.getByRole("img", { name: "19 g de proteine din 150" })).toBeVisible();
  expect(await app.evaluate(() => S.food.log.map((e) => e.d))).toEqual(["2026-12-07"]);
  await app.evaluate(() => {
    nutSetBody({ hk: 1 });
    render();
  });
  await expect(w).not.toContainText("kcal");
  await expect(w).toContainText("proteine din 150 g");
  await expect(w).toContainText("Grăsimi");
});

test("apa: plus, minus, un pahar apăsat, peste țintă", async ({ app }) => {
  await board(app, [["apa", 3, 3]]);
  const w = wg(app, "apa"),
    n = w.getByLabel("Pahare de apă", { exact: true });
  await w.getByRole("button", { name: "Pahare de apă: mai mult" }).click();
  await expect(n).toHaveValue("1");
  await w.getByRole("button", { name: "5 pahare" }).click();
  await expect(n).toHaveValue("5");
  await expect(w).toContainText("5din 8");
  // Încă o apăsare pe același pahar îl golește.
  await w.getByRole("button", { name: "5 pahare" }).click();
  await expect(n).toHaveValue("4");
  await w.getByRole("button", { name: "Pahare de apă: mai puțin" }).click();
  await expect(n).toHaveValue("3");
  await n.fill("10");
  await n.press("Enter");
  await expect(w.getByRole("button", { name: "10 pahare" })).toHaveAttribute("aria-pressed", "true");
  // E aceeași apă ca în Mâncare.
  await go(app, "Mâncare");
  await expect(app.locator("#nt")).toContainText("10 din 8 pahare");
});

test("sala: următorul antrenament din orar, începutul lui și cel în curs", async ({ app }) => {
  await board(app, [["sala", 4, 3]], () => {
    GD().sch = [{ id: 1, dow: 2, s: 18.5, dur: 60, pl: 1 }];
    GD().ses = [
      { id: 2, d: "2026-12-08", s: 18, e: 19, pl: 2, ex: [{ id: 3, e: 1, st: [[8, 50]] }] },
      { id: 4, d: "2026-12-05", s: 18, e: 19, pl: 1, ex: [{ id: 5, e: 17, st: [[5, 20, 1], [8, 60], [8, 60]] }] }, // prettier-ignore
    ];
  });
  const w = wg(app, "sala");
  await expect(w).toContainText("18:30miercuri");
  await expect(w).toContainText("Full Body A");
  // Setul de încălzire nu se numără.
  await expect(w).toContainText("Seturi săptămâna asta1");
  await w.getByRole("button", { name: /^Mâine Full Body B/ }).click();
  await expect(sheet(app)).toContainText("Full Body B");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await w.getByRole("button", { name: "Începe" }).click();
  await sheet(app).getByRole("button", { name: "Am înțeles, începe" }).click();
  await expect(app.locator("#gy h1")).toHaveText("Full Body A");
  await app.clock.setSystemTime(new Date("2026-12-07T09:52:00+02:00"));
  await go(app, "Azi");
  await expect(w.getByRole("heading")).toHaveText("Antrenament în curs");
  await expect(w).toContainText("22min");
  await expect(w).toContainText("niciun set încă");
  await w.getByRole("button", { name: "Continuă" }).click();
  await expect(app.locator("#gy h1")).toHaveText("Full Body A");
});

test("somnul și paginile se notează pe loc; zilele nenotate sunt goluri, nu zerouri", async ({ app }) => {
  await board(
    app,
    [
      ["somn", 3, 3],
      ["citit", 3, 3],
    ],
    () => {
      ziSet("2026-12-06", "sl", 6);
      ziSet("2026-12-04", "sl", 7);
    },
  );
  const s = wg(app, "somn"),
    h = s.getByLabel("Ore de somn", { exact: true });
  await expect(s).toContainText("Câte ore?");
  // Primul plus pornește de la ținta ta.
  await s.getByRole("button", { name: "Ore de somn: mai mult" }).click();
  await expect(h).toHaveValue("8");
  await expect(s).toContainText("În medie 7 h, în 3 nopți notate");
  await expect(s.getByRole("img", { name: /5 dec: nenotat; Du, 6 dec: 6 ore; Azi: 8 ore/ })).toBeVisible();
  await expect(s.locator(".vb-c")).toHaveCount(14);
  await expect(s.locator(".vb-c > i")).toHaveCount(3);
  await h.fill("7,25");
  await h.blur();
  await expect(s).toContainText("7,25h");
  const c = wg(app, "citit");
  await c.getByRole("button", { name: "Pagini citite: mai mult" }).click();
  await expect(c.getByLabel("Pagini citite", { exact: true })).toHaveValue("5");
  await expect(c.getByRole("img", { name: "5 pagini din 20" })).toBeVisible();
  await c.getByLabel("Cartea pe care o citești").fill("Dune");
  await c.getByLabel("Cartea pe care o citești").press("Enter");
  await app.reload();
  await expect(h).toHaveValue("7,25");
  await expect(c.getByLabel("Cartea pe care o citești")).toHaveValue("Dune");
});

test("starea și energia: un cuvânt din cinci, șters cu a doua apăsare", async ({ app }) => {
  await board(app, [["stare", 3, 3]], () => ziSet("2026-12-05", "md", 2));
  const w = wg(app, "stare"),
    bun = w.getByRole("group", { name: "Starea" }).getByRole("button", { name: "Bine" });
  await bun.click();
  await expect(bun).toHaveAttribute("aria-pressed", "true");
  await w.getByRole("group", { name: "Energia" }).getByRole("button", { name: "Puțină" }).click();
  await expect(w.getByRole("img")).toHaveAttribute(
    "aria-label",
    /Sâ, 5 dec, stare: așa-așa; Du, 6 dec, nenotat; Azi, stare: bine, energie: puțină$/,
  );
  await bun.click();
  await expect(bun).toHaveAttribute("aria-pressed", "false");
});

test("rândul zilei se scrie aici, iar unul mai vechi deschide ziua lui în Jurnal", async ({ app }) => {
  await board(app, [["rand", 4, 3]], () => ziSet("2026-12-06", "ln", "Duminică liniștită."));
  const w = wg(app, "rand");
  await w.getByLabel("Rândul de azi").fill("Prezentarea a mers bine.");
  await w.getByLabel("Rândul de azi").blur();
  await w.getByRole("button", { name: "Ieri Duminică liniștită." }).click();
  await expect(app.locator("#jr h1")).toContainText("Jurnal, ieri");
  await go(app, "Azi");
  await expect(w.getByLabel("Rândul de azi")).toHaveValue("Prezentarea a mers bine.");
});

test("un obiectiv are mereu un singur pas: cel bifat lasă loc următorului", async ({ app }) => {
  await board(app, [["obiect", 3, 3]]);
  const w = wg(app, "obiect");
  await w.getByLabel("Obiectiv nou").fill("Semimaraton");
  await w.getByLabel("Obiectiv nou").press("Enter");
  const step = w.getByLabel("Pasul următor pentru Semimaraton", { exact: true }),
    ok = w.getByRole("checkbox", { name: "Pasul următor pentru Semimaraton e făcut" });
  await expect(ok).toBeDisabled();
  await step.fill("Alerg 5 km");
  await step.press("Enter");
  await ok.check();
  await expect(step).toHaveValue("");
  await expect(w.locator("s")).toHaveText("Alerg 5 km");
  // Bifa scoasă aduce pasul înapoi.
  await ok.uncheck();
  await expect(step).toHaveValue("Alerg 5 km");
  await ok.check();
  await step.fill("Alerg 7 km");
  await step.press("Enter");
  await expect(ok).not.toBeChecked();
  await expect(w.locator("s")).toHaveCount(0);
});

const ALL = ["prio", "obic", "manc", "apa", "sala", "somn", "citit", "stare", "rand", "obiect"];

test("fără date, desenarea nu creează nimic și fiecare acțiune din widgeturi există", async ({ app }) => {
  await board(
    app,
    ALL.map((t) => [t, 3, 3]),
  );
  for (const t of ALL) await expect(wg(app, t)).toBeVisible();
  expect(await app.evaluate(() => [S.zi, S.food, S.gym])).toEqual([undefined, undefined, undefined]);
  // Câmpul și butonul de adăugare încap în cardul gol.
  for (const t of ["obic", "obiect"])
    expect(
      await wg(app, t).evaluate((c) => c.querySelector(".wca .btn").getBoundingClientRect().right <= c.getBoundingClientRect().right), // prettier-ignore
    ).toBe(true);
  await expect(wg(app, "manc")).toContainText("Nimic notat încă.");
  await expect(wg(app, "sala")).toContainText("Niciun antrenament încă.");
  // Și cu date: fiecare buton, câmp și formular are funcția lui.
  await board(
    app,
    ALL.map((t) => [t, 6, 4]),
    LIFE,
  );
  expect(
    await app.evaluate(() => {
      const miss = [];
      [
        ["do", DO],
        ["ch", DOC],
        ["form", DOF],
      ].forEach(([k, reg]) =>
        $("az")
          .querySelectorAll(`.dsh [data-${k}]`)
          .forEach((el) => reg[el.dataset[k]] || miss.push(k + ":" + el.dataset[k])),
      );
      return miss;
    }),
  ).toEqual([]);
});

// Date bogate, cu nume lungi: ce poate avea cineva după un an de folosire.
const LIFE = () => {
  const T = "2026-12-07",
    long = "Recapitulat pentru examenul de statistică matematică și probabilități";
  for (let i = 0; i < 30; i++) {
    const d = azAdd(T, -i);
    if (i % 5 == 4) continue;
    ziSet(d, "sl", 5 + ((i * 7) % 9) / 2);
    ziSet(d, "rd", (i * 13) % 41);
    ziSet(d, "md", 1 + (i % 5));
    ziSet(d, "en", 1 + ((i * 3) % 5));
    ziSet(d, "hb", { 1: 1, [2 + (i % 3)]: 1 });
    ziSet(d, "ln", long);
    WC_T.forEach((t, j) => ziSet(d, t, { x: long, ok: (i + j) % 3 ? 1 : 0 }));
    ND().water[d] = (i * 5) % 12;
  }
  ZD().hab = ["Citit", long.slice(0, 60), "Plimbare", "Fără telefon la masă"].map((n, i) => ({ id: i + 1, n }));
  ZD().goal = [1, 2, 3].map((id) => ({ id, n: long, next: long, ok: id == 2 ? 1 : 0 }));
  ZD().bk = "Un veac de singurătate, ediția aniversară";
  ["b", "l", "d"].forEach((meal, i) => ND().log.push({ id: i + 1, d: T, meal, item: 2 + i, q: 420 }));
  GD().sch = [{ id: 1, dow: 2, s: 18.5, dur: 75, pl: 9 }];
  GD().ses = [0, 2, 4, 6].map((i) => ({
    id: 10 + i,
    d: azAdd(T, -i),
    s: 18,
    e: 19,
    pl: 7,
    ex: SALA_EX.slice(i * 4, i * 4 + 6).map((_, j) => ({ id: j + 1, e: i * 4 + j + 1, st: [[8, 50], [8, 50]] })), // prettier-ignore
  }));
};

test("la orice mărime, conținutul rămâne în card și textul se citește", async ({ app }) => {
  test.setTimeout(60_000);
  const sizes = phone(app)
    ? [
        [3, 2, 1],
        [3, 2, 2],
        [4, 4, 2],
      ]
    : [
        [2, 2],
        [3, 2],
        [2, 3],
        [3, 3],
        [4, 3],
        [3, 4],
        [6, 2],
        [6, 4],
        [12, 2],
        [12, 5],
      ];
  for (const [w, h, p] of sizes) {
    await board(
      app,
      ALL.map((t) => [t, w, h, p]),
      LIFE,
    );
    const bad = await app.evaluate(() =>
      [...document.querySelectorAll("#az .wg")].flatMap((c) => {
        const box = c.getBoundingClientRect(),
          name = c.className;
        return [...c.querySelectorAll(".wgb *")].flatMap((el) => {
          const r = el.getBoundingClientRect(),
            st = getComputedStyle(el),
            text = [...el.childNodes].some((n) => n.nodeType == 3 && n.data.trim());
          if (!r.width || !r.height || st.visibility == "hidden" || el.closest(".sr")) return [];
          const out = [];
          if (r.right > box.right + 1 || r.left < box.left - 1) out.push(`${name}: ${el.className || el.tagName} iese`);
          if (text && parseFloat(st.fontSize) < 12) out.push(`${name}: ${el.textContent} are ${st.fontSize}`);
          return out;
        });
      }),
    );
    expect(bad, `${w}×${h}`).toEqual([]);
  }
});

test("textele tale nu sunt interpretate ca HTML", async ({ app }) => {
  await board(
    app,
    ALL.map((t) => [t, 6, 4]),
    () => {
      const x = '"><img src=x onerror="window.pwned=1"><b>x</b> & \'',
        T = "2026-12-07";
      S.zi = cleanZi({
        d: {
          [T]: { t0: { x, ok: 0 }, t1: { x, ok: 1 }, ln: x },
          "2026-12-06": { ln: x, t2: { x, ok: 0 } },
        },
        hab: [{ id: 1, n: x }],
        goal: [
          { id: 2, n: x, next: x, ok: 0 },
          { id: 3, n: x, next: x, ok: 1 },
        ],
        bk: x,
      });
      S.gym = cleanGym({
        pl: [{ id: 4e8, name: x, it: [] }],
        sch: [{ id: 5, dow: 1, s: 18, dur: 60, pl: 4e8 }],
        ses: [{ id: 6, d: T, pl: 4e8, s: 8, e: 9, ex: [{ id: 7, e: 1, st: [[8, 50]] }] }],
      });
    },
  );
  await expect(wg(app, "sala")).toContainText('"><img src=x');
  await expect(wg(app, "prio").getByLabel("Prioritatea 1", { exact: true })).toHaveValue(/^"><img src=x/);
  await expect(wg(app, "citit").getByLabel("Cartea pe care o citești")).toHaveValue(/^"><img src=x/);
  expect(await app.evaluate(() => [$("az").querySelectorAll("img, b b").length, window.pwned])).toEqual([0, undefined]);
  await expect(toast(app)).toBeHidden();
});
