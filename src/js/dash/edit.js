// Aranjarea tabloului Azi: mutarea și mărimea cu mouse-ul, cu degetul sau din taste, apoi opțiunile unui widget.
// O tragere nu schimbă datele până la final. DSH.drag spune unde ar ajunge widgetul, iar dshRender() desenează după el,
// deci o redesenare venită între timp (ceasul, sincronizarea) nu o strică.
// pid = degetul sau mouse-ul care trage, sig = panoul așa cum era la ultimul calcul (vezi dshRefit).
//   mutare:  { k: "mv", id, at: locul între celelalte, from: locul din date, slots, gx, gy, w, h, x, y: în pixeli }
//   mărime:  { k: "sz", id, w, h: mărimea de acum, c0, r0: coloanele și rândurile văzute la început, x, y, x0, y0, w0, h0 }
Object.assign(IC, {
  aranj: '<path d="M4 4.6h7v8.2H4zM14.4 4.6H20v5h-5.6zM14.4 13H20v6.4h-5.6zM4 16.2h7v3.2H4z"/>',
  maner:
    '<path d="M9 5.6v.1M15 5.6v.1M9 12v.1M15 12v.1M9 18.4v.1M15 18.4v.1" stroke-width="2.8" stroke-linecap="round"/>',
  lat: '<path d="M3.6 6.6h16.8v10.8H3.6zM8 12h8M10.4 9.6 8 12l2.4 2.4M13.6 9.6 16 12l-2.4 2.4"/>',
  sus: '<path d="m6 14.6 6-6 6 6"/>',
});
const dshNode = (id) => $("az").querySelector(`.wg[data-id="${id}"]`),
  dshGrip = (id) => $("az").querySelector(`.wg[data-id="${id}"] .wgm`),
  // Unde stă focusul pe un widget: pe mâner, iar în afara aranjării pe titlu.
  dshHandle = (id) => dshGrip(id) || $("az").querySelector(`.wg[data-id="${id}"] .hbtn`),
  // „6 × 5”; pe telefon contează doar lățimea.
  wgSizeText = (w) => (dshPhone.matches ? (wgHalf(w) ? "jumătate" : "toată lățimea") : w.w + " × " + w.h),
  wgPlaceText = (id) => {
    const l = dshShown();
    return "locul " + (l.findIndex((w) => w.id == id) + 1) + " din " + l.length;
  };

// ===== Ce apare în modul de aranjare =====
const dshBar = () =>
  `<div class="bdb" data-k="bdb"><p id="bdh">${
    dshPhone.matches
      ? "Ține de mâner și trage ca să muți."
      : "Trage de un card ca să-l muți și de colțul lui ca să-i schimbi mărimea."
  } <span class="bdk">Din taste, pe mâner: săgețile mută, Shift și săgețile schimbă mărimea, Delete scoate, Enter deschide opțiunile.</span></p><div class="rowb">${btn("wgNew", ic("plus") + "Adaugă widget")}${btn("bdOpen", "Panouri")}${btn("dshDone", "Gata", "", "pri")}</div></div>`;
// Antetul unui widget la aranjat: mânerul, numele, opțiunile și scoaterea.
function wgTools(w, title, b) {
  const name = esc(wgName(w)),
    at = `data-id="${w.id}"`;
  return `<button type="button" class="ib wgm" data-do="wgOpt" ${at} aria-label="Mută: ${name}" aria-describedby="bdh">${ic("maner")}</button><h2 id="wgt${w.id}">${title}${b.ph ? `<small>${w.p == 3 ? "ascuns pe telefon" : wgSizeText(w)}</small>` : ""}</h2><span class="wgt">${
    b.ph && w.p != 3 ? icBtn("wgWide", "lat", (b.half ? "Pe toată lățimea: " : "Pe jumătate: ") + name, at) : ""
  }${icBtn("wgOpt", "set", "Opțiuni: " + name, at)}${icBtn("wgDel", "x", "Scoate: " + name, at)}</span>`;
}
// Colțul de care se trage mărimea; din taste, același lucru se face de pe mâner. d = tragerea acestui widget.
const wgCorner = (w, b, d) =>
  b.ph
    ? ""
    : `<span class="wgz" title="Trage ca să schimbi mărimea"></span>${d && d.k == "sz" ? `<span class="wgs d">${d.w} × ${d.h}</span>` : ""}`;
