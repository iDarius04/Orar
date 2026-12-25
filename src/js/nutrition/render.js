// Mâncare: ziua față de țintă, mesele, apa, ideile și rezumatul săptămânii.
// Panourile (adăugarea, cantitatea, alimentele, obiectivele) sunt în nutrition/sheets.js.
const nfmt = (x) => Math.round(x).toLocaleString("ro-RO"),
  nqty = (it, q) => (it && it.per == "buc" ? nr(q) + " buc." : nr(q) + " g"),
  nper = (it) => (it.per == "buc" ? "o bucată" : "100 g"),
  // Cifra din dreapta unui aliment sau a unei mese; „fără calorii” arată proteinele.
  nutTag = (a, hk) => (hk ? nfmt(a.p) + " g prot." : nfmt(a.kcal) + " kcal"),
  // Săptămâna din rezumat (0 = cea curentă) și vârsta sub 18 ani scrisă în formular (nu se salvează).
  NU = { wk: 0, minor: false },
  NUT_MAC = [
    ["p", "Proteine"],
    ["c", "Carbohidrați"],
    ["f", "Grăsimi"],
  ];
// Masa potrivită orei curente.
const nutMealNow = () => {
  const h = new Date().getHours();
  return h < 11 ? "b" : h < 16 ? "l" : h < 21 ? "d" : "s";
};
// Deschide o zi; rezumatul trece la săptămâna ei.
function nutGo(d) {
  nday = d;
  NU.wk = Math.min(0, azDiff(nutMonday(mtoday()), nutMonday(d)) / 7);
  render();
}
// Lista de pornire. Cu jurnalul gol, corecturile ei se aplică direct: nu există zile de recalculat. Nu se salvează de aici:
// desenarea nu scrie nimic, iar prima schimbare făcută de tine le salvează oricum.
function nutSeed() {
  const f = ND();
  if (!f.log.length) nutSeedFix(f);
  return f;
}
function nutRender() {
  const f = nutSeed(),
    g = nutTargets(nday),
    hk = !!nutBody().hk,
    { t, by } = nutDay(nday),
    n = azDiff(mtoday(), nday),
    usual = nutUsual();
  paint(
    $("nt"),
    `<header class="ph"><div class="tt"><h1><label class="jump">${dayTitle("Mâncare", nday)}${ic("jos")}<input type="date" data-ch="nuDay" aria-label="Alege ziua" value="${nday}"></label></h1><p class="sub">${nutSay(
      g,
      t,
      hk,
      NUT_MEALS.some(([k]) => by[k].length),
    )}</p></div><div class="tools">${icBtn("nuPrev", "st", "Ziua dinainte")}${n ? btn("nuToday", "Azi") : ""}${icBtn("nuNext", "dr", "Ziua următoare")}</div></header><div class="nutop">${nutSum(g, t, by, hk)}${nutWater(g)}</div><div class="cols"><div class="lane"><div class="nums">${NUT_MEALS.map(([k, name]) => nutMeal(k, name, by[k], usual[k], hk)).join("")}</div>${nutIdeas(g, t, hk)}</div><aside class="notes">${nutWeekHtml(hk)}${nutLinks(f, hk)}</aside></div>`,
  );
}
// Fără roșu și fără judecăți când treci de țintă: aceleași cuvinte ca în rest.
function nutSay(g, t, hk, some) {
  if (!t.kcal && !t.p) return some ? "Ce ai notat nu are încă valori." : "Nimic notat încă.";
  const p = g.p - t.p,
    pt = p > 0.5 ? `${nfmt(p)} g de proteine` : "";
  if (hk) return pt ? `Mai ai ${pt} până la țintă.` : "Ai ajuns la ținta de proteine.";
  const r = g.kcal - t.kcal;
  if (Math.abs(r) <= 0.5) return `Ai ajuns la ținta de calorii${pt ? "; mai ai " + pt : ""}.`;
  return r > 0
    ? `Mai ai ${nfmt(r)} kcal${pt ? " și " + pt : ""}.`
    : `Ai trecut de țintă cu ${nfmt(-r)} kcal${pt ? "; mai ai " + pt : ""}.`;
}
// Ziua față de țintă: cadranul cu caloriile și, lângă el, macronutrienții. „Fără calorii”: proteinele, în total și pe mese.
function nutSum(g, t, by, hk) {
  const gauge = hk
      ? { p: t.p / g.p, v: t.p, l: `din ${nfmt(g.p)} g de proteine` }
      : { p: t.kcal / g.kcal, v: t.kcal, l: `din ${nfmt(g.kcal)} kcal` },
    rows = hk
      ? NUT_MEALS.map(([k, name]) => [name, by[k].reduce((s, r) => s + r.a.p, 0)])
      : NUT_MAC.map(([k, name]) => [name, t[k], g[k]]),
    prev = t.kcal ? 0 : ND().log.filter((e) => e.d == nshift(nday, -1)).length,
    gym = g.gym || (hk && nutGymDay(nday));
  return `<section class="card nusum" aria-label="Ziua față de țintă">${vzGauge(gauge.p, { v: vzNum(nfmt(gauge.v)), l: gauge.l, a: nfmt(gauge.v) + " " + gauge.l })}<ul class="nus">${rows
    .map(([name, v, goal]) => {
      const of = goal ? `din ${nfmt(goal)} g` : "g";
      return `<li><span>${name}</span><b class="d">${nfmt(v)} <span class="mut">${of}</span></b>${vzMeter(v / (goal || g.p), { tk: true, a: `${name}: ${nfmt(v)} ${of}` })}</li>`;
    })
    .join(
      "",
    )}</ul>${gym ? `<p class="st">Zi de sală: ${hk ? "bea" : `ținta are cu ${g.gym} g de carbohidrați mai mult. Bea`} și un pahar sau două de apă în plus.</p>` : ""}${prev ? `<p>${btn("nuCopy", ic("copie") + `Copiază ziua dinainte (${plural(prev, "aliment", "alimente")})`)}</p>` : ""}</section>`;
}
// Paharele: apasă pe un pahar ca să umpli până la el, încă o dată ca să-l golești.
function nutWater(g) {
  const w = ND().water[nday] || 0,
    goal = g.water || ziWaterGoal(),
    n = Math.max(goal, w);
  return `<section class="card nuwt"><h2>Apă</h2><p>${vzNum(w, ` din ${plural(goal, "pahar", "pahare")}`)}</p><div class="nug" role="group" aria-label="Pahare de apă" style="--n:${Math.ceil(n / Math.ceil(n / 8))}">${[
    ...Array(n),
  ]
    .map(
      (_, i) =>
        `<button type="button" data-do="nuWater" data-v="${i + 1}" class="${i < w ? "on" : ""}" aria-label="${plural(i + 1, "pahar", "pahare")}" aria-pressed="${i < w}"></button>`,
    )
    .join(
      "",
    )}</div><div class="nuwb">${btn("nuWater", "−", `data-v="${w}" aria-label="Un pahar mai puțin"${w ? "" : " disabled"}`, "sq")}${btn("nuWater", ic("plus") + "Încă un pahar", `data-v="${w + 1}"`)}</div></section>`;
}
// ===== Mesele =====
// Ce mănânci de obicei la fiecare masă, din ultimele patru săptămâni: cele mai dese, apoi cele mai noi.
function nutUsual() {
  const from = nshift(nday, -28),
    m = {};
  NUT_MEALS.forEach(([k]) => (m[k] = new Map()));
  ND().log.forEach((e) => {
    if (e.d < from || e.d >= nday || !m[e.meal]) return;
    const it = e.txt ? null : nutFood(e.item);
    if (e.txt ? !e.v : !it || it.del) return;
    const id = nutSame(e),
      q = m[e.meal].get(id);
    m[e.meal].set(id, { e: q && q.e.d > e.d ? q.e : e, n: (q ? q.n : 0) + 1 });
  });
  for (const k in m) m[k] = [...m[k].values()].sort((a, b) => b.n - a.n || b.e.d.localeCompare(a.e.d)).map((q) => q.e);
  return m;
}
// O masă scrisă în cuvinte care n-are încă valori: nu se arată ca zero.
const nutBlank = (r) => !!r.e.txt && !r.e.v,
  nutSame = (e) => (e.txt ? e.txt.toLowerCase() : e.item),
  // Numele unei intrări și cantitatea, ca HTML.
  nutWhat = (e) => (e.txt ? san(e.txt, 300) : `${san(nutFood(e.item).name)}, ${nqty(nutFood(e.item), e.q)}`);
