// Tabloul Azi: aranjat cu mouse-ul, cu degetul și din taste, opțiuni, galerie, panouri, anulare, ce rămâne după reîncărcare.
const { test, expect, go, sheet, toast, undo, phone } = require("./app.js");

const az = (page) => page.locator("#az");
const wg = (page, id) => az(page).locator(`.wg[data-id="${id}"]`);
const grip = (page, id) => wg(page, id).locator(".wgm");
const ids = (page) => page.evaluate(() => wgList(dshBoard()).map((q) => q.id));
const get = (page, id) => page.evaluate((i) => wgGet(i), id);
const custom = (page) => page.evaluate(() => S.ui !== undefined);
const edit = async (page) => {
  await az(page).getByRole("button", { name: "Personalizează" }).click();
  await still(page);
};
// Așteaptă să se oprească widgeturile, ca apăsarea următoare să cadă unde trebuie.
const still = (page) =>
  page.waitForFunction(
    () =>
      !DSH.drag &&
      !document
        .getElementById("az")
        .getAnimations({ subtree: true })
        .some((a) => a.id == "flip"),
  );
const mid = async (loc) => {
  const b = await loc.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
// Același deget sau mouse, cu evenimente adevărate ale browserului: mouse pe calculator, atingere pe telefon.
async function pointer(page) {
  if (!phone(page))
    return {
      down: async (p) => {
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
      },
      move: (p, steps = 8) => page.mouse.move(p.x, p.y, { steps }),
      up: () => page.mouse.up(),
    };
  const cdp = await page.context().newCDPSession(page),
    send = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
  let at = null;
  return {
    down: (p) => send("touchStart", (at = p)),
    move: async (p, steps = 8) => {
      const a = at;
      for (let i = 1; i <= steps; i++)
        await send("touchMove", (at = { x: a.x + ((p.x - a.x) * i) / steps, y: a.y + ((p.y - a.y) * i) / steps }));
    },
    up: () => send("touchEnd"),
  };
}
// Apucă widgetul de mâner și duce colțul lui din stânga sus peste cel al widgetului `to`.
async function carry(page, id, to) {
  await wg(page, id).scrollIntoViewIfNeeded();
  const p = await pointer(page),
    a = await mid(grip(page, id)),
    f = await wg(page, id).boundingBox(),
    t = await wg(page, to).boundingBox();
  await p.down(a);
  await p.move({ x: a.x + t.x - f.x, y: a.y + t.y - f.y });
  await expect(wg(page, id)).toHaveClass(/lift/);
  return p;
}

test("privitul și intrarea în aranjare nu schimbă datele", async ({ app }) => {
  const all = () => app.evaluate(() => [localStorage.getItem("orar-v2"), JSON.stringify(pack())]);
  const was = await all();
  await edit(app);
  await grip(app, 6).click();
  await expect(sheet(app)).toBeVisible();
  await app.keyboard.press("Escape");
  await az(app).getByRole("button", { name: "Adaugă widget" }).click();
  await app.keyboard.press("Escape");
  await az(app).getByRole("button", { name: "Panouri" }).click();
  await app.keyboard.press("Escape");
  // Abia acum, fără niciun panou deschis, Escape încheie aranjarea.
  await expect(az(app).locator(".dsh")).toHaveClass(/ed/);
  await app.keyboard.press("Escape");
  await expect(az(app).locator(".dsh")).not.toHaveClass(/ed/);
  expect(await all()).toEqual(was);
  expect(await custom(app)).toBe(false);
  // Plecarea de pe pagină încheie și ea aranjarea.
  await edit(app);
  await go(app, "Orar");
  await go(app, "Azi");
  await expect(az(app).locator(".dsh")).not.toHaveClass(/ed/);
});

test("tras cu mouse-ul sau cu degetul, widgetul rămâne unde l-ai lăsat și după reîncărcare", async ({ app }) => {
  await edit(app);
  const was = await ids(app);
  const p = await carry(app, 4, 3);
  await expect(az(app).locator(".wgp")).toHaveCount(1);
  // Cât tragi, datele sunt neatinse.
  expect(await custom(app)).toBe(false);
  await p.up();
  await still(app);
  await expect(toast(app)).toContainText("Mutat: Bani azi, locul 3 din 14");
  await expect(sheet(app)).toBeHidden();
  const now = await ids(app);
  expect(now.indexOf(4)).toBe(was.indexOf(3));
  expect(now.filter((x) => x != 4)).toEqual(was.filter((x) => x != 4));
  await app.reload();
  await expect(wg(app, 4)).toBeVisible();
  expect(await ids(app)).toEqual(now);
});

test("prima mutare anulată: ca și cum n-ai fi schimbat nimic", async ({ app }) => {
  await edit(app);
  const p = await carry(app, 4, 3);
  await p.up();
  await still(app);
  expect(await custom(app)).toBe(true);
  await undo(app);
  expect(await custom(app)).toBe(false);
});

test("Escape oprește tragerea, iar ridicarea butonului nu deschide nimic", async ({ app }) => {
  await edit(app);
  const p = await pointer(app),
    a = await mid(grip(app, 3));
  await p.down(a);
  await p.move({ x: a.x + 60, y: a.y + 40 });
  await p.move({ x: a.x + 3, y: a.y + 2 });
  await expect(wg(app, 3)).toHaveClass(/lift/);
  await app.keyboard.press("Escape");
  await expect(wg(app, 3)).not.toHaveClass(/lift/);
  await p.up();
  await still(app);
  await expect(sheet(app)).toBeHidden();
  await expect(az(app).locator(".dsh")).toHaveClass(/ed/);
  expect(await custom(app)).toBe(false);
  // Apăsarea următoare merge din nou.
  await grip(app, 3).click();
  await expect(sheet(app)).toContainText("Muncă");
});

test("ceasul și o sincronizare venite în timpul tragerii nu o strică", async ({ app }) => {
  await edit(app);
  const pull = (fn) =>
    app.evaluate((f) => {
      const o = JSON.parse(JSON.stringify(strip(pack())));
      o.ui = { bd: bdList(), wg: JSON.parse(JSON.stringify(wgAll())) };
      new Function("ui", f)(o.ui);
      adopt(o);
    }, fn);
  let p = await carry(app, 4, 3);
  await app.evaluate(() => tick());
  await expect(wg(app, 4)).toHaveClass(/lift/);
  // Alt dispozitiv a scos primul widget: cel tras ajunge tot înaintea celui de sub el.
  await pull("ui.wg = ui.wg.filter((q) => q.id != 1)");
  await expect(wg(app, 4)).toHaveClass(/lift/);
  await expect(wg(app, 1)).toHaveCount(0);
  const at = await app.evaluate(() => {
    const l = dshShown().filter((w) => w.id != 4);
    return (l[DSH.drag.at] || {}).id;
  });
  await p.up();
  await still(app);
  const now = await ids(app);
  expect(now).toHaveLength(13);
  if (at) expect(now[now.indexOf(4) + 1]).toBe(at);
  // Chiar widgetul tras a fost scos de pe alt dispozitiv: tragerea se oprește.
  p = await carry(app, 5, 2);
  await pull("ui.wg = ui.wg.filter((q) => q.id != 5)");
  await expect(wg(app, 5)).toHaveCount(0);
  expect(await app.evaluate(() => DSH.drag)).toBe(null);
  await p.up();
  await still(app);
  await expect(sheet(app)).toBeHidden();
  expect(await ids(app)).toHaveLength(12);
});

test("lângă marginea ecranului pagina se derulează singură", async ({ app }) => {
  await edit(app);
  const p = await pointer(app),
    a = await mid(grip(app, 2)),
    h = app.viewportSize().height;
  await p.down(a);
  await p.move({ x: a.x, y: h - 20 });
  // Destul de departe ca locul de la început să nu mai fie cel mai apropiat, oricât de repede merge calculatorul.
  await expect.poll(() => app.evaluate(() => scrollY), { timeout: 15_000 }).toBeGreaterThan(600);
  await p.move({ x: a.x, y: h / 2 });
  await p.up();
  await still(app);
  // A ajuns mult mai jos decât ce se vedea la început.
  expect((await ids(app)).indexOf(2)).toBeGreaterThan(5);
});

test("mărimea: de colț pe calculator, jumătate sau toată lățimea pe telefon", async ({ app }) => {
  await edit(app);
  if (phone(app)) {
    await wg(app, 3).getByRole("button", { name: "Pe toată lățimea: Muncă" }).click();
    await expect(toast(app)).toContainText("Pe telefon: Muncă, toată lățimea");
    expect((await get(app, 3)).p).toBe(2);
    await still(app);
    const [w, g] = [await wg(app, 3).boundingBox(), await az(app).locator(".dsh").boundingBox()];
    expect(Math.abs(w.width - g.width)).toBeLessThan(2);
    await undo(app);
    return expect(await custom(app)).toBe(false);
  }
  const p = await pointer(app),
    b = await wg(app, 3).boundingBox(),
    a = { x: b.x + b.width - 8, y: b.y + b.height - 8 };
  await p.down(a);
  await p.move({ x: a.x + b.width * 0.7, y: a.y + 90 });
  await expect(wg(app, 3).locator(".wgs")).toHaveText("5 × 3");
  await p.up();
  await expect(toast(app)).toContainText("Mărime schimbată: Muncă, 5 × 3");
  await still(app);
  await undo(app);
  expect(await custom(app)).toBe(false);
  // Mai mic decât se poate: se oprește la mărimea minimă.
  await wg(app, 6).locator(".wgz").scrollIntoViewIfNeeded();
  const c = await wg(app, 6).boundingBox();
  await p.down({ x: c.x + c.width - 8, y: c.y + c.height - 8 });
  await p.move({ x: c.x + 5, y: c.y + 5 });
  await p.up();
  const [mw, mh] = await app.evaluate(() => [WG.zi.mw, WG.zi.mh]);
  expect(await get(app, 6)).toMatchObject({ w: mw, h: mh });
});

test("pe ecran mediu, trasul în jos schimbă doar înălțimea", async ({ app }) => {
  test.skip(phone(app), "colțul e doar pe ecrane mari");
  await app.setViewportSize({ width: 1000, height: 900 });
  await edit(app);
  const was = await get(app, 9);
  await wg(app, 9).scrollIntoViewIfNeeded();
  const p = await pointer(app),
    b = await wg(app, 9).boundingBox(),
    a = { x: b.x + b.width - 8, y: b.y + b.height - 8 };
  await p.down(a);
  await p.move({ x: a.x, y: a.y - 95 });
  await p.up();
  const now = await get(app, 9);
  expect(now.w).toBe(was.w);
  expect(now.h).toBeLessThan(was.h);
});

test("pe telefon, mânerul ținut apăsat așteaptă tragerea; antetul ținut apăsat deschide opțiunile", async ({ app }) => {
  test.skip(!phone(app), "doar atingere");
  const p = await pointer(app);
  await p.down(await mid(wg(app, 3).locator("h2")));
  await expect(sheet(app)).toContainText("Muncă");
  await p.up();
  await expect(app.locator("#az")).toBeVisible();
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await edit(app);
  const a = await mid(grip(app, 4));
  await p.down(a);
  await app.waitForTimeout(900);
  await expect(sheet(app)).toBeHidden();
  const t = await mid(grip(app, 3));
  await p.move(t);
  await expect(wg(app, 4)).toHaveClass(/lift/);
  await p.up();
  await still(app);
  await expect(sheet(app)).toBeHidden();
  expect((await ids(app)).indexOf(4)).toBeLessThan((await ids(app)).indexOf(3));
});

test("click dreapta pe antet deschide opțiunile", async ({ app }) => {
  test.skip(phone(app), "doar mouse");
  await wg(app, 6).locator("h2").click({ button: "right" });
  await expect(sheet(app)).toContainText("Programul zilei");
});

test("din taste: mută, schimbă mărimea, scoate, opțiuni; focusul rămâne pe widget", async ({ app }) => {
  await edit(app);
  await grip(app, 4).focus();
  await app.keyboard.press("ArrowLeft");
  await expect(grip(app, 4)).toBeFocused();
  await expect(toast(app)).toContainText("Mutat: Bani azi, locul");
  // Mesajul e citit și de un cititor de ecran.
  await expect(toast(app)).toHaveAttribute("role", "status");
  const l = await ids(app);
  expect(l.indexOf(4)).toBeLessThan(l.indexOf(3));
  await app.keyboard.press("Shift+ArrowRight");
  await expect(grip(app, 4)).toBeFocused();
  expect(await get(app, 4)).toMatchObject(phone(app) ? { p: 2 } : { w: 4 });
  // Mutat departe, widgetul se vede în continuare.
  for (let i = 0; i < 9; i++) await app.keyboard.press("ArrowDown");
  await still(app);
  await expect(grip(app, 4)).toBeFocused();
  await expect(grip(app, 4)).toBeInViewport({ ratio: 1 });
  // La capăt spune că nu mai are unde.
  for (let i = 0; i < 12; i++) await app.keyboard.press("ArrowUp");
  await expect(toast(app)).toContainText("nu mai are unde merge");
  await still(app);
  await expect(grip(app, 4)).toBeInViewport({ ratio: 1 });
  await app.keyboard.press("Enter");
  await expect(sheet(app)).toContainText("Bani azi");
  await app.keyboard.press("Escape");
  await expect(grip(app, 4)).toBeFocused();
  const next = await app.evaluate(() => {
    const s = dshShown(),
      i = s.findIndex((w) => w.id == 4);
    return (s[i + 1] || s[i - 1]).id;
  });
  await app.keyboard.press("Delete");
  await expect(wg(app, 4)).toHaveCount(0);
  await expect(grip(app, next)).toBeFocused();
  await expect(toast(app)).toContainText("Scos de pe panou: Bani azi");
  await undo(app);
  await expect(wg(app, 4)).toBeVisible();
});

test("widgeturile alunecă la locul nou, dar nu când ai cerut mai puțină mișcare", async ({ app }) => {
  await edit(app);
  await grip(app, 4).focus();
  const moves = () =>
    app.evaluate(() => {
      dshGrip(4).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      return document
        .getElementById("az")
        .getAnimations({ subtree: true })
        .filter((a) => a.id == "flip").length;
    });
  expect(await moves()).toBeGreaterThan(0);
  await undo(app);
  await still(app);
  await app.emulateMedia({ reducedMotion: "reduce" });
  expect(await moves()).toBe(0);
  expect(await custom(app)).toBe(true);
});

test("opțiunile: titlu, culoare, mărime, telefon, ordine; fiecare se poate anula", async ({ app }) => {
  await edit(app);
  await wg(app, 9).getByRole("button", { name: "Opțiuni: Cheltuieli" }).click();
  const s = sheet(app);
  await s.getByRole("button", { name: "Ultimele 14 zile" }).click();
  // Variantele rămân toate la locul lor după redesenare.
  await expect(s.getByRole("group", { name: "Perioada" }).getByRole("button")).toHaveCount(3);
  await expect(s.getByRole("button", { name: "Ultimele 14 zile" })).toHaveAttribute("aria-pressed", "true");
  await expect(toast(app)).toContainText("Perioada: Ultimele 14 zile");
  expect((await get(app, 9)).x).toEqual({ per: "14" });
  await undo(app);
  expect(await custom(app)).toBe(false);
  await s.getByLabel("Titlul", { exact: true }).fill("Unde s-au dus");
  await s.getByLabel("Titlul", { exact: true }).press("Enter");
  await expect(s.locator("#sheett")).toHaveText("Unde s-au dus");
  await expect(wg(app, 9).locator("h2")).toContainText("Unde s-au dus");
  await s.locator(".wgo-c button").nth(2).click();
  await expect(s.locator(".wgo-c button").nth(2)).toHaveAttribute("aria-pressed", "true");
  await s.getByRole("button", { name: "Ca la început" }).click();
  expect((await get(app, 9)).c).toBeUndefined();
  // Butonul s-a stins, deci focusul trece pe glisor, nu se pierde.
  await expect(s.getByLabel("Altă nuanță")).toBeFocused();
  // O valoare fără efect: câmpul arată din nou ce e în date.
  const w = s.getByRole("textbox", { name: "Lățimea" });
  await w.fill("99");
  await w.press("Enter");
  await expect(w).toHaveValue("12");
  await w.fill("99");
  await w.press("Enter");
  await expect(w).toHaveValue("12");
  await s.getByRole("button", { name: "Lățimea: mai mult" }).click();
  await expect(toast(app)).toContainText("nu poate fi mai lat");
  await s.getByRole("button", { name: "Ascuns" }).click();
  expect(await get(app, 9)).toMatchObject({ n: "Unde s-au dus", w: 12, p: 3 });
  // Urcat până în față, cu focusul păstrat; la capăt trece pe celălalt buton.
  const up = s.getByRole("button", { name: "Mai în față" });
  for (let i = 0; i < 20 && (await up.isEnabled()); i++) await up.click();
  expect((await ids(app))[0]).toBe(9);
  await expect(s.getByRole("button", { name: "Mai în spate" })).toBeFocused();
  await app.reload();
  if (phone(app)) await expect(wg(app, 9)).toHaveCount(0);
  else await expect(wg(app, 9).locator("h2")).toContainText("Unde s-au dus");
});

test("opțiunile oricărui widget rămân întregi la redesenare", async ({ app }) => {
  // Două elemente vecine cu aceeași cheie (data-k) s-ar înlocui unul pe altul în paint().
  const bad = await app.evaluate(() => {
    const out = [];
    Object.keys(WG).forEach((t) => {
      act("", () => bdFill(1, "mic"));
      const has = wgList(1).find((q) => q.t == t);
      if (!has) act("", () => !!wgAdd(t, 1));
      wgOptOpen(wgList(1).find((q) => q.t == t).id);
      const n = $("sheetb").querySelectorAll("*").length;
      sheetDraw();
      if ($("sheetb").querySelectorAll("*").length != n) out.push(t);
      sheetClose();
    });
    return out;
  });
  expect(bad).toEqual([]);
});

test("numerele din opțiuni cad pe valori rotunde, iar lista de scurtături păstrează focusul", async ({ app }) => {
  const s = sheet(app);
  await app.evaluate(() => {
    act("", () => wgSet(3, { x: { tg: 12 } }));
    wgOptOpen(3);
  });
  const tg = () => app.evaluate(() => wgOpts(wgGet(3)).tg);
  await s.getByRole("button", { name: /Ținta de ore.*mai puțin/ }).click();
  expect(await tg()).toBe(10);
  await app.evaluate(() => act("", () => wgSet(3, { x: { tg: 12 } })));
  await s.getByRole("button", { name: /Ținta de ore.*mai mult/ }).click();
  expect(await tg()).toBe(15);
  await app.evaluate(() => {
    let q;
    sheetClose();
    act("", () => !!(q = wgAdd("scurt", 1)));
    wgOptOpen(q.id);
  });
  await s.getByRole("button", { name: "Mai sus: Teme" }).click();
  await expect(s.getByRole("button", { name: "Mai sus: Teme" })).toBeFocused();
  await s.getByRole("button", { name: "Mai sus: Teme" }).click();
  await s.getByRole("button", { name: "Mai sus: Teme" }).click();
  await expect(s.getByRole("button", { name: "Mai jos: Teme" })).toBeFocused();
  await s.getByRole("button", { name: "Scoate: Teme" }).click();
  await expect(s.locator('.chip[data-v="teme"]')).toBeFocused();
});

test("galeria: previzualizări cu datele tale, căutare, ce e deja pe panou", async ({ app }) => {
  await edit(app);
  await az(app).getByRole("button", { name: "Adaugă widget" }).click();
  const s = sheet(app),
    n = await app.evaluate(() => Object.keys(WG).length);
  await expect(s.locator(".gl-i")).toHaveCount(n);
  // Imaginile nu se pot apăsa și nu dublează id-uri din pagină.
  expect(await s.locator(".gl-p > .wgn[inert]").count()).toBe(n);
  expect(
    await app.evaluate(() => {
      const l = [...document.querySelectorAll("[id]")].map((x) => x.id);
      return l.filter((x, i) => l.indexOf(x) != i);
    }),
  ).toEqual([]);
  const q = s.getByLabel("Caută un widget");
  await q.pressSequentially("notita");
  await expect(s.locator(".gl-i h4").first()).toHaveText("Notiță");
  await expect(q).toBeFocused();
  await q.fill("<b>zzz");
  await expect(s.locator(".empty")).toHaveText("Niciun widget nu se potrivește cu „<b>zzz”.");
  await q.fill("programul zilei");
  await s.getByRole("button", { name: "Arată pe panou: Programul zilei" }).click();
  await expect(s).toBeHidden();
  await expect(wg(app, 6)).toBeInViewport();
  await expect(grip(app, 6)).toBeFocused();
  expect(await custom(app)).toBe(false);
  await az(app).getByRole("button", { name: "Adaugă widget" }).click();
  await s.getByRole("button", { name: "Adaugă: Ceas" }).click();
  await expect(toast(app)).toContainText("Adăugat pe panou: Ceas");
  await expect(az(app).locator(".w-ceas")).toBeInViewport();
  await expect(az(app).locator(".w-ceas .wgm")).toBeFocused();
  await undo(app);
  expect(await custom(app)).toBe(false);
});

test("o notiță cere textul la adăugare; HTML-ul scris de tine rămâne text", async ({ app }) => {
  const bad = '<img src=x onerror="window.rau=1">';
  await edit(app);
  await az(app).getByRole("button", { name: "Adaugă widget" }).click();
  await sheet(app).getByRole("button", { name: "Adaugă: Notiță" }).click();
  const s = sheet(app),
    txt = s.getByRole("textbox", { name: "Textul", exact: true });
  await expect(txt).toBeFocused();
  await txt.fill("\n" + bad);
  await txt.blur();
  // Rândul gol de la început nu se pierde la redesenare.
  await expect(txt).toHaveValue("\n" + bad);
  await s.getByLabel("Titlul", { exact: true }).fill(bad);
  await s.getByLabel("Titlul", { exact: true }).blur();
  await expect(toast(app)).toContainText("Titlu nou: <img src=x");
  await expect(s.locator("#sheett")).toContainText("<img src=x");
  await s.getByRole("button", { name: "Fă încă unul la fel" }).click();
  await expect(az(app).locator(".w-nota")).toHaveCount(2);
  await expect(toast(app)).toContainText("Încă unul: <img src=x");
  await app.evaluate((n) => act("", () => bdName(1, n)), '<i>x</i> & "y"');
  await expect(az(app).locator(".subs button").first()).toHaveText('<i>x</i> & "y"');
  await az(app).getByRole("button", { name: "Panouri" }).click();
  await expect(s).toContainText('Schimbă tot panoul „<i>x</i> & "y"”');
  await app.keyboard.press("Escape");
  for (const a of await az(app).locator(".w-nota .wgm").all()) {
    await a.focus();
    await app.keyboard.press("Delete");
    break;
  }
  await expect(toast(app)).toContainText("Scos de pe panou: <img src=x");
  expect(
    await app.evaluate(() => [window.rau, document.querySelectorAll("#main img, #sheet img, #toast img").length]),
  ).toEqual([undefined, 0]);
});

test("panourile: adăugat, redenumit, mutat, schimbat, șters și adus înapoi", async ({ app }) => {
  const s = sheet(app),
    names = () => app.evaluate(() => bdList().map((q) => q.n)),
    tab = (n) => az(app).locator(".subs").getByRole("button", { name: n, exact: true });
  await edit(app);
  await az(app).getByRole("button", { name: "Panou nou" }).click();
  await s.getByLabel("Numele").fill("Sesiune grea");
  await s.getByRole("button", { name: /^Sesiune/ }).click();
  // Alegerea tabloului nu pierde numele scris.
  await expect(s.getByLabel("Numele")).toHaveValue("Sesiune grea");
  await s.getByRole("button", { name: "Adaugă panoul" }).click();
  await expect(tab("Sesiune grea")).toHaveAttribute("aria-current", "page");
  await expect(az(app).locator(".wg")).toHaveCount(9);
  await az(app).getByRole("button", { name: "Panouri" }).click();
  // Primul panou e neatins.
  expect(await app.evaluate(() => wgList(1).length)).toBe(14);
  await s.getByLabel("Numele panoului Sesiune grea").fill("  ");
  await s.getByLabel("Numele panoului Sesiune grea").press("Enter");
  await expect(s.getByLabel("Numele panoului Sesiune grea")).toHaveValue("Sesiune grea");
  await s.getByLabel("Numele panoului Sesiune grea").fill("Examene");
  await s.getByLabel("Numele panoului Sesiune grea").press("Enter");
  await expect(toast(app)).toContainText("Panou redenumit: Examene");
  await s.getByRole("button", { name: "Mută mai în față: Examene" }).click();
  expect(await names()).toEqual(["Examene", "Azi"]);
  await expect(s.getByRole("button", { name: "Mută mai în spate: Examene" })).toBeFocused();
  await s.getByRole("button", { name: "Șterge panoul Examene" }).click();
  await s.getByRole("button", { name: "Renunță" }).click();
  expect(await names()).toEqual(["Examene", "Azi"]);
  await s.getByRole("button", { name: "Șterge panoul Examene" }).click();
  await expect(s).toContainText("cele 9 widgeturi");
  await s.getByRole("button", { name: "Șterge panoul", exact: true }).click();
  await expect(s.locator(".bdl li")).toHaveCount(1);
  // Mesajul stă în panoul deschis, deci anularea se poate apăsa.
  await undo(app);
  expect(await names()).toEqual(["Examene", "Azi"]);
  await s.getByRole("button", { name: "Închide" }).click();
  await expect(az(app).locator(".wg")).toHaveCount(9);
  await app.reload();
  // Panoul deschis e ținut minte pe dispozitiv.
  await expect(tab("Examene")).toHaveAttribute("aria-current", "page");
  await tab("Azi").click();
  await expect(az(app).locator(".wg")).toHaveCount(14);
});

test("tablouri gata făcute, înapoi la cel de la început, umplerea golurilor", async ({ app }) => {
  const s = sheet(app),
    open = () => az(app).getByRole("button", { name: "Panouri" }).click();
  await edit(app);
  await open();
  await s.getByRole("button", { name: /^Esențial/ }).click();
  await expect(az(app).locator(".wg")).toHaveCount(4);
  await undo(app);
  expect(await custom(app)).toBe(false);
  await open();
  await s.getByRole("button", { name: /^Esențial/ }).click();
  await open();
  await s.getByRole("button", { name: /^Cel de la început/ }).click();
  await expect(az(app).locator(".wg")).toHaveCount(14);
  expect(await app.evaluate(() => S.ui)).toEqual({});
  await open();
  await s.getByRole("button", { name: /^Cel de la început/ }).click();
  await expect(toast(app)).toContainText("Panoul e deja așa.");
  await open();
  await s.getByRole("button", { name: "Umple golurile" }).click();
  await expect(toast(app)).toContainText("Nu e niciun gol de umplut.");
  await app.evaluate(() => act("", () => wgSize(6, 5, 4)));
  await open();
  await s.getByRole("button", { name: "Umple golurile" }).click();
  await expect(toast(app)).toContainText("Golurile sunt umplute");
});

test("limitele: spune că nu mai încape, fără să schimbe ceva", async ({ app }) => {
  await app.evaluate(() => {
    act("", () => {
      while (wgAdd("nota", 1));
      while (bdAdd("P"));
    });
    dshGo(1);
  });
  await edit(app);
  await az(app).getByRole("button", { name: "Adaugă widget" }).click();
  await sheet(app).getByRole("button", { name: "Adaugă: Ceas" }).click();
  await expect(toast(app)).toContainText("Ai deja 120 de widgeturi");
  await app.keyboard.press("Escape");
  await az(app).getByRole("button", { name: "Panou nou" }).click();
  await expect(toast(app)).toContainText("Ai deja 12 panouri");
  expect(await app.evaluate(() => [wgAll().length, bdList().length])).toEqual([120, 12]);
});

test("un panou gol spune ce poți face, iar unul ascuns pe telefon spune de ce nu arată nimic", async ({ app }) => {
  await app.evaluate(() => act("", () => bdFill(1, "mic")));
  await app.evaluate(() => act("", () => wgList(1).forEach((w) => wgSet(w.id, { p: 3 }))));
  if (phone(app)) {
    await expect(az(app)).toContainText("Nimic de arătat pe telefon");
    await edit(app);
    await expect(az(app).locator(".wg.off")).toHaveCount(4);
  } else await expect(az(app).locator(".wg")).toHaveCount(4);
  await app.evaluate(() => act("", () => wgList(1).forEach((w) => wgDel(w.id))));
  await expect(az(app)).toContainText("Panoul „Azi” e gol");
  await az(app).getByRole("button", { name: "Adaugă un widget" }).click();
  await expect(sheet(app)).toContainText("Adaugă un widget");
});

test("un widget necunoscut din date nu strică pagina și nu se pierde", async ({ app }) => {
  await app.evaluate(() => {
    act("", () => {
      UI().wg.push(
        { id: 900, b: 1, t: "constructor", w: 3, h: 2, o: 2.5 },
        { id: 901, b: 1, t: "viitor", w: 3, h: 2, o: 3.5 },
      );
    });
  });
  await app.reload();
  await expect(az(app).locator(".wg")).toHaveCount(14);
  await edit(app);
  await grip(app, 4).focus();
  await app.keyboard.press("ArrowLeft");
  expect((await ids(app)).filter((x) => x >= 900)).toEqual([900, 901]);
});

test("butoanele unui card de un rând se pot apăsa toate, nu sunt sub colțul de mărime", async ({ app }) => {
  if (!phone(app)) await app.setViewportSize({ width: 800, height: 900 });
  await edit(app);
  const free = await app.evaluate(() =>
    [...dshNode(1).querySelectorAll(".wgt .ib")].every((b) => {
      const r = b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.right - 5, r.bottom - 5));
    }),
  );
  expect(free).toBe(true);
});

test("nimic nu iese din ecran la nicio lățime, nici la aranjat", async ({ app }) => {
  await app.evaluate(() => act("", () => wgSet(6, { n: "Un titlu foarte lung care nu încape nicăieri" })));
  for (const width of phone(app) ? [320, 390, 640] : [700, 800, 1100, 1440]) {
    await app.setViewportSize({ width, height: 844 });
    for (const ed of [false, true]) {
      await app.evaluate((e) => {
        DSH.ed = e;
        render();
      }, ed);
      expect(
        await app.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        `${width} px`,
      ).toBeLessThanOrEqual(0);
    }
  }
});