// Cardul ridicat merge după cursor, peste restul paginii.
const dshLift = (d) =>
  d.k == "mv" ? `width:${d.w}px;height:${d.h}px;transform:translate(${d.x - d.gx}px,${d.y - d.gy}px);` : "";

// ===== Mișcarea lină =====
const dshCalm = matchMedia("(prefers-reduced-motion: reduce)");
// fn redesenează; apoi fiecare widget pornește de unde era și alunecă la locul nou. up = cel care trece peste ceilalți,
// see = pagina se derulează până la el (înainte de mișcare: în timpul ei, browserul l-ar căuta la locul vechi).
function dshFlip(fn, up = 0, see = false) {
  const show = () => {
    const n = see && dshNode(up);
    if (n) n.scrollIntoView({ block: "nearest" });
  };
  if (dshCalm.matches) {
    fn();
    return show();
  }
  const cards = () => [...$("az").querySelectorAll(".dsh > .wg:not(.lift)")],
    was = new Map([...$("az").querySelectorAll(".dsh > .wg")].map((n) => [n, n.getBoundingClientRect()]));
  fn();
  const now = cards().filter((n) => was.has(n));
  now.forEach((n) => n.getAnimations().forEach((a) => a.id == "flip" && a.cancel()));
  show();
  now
    .map((n) => [n, was.get(n), n.getBoundingClientRect()])
    .forEach(([n, a, b]) => {
      const x = a.left - b.left,
        y = a.top - b.top;
      if (Math.abs(x) + Math.abs(y) < 1) return;
      const z = n.dataset.id == up ? { zIndex: 5 } : {};
      n.animate(
        [
          { transform: `translate(${x}px, ${y}px)`, ...z },
          { transform: "none", ...z },
        ],
        {
          id: "flip",
          duration: 220,
          easing: "cubic-bezier(0.2, 0.8, 0.3, 1)",
        },
      );
    });
}

// ===== Tragerea =====
// Celula grilei în pixeli, cu tot cu spațiul de lângă ea.
function dshCell() {
  const g = $("az").querySelector(".dsh"),
    s = getComputedStyle(g),
    gap = parseFloat(s.columnGap) || 0;
  return { g, gap, x: (g.clientWidth + gap) / dshCols(), y: parseFloat(s.gridAutoRows) + gap };
}
// Unde ar sta widgetul pe fiecare loc dintre celelalte. Nu depinde de unde e cursorul, deci se calculează o singură dată.
function dshSlots(id) {
  const l = dshShown(),
    q = l.find((w) => w.id == id),
    rest = l.filter((w) => w != q);
  return [...rest, null].map((_, at) => {
    const p = wgLay([...rest.slice(0, at), q, ...rest.slice(at)], dshCols()).find((y) => y.q == q);
    return { at, x: p.x, y: p.y };
  });
}
// Locul cel mai apropiat de punctul (x, y), în celule; la egalitate, cel care schimbă mai puțin ordinea de acum.
const dshNearest = (slots, x, y, cell, cur) =>
  slots.reduce((a, s) => {
    const d = Math.hypot((s.x - x) * cell.x, (s.y - y) * cell.y) + Math.abs(s.at - cur) * 1e-3;
    return !a || d < a.d ? { d, at: s.at } : a;
  }, null).at;
