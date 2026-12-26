// Cadrul aplicației: paginile, bara laterală (pe telefon, bara de jos), bara de sus, tastele, ceasul.
// Pagina curentă (mtab) e ținută minte în localStorage["orar-tab"], iar butonul Înapoi al telefonului te întoarce la
// pagina dinainte. O pagină nouă = o linie aici, un <div class="pg"> în index.html și litera ei în UI_NAV (dash/model.js),
// de unde vin ordinea aleasă de tine și paginile ascunse. O pagină ascunsă se deschide în continuare din link, din
// căutare și din widgeturi.
const PAGES = {
  a: { id: "az", slug: "azi", name: "Azi", ic: "tablou", draw: () => dshRender() },
  t: { id: "tt", slug: "orar", name: "Orar", ic: "orar", draw: () => ttRender() },
  f: { id: "fa", slug: "facultate", name: "Facultate", ic: "fac", draw: () => faRender() },
  w: { id: "wo", slug: "munca", name: "Muncă", ic: "munca", draw: () => woRender() },
  m: { id: "mn", slug: "bani", name: "Bani", ic: "bani", draw: () => mrender() },
  g: { id: "gy", slug: "sala", name: "Sală", ic: "sala", draw: () => gyRender() },
  n: { id: "nt", slug: "mancare", name: "Mâncare", ic: "manc", draw: () => nutRender() },
  j: { id: "jr", slug: "jurnal", name: "Jurnal", ic: "jur", draw: () => jrRender() },
  s: { id: "se", slug: "setari", name: "Setări", ic: "set", draw: () => seRender() },
};
const navY = {},
  // Pe telefon încap primele cinci pagini din ordinea ta (shell.css ascunde restul listei); celelalte sunt sub „Mai mult”.
  navMore = () => uiNav().on.slice(5).concat("s"),
  navCur = (k) => (k == mtab ? ' aria-current="page"' : "");
// Cu bara strânsă se vede doar pictograma, deci numele apare lângă ea, la cursor sau la focus.
const navMini = () => railGet() && !mob.matches;
const navBtn = (k) =>
  `<button type="button" class="nv" data-do="nav" data-p="${k}"${navCur(k)}${navMini() ? ` data-tip="${PAGES[k].name}" data-side="r"` : ""}>${ic(PAGES[k].ic)}<span>${PAGES[k].name}</span>${k == "f" ? navBadge() : ""}</button>`;
// Aceeași pagină, ca pictogramă mare cu numele dedesubt („Mai mult”, căutarea).
const navTile = (k) =>
  `<button type="button" class="nvt" data-do="nav" data-p="${k}"${navCur(k)}>${ic(PAGES[k].ic)}${PAGES[k].name}</button>`;
