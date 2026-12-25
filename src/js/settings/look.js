// Setări, Aspect: tema, aspectele gata făcute, culoarea principală, fundalul, cardurile, colțurile, spațierea, culorile
// categoriilor. Orice alegere se vede pe loc în toată pagina și în exemplul de alături, apoi ajunge în S.ui.look.
const LK_OPT = { bg: ["Fundal", LK_BG], cd: ["Carduri", LK_CD], rd: ["Colțuri", LK_RD], dn: ["Spațiere", LK_DN] };
// Aspectul arătat acum: cel care încă se alege, altfel cel din stare.
const lkCur = () => lkFull(lkDraft || uiGet().look);
// Schimbă doar cheile date; cleanLook() lasă deoparte ce e ca la început.
function lkPut(msg, d) {
  lkEnd();
  sePut(msg, "look", cleanLook(Object.assign(lkCur(), d)));
}

// ===== Desenarea =====
function seLook() {
  const o = lkCur(),
    same = (d) => Object.keys(d).every((k) => d[k] == o[k]),
    twins = lkTwins(o.k);
  return seSec(
    "aspect",
    "Aspect",
    `<p class="st">Se schimbă pe loc și e la fel pe toate dispozitivele din cont. Doar tema și bara laterală țin de dispozitivul acesta.</p>
    <div class="lkg">${lkDemo(o)}
    <div class="lks" role="group" aria-label="Aspecte gata făcute">${LK_SETS.map(
      ([n, d], i) =>
        `<button type="button" data-do="lkSets" data-v="${i}" aria-pressed="${same(d)}"><i class="lkm m-${d.bg} m-${d.cd} m-r${d.rd}${d.ac < 0 ? " mono" : ""}" style="--h:${d.ac < 0 ? LK_GREY : d.ac}"><i></i></i>${n}</button>`,
    ).join("")}</div>
    <div class="lkc">
    <div><h3>Tema</h3>${seg(
      "seTheme",
      [
        ["dark", "Întunecat"],
        ["light", "Luminos"],
        ["auto", "Ca dispozitivul"],
      ],
      thGet(),
      "Tema",
      "full",
    )}</div>
    <div role="group" aria-labelledby="lk-ac"><div class="lkh"><h3 id="lk-ac">Culoarea principală</h3><span id="lkname">${lkName(o.ac)}</span></div><div class="lka">${LK_AC.map(
      ([h, n]) =>
        `<button type="button" data-do="lkSet" data-f="ac" data-v="${h}" aria-pressed="${h == o.ac}"${h < 0 ? ' class="mono"' : ` style="--h:${h}"`}><i></i><span>${n}</span></button>`,
    ).join(
      "",
    )}</div><div class="lkr">${lkSlider("ac", o.ac, "Nuanța culorii principale")}<input type="number" inputmode="numeric" min="0" max="360" step="1" data-in="lkHue" data-ch="lkHue" data-f="ac" value="${o.ac < 0 ? "" : o.ac}" placeholder="–" aria-label="Nuanța culorii principale, în cifre, de la 0 la 360"></div></div>
    <div class="lk2">${Object.keys(LK_OPT)
      .map((f) => lkTiles(f, o[f]))
      .join("")}</div>
    <div><h3>Culorile categoriilor</h3><ul class="lkk">${Object.keys(LK_K)
      .map(
        (c) =>
          `<li data-k="lk-${c}"><span class="mark hl hl-${c}">${LK_K[c][0]}</span>${lkSlider(c, o.k[c], "Nuanța pentru " + LK_K[c][0].toLowerCase(), "hl hl-" + c)}</li>`,
      )
      .join("")}</ul>${twins.length ? `<p class="lkw">${ic("atn")}${lkTwinText(twins)}</p>` : ""}</div>
    <div class="lkx"><label class="ck"><input type="checkbox" data-ch="lkGlow"${o.gl ? " checked" : ""}><span>Cadranele și liniile luminează<small>Pe tema întunecată.</small></span></label>
    <label class="ck lkrail"><input type="checkbox" data-ch="seRail"${railGet() ? " checked" : ""}><span>Bara laterală strânsă<small>Doar pictograme, ca paginile să aibă mai mult loc.</small></span></label></div>
    <p>${btn("lkReset", "Înapoi la aspectul de la început", Object.keys(cleanLook(o)).length ? "" : "disabled")}</p>
    </div></div>`,
  );
}
const lkTwinText = (l) =>
  andList(l.map((p) => p.join(" și "))) +
  (l.length > 1 ? " au culori apropiate" : " au aproape aceeași culoare") +
  ": pe grafice se deosebesc greu.";
const lkSlider = (f, h, name, cls = "") =>
  `<input type="range" class="hue ${cls}" min="0" max="360" step="1" data-in="lkHue" data-ch="lkHue" data-f="${f}" value="${h < 0 ? LK_DEF.ac : h}" aria-label="${name}" aria-valuetext="${lkName(h)}">`;