// Locul de sub cardul ridicat.
function dshAt(d) {
  const r = d.cell.g.getBoundingClientRect();
  return dshNearest(d.slots, (d.x - d.gx - r.left) / d.cell.x, (d.y - d.gy - r.top) / d.cell.y, d.cell, d.at);
}
const dshSig = () =>
  dshBoard() +
  ":" +
  dshShown()
    .map((w) => [w.id, w.w, w.h, w.p])
    .join("|");
// O sincronizare venită în timpul tragerii poate schimba panoul: locurile se calculează din nou, iar dacă widgetul nu mai e
// aici, tragerea se oprește.
function dshRefit() {
  const d = DSH.drag,
    sig = d && dshSig();
  if (!d || d.sig == sig) return;
  d.sig = sig;
  const from = dshShown().findIndex((w) => w.id == d.id);
  if (from < 0) return dshEnd();
  if (d.k == "mv") {
    Object.assign(d, { from, slots: dshSlots(d.id) });
    d.at = dshAt(d);
  }
}
// Apăsarea din care poate porni o tragere: { n: cardul, k, x, y, pid }.
let dshPress = null;
function dshStart() {
  const { n, k, x, y, pid } = dshPress,
    r = n.getBoundingClientRect(),
    id = +n.dataset.id,
    at = dshShown().findIndex((w) => w.id == id);
  dshPress = null;
  if (at < 0) return;
  const cell = dshCell(),
    d = { k, id, pid, x, y, cell, sig: dshSig() };
  if (k == "mv")
    Object.assign(d, { at, from: at, slots: dshSlots(id), gx: x - r.left, gy: y - r.top, w: r.width, h: r.height });
  else {
    const q = wgGet(id),
      c0 = Math.round((r.width + cell.gap) / cell.x),
      r0 = Math.round((r.height + cell.gap) / cell.y);
    Object.assign(d, { x0: x, y0: y, w0: r.width, h0: r.height, c0, r0, w: q.w, h: q.h });
  }
  DSH.drag = d;
  document.documentElement.classList.add(k == "mv" ? "dshmv" : "dshsz");
  dshRender();
  d.raf = requestAnimationFrame(dshScroll);
}
// Pe 6 coloane, câte coloane din 12 înseamnă fiecare lățime (invers față de wgFill).
const DSH_MID = [3, 3, 3, 4, 6, 7, 12];
function dshStep() {
  const d = DSH.drag,
    { cell } = d;
  if (d.k == "mv") {
    const n = dshNode(d.id);
    if (n) n.style.transform = `translate(${d.x - d.gx}px,${d.y - d.gy}px)`;
    const at = dshAt(d);
    if (at == d.at) return;
    d.at = at;
  } else {
    const q = wgGet(d.id),
      cols = Math.max(1, Math.min(dshCols(), Math.round((d.w0 + d.x - d.x0 + cell.gap) / cell.x))),
      rows = Math.round((d.h0 + d.y - d.y0 + cell.gap) / cell.y),
      // Pe ecran mediu cardul se poate vedea altfel decât mărimea lui din date: rămâne neatins ce n-ai tras.
      [w, h] = wgFit(q.t, cols == d.c0 ? q.w : dshCols() == WG_COLS ? cols : DSH_MID[cols], rows == d.r0 ? q.h : rows);
    if (w == d.w && h == d.h) return;
    Object.assign(d, { w, h });
  }
  dshFlip(dshRender);
}
// Lângă marginea de sus sau de jos a ecranului, pagina se derulează singură, cu atât mai repede cu cât ești mai aproape.
function dshScroll() {
  const d = DSH.drag;
  if (!d) return;
  const top = 110,
    bottom = innerHeight - 70 - $("nav").offsetHeight * +mob.matches,
    v = d.y < top ? d.y - top : d.y > bottom ? d.y - bottom : 0,
    was = scrollY;
  if (v) scrollBy(0, Math.max(-22, Math.min(22, v / 4)));
  if (scrollY != was) {
    // Colțul a rămas sub cursor, dar cardul a urcat cu pagina: înălțimea crește cu cât s-a derulat.
    if (d.k == "sz") d.y0 -= scrollY - was;
    dshStep();
  }
  d.raf = requestAnimationFrame(dshScroll);
}
// Oprește tragerea. Butonul mouse-ului poate fi încă apăsat (Escape): când se ridică, nu trebuie să deschidă nimic.
function dshEnd() {
  cancelAnimationFrame(DSH.drag.raf);
  document.documentElement.classList.remove("dshmv", "dshsz");
  DSH.drag = null;
  dshMute = true;
}
// Sfârșitul tragerii; ok = false o anulează. Widgeturile alunecă la locurile lor în ambele cazuri.
function dshDrop(ok) {
  const d = DSH.drag;
  dshPress = null;
  if (!d) return;
  const q = wgGet(d.id),
    rest = dshShown().filter((w) => w.id != d.id);
  dshFlip(() => {
    dshEnd();
    if (ok && q && (d.k == "sz" ? wgSizeTo(q, d.w, d.h) : d.at != d.from && wgMoveTo(q, rest[d.at]))) return;
    dshRender();
  }, d.id);
}
// Mută widgetul q înaintea lui `next` (fără next = la sfârșit), prin act().
function wgMoveTo(q, next) {
  const all = wgList(q.b).filter((w) => w.id != q.id),
    i = next ? all.findIndex((w) => w.id == next.id) : -1;
  return act(
    () => `Mutat: ${wgName(q)}, ${wgPlaceText(q.id)}`,
    () => wgMove(q.id, i < 0 ? all.length : i),
  );
}
const wgSizeTo = (q, w, h) =>
  act(
    () => `Mărime schimbată: ${wgName(q)}, ${wgSizeText(wgGet(q.id))}`,
    () => wgSize(q.id, w, h),
  );
