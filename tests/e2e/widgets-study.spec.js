// Widgeturile de facultate, muncă și bani (src/js/dash/w-study.js): ce arată, ce se poate face din ele și ce spun
// fără date. Calculele au testele lor în tests/unit/widgets-study.test.js.
const { test, expect, go, sheet, toast, undo, phone } = require("./app.js");

const wg = (page, t) => page.locator(".wg.w-" + t);
const MINE = ["teme", "exam", "prez", "medie", "sem", "munca", "ture", "bani", "chelt", "categ", "plati", "bonuri"];
// Pune pe tablou doar widgeturile date: [felul, coloane, rânduri, opțiuni]. p = 2: toată lățimea și pe telefon.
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
const exam = (id, name, d, s, e) =>
  `S.one.push({ id: ${id}, wk: wkey(Math.floor(dayIndex("${d}") / 7)), name: "${name}", kind: "personal", exam: 1, days: [dayIndex("${d}") % 7], s: ${s}, e: ${e} });`;
const MONEY = `Object.assign(MD(), cleanMoney({
  b: { "2026-12": 1000 },
  tx: [
    { id: 1, d: "2026-12-07", amt: 15, cat: "groc", note: "Lidl" },
    { id: 2, d: "2026-12-03", amt: 260, cat: "out", note: "Restaurant" },
    { id: 3, d: "2026-11-04", amt: 80, cat: "groc", note: "Mega" },
  ],
  rec: [
    { id: 11, name: "Chirie", amt: 300, cat: "bills", from: "2026-10", day: 5 },
    { id: 12, name: "Telefon", amt: 35, cat: "bills", from: "2026-10", day: 12 },
  ],
  cats: MDEF.map((c) => ({ id: c[0], name: c[1], color: c[2], sav: c[3], lim: c[0] == "out" ? 250 : null })),
  mv: { cr: { "2026-12": 400 }, tx: [{ id: 21, d: "2026-12-02", amt: 62.5, note: "Kaufland" }] },
}));`;

test("temele: adaugi, bifezi și anulezi din widget; restantele sunt primele, iar restul sunt la o apăsare", async ({
  app,
}) => {
  await board(app, [["teme", 3, 5, { z: "7" }]]);
  const w = wg(app, "teme");
  await expect(w).toContainText("Nimic de făcut");
  await w.getByLabel("Temă nouă").fill("Tema 4 FBD vineri la 12");
  await w.getByRole("button", { name: "Adaugă", exact: true }).click();
  await expect(w.locator(".li")).toContainText("FBD, vi, 11 dec la 12:00, peste 4 zile");
  await app.evaluate(() => {
    TD().push({ id: 1, n: "Eseu", d: "2026-12-05" }, { id: 2, n: "Proiect", d: "2026-12-20" });
    save();
    render();
  });
  await expect(w.locator("header")).toContainText("3 de făcut, 1 restantă");
  await expect(w.locator(".li")).toHaveCount(2);
  await expect(w.locator(".li").first()).toContainText("Eseu");
  await expect(w.locator(".li").first().locator(".bad")).toContainText("acum 2 zile");
  // click(), nu check(): rândul bifat pleacă din listă.
  await w.getByRole("checkbox", { name: "Făcut: Eseu" }).click();
  await expect(w.locator(".li")).toHaveCount(1);
  await undo(app);
  await expect(w.locator(".li")).toHaveCount(2);
  await w.getByRole("button", { name: "Încă 1" }).click();
  await expect(app.locator("#fa")).toContainText("Proiect");
});

