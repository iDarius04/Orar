// Opțiunile unui widget: cum arată acum, ce arată, titlul, culoarea, mărimea, locul. Fiecare alegere se vede imediat.
// Textele din S.ui sunt brute: trec prin esc() la afișare.
const wgOptOpen = (id) => sheet(() => wgOptDraw(+id));
function wgOptDraw(id) {
  const w = wgGet(id);
  if (!w || !WG[w.t]) return null;
  const g = WG[w.t],
    at = `data-id="${w.id}"`,
    l = dshShown(),
    i = l.findIndex((q) => q.id == w.id),
    others = bdList().filter((q) => q.id != w.b),
    fields = (g.x || []).map((q) => wgField(w, q, wgOpts(w)[q.k])).join("");
  return `${shHead(esc(wgName(w)), g.d)}<div class="wgo">${wgMini(w, 440, 190)}${
    fields ? `<section class="wgo-s"><h3>Ce arată</h3>${fields}</section>` : ""
  }<section class="wgo-s"><h3>Titlul și culoarea</h3><label class="fl">Titlul<input data-ch="wgTitle" ${at} maxlength="40" autocomplete="off" placeholder="${g.n}" value="${esc(w.n || "")}"></label>${wgColors(w, at)}</section><section class="wgo-s"><h3>Mărimea</h3><div class="wgo-z"><div class="fl"><span>Lățimea</span>${stepper("wgSz", "wgSzV", `${at} data-f="w"`, w.w, "Lățimea", "din 12", "numeric")}</div><div class="fl"><span>Înălțimea</span>${stepper("wgSz", "wgSzV", `${at} data-f="h"`, w.h, "Înălțimea", w.h == 1 ? "rând" : "rânduri", "numeric")}</div></div><div class="chips">${wgSizes(
    w,
  )
    .map(
      ([n, x, y]) =>
        `<button type="button" class="chip" data-do="wgSzQ" ${at} data-w="${x}" data-h="${y}" aria-pressed="${w.w == x && w.h == y}">${n} <span class="d">${x} × ${y}</span></button>`,
    )
    .join("")}</div><div class="fl"><span id="wgophl">Pe telefon</span>${seg(
    "wgPh",
    [
      [0, "Automat"],
      [1, "Jumătate"],
      [2, "Toată lățimea"],
      [3, "Ascuns"],
    ],
    w.p || 0,
    "Pe telefon",
    "full",
    at,
  )}</div></section><section class="wgo-s"><h3>Locul</h3>${
    i < 0
      ? ""
      : `<div class="li"><span class="g">${cap(wgPlaceText(w.id))}</span>${icBtn("wgBack", "sus", "Mai în față", `${at}${i ? "" : " disabled"}`)}${icBtn("wgFwd", "jos", "Mai în spate", `${at}${i < l.length - 1 ? "" : " disabled"}`)}</div>`
  }${
    others.length
      ? `<label class="fl">Pe panoul<select data-ch="wgTo" ${at}>${bdList()
          .map((q) => opt(q.id, esc(q.n), w.b))
          .join("")}</select></label>`
      : ""
  }</section><div class="sha">${g.multi ? btn("wgDup", ic("copie") + "Fă încă unul la fel", at) : ""}${btn("wgDel", ic("x") + "Scoate de pe panou", at)}</div></div>`;
}
// O opțiune din registru (WG[…].x) cu valoarea ei de acum. Cheia ei stă în data-opt, nu în data-k: după data-k recunoaște
// paint() elementele, iar mai multe butoane vecine cu aceeași cheie ar dispărea la redesenare.
function wgField(w, q, v) {
  const at = `data-id="${w.id}" data-opt="${q.k}"`;
  if (q.t == "bool")
    return `<label class="ck"><input type="checkbox" data-ch="wgX" ${at}${v ? " checked" : ""}>${q.n}</label>`;
  if (q.t == "sel")
    return q.l.length < 4 && q.l.reduce((s, y) => s + y[1].length, 0) < 46
      ? `<div class="fl"><span>${q.n}</span>${seg("wgXs", q.l, v, q.n, "full", at)}</div>`
      : `<label class="fl">${q.n}<select data-ch="wgX" ${at}>${q.l.map(([k, t]) => opt(k, t, v)).join("")}</select></label>`;
  if (q.t == "num")
    return `<div class="fl"><span>${q.n}</span>${stepper("wgXn", "wgX", at, nr(v), q.n, q.u || "")}</div>`;
  if (q.t == "set") return wgFieldSet(q, v, at);
  const inp =
    q.t == "area"
      ? `<textarea rows="4" maxlength="${q.b}" data-ch="wgX" ${at}${v ? "" : " data-first"}>\n${esc(v)}</textarea>`
      : q.t == "day"
        ? `<input type="date" data-ch="wgX" ${at} value="${v}">`
        : `<input maxlength="${q.b}" autocomplete="off" data-ch="wgX" ${at} value="${esc(v)}"${v ? "" : " data-first"}>`;
  return `<label class="fl">${q.n}${inp}</label>`;
}
// Mai multe variante, în ordinea aleasă de tine: cele puse se mută sau se scot, restul se adaugă dintr-o apăsare.
function wgFieldSet(q, v, at) {
  const name = (k) => q.l.find((y) => y[0] == k)[1],
    rest = q.l.filter((y) => !v.includes(y[0])),
    b = (icon, say, n, k, off) =>
      icBtn("wgXl", icon, `${say}: ${name(k)}`, `${at} data-v="${k}" data-n="${n}"${off ? " disabled" : ""}`);
  return `<div class="fl"><span>${q.n}</span>${
    v.length
      ? `<ol class="wgo-l">${v
          .map(
            (k, i) =>
              `<li class="li" data-k="${k}"><b class="g">${name(k)}</b>${b("sus", "Mai sus", -1, k, !i)}${b("jos", "Mai jos", 1, k, i == v.length - 1)}${b("x", "Scoate", 0, k)}</li>`,
          )
          .join("")}</ol>`
      : `<p class="st">Niciunul ales.</p>`
  }${rest.length ? `<div class="chips">${rest.map(([k, t]) => `<button type="button" class="chip" data-do="wgXl" ${at} data-v="${k}" data-n="9">${ic("plus")}${t}</button>`).join("")}</div>` : ""}</div>`;
}
// Nuanța pe care o are widgetul acum: a ta, a categoriei lui sau culoarea principală.
function wgHueOf(w) {
  const l = lkFull(uiGet().look),
    k = WG[w.t].tn;
  return w.c != null ? w.c : l.k[k] != null ? l.k[k] : k == "exam" ? 22 : l.ac < 0 ? LK_DEF.ac : l.ac;
}
// Nuanțele din aspect, orice altă nuanță cu glisorul, sau culoarea felului.
const wgColors = (w, at) =>
  `<div class="fl"><span>Culoarea</span><div class="wgo-c">${LK_AC.filter((q) => q[0] >= 0)
    .map(
      ([h, n]) =>
        `<button type="button" data-do="wgHue" ${at} data-v="${h}" style="--c2:oklch(var(--k-l) var(--k-c) ${h})" aria-label="${n}" title="${n}" aria-pressed="${w.c == h}"><i></i></button>`,
    )
    .join(
      "",
    )}</div><div class="wgo-h"><input type="range" class="hue" min="0" max="360" step="1" data-in="wgHue" data-ch="wgHue" ${at} value="${wgHueOf(w)}" style="--c2:oklch(var(--k-l) var(--k-c) ${wgHueOf(w)})" aria-label="Altă nuanță" aria-valuetext="${lkName(wgHueOf(w))}">${btn("wgHue", "Ca la început", `${at} data-v=""${w.c == null ? " disabled" : ""}`)}</div></div>`;