$("az").addEventListener("pointerdown", (e) => {
  if (!DSH.ed || DSH.drag || e.button || e.ctrlKey || !e.isPrimary) return;
  const n = e.target.closest(".wg"),
    corner = e.target.closest(".wgz"),
    grip = e.target.closest(".wgm");
  // Cu mouse-ul se trage de oriunde de pe card; cu degetul doar de mâner sau de colț, ca pagina să se poată derula.
  if (!n || (!corner && !grip && (e.pointerType != "mouse" || e.target.closest("button")))) return;
  dshPress = { n, k: corner ? "sz" : "mv", x: e.clientX, y: e.clientY, pid: e.pointerId };
});
const dshMine = (e) => (DSH.drag || dshPress || {}).pid === e.pointerId;
document.addEventListener("pointermove", (e) => {
  if (!dshMine(e)) return;
  // Butonul a fost ridicat în afara ferestrei.
  if (e.pointerType == "mouse" && !e.buttons) return dshDrop(false);
  // Sub câțiva pixeli e tot o apăsare, nu o tragere.
  if (dshPress && Math.hypot(e.clientX - dshPress.x, e.clientY - dshPress.y) > 4) dshStart();
  if (!DSH.drag) return;
  Object.assign(DSH.drag, { x: e.clientX, y: e.clientY });
  dshStep();
});
document.addEventListener("pointerup", (e) => {
  if (dshMine(e)) dshDrop(true);
  if (dshMute) dshNoClick();
});
document.addEventListener("pointercancel", (e) => dshMine(e) && dshDrop(false));
window.addEventListener("blur", () => dshDrop(false));
// Apăsarea care urmează după o tragere sau după o apăsare lungă nu trebuie să deschidă nimic.
let dshMute = false;
function dshNoClick() {
  dshMute = true;
  setTimeout(() => (dshMute = false), 0);
}
["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, (e) => e.repeat || (dshMute = false), true));
window.addEventListener(
  "click",
  (e) => {
    if (!dshMute) return;
    dshMute = false;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);

// ===== Tastele =====
// Locul la care ajunge widgetul în direcția apăsată: cel mai apropiat în partea aceea; la capăt de rând, următorul din ordine.
function dshToward(slots, cur, sx, sy) {
  const c = slots[cur],
    // Drept înainte e mai aproape decât într-o parte.
    far = (s) => Math.hypot(s.go, 1.4 * s.off),
    ahead = slots
      .map((s) => ({
        at: s.at,
        go: (s.x - c.x) * sx + (s.y - c.y) * sy,
        off: Math.abs((s.x - c.x) * sy) + Math.abs((s.y - c.y) * sx),
      }))
      .filter((s) => s.go > 0)
      .sort((a, b) => far(a) - far(b) || Math.abs(a.at - cur) - Math.abs(b.at - cur));
  if (ahead.length) return ahead[0].at;
  const n = sx + sy;
  for (let i = cur + n; slots[i]; i += n) if (slots[i].x != c.x || slots[i].y != c.y) return i;
  return cur;
}
// Mută widgetul un pas; întoarce false dacă în partea aceea nu mai e loc.
function wgStep(id, sx, sy) {
  const l = dshShown(),
    cur = l.findIndex((w) => w.id == id),
    at = dshToward(dshSlots(id), cur, sx, sy);
  if (cur < 0 || at == cur) return false;
  dshFlip(() => wgMoveTo(l[cur], l.filter((w) => w.id != id)[at]), id, true);
}
// Schimbă mărimea cu un pas. Pe telefon doar lățimea: jumătate sau toată.
function wgGrow(id, sx, sy) {
  const q = wgGet(id);
  if (dshPhone.matches) {
    if (!sx) return toast("Pe telefon înălțimea vine din conținut.");
    if (q.p != 3 && wgHalf(q) != sx > 0) return toast("Nu se poate mai mult de atât.");
    return dshFlip(() => wgPhone(id, sx > 0 ? 2 : 1), id, true);
  }
  // Pe 6 coloane un pas e o lățime care chiar se vede altfel.
  const step = dshCols() == WG_COLS ? null : [3, 4, 6, 7, 12],
    w = !sx ? q.w : step ? (sx > 0 ? step.find((x) => x > q.w) : step.findLast((x) => x < q.w)) || q.w : q.w + sx;
  let done = false;
  dshFlip(() => (done = wgSizeTo(q, w, q.h + sy)), id, true);
  if (!done) wgSizeEnd(q, sx, sy);
}
const wgSizeEnd = (q, sx, sy) =>
  toast(
    `${wgName(q)} are ${q.w} × ${q.h} și nu poate fi mai ${sx ? (sx > 0 ? "lat" : "îngust") : sy > 0 ? "înalt" : "scund"}.`,
  );
const wgPhone = (id, p) =>
  act(
    () => `Pe telefon: ${wgName(wgGet(id))}, ${p == 3 ? "ascuns" : wgHalf(wgGet(id)) ? "jumătate" : "toată lățimea"}`,
    () => wgSet(id, { p }),
  );
// Scoate widgetul și lasă focusul pe cel care îi ia locul.
function wgOff(id) {
  const l = dshShown(),
    i = l.findIndex((w) => w.id == id),
    q = wgGet(id);
  if (!q) return;
  dshFlip(() => act("Scos de pe panou: " + wgName(q), () => wgDel(id)));
  const next = l[i + 1] || l[i - 1],
    f = (next && dshHandle(next.id)) || $("az").querySelector('[data-do="wgNew"]');
  if (f) f.focus({ preventScroll: true });
}
$("az").addEventListener("keydown", (e) => {
  const grip = DSH.ed && !DSH.drag && e.target.closest(".wgm");
  if (!grip || e.ctrlKey || e.metaKey || e.altKey) return;
  const id = +grip.dataset.id,
    go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (e.key == "Delete" || e.key == "Backspace") {
    e.preventDefault();
    return wgOff(id);
  }
  if (!go) return;
  e.preventDefault();
  if (e.shiftKey) wgGrow(id, ...go);
  else if (wgStep(id, ...go) === false) toast(`${wgName(wgGet(id))} nu mai are unde merge în partea aceea.`);
  // Mutat în pagină, mânerul pierde focusul.
  const g = dshGrip(id);
  if (g) g.focus({ preventScroll: true });
});
document.addEventListener(
  "keydown",
  (e) => {
    if (e.key != "Escape" || !DSH.ed || mtab != "a" || document.querySelector("dialog[open]")) return;
    // Escape ținut apăsat după o tragere anulată nu trebuie să închidă și aranjarea.
    if (e.repeat) return;
    if (DSH.drag) {
      e.preventDefault();
      e.stopPropagation();
      return dshDrop(false);
    }
    DO.dshDone();
  },
  true,
);

// ===== Intrarea în modul de aranjare și ieșirea din el =====
Object.assign(DO, {
  // Merge și din altă pagină (Setări).
  dshEdit: () => {
    sheetClose();
    if (mtab != "a") setTab("a");
    DSH.ed = true;
    dshFlip(render);
    const f = $("az").querySelector('[data-do="wgNew"]');
    if (f) f.focus({ preventScroll: true });
  },
  dshDone: () => {
    dshDrop(false);
    DSH.ed = false;
    dshFlip(render);
    const f = $("az").querySelector('[data-do="dshEdit"]');
    if (f) f.focus({ preventScroll: true });
  },
  wgDel: (el) => {
    const id = +el.dataset.id;
    if (el.closest("#sheet")) sheetClose();
    wgOff(id);
  },
  wgWide: (el) => {
    const id = +el.dataset.id;
    dshFlip(() => wgPhone(id, wgHalf(wgGet(id)) ? 2 : 1), id);
  },
});
// Când pleci de pe pagină, aranjarea se termină.
new MutationObserver(() => {
  if (!$("az").hidden) return;
  dshDrop(false);
  DSH.ed = false;
}).observe($("az"), { attributes: true, attributeFilter: ["hidden"] });

// ===== Opțiunile: și din afara modului de aranjare, cu click dreapta sau apăsare lungă pe antetul widgetului =====
let dshHold = null;
const dshUnhold = () => {
  if (!dshHold) return;
  clearTimeout(dshHold.t);
  if (dshHold.on) dshNoClick();
  dshHold = null;
};
$("az").addEventListener("pointerdown", (e) => {
  dshUnhold();
  const h = !DSH.ed && e.pointerType != "mouse" && e.target.closest(".wgh");
  if (!h) return;
  const id = h.closest(".wg").dataset.id;
  dshHold = {
    x: e.clientX,
    y: e.clientY,
    t: setTimeout(() => {
      if ($("sheet").open) return;
      // Degetul e încă pe ecran: când se ridică, apăsarea lui nu mai trebuie să deschidă pagina din titlu.
      dshHold.on = true;
      dshMute = true;
      wgOptOpen(id);
    }, 550),
  };
});
document.addEventListener("pointermove", (e) => {
  if (dshHold && !dshHold.on && Math.hypot(e.clientX - dshHold.x, e.clientY - dshHold.y) > 8) dshUnhold();
});
["pointerup", "pointercancel"].forEach((ev) => document.addEventListener(ev, dshUnhold));
$("az").addEventListener("contextmenu", (e) => {
  const h = e.target.closest(DSH.ed ? ".wg" : ".wgh");
  if (!h) return;
  e.preventDefault();
  // Pe Android apăsarea lungă trimite și ea „contextmenu”, inclusiv când ții de mâner ca să tragi.
  if (!$("sheet").open && !DSH.drag && !dshPress) wgOptOpen(h.closest(".wg").dataset.id);
});
