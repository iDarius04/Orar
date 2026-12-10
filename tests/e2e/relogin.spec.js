// Deconectare + reconectare pe același telefon: datele din cloud trebuie descărcate, nu suprascrise cu o stare goală.
const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.errors = errors;
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await page.clock.setFixedTime(new Date("2026-11-25T10:00:00+02:00"));
  await page.goto("/");
});

test.afterEach(async ({ page }) => {
  expect(page.errors, "erori JavaScript în pagină").toEqual([]);
});

// Un Supabase fals, în pagină: un singur rând în orar_data; ținem minte ce se trimite.
async function fakeCloud(page) {
  await page.evaluate(() => {
    /* global S, strip, localStorage, window */
    window.cloud = { row: null, writes: [] };
    const q = (table) => {
      const f = { table, op: "select", where: {} };
      const run = () => {
        const c = window.cloud;
        if (f.table != "orar_data") return { data: null, error: null };
        if (f.op == "select") return { data: c.row ? JSON.parse(JSON.stringify(c.row)) : null, error: null };
        if (f.op == "update") {
          if (!c.row || (f.where.ts != null && +c.row.ts != +f.where.ts)) return { data: [], error: null };
          c.writes.push(f.val.state);
          c.row = { state: f.val.state, ts: f.val.ts };
          return { data: [{ user_id: "u1" }], error: null };
        }
        if (f.op == "insert") {
          c.writes.push(f.val.state);
          c.row = { state: f.val.state, ts: f.val.ts };
          return { error: null };
        }
      };
      const b = {
        select: () => b,
        update: (v) => ((f.op = "update"), (f.val = v), b),
        insert: (v) => ((f.op = "insert"), (f.val = v), Promise.resolve(run())),
        eq: (k, v) => ((f.where[k] = v), b),
        maybeSingle: () => Promise.resolve(run()),
        then: (res, rej) => Promise.resolve(run()).then(res, rej),
      };
      return b;
    };
    SB = { from: q, auth: { signOut: async () => {} } }; // eslint-disable-line no-undef
  });
}

test("după deconectare, reconectarea aduce datele înapoi și nu golește cloudul", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.click("#sk");
  await fakeCloud(page);
  // Prima autentificare: utilizatorul are o activitate salvată, sincronizată în cloud.
  await page.evaluate(async () => {
    /* global UID, onUser, wkey, wk, dy, save */
    UID = "u1"; // eslint-disable-line no-global-assign
    await onUser("d@x.ro");
    S.one.push({ id: 7, wk: wkey(wk), name: "Curs important", kind: "personal", days: [dy], s: 10, e: 12 });
    save();
  });
  await expect.poll(() => page.evaluate(() => window.cloud.row && window.cloud.row.state.one.length)).toBe(1);
  // Ca după câteva sincronizări: „ultima stare sincronizată” e exact ce e pe server.
  await page.evaluate(() => {
    /* global clean */
    localStorage.setItem("orar-base:u1", JSON.stringify(strip(clean(window.cloud.row.state))));
  });

  // Deconectare (cu confirmare) și reconectare cu același cont, pe același dispozitiv.
  await page.click("#lo");
  await expect(page.locator("#sy")).toContainText("deconectat");
  expect(await page.evaluate(() => S.one.length)).toBe(0);
  const writesBefore = await page.evaluate(() => window.cloud.writes.length);
  await page.evaluate(async () => {
    UID = "u1"; // eslint-disable-line no-global-assign
    await onUser("d@x.ro");
  });
  await page.waitForTimeout(1200); // lasă timp unui eventual push (are întârziere de 700 ms)

  expect(await page.evaluate(() => S.one.map((x) => x.name))).toEqual(["Curs important"]);
  expect(await page.evaluate(() => window.cloud.row.state.one.length)).toBe(1);
  expect(await page.evaluate(() => window.cloud.writes.length)).toBe(writesBefore);
});

test("deconectarea cere confirmare și se poate anula", async ({ page }) => {
  await page.click("#sk");
  page.once("dialog", (d) => d.dismiss());
  await page.evaluate(() => {
    UID = "u1"; // eslint-disable-line no-global-assign
  });
  await page.click("#lo");
  expect(await page.evaluate(() => UID)).toBe("u1");
});
