// Panoul de căutare. Rezultatele vin din srFind (search/find.js); apăsarea pe unul deschide pagina sau fișa lui.
// Până scrii ceva, arată toate paginile, și pe cele ascunse din navigare.
const SR = { q: "", res: [] };
// Pictograma unei grupe de rezultate; la „Pagini”, cea a paginii în care ajungi.
const SR_IC = {
    Zi: "orar",
    Materii: "fac",
    Orar: "orar",
    "De făcut": "ok",
    "Notițe la ore": "nota",
    Jurnal: "jur",
    Cheltuieli: "bani",
  },
  srIc = (g, r) =>
    ic(
      SR_IC[g] || (r.do == "nav" ? PAGES[r.at.p].ic : r.do == "seOpen" ? "set" : r.do == "dshEdit" ? "tablou" : "fac"),
    );
// Literele potrivite, însemnate. Se compară fără diacritice, literă cu literă, deci pozițiile rămân cele din text.
function srMark(t) {
  const l = [...String(t)],
    low = l.map((c) => (fcAscii(c) || " ")[0]).join(""),
    on = new Set();
  fcAscii(SR.q)
    .split(/\s+/)
    .filter(Boolean)
    .forEach((w) => {
      for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + 1))
        // Ca la căutare: începutul unui cuvânt sau, dacă are cifre, oriunde.
        if (!i || /\d/.test(w) || !/[a-z0-9]/.test(low[i - 1])) for (let j = 0; j < w.length; j++) on.add(i + j);
    });
  return l
    .map(
      (c, i) => (on.has(i) && !on.has(i - 1) ? "<mark>" : "") + esc(c) + (on.has(i) && !on.has(i + 1) ? "</mark>" : ""),
    )
    .join("");
}
function srDraw() {
  const g = srFind(SR.q, azIso(new Date())),
    nav = uiNav();
  SR.res = g.flatMap((x) => x.l);
  let i = 0;
  const row = (x, r) =>
    `<li><button type="button" class="li" data-do="srGo" data-i="${i}"><span class="sri" aria-hidden="true">${srIc(x.g, r)}</span><span class="g"><b>${srMark(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ""}</span>${i++ ? "" : '<kbd aria-hidden="true">Enter</kbd>'}</button></li>`;
  const body = g.length
    ? g
        .map(
          (x) =>
            `<section class="srg"><h3>${x.g}</h3>${x.sub ? `<p class="st">${esc(x.sub)}</p>` : ""}<ul>${x.l.map((r) => row(x, r)).join("")}</ul>${x.more ? `<p class="st">Încă ${x.more}. Scrie mai exact ca să le vezi.</p>` : ""}</section>`,
        )
        .join("")
    : SR.q.trim().length > 1
      ? `<p class="empty">Nimic pentru „${esc(SR.q.trim())}”. Încearcă un nume de materie, o sală, un profesor sau o zi.</p>`
      : `<section class="srg"><h3>Mergi la</h3><div class="srp">${nav.on.concat(nav.off, "s").map(navTile).join("")}</div></section><p class="st srh">Sau scrie o materie, o sală, un profesor, o temă, un magazin sau o zi („12 ianuarie”).</p>`;
  return `${shHead("Caută")}<form data-form="sr" role="search" class="srf">${ic("cauta")}<label class="sr" for="srq">Ce cauți</label><input id="srq" type="search" data-in="srQ" data-first maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="go" placeholder="Materie, sală, temă, zi" value="${esc(SR.q)}"></form><p class="sr" role="status">${SR.q.trim().length > 1 ? cap(plural(SR.res.length, "rezultat", "rezultate")) : ""}</p><div id="srl">${body}</div>`;
}
Object.assign(DO, {
  search: () => {
    SR.q = "";
    sheet(srDraw, true);
  },
  srGo: (el) => {
    const r = SR.res[+el.dataset.i];
    if (!r) return;
    sheetClose();
    DO[r.do]({ dataset: r.at });
  },
  // O oră din orar: întâi săptămâna ei, apoi fișa.
  srOpen: (el) => {
    const { d, key, w } = el.dataset;
    DO.ttGo({ dataset: { v: d } });
    blOpen(key, +w);
  },
});
DOI.srQ = (el) => {
  SR.q = el.value;
  sheetDraw();
};
// Enter deschide primul rezultat.
DOF.sr = () => SR.res.length && DO.srGo({ dataset: { i: 0 } });
// Săgețile trec din câmp în listă și înapoi.
$("sheet").addEventListener("keydown", (e) => {
  if (SH.draw != srDraw || (e.key != "ArrowDown" && e.key != "ArrowUp")) return;
  const l = [$("srq"), ...$("srl").querySelectorAll("button")],
    i = l.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  l[Math.max(0, Math.min(l.length - 1, i + (e.key == "ArrowDown" ? 1 : -1)))].focus();
});
