// Inbox: distribuirea din telefon, textele trimise cu o cheie, citirea pozelor, cheile din Setări.
const { test, expect, go, sheet, toast } = require("./app.js");

// Un Supabase fals: tabelele inbox și inbox_keys, plus funcția care citește pozele. orar_data e mereu gol.
const cloud = (page, { inbox = [], read = null } = {}) =>
  page.evaluate(
    ([rows, answer]) => {
      window.cloud = { inbox: rows, inbox_keys: [], sent: [], down: false };
      const from = (t) => {
        const f = { op: "select", eq: {}, open: false },
          run = () => {
            const c = window.cloud;
            if (c.down) return { data: null, error: { message: "fără rețea" } };
            if (!c[t]) return { data: f.op == "select" ? null : [{ user_id: "u1" }], error: null };
            const hit = c[t].filter(
              (r) => Object.entries(f.eq).every(([k, v]) => r[k] == v) && (!f.open || r.done_at == null),
            );
            if (f.op == "update") hit.forEach((r) => Object.assign(r, f.val));
            if (f.op == "insert") c[t].push({ id: "k" + c[t].length, created_at: new Date().toISOString(), ...f.val });
            if (f.op == "delete") c[t] = c[t].filter((r) => !hit.includes(r));
            return { data: JSON.parse(JSON.stringify(hit)), error: null };
          },
          b = {
            select: () => b,
            order: () => b,
            limit: () => b,
            is: () => ((f.open = true), b),
            eq: (k, v) => ((f.eq[k] = v), b),
            update: (v) => ((f.op = "update"), (f.val = v), b),
            insert: (v) => ((f.op = "insert"), (f.val = v), b),
            delete: () => ((f.op = "delete"), b),
            maybeSingle: () => Promise.resolve(t == "orar_data" ? { data: null, error: null } : run()),
            then: (ok, no) => Promise.resolve(run()).then(ok, no),
          };
        return b;
      };
      SB = {
        from,
        auth: { signOut: async () => {} },
        functions: {
          invoke: async (name, { body }) => {
            window.cloud.sent.push([name, body.type, body.image.length]);
            return answer.error
              ? { data: null, error: { context: new Response(JSON.stringify(answer), { status: 429 }) } }
              : { data: answer, error: null };
          },
        },
      };
      UID = "u1";
      return onUser("test@example.com");
    },
    [inbox, read],
  );
const row = (id, txt) => ({ id, txt, src: "telefon", created_at: "2026-12-07T08:00:00Z", done_at: null });
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const list = (page) => page.getByRole("button", { name: /^De verificat: / });
const pick = async (page) => {
  await page.evaluate(() => DO.inList());
  await sheet(page)
    .locator('input[type="file"]')
    .setInputFiles({ name: "ture.png", mimeType: "image/png", buffer: png });
};
const shifts = (page) => page.evaluate(() => S.one.map((q) => [q.wk, q.days[0], q.s, q.e]));

test("un text trimis de telefon se salvează abia după confirmare și o singură dată", async ({ app }) => {
  await cloud(app, { inbox: [row("a", "35 lei Lidl"), row("b", "dentist marți la 16")] });
  await expect(toast(app)).toContainText("2 lucruri noi de verificat");
  await list(app).click();
  await sheet(app)
    .getByRole("button", { name: /^35 lei Lidl/ })
    .click();
  expect(await app.evaluate(() => (S.money ? S.money.tx.length : 0))).toBe(0);
  await sheet(app).getByRole("button", { name: "Adaugă cheltuiala" }).click();
  await expect(toast(app)).toContainText("Cheltuială adăugată: 35 lei");
  // Lista rămâne deschisă cu ce mai e de văzut.
  await expect(sheet(app)).toContainText("dentist marți la 16");
  expect(await app.evaluate(() => [S.money.tx.length, !!cloud.inbox[0].done_at, cloud.inbox[1].done_at])).toEqual([
    1,
    true,
    null,
  ]);
  // Al doilea a fost rezolvat între timp pe alt dispozitiv: nu se mai adaugă.
  await sheet(app)
    .getByRole("button", { name: /^dentist/ })
    .click();
  await app.evaluate(() => (cloud.inbox[1].done_at = "acum"));
  await sheet(app).getByRole("button", { name: "Adaugă în orar" }).click();
  await expect(sheet(app)).toContainText("L-ai rezolvat deja pe alt dispozitiv");
  expect(await shifts(app)).toEqual([]);
  await expect(list(app)).toHaveCount(0);
});

