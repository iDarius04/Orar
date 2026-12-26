// Inbox: lista „De verificat”, citirea pozelor, preluarea din cont și cheile telefonului.
// ===== Pe dispozitiv =====
const inBox = () => (window.caches ? caches.open(IN_CACHE) : Promise.reject(new Error("fără cache")));
const inUrl = (id, ext) => new URL("share/" + id + "." + ext, document.baseURI).href;
const inPut = async (it) =>
  (await inBox()).put(
    inUrl(it.id, "json"),
    new Response(JSON.stringify(it), { headers: { "Content-Type": "application/json" } }),
  );
async function inLoad() {
  try {
    if (!window.caches || !(await caches.has(IN_CACHE))) return;
    const c = await inBox(),
      out = [];
    for (const r of await c.keys())
      if (r.url.endsWith(".json")) {
        const it = inClean(await (await c.match(r)).json().catch(() => null));
        if (it) out.push(it);
        else await c.delete(r);
      }
    IN.loc = out;
  } catch (e) {
    console.warn(e);
  }
}
// Scoate un element de pe dispozitiv. false = l-a luat între timp alt tab.
async function inDrop(it) {
  const c = await inBox();
  await c.delete(inUrl(it.id, "img"));
  return c.delete(inUrl(it.id, "json"));
}
// La deconectare: ce ai trimis aici e al tău, nu rămâne pentru următorul cont.
function inWipe() {
  Object.assign(IN, { loc: [], rem: [], keys: null, key: "", kerr: "", now: null });
  if (window.caches) caches.delete(IN_CACHE).catch(() => {});
}
// ===== Din cont =====
async function inPull() {
  const me = UID;
  if (!SB || !me) return;
  try {
    const r = await SB.from("inbox")
      .select("id,src,txt,created_at")
      .is("done_at", null)
      .order("created_at", { ascending: false })
      .limit(100);
    if (r.error) throw r.error;
    if (UID !== me) return;
    const had = new Set(IN.rem.map((q) => q.id));
    IN.rem = (r.data || []).map((q) => ({
      id: q.id,
      at: Date.parse(q.created_at),
      txt: q.txt,
      src: q.src,
      note: "",
      cloud: 1,
    }));
    navDraw();
    sheetDraw();
    const n = IN.rem.filter((q) => !had.has(q.id)).length;
    if (n && !$("sheet").open && !$("lg").classList.contains("on"))
      toast(plural(n, "lucru nou", "lucruri noi") + " de verificat", () => DO.inList(), "Vezi");
  } catch (e) {
    console.warn(e);
  }
}
// Ia elementul înainte de salvare, ca două dispozitive să nu-l adauge de două ori. Întoarce mesajul de eroare sau "".
async function inClaim(it) {
  let ok;
  try {
    if (it.cloud) {
      const r = await SB.from("inbox")
        .update({ done_at: new Date().toISOString() })
        .eq("id", it.id)
        .is("done_at", null)
        .select("id");
      if (r.error) throw r.error;
      ok = r.data.length > 0;
    } else ok = await inDrop(it);
  } catch (e) {
    console.warn(e);
    return "Nu mă pot conecta. Verifică internetul și încearcă din nou.";
  }
  IN.loc = IN.loc.filter((q) => q.id != it.id);
  IN.rem = IN.rem.filter((q) => q.id != it.id);
  navDraw();
  return ok ? "" : "L-ai rezolvat deja pe alt dispozitiv sau în alt tab.";
}
// După un element verificat: lista, dacă mai e ceva în ea.
const inNext = (from) => (from && inAll().length ? sheet(inDraw) : sheetClose());
// ===== Lista =====
const inTitle = (q) => {
  const n = inIsShifts(q, azIso(new Date())) ? woParse(q.txt, azIso(new Date())).rows.length : 0;
  return n ? plural(n, "tură", "ture") : esc(q.txt.split("\n")[0].slice(0, 90)) || "Poză fără nimic de adăugat";
};
function inDraw() {
  const l = inAll();
  return `${shHead("De verificat", l.length ? "Apasă pe unul ca să vezi ce s-a înțeles din el. Se salvează doar după ce confirmi." : "")}${
    l.length
      ? `<ul>${l
          .map(
            (q) =>
              `<li class="inr" data-k="in${q.id}"><button type="button" class="li" data-do="inOpen" data-id="${q.id}"><span class="g"><b>${q.img ? "Poză necitită" : inTitle(q)}</b><small>${[esc(q.src), kMid(azIso(new Date(q.at)))].filter(Boolean).join(", ")}</small></span></button>${icBtn("inDel", "del", "Șterge", `data-id="${q.id}"`)}</li>`,
          )
          .join("")}</ul>`
      : `<p class="st">Nu e nimic de verificat. Aici ajunge ce trimiți din meniul Distribuie al telefonului.</p>`
  }<div class="sha">${inPick()}</div>`;
}
const inPick = () =>
  `<label class="btn sefile">${ic("poza")}Citește o poză<input type="file" accept="image/*" data-ch="inPhoto"></label>`;
