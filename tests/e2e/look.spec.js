// Aspectul: contrastul real al culorilor, alegerile din Setări aplicate pe loc, pornirea fără clipire, hârtia.
const { test, expect, start, go, toast, undo, phone } = require("./app.js");

const root = (page) => page.locator("html");
const box = (page) => page.locator("#se-aspect");
const hue = (page) => page.evaluate(() => document.documentElement.style.getPropertyValue("--ah"));
const look = (page) => page.evaluate(() => (S.ui || {}).look || null);
const range = (page, f) => box(page).locator(`input[type=range][data-f=${f}]`);
const pick = (page, group, name) =>
  box(page).getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true }).click();

// Culorile, așa cum le vede un ochi: fiecare variabilă e rezolvată de CSS și desenată pe un canvas de un pixel,
// peste ce are dedesubt. Întoarce perechile care nu ajung la contrastul cerut.
const badPairs = (page, theme) =>
  page.evaluate((th) => {
    const cv = document.createElement("canvas"),
      g = cv.getContext("2d", { willReadFrequently: true }),
      probe = document.body.appendChild(document.createElement("div")),
      css = (v) => {
        probe.style.color = v;
        return getComputedStyle(probe).color;
      },
      px = (...layers) => {
        g.clearRect(0, 0, 1, 1);
        layers.forEach((c) => {
          g.fillStyle = c;
          g.fillRect(0, 0, 1, 1);
        });
        return [...g.getImageData(0, 0, 1, 1).data];
      },
      lum = (p) => {
        const [r, gr, b] = p.map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * gr + 0.0722 * b;
      },
      ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05),
      v = (n) => css(`var(--${n})`),
      bad = {},
      need = (min, name, top, under, at) => {
        const r = ratio(px(...under, top), px(...under));
        if (r < min && !(bad[name] && bad[name].r <= r)) bad[name] = { r: +r.toFixed(2), min, at };
      },
      // Suprafața unui card: capetele gradientului sau culoarea simplă, peste fundal și peste partea lui cea mai colorată.
      card = () => {
        probe.className = "card";
        const st = getComputedStyle(probe),
          stops = st.backgroundImage.match(/(?:oklab|oklch|rgba?|color)\([^()]*\)/g) || [st.backgroundColor];
        probe.className = "";
        return stops.flatMap((c) => [
          [v("desk"), c],
          [v("desk"), v("edge"), c],
        ]);
      },
      hues = [...Array(18)].map((_, i) => i * 20).concat(-1);
    document.documentElement.dataset.theme = th;
    for (const cd of Object.keys(LK_CD))
      for (const ac of hues) {
        lkApply({ ac, cd });
        const at = `accent ${ac}, carduri ${cd}`,
          surf = { desk: [v("desk")], paper: [v("paper")], "paper-2": [v("paper-2")] };
        card().forEach((l, i) => (surf["card " + i] = l));
        for (const s in surf)
          for (const t of ["ink", "ink-2", "ink-3", "pen", "red", "ok", "warn"])
            need(4.5, `${t} pe ${s}`, v(t), surf[s], at);
        for (const t of ["ink", "ink-2", "pen"]) need(4.5, `${t} pe marginea aurei`, v(t), [v("desk"), v("edge")], at);
        for (const [t, s] of [
          ["on-pen", "pen"],
          ["on-pri", "pri-1"],
          ["on-pri", "pri-2"],
          ["pen", "pen-bg"],
          ["on-red", "red"],
          ["on-hl", "hl-class"],
        ])
          need(4.5, `${t} pe ${s}`, v(t), [v(s)], at);
        for (const c of ["field", "k-class", "k-exam"]) need(3, `${c} pe paper`, v(c), [v("paper")], at);
      }
    for (const ac of [160, 300, -1])
      for (let h = 0; h < 360; h += 30) {
        lkApply({ ac, k: Object.fromEntries(Object.keys(LK_K).map((c) => [c, h])) });
        for (const c in LK_K) {
          need(4.5, `on-hl pe hl-${c}`, v("on-hl"), [v("hl-" + c)], "nuanța " + h);
          need(3, `k-${c} pe paper`, v("k-" + c), [v("paper")], "nuanța " + h);
        }
      }
    // Un activitate sau o materie cu culoarea ei (.hl-hue).
    probe.className = "hl hl-hue";
    for (let h = 0; h < 360; h += 30) {
      probe.style.setProperty("--h", h);
      need(4.5, "on-hl pe o culoare aleasă", v("on-hl"), [css("var(--c)")], "nuanța " + h);
      need(3, "o culoare aleasă pe paper", css("var(--c2)"), [v("paper")], "nuanța " + h);
    }
    probe.remove();
    return bad;
  }, theme);

