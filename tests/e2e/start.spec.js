// Cadrul aplicației: pornirea, navigarea, bara laterală, ordinea paginilor, tema, mesajele și tastele.
const { test, expect, start, go, view, sheet, toast, phone } = require("./app.js");

const PAGES = ["Azi", "Orar", "Facultate", "Muncă", "Bani", "Sală", "Mâncare", "Jurnal", "Setări"];
const html = (page) => page.locator("html");
const title = (page) => page.locator(".pg:visible h1");
const nav = (page) => page.locator("#nav");
// Paginile din navigare, în ordinea de pe ecran.
const pages = (page) => nav(page).locator(".nv:visible > span").allTextContents();
const more = (page) => page.getByRole("button", { name: /^Mai mult/ });
// Tema se schimbă din bara de sus; pe telefon, din „Mai mult”.
async function flipTheme(page) {
  if (!phone(page)) return page.locator("#top").getByRole("button", { name: /^Tema/ }).click();
  await more(page).click();
  await sheet(page)
    .getByRole("button", { name: /^Treci pe tema/ })
    .click();
  await page.keyboard.press("Escape");
}
// Aplicația deschisă din nou, de la început.
async function reopen(page, hash = "") {
  await page.goto("about:blank");
  await page.goto("/" + hash);
}

test("prima pornire cere contul; „fără cont” e ținut minte", async ({ page, now }) => {
  await start(page, now);
  await expect(page.locator("#lg")).toBeVisible();
  await expect(page.locator("#le")).toContainText("continuă fără cont");
  // Cât e deschis ecranul acesta, la aplicația de sub el nu se ajunge cu tastatura.
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !document.activeElement.closest("#nav,#top,#bar,#main,#fab"))).toBe(true);
  }
  await page.getByRole("button", { name: "Continuă fără cont" }).click();
  await expect(page.locator("#lg")).toBeHidden();
  await expect(title(page)).toHaveText("Luni, 7 decembrie");
  await page.reload();
  await expect(title(page)).toHaveText("Luni, 7 decembrie");
  await expect(page.locator("#lg")).toBeHidden();
  await go(page, "Bani");
  expect(page.errors).toEqual([]);
});

for (const theme of ["dark", "light"])
  test(`fiecare pagină se deschide și încape pe ecran (${theme})`, async ({ app }) => {
    if (theme == "light") await flipTheme(app);
    await expect(html(app)).toHaveAttribute("data-theme", theme);
    const fits = async (what) => {
      const [w, max] = await app.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      expect(w, what + " iese din ecran").toBeLessThanOrEqual(max);
    };
    for (const name of PAGES) {
      await go(app, name);
      await expect(title(app)).toBeVisible();
      await expect(app).toHaveTitle(name + " – Orar");
      await fits(name);
    }
    await go(app, "Orar");
    for (const v of ["Zi", "Săptămână", "Lună"]) {
      await view(app, v);
      await fits(v);
    }
  });

test("Înapoi te duce la pagina dinainte, iar reîncărcarea te lasă pe loc", async ({ app }) => {
  await go(app, "Bani");
  await go(app, "Muncă");
  await app.goBack();
  await expect(title(app)).toContainText("Bani");
  await app.reload();
  await expect(title(app)).toContainText("Bani");
  // Un panou deschis nu rămâne peste pagina la care te întorci.
  await go(app, "Facultate");
  await app.evaluate(() => DO.quick());
  await expect(sheet(app)).toBeVisible();
  await app.goBack();
  await expect(sheet(app)).toBeHidden();
});

test("un link cu #pagina deschide direct pagina", async ({ page, now }) => {
  await start(page, now, "#munca");
  await page.getByRole("button", { name: "Continuă fără cont" }).click();
  await expect(title(page)).toHaveText(/^Ture, decembrie 2026/);
});

test("pagina de pornire: ultima deschisă sau cea aleasă de tine; un link are mereu întâietate", async ({ app }) => {
  await go(app, "Muncă");
  await reopen(app);
  await expect(app).toHaveTitle("Muncă – Orar");
  await app.evaluate(() => {
    S.ui = cleanUi({ nav: { st: "m" } });
    save();
  });
  await reopen(app);
  await expect(app).toHaveTitle("Bani – Orar");
  await reopen(app, "#orar");
  await expect(app).toHaveTitle("Orar – Orar");
  // Reîncărcarea nu e o pornire nouă: rămâi unde ești.
  await app.reload();
  await expect(app).toHaveTitle("Orar – Orar");
});