function nutMeal(k, name, rows, usual, hk) {
  const sum = rows.reduce((s, r) => ({ kcal: s.kcal + r.a.kcal, p: s.p + r.a.p }), { kcal: 0, p: 0 }),
    now = nday == mtoday() && k == nutMealNow(),
    has = new Set(rows.map((r) => nutSame(r.e))),
    fast = usual.filter((e) => !has.has(nutSame(e))).slice(0, 3);
  return `<section class="card" data-k="nm${k}"><header class="numh"><h2>${name}</h2>${rows.some((r) => !nutBlank(r)) ? `<span class="d mut">${nutTag(sum, hk)}</span>` : ""}${icBtn("nuAdd", "plus", "Adaugă la " + name.toLowerCase(), `data-v="${k}"`, now ? "nua pri" : "nua")}</header>${
    rows.length ? `<ul>${rows.map((r) => nutRow(r, hk)).join("")}</ul>` : ""
  }${
    fast.length
      ? `<div class="chips nuf">${fast.map((e) => `<button type="button" class="chip" data-do="nuFast" data-v="${e.id}" aria-label="Adaugă ${nutWhat(e)}">${ic("plus")}<span>${nutWhat(e)}</span></button>`).join("")}</div>`
      : rows.length
        ? ""
        : `<p class="st">Nimic notat.${now ? " Apasă pe plus ca să adaugi." : ""}</p>`
  }</section>`;
}
function nutRow(r, hk) {
  const { e, it, a } = r,
    wait = nutBlank(r) ? nutWait(e) : null;
  return `<li data-k="ne${e.id}"><button type="button" class="li" data-do="nuEdit" data-v="${e.id}"><span class="g"><b>${e.txt ? san(e.txt, 300) : it ? san(it.name) : "Aliment șters"}</b>${wait ? `<small>${wait[1]}</small>` : e.txt ? "" : `<small>${nqty(it, e.q)}</small>`}</span><span class="r ${wait ? "mut" : "d"}">${wait ? wait[0] : (e.ai ? "cam " : "") + nutTag(a, hk)}</span></button></li>`;
}
// O masă scrisă în cuvinte, încă fără valori: [starea, ce se întâmplă cu ea].
const nutWait = (e) =>
  nutAsking.has(e.id)
    ? ["se calculează", "AI-ul estimează valorile."]
    : [
        "fără valori",
        !UID
          ? "Apasă ca să scrii valorile."
          : navigator.onLine === false
            ? "Se calculează când ai din nou internet."
            : "Apasă ca să le scrii sau să le calculezi din nou.",
      ];