for (const theme of ["dark", "light"])
  test(`textul se citește cu orice accent și orice culoare de categorie (${theme})`, async ({ app }) => {
    test.skip(phone(app), "aceleași culori ca pe ecran mare");
    expect(await badPairs(app, theme)).toEqual({});
  });

// Trage de un cursor până la nuanța dată, fără să dea drumul.
async function drag(page, f, to) {
  const r = range(page, f);
  await r.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await r.boundingBox(),
    at = (h) => b.x + 12 + ((b.width - 24) * h) / 360,
    y = b.y + b.height / 2;
  await page.mouse.move(at(+(await r.inputValue())), y);
  await page.mouse.down();
  await page.mouse.move(at(to), y, { steps: 8 });
}

test("cât tragi de cursor pagina se schimbă pe loc; „Anulează” te duce la culoarea dinainte", async ({ app }) => {
  await go(app, "Setări");
  await drag(app, "ac", 228);
  const h = +(await hue(app));
  expect(Math.abs(h - 228)).toBeLessThan(4);
  await expect(app.locator("#lkname")).toHaveText("Albastru");
  await expect(box(app).getByLabel(/în cifre/)).toHaveValue(String(h));
  // Cât ții apăsat nu se salvează nimic, nici dacă te oprești sau pagina se redesenează.
  await app.waitForTimeout(700);
  await app.evaluate(() => render());
  expect(await hue(app)).toBe(String(h));
  expect(await app.evaluate(() => S.ui)).toBeUndefined();
  await app.mouse.up();
  await expect(toast(app)).toContainText("Culoarea principală: Albastru");
  // Doar aspectul: tabloul din Azi rămâne cel de la început.
  expect(await app.evaluate(() => S.ui)).toEqual({ look: { ac: h } });
  await undo(app);
  expect(await hue(app)).toBe("160");
  expect(await app.evaluate(() => S.ui)).toBeUndefined();
  await expect(range(app, "ac")).toHaveValue("160");
});

test("o schimbare venită de pe alt dispozitiv nu se pierde și nu-ți ia cursorul din mână", async ({ app }) => {
  await go(app, "Setări");
  await drag(app, "work", 120);
  await app.evaluate(() => adopt({ ui: { look: { bg: "grila", ac: 302 } } }));
  expect(await app.evaluate(() => +document.documentElement.style.getPropertyValue("--h-work"))).toBeGreaterThan(110);
  await app.mouse.up();
  await expect.poll(() => hue(app)).toBe("302");
  await expect(root(app)).toHaveAttribute("data-bg", "grila");
  const l = await look(app);
  expect(Math.abs(l.k.work - 120)).toBeLessThan(5);
  expect(l).toEqual({ bg: "grila", ac: 302, k: { work: l.k.work } });
});

test("cu săgețile, mai multe apăsări sunt un singur pas de anulat", async ({ app }) => {
  await go(app, "Setări");
  const r = range(app, "own");
  await r.focus();
  // Trimise dintr-odată: pe un calculator încărcat, așteptarea dintre ele ar trece de pauza care încheie alegerea.
  await Promise.all(Array.from({ length: 6 }, () => app.keyboard.press("ArrowRight")));
  await expect(r).toHaveAttribute("aria-valuetext", "Violet");
  await expect.poll(() => look(app)).toEqual({ k: { own: 292 } });
  await expect(toast(app)).toContainText("Personal: violet");
  await undo(app);
  expect(await look(app)).toBeNull();
  await expect(r).toHaveValue("286");
});