// Câte teme sunt de predat azi; roșu dacă una a trecut de termen.
function navBadge() {
  const t = azIso(new Date()),
    l = tdOpen().filter((q) => q.d && q.d <= t),
    n = l.length,
    late = l.filter((q) => q.d < t).length;
  if (!n) return "";
  const what = !late ? "pentru azi" : late < n ? "pentru azi sau restante" : n == 1 ? "restantă" : "restante";
  return `<b class="bdg${late ? " late" : ""}">${n}<span class="sr"> ${n == 1 ? "temă" : "teme"} ${what}</span></b>`;
}
// Textul despre sincronizare (SY, core/state.js) și felul lui, din care vine culoarea punctului.
function navSync() {
  const t = $("sy").textContent;
  return {
    t: cap(t),
    k: /✓/.test(t)
      ? "ok"
      : /…$/.test(t)
        ? "go"
        : /^offline/.test(t)
          ? "off"
          : /lipsește|invalide|versiune/.test(t)
            ? "bad"
            : "loc",
  };
}
function navDraw() {
  const mini = navMini(),
    rail = mini ? "Desfă meniul" : "Strânge meniul",
    sy = navSync();
  $("sy").dataset.sy = sy.k;
  paint(
    $("navb"),
    `<button type="button" id="rlt" class="ib" data-do="rail" aria-label="${rail}" data-tip="${rail}"${mini ? ' data-side="r"' : ""}>${ic("bara")}</button><ul>${uiNav()
      .on.map((k) => `<li data-k="nv-${k}">${navBtn(k)}</li>`)
      .join("")}</ul>${navBtn("s")}`,
  );
  // Bara de sus, pe ecran mare.
  const dark = thIsDark(),
    tema = `${thGet() == "auto" ? "Tema dispozitivului, acum" : "Tema"} ${dark ? "întunecată" : "luminoasă"}. Treci pe cea ${dark ? "luminoasă" : "întunecată"}.`,
    mail = UID ? umail : "",
    cont = esc([mail || (sy.k == "loc" ? "Fără cont" : "Contul tău"), sy.t].filter(Boolean).join(". ")),
    tb = (act, icon, say, at = "") =>
      `<button type="button" class="ib" data-do="${act}" aria-label="${say}" data-tip="${say}" ${at}>${icon}</button>`;
  paint(
    $("top"),
    `<div class="topw"><button type="button" class="tsr" data-do="search" aria-keyshortcuts="/">${ic("cauta")}<span>Caută în tot</span><kbd aria-hidden="true">/</kbd></button><div class="tact">${inAll().length ? tb("inList", ic("tava") + `<b class="bdg">${inAll().length}</b>`, "De verificat: " + inAll().length) : ""}<button type="button" class="btn pri" data-do="quick" aria-keyshortcuts="n">${ic("plus")}Adaugă</button>${tb("thToggle", ic(thGet() == "auto" ? "tema" : dark ? "luna" : "azi"), tema)}${tb("nav", ic("set"), "Setări", 'data-p="s"')}${tb("seOpen", (mail ? `<b>${esc(mail[0].toUpperCase())}</b>` : ic("cont")) + `<i data-sy="${sy.k}"></i>`, cont, 'data-v="cont"')}</div></div>`,
  );
  // Butoanele de lângă titlu, pe telefon. Dacă toate paginile încap jos, al doilea deschide direct Setările.
  const more = navMore();
  paint(
    $("bar"),
    (inAll().length
      ? `<button type="button" class="ib" data-do="inList" aria-label="De verificat: ${inAll().length}">${ic("tava")}<b class="bdg">${inAll().length}</b></button>`
      : "") +
      icBtn("search", "cauta", "Caută") +
      (more.length > 1
        ? icBtn("menu", "meniu", "Mai mult: " + more.map((k) => PAGES[k].name).join(", "))
        : icBtn("nav", "set", "Setări", 'data-p="s"')),
  );
}
new MutationObserver(navDraw).observe($("sy"), { childList: true });
// Redesenează pagina deschisă, bara de navigare și panoul deschis.
function render() {
  lkSync(uiGet().look);
  try {
    PAGES[mtab].draw();
  } catch (e) {
    console.error(e);
    paint(
      $(PAGES[mtab].id),
      `<header class="ph"><div class="tt"><h1>${PAGES[mtab].name}</h1></div></header><section class="card sec oops"><span aria-hidden="true">${ic("atn")}</span><div><h2>Pagina nu s-a putut afișa</h2><p>Datele tale sunt neatinse. Reîncarcă aplicația, iar dacă nu merge nici așa, descarcă o copie a datelor.</p><p class="st">${azE(e && e.message)}</p><p class="rowb">${btn("navReload", "Reîncarcă aplicația", "", "pri")}${btn("seOutFile", "Descarcă o copie")}</p></div></section>`,
    );
  }
  navDraw();
  sheetDraw();
}
function setTab(k, push = true) {
  if (!PAGES[k]) k = "a";
  const was = mtab,
    moved = was != k;
  if (moved && PAGES[was]) navY[was] = window.scrollY;
  mtab = k;
  try {
    localStorage.setItem("orar-tab", k);
  } catch (e) {}
  for (const q in PAGES) $(PAGES[q].id).hidden = q != k;
  document.title = PAGES[k].name + " – Orar";
  render();
  if (!moved) return;
  window.scrollTo(0, push ? 0 : navY[k] || 0);
  if (push) history.pushState({ k }, "", "#" + PAGES[k].slug);
  if (k == "n") nutAIpending();
}
const navFromHash = () => {
  const h = location.hash.slice(1);
  return Object.keys(PAGES).find((k) => PAGES[k].slug == h);
};
window.addEventListener("popstate", (e) => {
  const k = (e.state && e.state.k) || navFromHash();
  if (!k) return;
  sheetClose();
  setTab(k, false);
});
Object.assign(DO, {
  nav: (el) => {
    sheetClose();
    const k = el.dataset.p;
    // A doua apăsare pe pagina deschisă te duce la început: sus și la azi.
    if (k == mtab) {
      if (k == "t") toToday();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else setTab(k);
  },
  navReload: () => location.reload(),
  // Strânge bara laterală la pictograme sau o desface; ține de dispozitiv.
  rail: () => {
    railSet(!railGet());
    navDraw();
  },
  // Întunecat ↔ luminos. „Ca dispozitivul” se alege din Setări.
  thToggle: () => {
    thSet(thIsDark() ? "light" : "dark");
    render();
  },
  // „Mai mult”, pe telefon: paginile care nu încap jos, tema și starea sincronizării.
  menu: () =>
    sheet(() => {
      const dark = thIsDark(),
        sy = navSync();
      return `${shHead("Mai mult")}<ul class="mnu">${navMore()
        .map((k) => `<li>${navTile(k)}</li>`)
        .join(
          "",
        )}</ul><button type="button" class="li" data-do="thToggle">${ic(dark ? "azi" : "luna")}<b class="g">Treci pe tema ${dark ? "luminoasă" : "întunecată"}</b></button>${sy.t ? `<p class="st sys" data-sy="${sy.k}">${esc(sy.t)}</p>` : ""}`;
    }),
});
if (thDark.addEventListener) {
  thDark.addEventListener("change", navDraw);
  mob.addEventListener("change", navDraw);
  railMid.addEventListener("change", () => {
    railAuto();
    navDraw();
  });
}
// Taste: n adaugă, / caută, t azi, săgeți săptămâna/luna de lângă. Nu în câmpuri și nu cu panoul deschis.
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (document.querySelector("dialog[open]") || $("lg").classList.contains("on")) return;
  const t = e.target;
  if (t.closest && t.closest("input,textarea,select,[contenteditable]")) return;
  const f = { n: DO.quick, "/": DO.search, t: DO.ttToday, ArrowLeft: DO.kbPrev, ArrowRight: DO.kbNext }[e.key];
  if (!f || (e.key.startsWith("Arrow") && mtab != "t" && mtab != "w" && mtab != "m")) return;
  e.preventDefault();
  f(t, e);
});
const kbStep = (n) => {
  if (mtab == "t") ttStep(n);
  else if (mtab == "w") woStep(n);
  else moStep(n);
};
DO.kbPrev = () => kbStep(-1);
DO.kbNext = () => kbStep(1);
// Paginile care arată ora de acum se redesenează singure în fiecare minut; la schimbarea zilei, orice pagină.
const tick = () => {
  if (document.hidden) return;
  const day = tIdx() != lastD;
  if (day) {
    lastD = tIdx();
    toToday();
    bkAuto(azIso(new Date()));
  }
  if (day || "atfg".includes(mtab)) render();
};
setInterval(tick, 60000);
document.addEventListener("visibilitychange", tick);
