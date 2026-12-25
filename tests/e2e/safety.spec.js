// Textele scrise de utilizator rămân text: niciun HTML din ele nu ajunge în pagină, în nicio pagină și în niciun panou.
const { test, expect, go, part, view, toast } = require("./app.js");

const EVIL = '"><img src=x onerror="window.pwned=1"><b>x</b> & \'';

test("HTML scris în nume, notițe, teme și sume nu e interpretat nicăieri", async ({ app }) => {
  // Trece prin toate paginile și panourile, cu toate widgeturile puse.
  test.slow();
  // Datele trec prin aceeași validare ca un import sau o sincronizare.
  await app.evaluate((x) => {
    const id = (n) => 1000 + n,
      k = "2026-12-07";
    S = Object.assign(
      freshState(),
      clean({
        v: 6,
        one: [
          { id: id(1), wk: k, name: x, kind: "personal", days: [0], s: 12, e: 13 },
          { id: id(2), wk: k, name: "Examen " + x, kind: "personal", exam: 1, days: [2], s: 9, e: 11 },
          { id: id(3), wk: k, name: x, kind: "work", days: [1], s: 13, e: 22 },
        ],
        ser: [{ id: id(4), name: x, days: [5], s: 9, e: 10, par: 0 }],
        dl: [{ id: id(5), name: x, d: "2026-12-09" }],
        todo: [{ id: id(6), n: x, d: "2026-12-10", h: 12 }],
        work: { tpl: [{ id: id(7), s: 9, e: 18, n: x }] },
        cfg: { tt: { add: [{ id: id(8), name: x, k: "Laborator", d: 1, s: 14, e: 16, r: x, t: x }], hide: [] } },
        fac: {
          note: { [k + "|F:FBD:Curs:0:10"]: x },
          gr: { SD: { comp: [{ id: id(9), n: x, p: 50, v: 5 }] } },
          s2: [{ id: id(10), name: x, k: "Curs", d: 0, s: 8, e: 10, r: x, t: x }],
        },
        money: {
          b: { "2026-12": 1000 },
          cats: [{ id: "groc", name: x, color: "#4caf50" }],
          tx: [{ id: id(11), d: k, amt: 5, cat: "groc", note: x }],
          rec: [{ id: id(12), name: x, amt: 5, cat: "groc", from: "2026-12", day: 9 }],
          mv: { cr: { "2026-12": 50 }, tx: [{ id: id(13), d: k, amt: 5, note: x }] },
          cn: [{ id: id(14), name: x, price: 2, cat: "groc" }],
          pl: [{ id: id(15), name: x, amt: 5, cat: "groc", mo: "2026-12", on: 1 }],
        },
        food: {
          items: [{ id: id(16), name: x, per: "100g", kcal: 100, p: 1, c: 1, f: 1 }],
          log: [
            { id: id(17), d: k, meal: "b", item: id(16), q: 100 },
            { id: id(18), d: k, meal: "l", txt: x, note: x },
          ],
          goal: { kcal: 2000, p: 100, c: 200, f: 60, water: 8 },
          water: {},
        },
        gym: {
          pl: [{ id: id(19), name: x, it: [] }],
          sch: [{ id: id(20), dow: 0, s: 18, dur: 60, pl: id(19) }],
          ses: [],
          ex: [],
        },
        zi: {
          d: { [k]: { t0: { x, ok: 0 }, ln: x }, "2026-12-06": { ln: x, sl: 8 } },
          hab: [{ id: id(21), n: x }],
          goal: [{ id: id(22), n: x, next: x, ok: 0 }],
          note: [{ id: id(23), x, d: k }],
          bk: x,
        },
        // Numele panourilor, titlurile și textele widgeturilor sunt salvate brut.
        ui: {
          bd: [
            { id: 1, n: x, o: 0 },
            { id: 2, n: x, o: 1 },
          ],
          wg: Object.keys(WG).map((t, i) => ({
            id: id(100 + i),
            b: 1,
            t,
            w: 6,
            h: 4,
            o: i,
            n: x,
            x: Object.fromEntries((WG[t].x || []).filter((o) => /^(txt|area)$/.test(o.t)).map((o) => [o.k, x])),
          })),
        },
      }),
      { ts: 5 },
    );
    save();
    render();
  }, EVIL);
  const safe = async (where) =>
    expect(await app.evaluate(() => [document.querySelectorAll("img, b b").length, window.pwned]), where).toEqual([
      0,
      undefined,
    ]);
  await expect(app.locator("#az")).toContainText("<img src=x");
  await safe("Azi");
  await app.evaluate(() => DO.dshEdit());
  await safe("Azi, la aranjat");
  await go(app, "Orar");
  for (const v of ["Zi", "Săptămână", "Lună"]) {
    await view(app, v);
    await safe("Orar, " + v);
  }
  for (const [page, parts] of [
    ["Facultate", ["Prezență", "Teme", "Examene", "Note", "Materii"]],
    ["Bani", ["Luna", "Plăți fixe", "Bonuri de masă", "Contoare", "Planuri", "Categorii"]],
  ]) {
    await go(app, page);
    for (const p of parts) {
      await part(app, p);
      await safe(page + ", " + p);
    }
  }
  for (const page of ["Muncă", "Sală", "Mâncare", "Jurnal", "Setări"]) {
    await go(app, page);
    await safe(page);
  }
  // Panourile, inclusiv mesajele de după salvare.
  for (const [name, open] of Object.entries({
    "fișa unei activități": () => blOpen("2026-12-07|O:1001", 10),
    "editarea unei activități": () => acEdit(ttFind("2026-12-07|O:1001", 10), 10),
    "o oră adăugată la facultate": () => blOpen("2026-12-08|U:1008", 10),
    "editarea orei": () => acEditCourse(ttFind("2026-12-08|U:1008", 10), 10),
    "notița unei ore": () => blOpen("2026-12-07|F:FBD:Curs:0:10", 10),
    "o temă": () => tkOpen(1006),
    "fișa materiei": () => gdOpen("SD"),
    "o zi de muncă": () => DO.woDay({ dataset: { v: "2026-12-08" } }),
    "o cheltuială": () => DO.moTx({ dataset: { v: 1011 } }),
    "o plată fixă": () => DO.moRec({ dataset: { v: 1012 } }),
    "un contor": () => DO.moCn({ dataset: { v: 1014 } }),
    "un plan": () => DO.moPl({ dataset: { v: 1015 } }),
    "un aliment": () => nutOpen({ m: "food", id: 1016 }),
    "o masă scrisă": () => nutOpen({ m: "txt", meal: "l", entry: 1018 }),
    "un program de sală": () => gyOpen({ t: "day", id: 1019 }),
    "opțiunile unui widget": () => wgOptOpen(1100),
    căutarea: () => {
      DO.search();
      SR.q = "img";
      sheetDraw();
    },
  })) {
    await app.evaluate(open);
    // Textul se vede, în pagină sau într-un câmp, exact cum a fost scris.
    const shown = await app.evaluate(() =>
      [$("sheetb").innerText, ...[...$("sheetb").querySelectorAll("input,textarea")].map((f) => f.value)].join("\n"),
    );
    expect(shown, name).toContain("<img src=x");
    await safe(name);
    await app.evaluate(() => sheetClose());
  }
  // Mesajul de după o acțiune.
  await app.evaluate(() => DO.blDel({ dataset: { key: "2026-12-07|O:1001", w: "10" } }));
  await expect(toast(app)).toContainText("<img src=x");
  await safe("mesajul de ștergere");
});