// Ideile apar doar azi, după prima masă, cât mai ai cel puțin 150 kcal. „Fără calorii” caută doar proteine.
function nutIdeas(g, t, hk) {
  if (nday != mtoday() || !ND().log.some((e) => e.d == nday)) return "";
  const r = nutSuggest(
    ND().items,
    hk ? Object.assign({}, g, { c: 0, f: 0 }) : g,
    t,
    new Set(nutRecent().map((x) => x.id)),
  );
  if (!r.length) return "";
  return `<section class="card"><h2>Idei cu multe ${{ p: "proteine", c: "carbohidrați", f: "grăsimi" }[r[0].k]}</h2><ul class="nuid">${r
    .map(
      (x) =>
        `<li><button type="button" data-do="nuSug" data-v="${x.it.id}" data-n="${x.q}"><b>${san(x.it.name)}</b><small>${nqty(x.it, x.q)}, ${nutTag(x.a, hk)}</small></button></li>`,
    )
    .join("")}</ul></section>`;
}
// ===== Săptămâna: zile notate, medii, observații neutre =====
function nutWeekHtml(hk) {
  const mon = nshift(nutMonday(mtoday()), 7 * NU.wk),
    w = nutWeek(mon),
    // Mesajul blând înlocuiește cifrele și observațiile până îl închizi.
    soft = w.check && nutBody().ckw != mon,
    title =
      NU.wk == 0 ? "Săptămâna asta" : NU.wk == -1 ? "Săptămâna trecută" : kShort(mon) + " – " + kShort(nshift(mon, 6)),
    days = [...Array(7)].map((_, i) => nutDayStat(nshift(mon, i))),
    goal = ND().goal[hk ? "p" : "kcal"],
    val = (x) => (hk ? x.t.p : x.t.kcal),
    unit = hk ? " g de proteine" : " kcal";
  return `<section class="nuwk"><div class="sh"><h2>${title}</h2><span class="nuw">${icBtn("nuWk", "st", "Săptămâna dinainte", 'data-v="-1"')}${icBtn("nuWk", "dr", "Săptămâna următoare", `data-v="1"${NU.wk >= 0 ? " disabled" : ""}`)}</span></div>${
    w.n < 3
      ? `<p class="mut">${w.n ? `Ai notat ${plural(w.n, "zi", "zile")}.` : "Nicio zi notată."} Rezumatul apare de la trei zile.</p>`
      : soft
        ? `<div class="note"><p>Pare că ai mâncat puțin în câteva zile. Dacă mâncatul a devenit stresant, merită să vorbești cu cineva: un medic de familie sau un psiholog.</p>${btn("nuCheck", "Am citit", `data-v="${mon}"`)}</div>`
        : `<p>În medie ${hk ? "" : `${nfmt(w.kcal)} kcal din ${nfmt(w.tk)} și `}${nfmt(w.p)} g de proteine din ${nfmt(w.tp)}, în ${plural(w.n, "zi notată", "zile notate")}.</p>${vzBars(
            days.map((x) => ({
              v: x.n ? val(x) : 0,
              on: x.d == nday,
              tip: `${cap(kLong(x.d))}: ${x.n ? nfmt(val(x)) + unit : "nimic notat"}`,
            })),
            {
              goal,
              max: goal * 1.25,
              gl: `ținta, ${nfmt(goal)}`,
              h: 92,
              a: hk ? "Proteine pe zile" : "Calorii pe zile",
            },
          )}`
  }<div class="nud" role="group" aria-label="Deschide o zi">${days
    .map(
      (x, i) =>
        `<button type="button" data-do="nuGo" data-v="${x.d}" class="${w.dots[i] == 1 ? "on" : ""}"${x.d == nday ? ' aria-current="date"' : ""} aria-label="${cap(kLong(x.d))}: ${w.dots[i] == 1 ? "proteine la țintă" : w.dots[i] == 0 ? "notată" : "nimic notat"}">${DS[i]}<i class="${x.n ? "has" : ""}"></i></button>`,
    )
    .join(
      "",
    )}</div>${w.dots.includes(1) ? `<p class="st">Punct plin: proteinele au fost la țintă.</p>` : ""}${!soft && w.ins.length ? `<ul class="gysf">${w.ins.map((q) => `<li>${q}</li>`).join("")}</ul>` : ""}</section>`;
}
function nutLinks(f, hk) {
  const g = f.goal,
    row = (act, name, sub) =>
      `<button type="button" class="li" data-do="${act}"><span class="g"><b>${name}</b><small>${sub}</small></span>${ic("dr")}</button>`;
  return `<section class="nuln"><h2>Ținte și alimente</h2>${row("nuGoals", "Obiectivele zilnice", `${hk ? "" : nfmt(g.kcal) + " kcal, "}${nfmt(g.p)} g de proteine, ${plural(g.water, "pahar", "pahare")} de apă`)}${row("nuFoods", "Alimentele tale", plural(f.items.filter((x) => !x.del).length, "aliment", "alimente"))}</section>`;
}
// ===== Acțiuni =====
Object.assign(DO, {
  nuPrev: () => nutGo(nshift(nday, -1)),
  nuNext: () => nutGo(nshift(nday, 1)),
  nuToday: () => nutGo(mtoday()),
  nuGo: (el) => {
    nutGo(el.dataset.v);
    window.scrollTo(0, 0);
  },
  nuWk: (el) => ((NU.wk = Math.min(0, NU.wk + +el.dataset.v)), render()),
  nuCopy: () => act("Ziua dinainte e copiată", () => void nutCopyDay(nshift(nday, -1), nday)),
  // Încă o dată ceva mâncat în altă zi, cu aceeași cantitate.
  nuFast: (el) => {
    const e = ND().log.find((x) => x.id == el.dataset.v);
    if (e)
      act("Adăugat: " + ttUnesc(e.txt || nutFood(e.item).name), () =>
        ND().log.push(Object.assign(JSON.parse(JSON.stringify(e)), { id: nid(), d: nday })),
      );
  },
  nuWater: (el) =>
    act("", () => {
      const w = ND().water,
        n = +el.dataset.v,
        v = n == (w[nday] || 0) ? n - 1 : n;
      if (v > 0) w[nday] = Math.min(50, v);
      else delete w[nday];
    }),
  nuCheck: (el) => act("", () => nutSetBody({ ckw: el.dataset.v })),
});
DOC.nuDay = (el) => (isK(el.value) ? nutGo(el.value) : render());