test("fără internet nu se salvează și nu se pierde nimic", async ({ app }) => {
  await cloud(app, { inbox: [row("a", "35 lei Lidl")] });
  await list(app).click();
  await sheet(app)
    .getByRole("button", { name: /^35 lei Lidl/ })
    .click();
  await app.evaluate(() => (cloud.down = true));
  await sheet(app).getByRole("button", { name: "Adaugă cheltuiala" }).click();
  await expect(sheet(app)).toContainText("Nu mă pot conecta");
  await app.evaluate(() => (cloud.down = false));
  await sheet(app).getByRole("button", { name: "Adaugă cheltuiala" }).click();
  await expect(toast(app)).toContainText("Cheltuială adăugată");
  expect(await app.evaluate(() => S.money.tx.length)).toBe(1);
});

test("poza cu ture: compară cu programul, pune ce lipsește și scoate ce ai bifat", async ({ app }) => {
  await cloud(app, {
    read: {
      kind: "shifts",
      txt: "2026-12-08 13:00-22:00\n2026-12-10 15:30-22:00\n2026-12-12 09:00-18:00",
      total: 22,
      note: "",
    },
  });
  await app.evaluate(() => {
    woAdd("2026-12-08", 13, 22);
    woAdd("2026-12-09", 9, 18);
  });
  await pick(app);
  await expect(sheet(app)).toContainText("3 ture găsite");
  await expect(sheet(app)).toContainText("Totalul se potrivește: 22 h");
  await expect(sheet(app)).toContainText("e deja în program");
  await expect(sheet(app)).toContainText("Nu mai sunt în listă");
  await sheet(app).getByLabel(/9 dec/).check();
  await sheet(app).getByRole("button", { name: "Pune 2 ture în program, scoate 1" }).click();
  await expect(toast(app)).toContainText("2 ture puse, 1 tură scoasă");
  expect((await shifts(app)).sort()).toEqual([
    ["2026-12-07", 1, 13, 22],
    ["2026-12-07", 3, 15.5, 22],
    ["2026-12-07", 5, 9, 18],
  ]);
  // Poza a plecat ca JPEG și nu mai e pe dispozitiv.
  expect(await app.evaluate(() => cloud.sent.map((q) => q.slice(0, 2)))).toEqual([["inbox", "image/jpeg"]]);
  expect(await app.evaluate(async () => (await (await caches.open("share")).keys()).length)).toBe(0);
});

test("o citire greșită se vede: total diferit și mesajul serverului", async ({ app }) => {
  await cloud(app, { read: { kind: "shifts", txt: "2026-12-08 13:00-22:00", total: 30, note: "Ziua 9 e tăiată." } });
  await pick(app);
  await expect(sheet(app)).toContainText("Totalul nu se potrivește: 30 h în poză, 8 h aici");
  await expect(sheet(app)).toContainText("Ziua 9 e tăiată.");
  await app.keyboard.press("Escape");
  await cloud(app, { read: { error: "Ai atins limita zilnică de cereri AI. Încearcă mâine." } });
  await pick(app);
  await expect(sheet(app)).toContainText("Ai atins limita zilnică");
  await expect(sheet(app).getByRole("button", { name: "Încearcă din nou" })).toBeVisible();
});