test("două nuanțe schimbate repede una după alta se salvează amândouă; un câmp golit renunță", async ({ app }) => {
  await go(app, "Setări");
  await range(app, "own").focus();
  await app.keyboard.press("ArrowRight");
  await range(app, "task").focus();
  await app.keyboard.press("ArrowRight");
  await expect.poll(() => look(app)).toEqual({ k: { own: 287, task: 43 } });
  await pick(app, "Culoarea principală", "Neutru");
  const n = box(app).getByLabel(/în cifre/);
  await expect(n).toHaveValue("");
  await n.pressSequentially("12");
  expect(await hue(app)).toBe("12");
  await n.press("Backspace");
  await n.press("Backspace");
  await n.blur();
  expect(await look(app)).toEqual({ ac: -1, k: { own: 287, task: 43 } });
  // Nimic rămas pe jumătate: o schimbare venită de pe alt dispozitiv se vede.
  await app.evaluate(() => adopt({ ui: { look: { ac: 302 } } }));
  expect(await hue(app)).toBe("302");
});

test("nuanța scrisă în cifre; una greșită nu strică nimic", async ({ app }) => {
  await go(app, "Setări");
  const n = box(app).getByLabel(/în cifre/);
  await n.fill("28");
  expect(await hue(app)).toBe("28");
  await n.press("Enter");
  expect(await look(app)).toEqual({ ac: 28 });
  await n.fill("900");
  await n.press("Enter");
  await expect(n).toHaveValue("360");
  await n.fill("");
  await n.blur();
  await expect(n).toHaveValue("360");
  expect(await look(app)).toEqual({ ac: 360 });
});

test("un aspect gata făcut schimbă doar culoarea, fundalul, cardurile și colțurile", async ({ app }) => {
  await go(app, "Setări");
  await pick(app, "Spațiere", "Aerisită");
  for (const [name, want] of Object.entries({
    Safir: { ac: 228, bg: "grila", cd: "plin" },
    Chihlimbar: { ac: 74, bg: "grila", cd: "contur", rd: 0 },
    Grafit: { ac: -1, bg: "simplu", cd: "plin", rd: 0 },
    Smarald: {},
  })) {
    await pick(app, "Aspecte gata făcute", name);
    await expect(toast(app)).toContainText("Aspect: " + name);
    expect(await look(app)).toEqual({ dn: 2, ...want });
    await expect(box(app).getByRole("button", { name, exact: true }).first()).toHaveAttribute("aria-pressed", "true");
  }
});