test("examenul: zilele rămase, planul de studiu, apoi „azi” cu ora și „acum” cât ține", async ({ app }) => {
  await board(app, [["exam", 4, 4]]);
  const w = wg(app, "exam");
  await expect(w).toContainText("Niciun examen cu dată");
  await app.evaluate(
    exam(1, "Examen Fundamentele bazelor de date", "2027-01-18", 14, 16) +
      exam(2, "Examen Statistică matematică", "2027-01-22", 11, 13) +
      "save(); render()",
  );
  await expect(w.locator("header")).toContainText("FBD, lu 18 ian, 14:00");
  await expect(w.locator(".vg .vn")).toHaveText("42");
  await expect(w.getByRole("img", { name: /^Examen la Fundamentele bazelor de date, peste 42 de zile/ })).toBeVisible();
  await expect(w.locator(".wbl")).toContainText("Statistică matematică");
  await w.getByRole("button", { name: "Plan de studiu" }).click();
  await expect(sheet(app)).toContainText("Plan pentru Fundamentele bazelor de date");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await at(app, "2027-01-18T09:00:00+02:00");
  await expect(w.locator(".vg-n")).toHaveText("azila 14:00");
  await expect(w.locator("header")).toContainText("FBD, azi la 14:00");
  await expect(w).toContainText("Baftă!");
  await at(app, "2027-01-18T15:00:00+02:00");
  await expect(w.locator(".vg-n")).toHaveText("acumpână la 16:00");
  await at(app, "2027-01-18T16:01:00+02:00");
  await expect(w.locator("header")).toContainText("STAT, vi 22 ian, 11:00");
});

test("prezența: cea mai strânsă situație prima, cu cuvinte; un rând deschide registrul lui", async ({ app }) => {
  await board(app, [["prez", 3, 5]]);
  const w = wg(app, "prez"),
    first = w.locator(".wbp button").first();
  await expect(w.locator("header")).toContainText("Nicio absență până acum");
  await app.evaluate(() => {
    const q = fcStand(1).find((y) => y.id == "ENG|Seminar");
    q.sq
      .filter((m) => !m.free)
      .slice(0, 4)
      .forEach((m) => fcMark(m, 1));
    save();
    render();
  });
  await expect(w.locator("header .bad")).toHaveText("Peste limită la ENG");
  await expect(first).toHaveAccessibleName("Seminar la Limba engleză: peste limită cu 1");
  await expect(first).toContainText("peste cu 1");
  await expect(first.locator(".wbo .on")).toHaveCount(4);
  await first.click();
  await expect(sheet(app).getByRole("heading", { name: "Limba engleză" })).toBeVisible();
  // Prima absență din registru, marcată recuperată: widgetul se schimbă pe loc, sub panou.
  await sheet(app)
    .getByRole("group")
    .filter({ has: app.locator('[aria-pressed="true"]', { hasText: "Absent" }) })
    .first()
    .getByRole("button", { name: "Recuperat" })
    .click();
  await expect(w.locator("header")).toContainText("Nu mai poți lipsi la 1 din 12");
});

test("prezența pe un card mare arată fiecare întâlnire în săptămâna ei", async ({ app }) => {
  test.skip(phone(app), "pe telefon rămân punctele");
  await app.evaluate(() => fcMark(fcStand(1).find((y) => y.id == "AC|Laborator").sq[0], 1));
  await board(app, [["prez", 6, 5]]);
  const row = wg(app, "prez").getByRole("button", { name: /^Laborator la Arhitectura/ });
  await expect(row.locator(".wbsq i")).toHaveCount(14);
  await expect(row.locator(".wbsq .a")).toHaveAttribute("data-tip", "ma 29 sep: absent");
});

test("media și semestrul, inclusiv în vacanță, sesiune și vara", async ({ app }) => {
  await board(app, [
    ["medie", 3, 3],
    ["sem", 3, 4],
  ]);
  const m = wg(app, "medie"),
    s = wg(app, "sem");
  await m.getByRole("button", { name: "Trece o notă" }).click();
  await expect(app.locator('#fa .subs [aria-current="page"]')).toHaveText("Note");
  await go(app, "Azi");
  await app.evaluate(() => {
    FA().gr = { ENG: { g: 10 }, BLFP: { g: 8 }, SD: { g: 4 } };
    save();
    render();
  });
  // (10 × 3 + 8 × 5 + 4 × 5) / 13
  await expect(
    m.getByRole("img", { name: /^Media ponderată 6,92 din 10, din 3 note, 13 din 33 de credite/ }),
  ).toBeVisible();
  await expect(m.locator(".wbgr .bad")).toHaveText("4");
  await expect(s.locator("header")).toContainText("Semestrul ISăptămână impară");
  await expect(s.locator(".vg-n")).toHaveText("11din 14 săptămâni");
  await expect(s.locator(".wbe li").first()).toContainText("Vacanță de Crăciun21 dec – 3 ianpeste 14 zile");
  await at(app, "2026-12-24T10:00:00+02:00");
  await expect(s.locator("header")).toContainText("Vacanță de CrăciunCursurile încep lu 4 ian");
  await expect(s.locator(".vg-n")).toHaveText("11zile rămase");
  await at(app, "2027-01-20T10:00:00+02:00");
  await expect(s.locator("header")).toContainText("Sesiune de examenePână du 7 feb");
  await at(app, "2027-08-20T10:00:00+03:00");
  await expect(s.locator("header")).toContainText("Vacanță de varăPână du 3 oct");
  await expect(m.locator(".vg .vn")).toHaveText("6,92");
});