test("fără cont, poza spune de ce nu se poate citi", async ({ app }) => {
  await pick(app);
  await expect(sheet(app)).toContainText("ai nevoie de cont");
  await sheet(app).getByRole("button", { name: "Șterge poza" }).click();
  await expect(list(app)).toHaveCount(0);
});

test("cheia telefonului se vede o singură dată, iar în cont ajunge doar amprenta ei", async ({ app }) => {
  await cloud(app);
  await go(app, "Setări");
  const tel = app.locator("#se-tel");
  await tel.getByText("Trimitere automată, cu o cheie").click();
  await tel.getByLabel("Numele cheii").fill("<b>telefon</b>");
  await tel.getByRole("button", { name: "Creează o cheie" }).click();
  const field = tel.getByLabel("Antetul Authorization");
  await expect(field).toHaveValue(/^Bearer orar_[\w-]{43}$/);
  const key = (await field.inputValue()).slice(7);
  const saved = await app.evaluate(() => cloud.inbox_keys[0]);
  expect(saved.hash).toBe(require("node:crypto").createHash("sha256").update(key).digest("hex"));
  expect(JSON.stringify(saved)).not.toContain(key);
  await tel.getByRole("button", { name: "Am copiat-o" }).click();
  await expect(field).toHaveCount(0);
  await tel.getByRole("button", { name: /^Șterge cheia/ }).click();
  await sheet(app).getByRole("button", { name: "Șterge cheia" }).click();
  await expect(toast(app)).toContainText("Cheia e ștearsă");
  expect(await app.evaluate(() => cloud.inbox_keys.length)).toBe(0);
});

test("la deconectare dispare și ce era de verificat", async ({ app }) => {
  await cloud(app, { inbox: [row("a", "35 lei Lidl")], read: { error: "nu" } });
  await pick(app);
  await expect(sheet(app)).toContainText("nu");
  await app.evaluate(() => inWipe());
  await expect.poll(() => app.evaluate(() => caches.has("share"))).toBe(false);
  expect(await app.evaluate(() => inAll().length)).toBe(0);
});

test.describe("meniul Distribuie", () => {
  test.use({ serviceWorkers: "allow" });
  // Trimite formularul exact cum o face Android pentru share_target.
  const share = (page, fields, pic) =>
    Promise.all([
      page.waitForEvent("load"),
      page.evaluate(
        ([f, img]) => {
          const form = document.createElement("form");
          Object.assign(form, { method: "POST", action: "./share", enctype: "multipart/form-data" });
          for (const k in f) {
            const i = document.createElement("textarea");
            i.name = k;
            i.value = f[k];
            form.append(i);
          }
          if (img) {
            const i = document.createElement("input"),
              d = new DataTransfer();
            d.items.add(new File([Uint8Array.from(atob(img), (c) => c.charCodeAt(0))], "a.png", { type: "image/png" }));
            i.type = "file";
            i.name = "file";
            i.files = d.files;
            form.append(i);
          }
          document.body.append(form);
          form.submit();
        },
        [fields, pic && pic.toString("base64")],
      ),
    ]);

  test("textul și poza ajung în aplicație", async ({ app }) => {
    await app.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15_000 });
    await share(app, { title: "Dentist", text: "Dentist marți la 16", url: "" });
    await expect(sheet(app).getByLabel("Scrie pe scurt ce și când")).toHaveValue("Dentist marți la 16");
    expect(new URL(app.url()).pathname).toBe("/");
    await sheet(app).getByRole("button", { name: "Adaugă în orar" }).click();
    await expect(toast(app)).toContainText("Adăugat în orar");
    await expect(list(app)).toHaveCount(0);
    // Fără cont, poza rămâne în listă, cu explicația.
    await share(app, {}, png);
    await expect(sheet(app)).toContainText("ai nevoie de cont");
    await app.keyboard.press("Escape");
    await expect(list(app)).toBeVisible();
    // Nu se mai deschide singură la următoarea pornire.
    await app.reload();
    await expect(list(app)).toBeVisible();
    await expect(sheet(app)).toHaveCount(0);
  });
});