test("paginile stau în ordinea ta, iar una ascunsă se deschide tot din căutare și din adresă", async ({ app }) => {
  expect(await pages(app)).toEqual(phone(app) ? PAGES.slice(0, 5) : PAGES);
  await app.evaluate(() => {
    S.ui = cleanUi({ nav: { o: ["m", "t", "a"], h: ["g", "j"] } });
    save();
    render();
  });
  const on = ["Bani", "Orar", "Azi", "Facultate", "Muncă", "Mâncare"];
  if (phone(app)) {
    expect(await pages(app)).toEqual(on.slice(0, 5));
    await app.getByRole("button", { name: "Mai mult: Mâncare, Setări" }).click();
    await expect(sheet(app).locator(".mnu button")).toHaveText(["Mâncare", "Setări"]);
    await app.keyboard.press("Escape");
  } else expect(await pages(app)).toEqual([...on, "Setări"]);
  // Căutarea o arată și înainte să scrii ceva, și după ce scrii la ce folosește.
  await app.evaluate(() => DO.search());
  await expect(sheet(app).getByRole("button", { name: "Jurnal", exact: true })).toBeVisible();
  await sheet(app).getByRole("searchbox").fill("antrenament");
  await app.keyboard.press("Enter");
  await expect(app).toHaveTitle("Sală – Orar");
  await app.goto("/#jurnal");
  await expect(app).toHaveTitle("Jurnal – Orar");
  expect((await pages(app)).join()).not.toContain("Jurnal");
  // Dacă toate paginile încap în bara de jos, meniul n-ar mai avea ce arăta: butonul lui deschide direct Setările.
  if (!phone(app)) return;
  await app.evaluate(() => {
    S.ui = cleanUi({ nav: { h: ["g", "j", "n"] } });
    render();
  });
  await expect(more(app)).toHaveCount(0);
  await app.locator("#bar").getByRole("button", { name: "Setări" }).click();
  await expect(app).toHaveTitle("Setări – Orar");
});

test("bara laterală se strânge la pictograme: numele apar la cursor, iar alegerea rămâne", async ({ app }) => {
  test.skip(phone(app), "bara laterală există doar pe ecran mare");
  const wide = (await title(app).boundingBox()).x;
  await app.getByRole("button", { name: "Strânge meniul" }).click();
  await expect(html(app)).toHaveAttribute("data-mini", "");
  expect((await title(app).boundingBox()).x).toBeLessThan(wide - 100);
  // Numele nu se mai vede în bară, dar butonul îl are în continuare, pentru cititoarele de ecran.
  const b = nav(app).getByRole("button", { name: "Orar", exact: true });
  await b.hover();
  await expect(app.locator("#tip")).toHaveText("Orar");
  const [at, tip] = [await b.boundingBox(), await app.locator("#tip").boundingBox()];
  expect(tip.x, "explicația nu acoperă pictograma vecină").toBeGreaterThan(at.x + at.width);
  await b.click();
  await expect(app).toHaveTitle("Orar – Orar");
  await app.reload();
  await expect(html(app)).toHaveAttribute("data-mini", "");
  await app.getByRole("button", { name: "Desfă meniul" }).press("Enter");
  await expect(html(app)).not.toHaveAttribute("data-mini", /.*/);
  await expect(app.getByRole("button", { name: "Strânge meniul" })).toBeFocused();
  // Pe un ecran îngust pornește strânsă, dar numai până alegi tu.
  await app.setViewportSize({ width: 1000, height: 700 });
  await expect(html(app)).not.toHaveAttribute("data-mini", /.*/);
  await app.evaluate(() => localStorage.removeItem("orar-rail"));
  await app.reload();
  await expect(html(app)).toHaveAttribute("data-mini", "");
  await app.setViewportSize({ width: 1280, height: 720 });
  await expect(html(app)).not.toHaveAttribute("data-mini", /.*/);
});

