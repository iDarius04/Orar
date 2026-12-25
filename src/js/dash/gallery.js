// Galeria de widgeturi, panourile și tablourile gata făcute.
// GL = { q: ce cauți, shots: imaginile gata desenate, pe feluri }; BN = panoul nou, cât îl completezi.
const GL = { q: "", shots: {} },
  BN = { n: "", key: "" };

// ===== Widgetul adevărat, cu datele tale, micșorat și doar de văzut =====
// Fără id-uri și nume de câmpuri: ele rămân ale widgetului din pagină.
function wgMini(w, maxW, maxH) {
  const ph = dshPhone.matches,
    half = ph && wgHalf(w),
    // Mărimea pe care o are de obicei pe ecran.
    W = ph ? (half ? 172 : 358) : w.w * 96 - 14,
    H = ph ? (half ? 168 : Math.max(168, w.h * 84)) : w.h * 92 - 14,
    s = Math.min(1, maxW / W, ph && !half ? 1 : maxH / H),
    p = { q: w, x: 0, y: 0, w: ph ? (half ? 1 : 2) : w.w, h: w.h },
    z = DSH.z || (DSH.z = azSummary(new Date()));
  return `<div class="wgn" inert aria-hidden="true" style="--W:${W}px;--H:${H}px;--s:${s.toFixed(3)};width:${Math.round(W * s)}px;height:${Math.round(Math.min(H * s, maxH))}px">${wgHtml(p, z, ph ? 2 : WG_COLS, false).replace(/ (?:id|name|for|list|data-first|aria-labelledby)="[^"]*"/g, "")}</div>`;
}
// Derulează până la un widget și îl luminează scurt.
let dshHotT = 0;
function dshShow(id) {
  const w = wgGet(id);
  if (!w) return;
  if (w.b != dshBoard()) dshGo(w.b);
  DSH.hot = w.id;
  if (mtab == "a") render();
  else setTab("a");
  const n = dshNode(id);
  if (n)
    n.scrollIntoView({
      block: n.offsetHeight > innerHeight * 0.6 ? "start" : "center",
      behavior: dshCalm.matches ? "auto" : "smooth",
    });
  if (n) dshHandle(id).focus({ preventScroll: true });
  clearTimeout(dshHotT);
  dshHotT = setTimeout(() => {
    DSH.hot = 0;
    const m = dshNode(id);
    if (m) m.classList.remove("hot");
  }, 2400);
}
const bdFull = () => toast(`Ai deja ${WG_MAX} de widgeturi, cât încap în total. Scoate unul ca să faci loc.`);

// ===== Galeria =====
const glShot = (t) =>
  GL.shots[t] ||
  (GL.shots[t] = wgMini(
    { id: 0, b: 0, t, w: WG[t].w, h: WG[t].h, o: 0 },
    ...(dshPhone.matches ? [118, 104] : [244, 148]),
  ));
function glItem(t, have) {
  const g = WG[t],
    on = !g.multi && have.find((w) => w.t == t);
  return `<li class="gl-i" data-k="gl-${t}"><div class="gl-p">${glShot(t)}</div><div class="gl-t"><h4>${g.n}</h4><p>${g.d}</p>${
    on
      ? `<p class="gl-on">${ic("ok")}<span>E deja pe panou</span>${btn("glSee", "Arată-l", `data-id="${on.id}" aria-label="Arată pe panou: ${g.n}"`, "lk")}</p>`
      : btn("glAdd", ic("plus") + "Adaugă", `data-v="${t}" aria-label="Adaugă: ${g.n}"`)
  }</div></li>`;
}
function glDraw() {
  const have = wgList(dshBoard()),
    find = srHit(GL.q),
    hit = (t) => !GL.q.trim() || find(WG[t].n, WG[t].d, WG_GR[WG[t].g]),
    gr = Object.keys(WG_GR)
      .map((g) => [g, Object.keys(WG).filter((t) => WG[t].g == g && hit(t))])
      .filter((x) => x[1].length);
  return `${shHead("Adaugă un widget", `Pe panoul „${esc(bdGet(dshBoard()).n)}”. Cele de mai jos sunt desenate cu datele tale.`)}<input type="search" id="glq" data-in="glq" autocomplete="off" enterkeyhint="search" placeholder="Caută: bani, examen, somn…" aria-label="Caută un widget" value="${esc(GL.q)}">${
    gr
      .map(
        ([g, l]) =>
          `<section class="gl-g" data-k="glg-${g}"><h3>${WG_GR[g]}</h3><ul class="gl">${l.map((t) => glItem(t, have)).join("")}</ul></section>`,
      )
      .join("") || `<p class="empty">Niciun widget nu se potrivește cu „${esc(GL.q)}”.</p>`
  }`;
}