test("munca: orele plătite față de țintă sau de luna trecută, făcute și care urmează", async ({ app }) => {
  await board(app, [
    ["munca", 4, 3],
    ["ture", 4, 3],
  ]);
  const m = wg(app, "munca"),
    t = wg(app, "ture");
  await expect(m).toContainText("Nicio tură luna asta");
  await app.evaluate(() => {
    woAdd("2026-11-12", 13, 22);
    woAdd("2026-12-01", 9, 18);
    woAdd("2026-12-08", 13, 22);
    woAdd("2026-12-12", 9, 18);
    WD().rate = 30;
    save();
    render();
  });
  await expect(m.locator("header")).toContainText("Muncă, luna asta3 ture, cam 720 lei");
  await expect(m.locator(".vg-n")).toHaveText("24hluna trecută 8 h");
  await expect(m.locator(".wbk")).toContainText("Făcute8 hUrmează16 h");
  await expect(t.locator("header")).toContainText("16 h plătite în următoarele 2 ture, cam 480 lei");
  await expect(t.locator(".wbr").first()).toContainText("mâine13:00–22:00peste laborator AC8 h");
  await t.locator(".wbr").first().click();
  await expect(sheet(app)).toContainText("Se suprapune cu laboratorul de Arhitectura calculatoarelor");
  await sheet(app).getByRole("button", { name: "Închide" }).click();
  await board(app, [["munca", 4, 3, { tg: 40, per: "s" }]]);
  await expect(m.locator("header")).toContainText("Muncă, săptămâna asta2 ture");
  await expect(m.locator(".vg-n")).toHaveText("16hdin 40 h");
  await expect(m.locator(".wbk")).toContainText("Până la țintă24 h");
});

test("banii: fără buget duce la buget; apoi partea zilei, depășirea zilei și a lunii", async ({ app }) => {
  await board(app, [["bani", 4, 3]]);
  const w = wg(app, "bani");
  await w.getByRole("button", { name: "Pune bugetul" }).click();
  await expect(app.locator('#mn form[data-form="moBud"] input')).toBeFocused();
  await go(app, "Azi");
  await app.evaluate(() => {
    MD().b["2026-12"] = 1000;
    MD().tx.push({ id: 3, d: "2026-12-07", amt: 15, cat: "groc", note: "Lidl" });
    save();
    render();
  });
  // 1.000 lei în 25 de zile = 40 pe zi, minus 15 cheltuiți azi.
  await expect(w).toContainText("Azi mai poți cheltui 25 lei.");
  await expect(w.locator(".vg-n")).toHaveText("25leimai poți azi");
  await expect(w.locator("header")).toContainText("Rămân 985 lei din 1.000 lei");
  await expect(w.getByRole("img", { name: "Bugetul lunii, folosit 2%; ziua 7 din 31" })).toBeVisible();
  await app.evaluate(() => {
    MD().tx.push({ id: 4, d: "2026-12-07", amt: 45, cat: "fun", note: "Film" });
    save();
    render();
  });
  await expect(w.locator(".vg-n")).toHaveText("20leipeste partea de azi");
  await app.evaluate(() => {
    MD().tx.push({ id: 5, d: "2026-12-06", amt: 1000, cat: "shop", note: "Laptop" });
    save();
    render();
  });
  await expect(w.locator("header .bad")).toHaveText("Peste bugetul de 1.000 lei");
  await expect(w).toContainText("Ai depășit bugetul lunii cu 60 lei.");
});