// Mărimi gata alese: cea mai mică, cea obișnuită, una mai mare și pe toată lățimea.
function wgSizes(w) {
  const g = WG[w.t],
    seen = new Set();
  return [
    ["Mică", g.mw, g.mh],
    ["Obișnuită", g.w, g.h],
    ["Mare", ...wgFit(w.t, Math.min(12, g.w + 3), g.h + (g.h > 1 ? 2 : 1))],
    ["Lată", 12, g.h],
  ].filter(([, x, y]) => !seen.has(x + "x" + y) && seen.add(x + "x" + y));
}
// Pune o opțiune și spune ce s-a schimbat, cu numele ales (nu cu cheia lui).
function wgPut(id, k, v) {
  const w = wgGet(id),
    q = w && WG[w.t].x.find((y) => y.k == k);
  if (!q) return;
  const say =
    q.t == "sel"
      ? (q.l.find((y) => y[0] == v) || ["", ""])[1]
      : q.t == "bool"
        ? v
          ? "da"
          : "nu"
        : q.t == "num"
          ? nr(v) + (q.u ? " " + q.u : "")
          : "";
  // Valoare care nu e bună: câmpul arată din nou ce era.
  if (act(say ? `${q.n}: ${say}` : `Schimbat: ${wgName(w)}`, () => wgSet(w.id, { x: { [k]: v } })) === false)
    sheetDraw();
}
const wgOptOf = (el) => {
  const w = wgGet(el.dataset.id);
  return { w, q: w && WG[w.t].x.find((y) => y.k == el.dataset.opt), v: w && wgOpts(w)[el.dataset.opt] };
};
const wgTint = (id, h) => {
  const w = wgGet(id);
  act(h == null ? `Culoarea de la început: ${wgName(w)}` : `Culoare schimbată: ${wgName(w)}`, () =>
    wgSet(id, { c: h }),
  );
};
// O valoare care nu e bună sau care n-a schimbat nimic: câmpul arată din nou ce e în date, chiar dacă încă are focusul.
const wgBad = (el) => {
  sheetDraw();
  el.value = el.defaultValue;
};
// Focusul rămâne pe butonul apăsat și după ce lista din panou se rearanjează; dacă a dispărut sau nu mai merge, trece pe
// primul bun din celelalte (selectori).
function wgStay(el, ...next) {
  const f = [el, ...next.map((s) => $("sheetb").querySelector(s))].find((n) => n && n.isConnected && !n.disabled);
  if (f) f.focus({ preventScroll: true });
}
Object.assign(DO, {
  wgOpt: (el) => wgOptOpen(el.dataset.id),
  wgXs: (el) => wgPut(el.dataset.id, el.dataset.opt, el.dataset.v),
  wgXn: (el) => {
    const { q, v } = wgOptOf(el),
      step = q.b > 50 ? 5 : 1;
    // Pașii cad pe valori rotunde: din 12, plus duce la 15 și minus la 10.
    const n = +el.dataset.n,
      to = ((n > 0 ? Math.floor(v / step) : Math.ceil(v / step)) + n) * step;
    wgPut(el.dataset.id, q.k, Math.max(q.a, Math.min(q.b, to)));
  },
  wgXl: (el) => {
    const { q, v } = wgOptOf(el),
      k = el.dataset.v,
      n = +el.dataset.n,
      i = v.indexOf(k),
      l = v.filter((y) => y != k);
    if (n) l.splice(i < 0 ? l.length : i + n, 0, k);
    wgPut(el.dataset.id, q.k, l);
    const at = `[data-do="wgXl"][data-v="${k}"]`;
    wgStay(el, `${at}[data-n="${-n}"]`, `${at}[data-n="9"]`, `${at}[data-n="0"]`);
  },
  wgHue: (el) => {
    wgTint(+el.dataset.id, el.dataset.v === "" ? null : +el.dataset.v);
    wgStay(el, ".hue");
  },
  wgSz: (el) => {
    const w = wgGet(el.dataset.id),
      n = +el.dataset.n;
    if (wgSizeTo(w, w.w + (el.dataset.f == "w" ? n : 0), w.h + (el.dataset.f == "h" ? n : 0)) === false)
      wgSizeEnd(w, el.dataset.f == "w" ? n : 0, n);
  },
  wgSzQ: (el) => wgSizeTo(wgGet(el.dataset.id), +el.dataset.w, +el.dataset.h),
  wgPh: (el) => wgPhone(+el.dataset.id, +el.dataset.v || null),
  wgBack: (el) => {
    wgHop(+el.dataset.id, -1);
    wgStay(el, '[data-do="wgFwd"]');
  },
  wgFwd: (el) => {
    wgHop(+el.dataset.id, 1);
    wgStay(el, '[data-do="wgBack"]');
  },
  wgDup: (el) => {
    let n = null;
    const w = wgGet(el.dataset.id);
    if (wgRoom() < 1) return bdFull();
    sheetClose();
    act("Încă unul: " + wgName(w), () => !!(n = wgCopy(w.id)));
    if (n) dshShow(n.id);
  },
});
// Un loc mai în față sau mai în spate, în ordinea widgeturilor.
function wgHop(id, n) {
  const l = dshShown(),
    i = l.findIndex((q) => q.id == id);
  if (l[i + n]) dshFlip(() => wgMoveTo(l[i], n < 0 ? l[i - 1] : l[i + 2]), id);
}
Object.assign(DOC, {
  wgX: (el) => {
    const { q } = wgOptOf(el);
    if (!q) return;
    if (q.t != "num") return wgPut(el.dataset.id, q.k, q.t == "bool" ? +el.checked : el.value);
    const v = parseFloat(el.value.replace(",", "."));
    if (v >= q.a && v <= q.b) return wgPut(el.dataset.id, q.k, v);
    toast(`${q.n}: un număr între ${q.a} și ${q.b}.`);
    wgBad(el);
  },
  wgTitle: (el) => {
    const id = +el.dataset.id,
      n = el.value.trim();
    if (act(n ? "Titlu nou: " + n : "Titlul de la început: " + WG[wgGet(id).t].n, () => wgSet(id, { n })) === false)
      wgBad(el);
  },
  wgHue: (el) => wgTint(+el.dataset.id, +el.value),
  wgSzV: (el) => {
    const w = wgGet(el.dataset.id),
      v = parseInt(el.value, 10),
      f = el.dataset.f;
    if (!isFinite(v) || wgSizeTo(w, f == "w" ? v : w.w, f == "h" ? v : w.h) === false) wgBad(el);
  },
  wgTo: (el) => {
    const w = wgGet(el.dataset.id),
      b = bdGet(el.value);
    act(`Mutat pe panoul „${b.n}”: ${wgName(w)}`, () => wgMove(w.id, Infinity, b.id));
  },
});
// Cât tragi de glisor, culoarea se vede direct pe widget; se salvează când îi dai drumul.
DOI.wgHue = (el) => {
  const c = `oklch(var(--k-l) var(--k-c) ${+el.value})`;
  el.style.setProperty("--c2", c);
  document.querySelectorAll(`.wg[data-id="${el.dataset.id}"]`).forEach((n) => n.style.setProperty("--tn", c));
};