// Trei variante desenate mic, ca să știi ce alegi.
function lkTiles(f, cur) {
  const [name, list] = LK_OPT[f];
  return `<div role="group" aria-labelledby="lk-${f}"><h3 id="lk-${f}">${name}</h3><div class="lkt">${Object.keys(list)
    .map(
      (v) =>
        `<button type="button" data-do="lkSet" data-f="${f}" data-v="${v}" aria-pressed="${v == cur}"><i class="t-${f} t-${v}"></i>${list[v]}</button>`,
    )
    .join("")}</div></div>`;
}
// Exemplul: o bucată de pagină cu un widget, câte un bloc din fiecare categorie și butoane. Doar de privit.
const lkDemo = (o) =>
  `<div class="lkv" aria-hidden="true" inert><div class="card"><h3>Ore plătite</h3>${vzGauge(0.64, { v: vzNum(51.5, "h"), l: "din 80" })}</div><div class="card"><h3>Săptămâna</h3>${vzStack(
    [
      [4, 0, 0, 1, 0],
      [2, 5, 0, 0, 0],
      [4, 0, 2, 0, 0],
      [3, 6, 0, 1, 0],
      [4, 0, 1, 0, 2],
      [0, 7, 0, 1, 0],
      [0, 0, 2, 0, 3],
    ].map((d, i) => ({
      l: DS[i],
      on: i == 0,
      p: ["class", "work", "study", "gym", "own"].map((k, j) => [k, d[j]]),
    })),
    { h: 64 },
  )}<div class="lkb">${Object.keys(o.k)
    .map((c) => `<span class="mark hl hl-${c}">${LK_K[c][0]}</span>`)
    .join(
      "",
    )}</div><div class="rowb"><button type="button" class="btn pri">Adaugă</button><button type="button" class="btn">Renunță</button></div></div></div>`;

// ===== Alegerile =====
const lkSay = (f, v) =>
  f == "ac"
    ? "Culoarea principală: " + lkName(+v)
    : LK_K[f]
      ? LK_K[f][0] + ": " + lkName(v).toLowerCase()
      : LK_OPT[f][0] + ": " + LK_OPT[f][1][v];
// Un cursor de nuanță: cât tragi, pagina se schimbă pe loc, dar starea abia la sfârșit, ca „Anulează” să te ducă la
// culoarea de dinainte dintr-o apăsare. Cu săgețile, sfârșitul e când te oprești o clipă.
// lkBit = nuanța care încă se alege: [„ac” sau o categorie, unghiul].
let lkT = 0,
  lkHeld = false,
  lkBit = null;
const lkSoon = (ms) => {
    clearTimeout(lkT);
    lkT = setTimeout(lkEnd, ms);
  },
  lkHueOf = (o, [f, h]) => (f == "ac" ? { ac: h } : { k: Object.assign({}, o.k, { [f]: h }) });
// Scrie doar nuanța aleasă: ce s-a schimbat între timp pe alt dispozitiv rămâne.
function lkEnd() {
  clearTimeout(lkT);
  const q = lkBit;
  if (!q) return;
  lkBit = null;
  lkTry(null);
  lkPut(lkSay(...q), lkHueOf(lkCur(), q));
}
document.addEventListener("pointerdown", (e) => (lkHeld = !!e.target.matches && e.target.matches(".hue")));
["pointerup", "pointercancel"].forEach((ev) =>
  document.addEventListener(ev, () => {
    if (lkHeld) lkSoon(0);
    lkHeld = false;
  }),
);
window.addEventListener("pagehide", () => lkEnd());
DOI.lkHue = (el) => {
  const f = el.dataset.f,
    v = parseFloat(el.value);
  // Altă nuanță înainte ca prima să se salveze (săgeți, apoi Tab): o salvăm întâi pe prima.
  if (lkBit && lkBit[0] != f) lkEnd();
  clearTimeout(lkT);
  // Câmp golit: renunți la ce ai scris până acum în el.
  if (!isFinite(v)) {
    lkBit = null;
    lkTry(null);
    return render();
  }
  const h = Math.round(Math.max(0, Math.min(360, v)));
  lkBit = [f, h];
  lkTry(Object.assign(lkCur(), lkHueOf(lkCur(), lkBit)));
  // Celălalt câmp al aceleiași nuanțe și numele ei; restul paginii se redesenează la sfârșit.
  document.querySelectorAll(`#se-aspect [data-in="lkHue"][data-f="${f}"]`).forEach((q) => {
    if (q !== el) q.value = h;
    if (q.type == "range") q.setAttribute("aria-valuetext", lkName(h));
  });
  if (f == "ac") $("lkname").textContent = lkName(h);
  if (!lkHeld) lkSoon(el.type == "range" ? 600 : 1500);
};
Object.assign(DOC, {
  lkHue: (el) => {
    if (el.type == "range") return;
    lkEnd();
    // Un câmp golit sau un număr prea mare: arată nuanța de acum.
    const h = lkCur().ac;
    el.value = h < 0 ? "" : h;
  },
  lkGlow: (el) => lkPut(el.checked ? "Cadranele luminează" : "Cadranele nu mai luminează", { gl: el.checked ? 1 : 0 }),
  seRail: (el) => railSet(el.checked),
});
Object.assign(DO, {
  seTheme: (el) => {
    thSet(el.dataset.v);
    render();
  },
  lkSet: (el) => lkPut(lkSay(el.dataset.f, el.dataset.v), { [el.dataset.f]: el.dataset.v }),
  lkSets: (el) => {
    const [n, d] = LK_SETS[el.dataset.v];
    lkPut("Aspect: " + n, d);
  },
  lkReset: () => lkPut("Aspectul e cel de la început", Object.assign({ k: {} }, LK_DEF)),
});