function inOpen(it) {
  if (it.fresh) {
    delete it.fresh;
    inPut(it).catch(() => {});
  }
  if (it.img) return inRead(it);
  if (!it.txt) {
    IN.now = it;
    return sheet(inReadDraw);
  }
  if (inIsShifts(it, azIso(new Date()))) return wpOpen(it);
  qkOpen(it.txt.replace(/\s+/g, " "), it);
}
// ===== Citirea unei poze =====
function inReadDraw() {
  const it = IN.now;
  if (!it) return null;
  return `${shHead(it.busy ? "Citesc poza…" : "Poza nu e citită")}<p role="status">${it.busy ? "Durează câteva secunde. Poți închide panoul: rezultatul te așteaptă la „De verificat”." : esc(it.err || it.note || "")}</p><div class="sha">${
    it.busy
      ? btn("shClose", "Închide")
      : (it.img ? btn("inAgain", "Încearcă din nou", "", "pri") : "") +
        btn("inDel", "Șterge poza", `data-id="${it.id}"`, "dng")
  }</div>`;
}
// Poza, micșorată cât să rămână lizibilă: capturile de ecran ale telefoanelor au cam 2400 px înălțime.
async function inShrink(blob) {
  const b = await createImageBitmap(blob),
    k = Math.min(1, 2400 / Math.max(b.width, b.height)),
    c = document.createElement("canvas");
  c.width = Math.round(b.width * k);
  c.height = Math.round(b.height * k);
  const g = c.getContext("2d");
  // Fundal alb: JPEG nu are transparență.
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return c.toDataURL("image/jpeg", 0.88).split(",")[1];
}
async function inReadErr(e) {
  if (navigator.onLine === false) return "Nu ai internet acum. Poza rămâne aici până revine.";
  try {
    const j = await e.context.json();
    if (j && typeof j.error == "string") return j.error.slice(0, 200);
  } catch (x) {}
  return "Citirea nu a mers. Încearcă din nou.";
}
async function inRead(it) {
  IN.now = it;
  const me = UID;
  if (!it.busy) {
    it.err = !SB || !me ? "Ca să citesc o poză ai nevoie de cont și de internet." : "";
    it.busy = !it.err;
  } else it.err = "";
  const wait = it.reading;
  sheet(inReadDraw);
  if (!it.busy || wait) return;
  it.reading = true;
  let got = null;
  try {
    const r = await (await inBox()).match(inUrl(it.id, "img"));
    if (!r) throw Object.assign(new Error("fără poză"), { say: "Poza nu mai e pe dispozitiv. Trimite-o din nou." });
    const image = await inShrink(await r.blob()).catch(() => {
      throw Object.assign(new Error("format"), { say: "Fișierul nu e o poză pe care o pot deschide." });
    });
    const { data, error } = await SB.functions.invoke("inbox", { body: { image, type: "image/jpeg" } });
    if (error) throw error;
    got = inClean({ ...it, img: 0, txt: data.txt, kind: data.kind, total: data.total, note: data.note });
    if (!got) throw new Error("răspuns gol");
  } catch (e) {
    console.warn(e);
    it.err = e.say || (await inReadErr(e));
  }
  it.busy = it.reading = false;
  // Ai ieșit din cont sau ai șters poza cât se citea.
  if (UID !== me || !IN.loc.includes(it)) return;
  if (got) {
    IN.loc[IN.loc.indexOf(it)] = got;
    try {
      await inPut(got);
      await (await inBox()).delete(inUrl(it.id, "img"));
    } catch (e) {
      console.warn(e);
    }
  }
  if ($("sheet").open && SH.draw == inReadDraw && IN.now === it) got ? inOpen(got) : sheetDraw();
  else if (got) toast("Poza e citită", () => inOpen(got), "Vezi");
}
// ===== Pornirea: ce tocmai ai trimis din alt program se deschide singur =====
async function inBoot() {
  await inLoad();
  navDraw();
  inShow();
}
function inShow() {
  if ($("lg").classList.contains("on") || authAsk || $("sheet").open) return;
  const it = inAll().find((q) => q.fresh);
  // O poză așteaptă sesiunea: onUser() ajunge aici din nou.
  if (!it || (it.img && !UID && !isGuest())) return;
  if (!UID && !isGuest() && !localStorage.getItem("orar-user")) return;
  // Mai multe deodată: doar prima se deschide singură, restul sunt în listă.
  IN.loc.forEach((q) => {
    if (q === it || !q.fresh) return;
    delete q.fresh;
    inPut(q).catch(() => {});
  });
  inOpen(it);
}
document.addEventListener("visibilitychange", () => document.hidden || inPull());
window.addEventListener("online", inPull);
// ===== Setări: telefonul =====
async function inKeysLoad() {
  const me = UID;
  if (!SB || !me || IN.kload) return;
  IN.kload = true;
  IN.kerr = "";
  try {
    const r = await SB.from("inbox_keys").select("id,name,created_at,used_at").order("created_at");
    if (r.error) throw r.error;
    if (UID === me) IN.keys = r.data || [];
  } catch (e) {
    console.warn(e);
    if (UID === me) {
      IN.keys = IN.keys || [];
      IN.kerr = "Nu am putut încărca cheile. Verifică internetul.";
    }
  }
  IN.kload = false;
  if (mtab == "s") render();
}
function inSettings() {
  if (UID && !IN.keys) inKeysLoad();
  const ro = (label, v) => `<label class="fl">${label}<input readonly value="${esc(v)}"></label>`;
  return `<p class="st">Cu aplicația instalată pe Android, alege „Distribuie” într-un text sau pe o captură cu turele, apoi Orar. Vezi ce s-a înțeles și confirmi. Dacă Orar nu apare în listă, dezinstalează aplicația și instaleaz-o din nou din browser.</p>${
    UID
      ? `<details data-k="inkeys"${IN.key ? " open" : ""}><summary>Trimitere automată, cu o cheie</summary><p class="st">O aplicație de automatizare (Tasker, MacroDroid) poate trimite singură un text, de exemplu „35 lei Lidl”. Cheia doar adaugă la „De verificat”: nu poate citi și nu poate schimba nimic.</p>${
          IN.key
            ? `<div class="note"><p><b>Copiaz-o acum.</b> Din motive de siguranță, cheia nu se mai arată a doua oară.</p></div><div class="stack">${ro("Adresa (POST)", cfg.url + "/functions/v1/inbox")}${ro("Antetul Authorization", "Bearer " + IN.key)}</div><p class="rowb">${btn("inKeyCopy", ic("copie") + "Copiază antetul", "", "pri")}${btn("inKeyHide", "Am copiat-o")}</p>`
            : ""
        }<ul>${(IN.keys || [])
          .map(
            (k) =>
              `<li class="li" data-k="ik${k.id}"><span class="g"><b>${esc(k.name)}</b><small>${k.used_at ? "folosită ultima dată " + kMid(azIso(new Date(k.used_at))) : "nefolosită încă"}</small></span>${icBtn("inKeyDel", "del", "Șterge cheia " + esc(k.name), `data-id="${k.id}"`)}</li>`,
          )
          .join(
            "",
          )}</ul><form data-form="inKey" class="setp"><label class="fl">Numele cheii<input name="n" maxlength="40" autocomplete="off" required placeholder="telefon"></label><button type="submit" class="btn">Creează o cheie</button></form><p class="err" role="alert">${IN.kerr}</p></details>`
      : `<p class="st">Pozele și trimiterea automată au nevoie de cont.</p>`
  }`;
}
Object.assign(DO, {
  inList: () => sheet(inDraw),
  inOpen: (el) => {
    const it = inAll().find((q) => q.id == el.dataset.id);
    if (it) inOpen(it);
  },
  inAgain: () => IN.now && inRead(IN.now),
  inDel: async (el) => {
    const it = inAll().find((q) => q.id == el.dataset.id);
    if (!it) return;
    const err = await inClaim(it);
    if (SH.draw == inReadDraw) inNext(true);
    else sheetDraw();
    toast(err || "Șters din lista de verificat");
  },
  // Turele erau deja toate în program: nu e nimic de salvat.
  inDone: async () => {
    const it = WP.from,
      err = it && (await inClaim(it));
    inNext(true);
    if (err) toast(err);
  },
  inKeyCopy: async () => {
    try {
      await navigator.clipboard.writeText("Bearer " + IN.key);
      toast("Antetul e copiat");
    } catch (e) {
      toast("Nu am putut copia. Selectează textul și copiază-l de mână.");
    }
  },
  inKeyHide: () => {
    IN.key = "";
    render();
  },
  inKeyDel: async (el) => {
    const id = el.dataset.id;
    if (
      !(await ask(
        "Ștergi cheia?",
        "Aplicația care o folosește nu va mai putea trimite nimic. Ce a trimis deja rămâne.",
        "Șterge cheia",
      ))
    )
      return;
    try {
      const r = await SB.from("inbox_keys").delete().eq("id", id);
      if (r.error) throw r.error;
      IN.keys = (IN.keys || []).filter((k) => k.id != id);
      toast("Cheia e ștearsă");
    } catch (e) {
      IN.kerr = "Cheia nu s-a putut șterge. Verifică internetul și încearcă din nou.";
    }
    render();
  },
});
DOC.inPhoto = async (el) => {
  const f = el.files[0];
  el.value = "";
  if (!f) return;
  const it = { id: crypto.randomUUID(), at: Date.now(), txt: "", src: "Poză", note: "", img: 1 };
  try {
    await (await inBox()).put(inUrl(it.id, "img"), new Response(f));
    await inPut(it);
  } catch (e) {
    return toast("Poza nu s-a putut păstra pe dispozitiv.");
  }
  IN.loc.push(it);
  navDraw();
  inOpen(it);
};
DOF.inKey = async (f) => {
  const name = f.elements.n.value.trim();
  if (!name || !UID) return;
  if ((IN.keys || []).length >= 5) {
    IN.kerr = "Ai deja 5 chei. Șterge una pe care n-o mai folosești.";
    return render();
  }
  const key =
      "orar_" +
      btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=/g, ""),
    sum = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    hash = [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    const r = await SB.from("inbox_keys").insert({ name, hash });
    if (r.error) throw r.error;
    IN.key = key;
    f.reset();
  } catch (e) {
    console.warn(e);
    IN.kerr = "Cheia nu s-a putut crea. Verifică internetul și încearcă din nou.";
    return render();
  }
  await inKeysLoad();
};