test("fundalul, cardurile, colțurile și spațierea se văd pe loc și sunt acolo de la prima desenare", async ({
  app,
}) => {
  await go(app, "Setări");
  const seen = () =>
    app.evaluate(() => {
      const c = getComputedStyle(document.querySelector("#se-cont"));
      return { r: c.borderTopLeftRadius, p: c.paddingTop, sh: c.boxShadow == "none" };
    });
  expect(await seen()).toEqual({ r: "14px", p: "18px", sh: false });
  await pick(app, "Fundal", "Grilă");
  await pick(app, "Carduri", "Contur");
  await pick(app, "Colțuri", "Drepte");
  await pick(app, "Spațiere", "Compactă");
  await box(app)
    .getByLabel(/^Cadranele și liniile luminează/)
    .uncheck();
  expect(await seen()).toEqual({ r: "5px", p: "14px", sh: true });
  const want = { theme: "dark", bg: "grila", cd: "contur", rd: "0", dn: "0", gl: "0" };
  // Aplicația nu mai pornește deloc, dar aspectul e deja pus: vine din <head>, înaintea foilor de stil.
  await app.route("**/src/js/main.js", (r) => r.abort());
  await app.reload();
  expect(await app.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject(want);
  await app.unroute("**/src/js/main.js");
  await app.reload();
  expect(await app.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject(want);
  const back = box(app).getByRole("button", { name: "Înapoi la aspectul de la început" });
  await back.click();
  expect(await look(app)).toBeNull();
  expect(await seen()).toEqual({ r: "14px", p: "18px", sh: false });
  await expect(back).toBeDisabled();
});

test("te anunță când două categorii au aproape aceeași culoare", async ({ app }) => {
  await go(app, "Setări");
  await expect(box(app)).not.toContainText("se deosebesc greu");
  await range(app, "work").fill("48");
  await expect(box(app)).toContainText("Ture și Termene au aproape aceeași culoare: pe grafice se deosebesc greu.");
});

test("bara laterală se strânge din Setări, iar bifa urmează și butonul ei", async ({ app }) => {
  test.skip(phone(app), "bara laterală există doar pe ecran mare");
  await go(app, "Setări");
  const c = box(app).getByLabel(/^Bara laterală strânsă/);
  await c.check();
  await expect(root(app)).toHaveAttribute("data-mini", "");
  await app.reload();
  await expect(root(app)).toHaveAttribute("data-mini", "");
  await expect(c).toBeChecked();
  await app.getByRole("button", { name: "Desfă meniul" }).click();
  await expect(c).not.toBeChecked();
});

test("bara de sus a telefonului are culoarea fundalului, cu orice accent", async ({ app }) => {
  const far = await app.evaluate(() => {
    const g = document.createElement("canvas").getContext("2d", { willReadFrequently: true }),
      out = [];
    for (const th of ["dark", "light"])
      for (const ac of [-1, 0, 74, 160, 228, 302]) {
        thSet(th);
        lkApply({ ac });
        const p = document.body.appendChild(document.createElement("i"));
        p.style.color = "var(--desk)";
        g.fillStyle = getComputedStyle(p).color;
        p.remove();
        g.fillRect(0, 0, 1, 1);
        const d = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3),
          m = document.querySelector('meta[name="theme-color"]').content,
          t = [1, 3, 5].map((i) => parseInt(m.slice(i, i + 2), 16));
        if (!/^#[0-9a-f]{6}$/.test(m) || d.some((x, i) => Math.abs(x - t[i]) > 1)) out.push([th, ac, d, m]);
      }
    return out;
  });
  expect(far).toEqual([]);
});

const START = { theme: "dark", bg: "aura", cd: "sticla", rd: "1", dn: "1", gl: "1" };
for (const [what, l] of [
  ["stricată", "{stricat"],
  ["cu altceva în ea", '{"ac":"<b>","bg":["grila"],"rd":"x","k":5}'],
])
  test(`pornește cu memoria browserului ${what}`, async ({ page, now }) => {
    await page.addInitScript((v) => {
      localStorage.setItem("orar-look", v);
      localStorage.setItem("orar-theme", "roz");
      localStorage.setItem("orar-rail", "da");
    }, l);
    await start(page, now);
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject(START);
    await expect(root(page)).not.toHaveAttribute("data-mini", /.*/);
    expect(await hue(page)).toBe("160");
    expect(page.errors).toEqual([]);
  });

test("aplicația merge și cu memoria browserului blocată", async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocat", "SecurityError");
      },
    }),
  );
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await page.goto("/");
  expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject(START);
  // Ce alegi ține cel puțin cât e deschisă pagina.
  expect(
    await page.evaluate(() => {
      thSet("light");
      railSet(true);
      lkSync({ ac: 28 });
      return [document.documentElement.dataset.theme, thGet(), railGet()];
    }),
  ).toEqual(["light", "light", true]);
  expect(await hue(page)).toBe("28");
  await page.getByRole("button", { name: "Continuă fără cont" }).click();
  await expect(page.locator("#az h1")).toBeVisible();
  for (const name of ["Orar", "Facultate", "Bani"]) await go(page, name);
  await go(page, "Setări");
  await box(page).getByRole("button", { name: "Safir" }).click();
  await expect(toast(page)).toContainText("Aspect: Safir");
  expect(page.errors).toEqual([]);
});

test("pe hârtie pagina e luminoasă, fără desenul din fundal, apoi revine", async ({ app }) => {
  await app.evaluate(() => {
    S.ui = { look: { ac: 228, bg: "grila" } };
    render();
    window.addEventListener("beforeprint", () => (window.paper = { ...document.documentElement.dataset }));
  });
  await app.pdf();
  expect(await app.evaluate(() => window.paper)).toMatchObject({ theme: "light", bg: "simplu" });
  expect(await app.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject({
    theme: "dark",
    bg: "grila",
  });
});
