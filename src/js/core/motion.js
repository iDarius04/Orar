// Mișcare: pune clasele de animație (src/styles/material.css) doar când utilizatorul navighează.
// Ecranele se redesenează des (sincronizare, salvare); fără asta, animațiile ar porni la fiecare redesenare.
const MOTION_CARDS = ".az-card, .gy-card, .ncard, .fc, .cnc, .mk > div, .ntop";
const motionTimers = new Map();
function motionStop(el, cls) {
  clearTimeout(motionTimers.get(el));
  el.classList.remove(cls);
}
function motionPlay(el, cls) {
  motionStop(el, cls);
  void el.offsetWidth; // repornește animația dacă era deja în curs
  el.classList.add(cls);
  motionTimers.set(
    el,
    setTimeout(() => el.classList.remove(cls), 1200),
  );
}
// Ordinea în care se așază orele: zi după zi, de la stânga la dreapta (sau invers când mergi înapoi).
function motionOrder(back) {
  const days = [...$("G").querySelectorAll(".dc")];
  days.forEach((d, i) => {
    d.style.setProperty("--d", back ? days.length - 1 - i : i);
    d.querySelectorAll(".b:not(.ghost)").forEach((b, k) => b.style.setProperty("--k", k));
  });
}
let motionPos = null;
const motionRender = render;
render = function () {
  // Tabul ascuns nu se redesenează (vezi render()), deci nici poziția nu se schimbă.
  if (mtab != "t") return motionRender();
  const one = mob.matches || document.body.classList.contains("fs-mode"),
    pos = wk * 7 + (one ? dy : 0),
    moved = motionPos == null || pos != motionPos,
    back = motionPos != null && pos < motionPos;
  motionPos = pos;
  if (!moved) motionStop($("G"), "g-in");
  motionRender();
  if (moved) {
    motionOrder(back);
    motionPlay($("G"), "g-in");
  }
};
const motionSetTab = setTab;
setTab = function (t) {
  const before = mtab;
  motionSetTab(t);
  if (mtab == before) return;
  if (mtab == "t") {
    motionOrder(false);
    motionPlay($("G"), "g-in");
    return;
  }
  const p = $(TABS[mtab][1]);
  p.querySelectorAll(MOTION_CARDS).forEach((c, i) => c.style.setProperty("--k", Math.min(i, 8)));
  motionPlay(p, "tab-in");
};
// Panoul din Sală e desenat din nou la fiecare gyRender(): îl animăm doar când abia s-a deschis.
const motionGym = gyRender;
gyRender = function () {
  const open = !!$("gysh");
  motionGym();
  if (!open && $("gysh")) $("gysh").classList.add("sh-in");
};