test("bara de sus stă pe coloana paginii, iar bara laterală încape și pe un ecran scund", async ({ app }) => {
  test.skip(phone(app), "doar pe ecran mare");
  const edges = (sel) =>
    app
      .locator(sel)
      .boundingBox()
      .then((b) => [Math.round(b.x), Math.round(b.x + b.width)]);
  for (const width of [900, 1100, 1440, 1760, 2000]) {
    await app.setViewportSize({ width, height: 800 });
    expect(await edges(".topw"), width + " px").toEqual(await edges(".pg:visible"));
  }
  for (const mini of [false, true])
    for (const height of [700, 420]) {
      await app.setViewportSize({ width: 1280, height });
      await app.evaluate((m) => {
        railSet(m);
        navDraw();
      }, mini);
      const box = await app.locator(".navc").boundingBox(),
        set = await nav(app).getByRole("button", { name: "Setări" }).boundingBox(),
        list = await app.locator("#navb ul").boundingBox();
      expect(list.y + list.height, "lista nu intră peste Setări").toBeLessThanOrEqual(set.y);
      expect(set.y + set.height, "Setările rămân în bară").toBeLessThanOrEqual(box.y + box.height);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
});

test("pe telefon nimic nu rămâne ascuns sub bara de jos", async ({ app }) => {
  test.skip(!phone(app), "doar pe telefon");
  await app.setViewportSize({ width: 360, height: 740 });
  for (const name of PAGES) {
    await go(app, name);
    await app.evaluate(() => window.scrollTo(0, 1e6));
    const [end, bar] = await app.evaluate(() => {
      const kids = [...document.querySelectorAll(".pg:not([hidden]) :is(button, input, p, li)")]
        // Fără ce e într-o secțiune pliată: are un loc în pagină, dar nu se vede.
        .filter((e) => e.checkVisibility())
        .map((e) => e.getBoundingClientRect().bottom);
      return [Math.max(...kids), $("nav").getBoundingClientRect().top];
    });
    expect(end, name).toBeLessThan(bar);
  }
  for (const b of await app.locator("#nav .nv:visible, #bar button, #fab").all()) {
    const { width, height } = await b.boundingBox();
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  }
});

test("fără nicio alegere tema e cea închisă; ce alegi rămâne, iar „Ca dispozitivul” îl urmează", async ({ app }) => {
  await app.emulateMedia({ colorScheme: "light" });
  await expect(html(app)).toHaveAttribute("data-theme", "dark");
  await flipTheme(app);
  await expect(html(app)).toHaveAttribute("data-theme", "light");
  await app.reload();
  await expect(html(app)).toHaveAttribute("data-theme", "light");
  await go(app, "Setări");
  await app.getByRole("group", { name: "Tema" }).getByRole("button", { name: "Ca dispozitivul" }).click();
  await expect(html(app)).toHaveAttribute("data-theme", "light");
  await app.emulateMedia({ colorScheme: "dark" });
  await expect(html(app)).toHaveAttribute("data-theme", "dark");
  // Butonul din bara de sus spune ce temă e acum și în care te duce.
  if (!phone(app))
    await expect(app.locator("#top").getByRole("button", { name: /^Tema/ })).toHaveAccessibleName(
      "Tema dispozitivului, acum întunecată. Treci pe cea luminoasă.",
    );
  await flipTheme(app);
  await expect(html(app)).toHaveAttribute("data-theme", "light");
});

test("temele de azi și cele restante se numără lângă Facultate", async ({ app }) => {
  const badge = nav(app).locator(".bdg");
  await expect(badge).toHaveCount(0);
  const add = (id, d) =>
    app.evaluate(
      ([i, k]) => {
        TD().push({ id: i, n: "Temă " + i, d: k });
        render();
      },
      [id, d],
    );
  await add(1, "2026-12-07");
  await expect(badge).toHaveText("1 temă pentru azi");
  await expect(badge).not.toHaveClass(/late/);
  await add(2, "2026-12-04");
  await expect(badge).toHaveText("2 teme pentru azi sau restante");
  await expect(badge).toHaveClass(/late/);
  await app.evaluate(() => {
    TD().shift();
    render();
  });
  await expect(badge).toHaveText("1 temă restantă");
});

test("mesajul cu „Anulează” așteaptă cât ții cursorul pe el", async ({ app }) => {
  test.skip(phone(app), "doar cu mouse");
  await app.evaluate(() => act("Tema e adăugată", () => void TD().push({ id: 1, n: "Probă" })));
  await toast(app).hover();
  await app.clock.runFor(20000);
  await expect(toast(app)).toBeVisible();
  await app.mouse.move(5, 5);
  await app.clock.runFor(9000);
  await expect(toast(app)).toBeHidden();
});

test("o pagină care nu se poate desena spune ce poți face, iar restul merge", async ({ app }) => {
  await app.evaluate(() => {
    console.error = () => {};
    PAGES.m.draw = () => {
      throw new Error("sumă <b>stricată</b>");
    };
  });
  await go(app, "Bani");
  await expect(app.locator("#mn")).toContainText("Pagina nu s-a putut afișa");
  await expect(app.locator("#mn")).toContainText("sumă <b>stricată</b>");
  await expect(app.getByRole("button", { name: "Descarcă o copie" })).toBeVisible();
  await go(app, "Muncă");
  await expect(title(app)).toContainText("Ture");
  await go(app, "Bani");
  await app.getByRole("button", { name: "Reîncarcă aplicația" }).click();
  await expect(title(app)).toHaveText(/^Bani, decembrie 2026/);
});

test("„Sari la conținut” e primul la Tab și duce în pagină", async ({ app }) => {
  test.skip(phone(app), "doar cu tastatură");
  // După „Continuă fără cont” focusul e deja în pagină; ordinea de la Tab se vede la o pornire obișnuită.
  await expect(app.locator("#main")).toBeFocused();
  await app.reload();
  await app.keyboard.press("Tab");
  const skip = app.getByRole("link", { name: "Sari la conținut" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await app.keyboard.press("Enter");
  await expect(app.locator("#main")).toBeFocused();
  await expect(title(app)).toHaveText("Luni, 7 decembrie");
});

test("tastele: n adaugă, / caută, t orarul de azi, săgețile săptămâna", async ({ app }) => {
  test.skip(phone(app), "doar cu tastatură");
  await app.keyboard.press("n");
  await expect(sheet(app).getByRole("heading", { name: "Adaugă" })).toBeVisible();
  // În câmp, tastele scriu text.
  await app.keyboard.type("nt/");
  await expect(sheet(app).getByLabel("Scrie pe scurt ce și când")).toHaveValue("nt/");
  await app.keyboard.press("Escape");
  await app.keyboard.press("/");
  await expect(sheet(app).getByRole("heading", { name: "Caută" })).toBeVisible();
  await app.keyboard.press("Escape");
  await app.keyboard.press("t");
  await expect(title(app)).toContainText("7 – 13 decembrie");
  await app.keyboard.press("ArrowRight");
  await expect(title(app)).toContainText("14 – 20 decembrie");
  await app.keyboard.press("t");
  await expect(title(app)).toContainText("7 – 13 decembrie");
});

test("un bloc din orar se deschide de la tastatură, iar Escape îl închide", async ({ app }) => {
  await go(app, "Orar");
  const b = app.locator(".bl").first();
  await b.focus();
  await app.keyboard.press("Enter");
  await expect(sheet(app)).toBeVisible();
  await app.keyboard.press("Escape");
  await expect(sheet(app)).toBeHidden();
  await expect(b).toBeFocused();
});

test("un panou deschis imediat după altul rămâne viu, iar întrebarea așteaptă răspunsul", async ({ app }) => {
  // Browserul anunță închiderea primului panou abia după ce s-a deschis al doilea.
  await app.evaluate(() => DO.search());
  await sheet(app).getByRole("searchbox").fill("tema de proba");
  await app.evaluate(() => {
    TD().push({ id: 5, n: "Temă de probă" });
    sheetDraw();
  });
  await sheet(app)
    .getByRole("button", { name: /^Temă de probă/ })
    .click();
  await expect(sheet(app).getByRole("heading", { name: "Temă" })).toBeVisible();
  await app.waitForTimeout(100);
  // Încă se redesenează: tema ștearsă în altă parte închide panoul sau îi schimbă conținutul.
  expect(await app.evaluate(() => !!SH.draw)).toBe(true);
  await app.evaluate(() => {
    window.said = "încă nimic";
    ask("Sigur?", "Întrebare de probă.", "Da").then((v) => (window.said = v));
  });
  await expect(sheet(app)).toContainText("Întrebare de probă.");
  await app.waitForTimeout(100);
  expect(await app.evaluate(() => window.said)).toBe("încă nimic");
  await sheet(app).getByRole("button", { name: "Da" }).click();
  await expect.poll(() => app.evaluate(() => window.said)).toBe(true);
  await expect(sheet(app)).toBeHidden();
  // Închisă fără răspuns = nu.
  await app.evaluate(() => void ask("Sigur?", "x", "Da").then((v) => (window.said = v)));
  await app.keyboard.press("Escape");
  await expect.poll(() => app.evaluate(() => window.said)).toBe(false);
});

test("după „Anulează” de la tastatură focusul se întoarce unde era; cu mouse-ul nu se mută", async ({ app }) => {
  await go(app, "Setări");
  const undoBtn = toast(app).getByRole("button", { name: "Anulează" }),
    at = () => app.evaluate(() => document.activeElement.getAttribute("aria-label") || document.activeElement.nodeName),
    cut = app.locator("#se-munca").getByRole("button", { name: "Scoate tura 18:00–22:00" }),
    down = app.getByRole("button", { name: "Mută Orar mai jos" });
  // Elementul e tot acolo.
  await down.focus();
  await app.keyboard.press("Enter");
  await undoBtn.focus();
  await app.keyboard.press("Enter");
  await expect(toast(app)).toBeHidden();
  await expect(down).toBeFocused();
  // Rândul a dispărut și a fost desenat din nou.
  await cut.focus();
  await app.keyboard.press("Enter");
  await expect(cut).toHaveCount(0);
  await undoBtn.focus();
  await app.keyboard.press("Space");
  await expect(cut).toBeFocused();
  // Nu mai există deloc: un vecin din aceeași pagină, nu începutul documentului.
  await app.evaluate(() => {
    const b = $("se-munca").querySelector(".rowb, .setl").appendChild(document.createElement("button"));
    b.textContent = "x";
    b.focus();
    toast("Probă", () => {});
    b.remove();
  });
  await undoBtn.focus();
  await app.keyboard.press("Enter");
  expect(await app.evaluate(() => !!document.activeElement.closest("#se-munca"))).toBe(true);
  // Cu mouse-ul sau cu degetul focusul nu e luat din altă parte.
  await app.evaluate(() => {
    document.activeElement.blur();
    toast("Probă", () => {});
  });
  await undoBtn.click();
  await expect(toast(app)).toBeHidden();
  expect(await at()).toBe("BODY");
});

test("redesenarea păstrează focusul și selecția într-un rând mutat în listă", async ({ app }) => {
  const r = await app.evaluate(() => {
    const box = $("main").appendChild(document.createElement("ul")),
      row = (k) => `<li data-k="${k}"><input name="${k}" value="text ${k}"></li>`;
    paint(box, ["a", "b", "c"].map(row).join(""));
    const f = box.querySelector("[name=a]");
    f.focus();
    f.setSelectionRange(1, 3);
    const y = window.scrollY;
    // Fiecare ordine mută alte rânduri; cel cu focusul ajunge și el să fie mutat.
    const seen = ["cba", "bca", "abc", "cab"].map((o) => {
      paint(box, [...o].map(row).join(""));
      return [document.activeElement === f, f.selectionStart, f.selectionEnd, window.scrollY == y];
    });
    // Rândul scos de tot nu primește focusul înapoi, iar un focus din afară nu e atins.
    paint(box, row("b"));
    const gone = document.activeElement === document.body;
    $("main").focus();
    paint(box, row("c") + row("b"));
    const out = document.activeElement === $("main");
    box.remove();
    return { seen, gone, out };
  });
  expect(r).toEqual({ seen: Array(4).fill([true, 1, 3, true]), gone: true, out: true });
});

test("minutul și ziua nouă se văd singure, iar panoul deschis și textul scris rămân", async ({ app }) => {
  const drawn = (k) =>
    app.evaluate((q) => {
      let n = 0;
      const was = PAGES[q].draw;
      PAGES[q].draw = () => (n++, was());
      setTab(q);
      n = 0;
      tick();
      PAGES[q].draw = was;
      return n;
    }, k);
  for (const k of ["a", "t", "f", "g"]) expect(await drawn(k), k).toBe(1);
  for (const k of ["w", "m", "n", "j", "s"]) expect(await drawn(k), k).toBe(0);
  // Trece miezul nopții cu panoul „Adaugă” deschis și un text început.
  await app.evaluate(() => {
    setTab("j");
    DO.quick();
  });
  const f = sheet(app).getByLabel("Scrie pe scurt ce și când");
  await f.pressSequentially("dentist mar");
  await app.clock.setSystemTime(new Date("2026-12-08T00:00:30+02:00"));
  expect(await drawn("j")).toBe(1);
  await expect(f).toBeFocused();
  await expect(f).toHaveValue("dentist mar");
  expect(await f.evaluate((e) => e.selectionStart)).toBe(11);
});