// ===== Panourile =====
// Schița unui tablou: un dreptunghi pentru fiecare widget, la locul lui.
function bdMap(l) {
  const p = wgLay(
    l.map(([t, w, h], id) => ({ id, t, w, h })),
    WG_COLS,
  );
  return `<span class="bdm" aria-hidden="true">${p
    .map(
      (y) =>
        `<i style="--x:${y.x + 1};--y:${y.y + 1};--w:${y.w};--h:${y.h};${vzT(WG[y.q.t].tn)}"${WG[y.q.t].tn ? ' class="c"' : ""}></i>`,
    )
    .join("")}</span>`;
}
const bdSets = () => [
  ["", "Cel de la început", "Puțin din toate, după ce folosești în aplicație", WG_DEF.map((q) => q.slice(1, 4))],
  ...Object.entries(WG_SETS).map(([k, s]) => [k, s.n, s.d, s.l]),
];
function bdDraw() {
  const l = bdList(),
    cur = bdGet(dshBoard());
  return `${shHead("Panouri", "Fiecare panou are widgeturile lui. Treci de la unul la altul din rândul de sub data zilei.")}<ol class="bdl">${l
    .map((q, i) => {
      const at = `data-id="${q.id}"`,
        n = esc(q.n);
      return `<li class="li" data-k="bd${q.id}"><span class="g"><input data-ch="bdName" ${at} maxlength="24" autocomplete="off" value="${n}" aria-label="Numele panoului ${n}"><small>${plural(wgList(q.id).length, "widget", "widgeturi")}${q.id == cur.id && l.length > 1 ? ", deschis acum" : ""}</small></span>${
        l.length > 1
          ? `<span class="bdt">${icBtn("bdMv", "sus", "Mută mai în față: " + n, `${at} data-n="-1"${i ? "" : " disabled"}`)}${icBtn("bdMv", "jos", "Mută mai în spate: " + n, `${at} data-n="1"${i < l.length - 1 ? "" : " disabled"}`)}${icBtn("bdDel", "del", "Șterge panoul " + n, at)}</span>`
          : ""
      }</li>`;
    })
    .join(
      "",
    )}</ol><p>${l.length < BD_MAX ? btn("bdNew", ic("plus") + "Panou nou") : `<span class="st">Ai ${BD_MAX} panouri, cât încap.</span>`}</p><section class="bdf"><h3>Schimbă tot panoul „${esc(cur.n)}”</h3><p class="st">Widgeturile de pe el sunt înlocuite. Datele tale rămân, iar schimbarea se poate anula.</p><ul class="bds">${bdSets()
    .map(
      ([k, n, d, s]) =>
        `<li data-k="bs${k}"><button type="button" class="bdc" data-do="bdFill" data-v="${k}">${bdMap(s)}<b>${n}</b><small>${d}</small></button></li>`,
    )
    .join(
      "",
    )}</ul><h3>Fără goluri</h3><p class="st">Potrivește mărimile widgeturilor de acum, ca să nu rămână spații între ele.</p>${btn("bdTidy", "Umple golurile")}</section>`;
}
// Panou nou: numele și de la ce pornește.
function bdNewDraw() {
  const l = [["-", "Gol", "Îl umpli tu, widget cu widget", []], ...bdSets()];
  return `${shHead("Panou nou")}<form data-form="bdAdd" class="stack"><label class="fl">Numele<input name="n" data-in="bdN" data-first maxlength="24" autocomplete="off" enterkeyhint="done" placeholder="Studiu" value="${esc(BN.n)}"></label><div class="fl"><span>De la ce pornește</span><ul class="bds">${l
    .map(
      ([k, n, d, s]) =>
        `<li data-k="bn${k}"><button type="button" class="bdc" data-do="bdKey" data-v="${k}" aria-pressed="${BN.key == k}">${bdMap(s)}<b>${n}</b><small>${d}</small></button></li>`,
    )
    .join("")}</ul></div><button type="submit" class="btn pri">Adaugă panoul</button></form>`;
}
Object.assign(DO, {
  wgNew: () => {
    Object.assign(GL, { q: "", shots: {} });
    sheet(glDraw, true);
  },
  glAdd: (el) => {
    const t = el.dataset.v;
    if (wgRoom() < 1) return bdFull();
    let q = null;
    sheetClose();
    dshFlip(() => act("Adăugat pe panou: " + WG[t].n, () => !!(q = wgAdd(t, dshBoard()))));
    if (!q) return;
    dshShow(q.id);
    // O notiță sau o numărătoare n-are ce arăta până n-o completezi.
    if ((WG[t].x || []).some((y) => y.t == "area" || y.t == "txt")) wgOptOpen(q.id);
  },
  glSee: (el) => {
    sheetClose();
    dshShow(+el.dataset.id);
  },
  bdOpen: () => sheet(bdDraw),
  bdNew: () => {
    if (bdList().length >= BD_MAX) return toast(`Ai deja ${BD_MAX} panouri, cât încap.`);
    Object.assign(BN, { n: "", key: "-" });
    sheet(bdNewDraw);
  },
  bdKey: (el) => {
    BN.key = el.dataset.v;
    sheetDraw();
  },
  bdMv: (el) => {
    act("Panou mutat: " + bdGet(el.dataset.id).n, () => bdMove(+el.dataset.id, +el.dataset.n));
    wgStay(el, `[data-do="bdMv"][data-id="${el.dataset.id}"]:not(:disabled)`);
  },
  bdDel: async (el) => {
    const id = +el.dataset.id,
      q = bdGet(id),
      n = wgList(id).length;
    const yes =
      !n ||
      (await ask(
        `Ștergi panoul „${esc(q.n)}”?`,
        `Dispare cu tot cu ${n == 1 ? "widgetul" : `cele ${plural(n, "widget", "widgeturi")}`} de pe el. Datele din aplicație rămân.`,
        "Șterge panoul",
      ));
    // Întâi panoul: mesajul cu „Anulează” trebuie să stea în el, altfel nu se poate apăsa.
    sheet(bdDraw);
    if (yes) act("Panou șters: " + q.n, () => bdDel(id));
  },
  bdFill: (el) => {
    const k = el.dataset.v || null,
      b = bdGet(dshBoard()),
      need = k ? WG_SETS[k].l.length : wgDefault().length;
    if (wgAll().filter((q) => q.b != b.id).length + need > WG_MAX) return bdFull();
    sheetClose();
    if (act(`Tablou nou pe „${b.n}”: ${k ? WG_SETS[k].n : "cel de la început"}`, () => bdFill(b.id, k)) === false)
      toast("Panoul e deja așa.");
  },
  bdTidy: () => {
    sheetClose();
    dshFlip(() => {
      if (act("Golurile sunt umplute", () => wgTidy(dshBoard())) === false) toast("Nu e niciun gol de umplut.");
    });
  },
});
DOC.bdName = (el) => {
  const n = el.value.trim();
  if (act("Panou redenumit: " + n, () => bdName(+el.dataset.id, n)) === false) wgBad(el);
};
DOI.glq = (el) => {
  GL.q = el.value;
  sheetDraw();
};
DOI.bdN = (el) => (BN.n = el.value);
DOF.bdAdd = (f) => {
  const key = BN.key == "-" ? undefined : BN.key || null,
    n = f.elements.n.value.trim() || (key ? WG_SETS[key].n : "Panou " + (bdList().length + 1)),
    need = key === undefined ? 0 : key ? WG_SETS[key].l.length : wgDefault().length;
  if (need > wgRoom()) return bdFull();
  let q = null;
  sheetClose();
  act("Panou nou: " + n, () => {
    q = bdAdd(n);
    if (q && key !== undefined) bdFill(q.id, key);
    return !!q;
  });
  if (!q) return;
  dshGo(q.id);
  DSH.ed = true;
  render();
  window.scrollTo(0, 0);
};