test("cheltuielile pe zile sau adunate, categoriile cu plafon și bonurile", async ({ app }) => {
  await app.evaluate(MONEY);
  await board(app, [
    ["chelt", 5, 3],
    ["categ", 4, 3],
    ["bonuri", 4, 3],
  ]);
  const c = wg(app, "chelt");
  await expect(c.locator("header")).toContainText("275 lei luna asta, cam 39 lei pe zi");
  await expect(c.locator(".vb-c")).toHaveCount(31);
  await expect(c.locator(".vb-c.on")).toHaveAttribute("data-tip", "lu 7 dec: 15 lei");
  await expect(c.locator(".wbln")).toHaveText("Mai ai 16 lei pe zi până la 31 dec");
  const g = wg(app, "categ").locator("li");
  await expect(g.nth(0)).toContainText("Facturi și chirie335 lei");
  await expect(g.nth(1)).toContainText("Mâncat în oraș260 leipeste cu 10 lei");
  await expect(wg(app, "bonuri").locator(".vg-n")).toHaveText("337,50leidin 400 lei");
  await board(app, [["chelt", 5, 3, { f: "l" }]]);
  await expect(c.locator("header")).toContainText("275 lei luna asta, cu 195 lei mai mult decât luna trecută până azi");
  await expect(c.locator(".vl-o")).toHaveCount(1);
  await expect(c.locator(".vk")).toContainText("Luna trecută");
});

test("plata fixă se bifează în luna de acum, chiar dacă Bani a rămas la altă lună", async ({ app }) => {
  await app.evaluate(MONEY + 'mkey = "2026-10"');
  await board(app, [["plati", 4, 3]]);
  const w = wg(app, "plati");
  await expect(w.locator("header")).toContainText("Mai ai de plătit 335 lei");
  await expect(w.locator(".wbr").first()).toContainText("Chirietrebuia plătită acum 2 zile300 lei");
  await w.getByRole("checkbox", { name: "Plătită: Chirie" }).check();
  await expect(toast(app)).toContainText("Plătită: Chirie");
  await expect(w.locator("header")).toContainText("Mai ai de plătit 35 lei");
  expect(await app.evaluate(() => [MD().rec[0].paid, mkey])).toEqual([["2026-12"], "2026-10"]);
  await undo(app);
  await expect(w.locator("header")).toContainText("Mai ai de plătit 335 lei");
  await w.getByRole("checkbox", { name: "Plătită: Chirie" }).check();
  await w.getByRole("checkbox", { name: "Plătită: Telefon" }).check();
  await expect(w.locator("header")).toContainText("Toate sunt plătite, 335 lei");
});

test("cu sumele ascunse, nicio sumă nu rămâne în text, explicații sau descrieri", async ({ app }) => {
  await app.evaluate(MONEY + 'woAdd("2026-12-08", 13, 22); WD().rate = 30; mhide = true;');
  const all = MINE.map((t) => [t, 6, 5]);
  for (const list of [all, [["chelt", 6, 5, { f: "l" }]], MINE.map((t) => [t, 3, 2])]) {
    await board(app, list);
    const seen = await app.evaluate(() => $("az").innerHTML.replace(/style="[^"]*"/g, ""));
    expect(seen).toContain("•••• lei");
    expect(seen.replace(/<[^>]*>/g, "").match(/\d[\d.,]*\s*lei/g)).toBeNull();
    expect(seen.match(/\d[\d.,]*\s*lei/g)).toBeNull();
  }
});

test("desenarea nu creează stare, iar fiecare mărime încape pe ecran, cu date și fără", async ({ app }) => {
  const sizes = () =>
    app.evaluate((mine) => {
      const over = [];
      const was = JSON.stringify(pack());
      for (const big of [0, 1, 2])
        for (const t of mine) {
          const g = WG[t],
            [w, h] = [
              [g.mw, g.mh],
              [g.w, g.h],
              [12, 8],
            ][big],
            keep = S.ui;
          S.ui = { wg: [{ id: 1, b: 1, t, w, h, o: 0, p: big ? 2 : 1 }] };
          render();
          const box = document.querySelector(".wg.w-" + t),
            body = box.querySelector(".wgb");
          if (/nu s-a putut/.test(box.textContent)) over.push(t + ": eroare");
          if (body.scrollWidth > body.clientWidth + 1) over.push(`${t} ${w}×${h}: iese pe lățime`);
          S.ui = keep;
        }
      if (document.documentElement.scrollWidth > innerWidth) over.push("pagina iese din ecran");
      return { over, same: JSON.stringify(pack()) == was };
    }, MINE);
  expect(await sizes()).toEqual({ over: [], same: true });
  await app.evaluate(
    MONEY +
      exam(1, "Examen Fundamentele bazelor de date", "2027-01-18", 14, 16) +
      exam(2, "Examen cu un nume neobișnuit de lung, scris de tine", "2027-01-22", 11, 13) +
      `woAdd("2026-12-08", 13, 22); woAdd("2026-12-12", 9, 18);
       TD().push({ id: 1, n: "Tema 4 cu un titlu lung cât să treacă pe rândul următor", d: "2026-12-10", h: 12, c: "FBD" });
       FA().gr = { ENG: { g: 10 }, FBD: { comp: [{ id: 5, n: "Laborator", p: 40, v: 9 }] } };
       save(); render()`,
  );
  expect(await sizes()).toEqual({ over: [], same: true });
});

test("HTML scris în nume rămâne text în toate widgeturile", async ({ app }) => {
  await app.evaluate(() => {
    const x = '"><img src=x onerror="window.pwned=1"> & \'';
    S = Object.assign(
      freshState(),
      clean({
        v: 6,
        one: [
          { id: 1, wk: "2026-12-07", name: x, kind: "work", days: [1], s: 13, e: 22 },
          { id: 2, wk: "2027-01-18", name: "Examen " + x, exam: 1, days: [0], s: 9, e: 11 },
          { id: 3, wk: "2027-01-18", name: "Examen " + x, exam: 1, days: [3], s: 9, e: 11 },
        ],
        todo: [{ id: 4, n: x, d: "2026-12-10" }],
        cfg: { tt: { add: [{ id: 5, name: x, k: "Laborator", d: 1, s: 14, e: 16, r: x, t: x }], hide: [] } },
        money: {
          b: { "2026-12": 1000 },
          cats: [{ id: "groc", name: x, color: "#4caf50", lim: 3 }],
          tx: [{ id: 6, d: "2026-12-07", amt: 5, cat: "groc", note: x }],
          rec: [{ id: 7, name: x, amt: 5, cat: "groc", from: "2026-12", day: 9 }],
          mv: { cr: { "2026-12": 50 }, tx: [{ id: 8, d: "2026-12-07", amt: 5, note: x }] },
        },
      }),
      { ts: 5 },
    );
  });
  for (const size of [
    [6, 5],
    [3, 3],
  ]) {
    await board(
      app,
      MINE.map((t) => [t, ...size]),
    );
    expect(await app.evaluate(() => [document.querySelectorAll("#az img").length, window.pwned])).toEqual([
      0,
      undefined,
    ]);
  }
  await expect(wg(app, "plati")).toContainText("<img src=x");
  await expect(wg(app, "exam")).toContainText("<img src=x");
});

test("în sesiune prezența nu mai spune cât poți lipsi, ci dacă ai prezențele făcute", async ({ app }) => {
  await board(app, [["prez", 5, 3]]);
  await at(app, "2027-01-19T10:00:00+02:00");
  const w = wg(app, "prez");
  await expect(w.locator("header")).toContainText("Ai prezențele făcute");
  await expect(w.locator(".wbp button").first()).toHaveAccessibleName(/: prezențe făcute$/);
  await expect(w).not.toContainText("mai ai");
});

test("pe telefon, rândurile și bifele din widgeturi au o țintă de cel puțin 44 px", async ({ app }) => {
  test.skip(!phone(app), "doar pe ecran tactil");
  await app.evaluate(() => {
    TD().push({ id: 1, n: "Eseu" });
    woAdd("2026-12-08", 13, 22);
  });
  await board(app, [
    ["teme", 3, 5],
    ["ture", 4, 3],
    ["prez", 5, 3],
    ["luna", 3, 4],
  ]);
  const small = await app.evaluate(() =>
    [...document.querySelectorAll("#az .wbtl button.g, #az .wbr, #az .wbp button, #az button.wa-d")]
      .map((e) => [e.className, e.getBoundingClientRect().height])
      .filter((q) => q[1] < 43.5),
  );
  expect(small).toEqual([]);
  // Apăsat lângă pătrat, nu pe el.
  const box = await wg(app, "teme").getByRole("checkbox").boundingBox();
  await app.mouse.click(box.x + box.width / 2, box.y - 8);
  await expect(toast(app)).toContainText("Bifat ca făcut");
});
