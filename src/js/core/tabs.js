// Comutarea între taburi (Azi, Orar, Sală, Mâncare, Bani). Tabul ales e ținut minte în localStorage["orar-tab"].
// Cardurile din Azi deschid taburi proprii, adăugate în TABS de ziOpen() (today/zi.js), cu chei „p-…”.
// Pentru un tab nou: un buton în #tabs, un <div> pentru conținut și o linie aici [buton, conținut].
const TABS = { a: ["tA", "az"], t: ["tT", "tt"], g: ["tG", "gy"], n: ["tN", "nt"], m: ["tM", "mn"] };
function setTab(t) {
  if (!TABS[t]) t = "t";
  mtab = t;
  try {
    localStorage.setItem("orar-tab", t);
  } catch (e) {}
  for (const k in TABS) {
    $(TABS[k][1]).style.display = k == t ? (k == "t" ? "" : "block") : "none";
    $(TABS[k][0]).classList.toggle("on", k == t);
    $(TABS[k][0]).setAttribute("aria-selected", String(k == t));
    $(TABS[k][0]).tabIndex = k == t ? 0 : -1;
  }
  // Orarul nu se redesenează cât timp e ascuns (vezi render()); îl aducem la zi când revii pe el.
  if (t == "t" && ttDirty) render();
  if (t == "a") azRender();
  if (ziIsPage(t)) ziPageRender(t.slice(2));
  ziShowTab();
  if (t == "g") gyRender();
  if (t == "m") mrender();
  if (t == "n") {
    nutRender();
    nutAIpending();
  }
}
for (const k in TABS) $(TABS[k][0]).onclick = () => setTab(k);
// Săgețile stânga/dreapta mută între taburi (comportamentul standard pentru role="tablist").
$("tabs").addEventListener("keydown", (e) => {
  if (e.key != "ArrowLeft" && e.key != "ArrowRight") return;
  const ks = Object.keys(TABS),
    i = (ks.indexOf(mtab) + (e.key == "ArrowRight" ? 1 : ks.length - 1)) % ks.length;
  setTab(ks[i]);
  $(TABS[ks[i]][0]).focus();
});
// Cheia unui element din #mn/#nt, ca să-l regăsim după ce pagina se redesenează (focus, valori, <details>).
const uiKey = (e) => {
  if (!e || !e.getAttribute) return null;
  if (e.matches("input,textarea,select")) {
    if (e.type == "radio") return "r:" + e.name + ":" + e.value;
    if (e.id) return "i:" + e.id;
    if (e.dataset.cid) return "c:" + e.dataset.cid + ":" + e.dataset.f;
    if (e.dataset.goal) return "g:" + e.dataset.goal;
    return null;
  }
  if (e.id) return "i:" + e.id;
  const d = e.dataset || {};
  if (d.zi) return "z:" + [d.zi, d.f, d.v, d.d].join("|");
  const a = d.a || d.act || d.ed || d.d || d.sh;
  if (a == null && d.x == null) return null;
  return "b:" + [a, d.i, d.c, d.t, d.x, d.meal, d.id, d.n].join("|");
};
const uiFind = (roots, k) => {
  for (const r of roots)
    for (const e of r.querySelectorAll("input,textarea,select,button,[tabindex],details")) if (uiKey(e) === k) return e;
  return null;
};
// Redesenează (fn) păstrând ce ai scris, focusul și secțiunile deschise. `skip` = cheile de golit
// (de ex. câmpurile unui formular tocmai salvat).
function keepUI(fn, skip = [], rootIds = ["mn", "nt"]) {
  const roots = rootIds.map((id) => document.getElementById(id)).filter(Boolean),
    act = document.activeElement,
    saved = [],
    open = [];
  roots.forEach((r, ri) => {
    r.querySelectorAll("input,textarea,select").forEach((e) => {
      const k = uiKey(e);
      if (!k || e.type == "file" || skip.some((s) => k == s || k.startsWith(s + ":"))) return;
      saved.push([k, e.type == "radio" || e.type == "checkbox" ? e.checked : e.value]);
    });
    r.querySelectorAll("details").forEach((d, i) => d.open && open.push(ri + ":" + i));
  });
  let fk = null,
    sel = null;
  if (act && roots.some((r) => r.contains(act))) {
    fk = uiKey(act);
    try {
      sel = [act.selectionStart, act.selectionEnd];
    } catch (x) {}
  }
  fn();
  saved.forEach(([k, v]) => {
    const e = uiFind(roots, k);
    if (!e) return;
    if (e.type == "radio" || e.type == "checkbox") e.checked = v;
    else if (e.value !== v) e.value = v;
  });
  roots.forEach((r, ri) =>
    r.querySelectorAll("details").forEach((d, i) => {
      if (open.includes(ri + ":" + i)) d.open = true;
    }),
  );
  if (fk && !(document.activeElement && roots.some((r) => r.contains(document.activeElement)))) {
    const e = uiFind(roots, fk);
    if (e)
      try {
        e.focus({ preventScroll: true });
        if (sel && sel[0] != null) e.setSelectionRange(sel[0], sel[1]);
      } catch (x) {}
  }
}
// Mesaj scurt „Șters · Anulează” după o ștergere: `undo` pune înapoi starea de dinainte.
let undoTimer = 0;
function undoToast(msg, undo) {
  let t = $("undo");
  if (!t) {
    t = document.createElement("div");
    t.id = "undo";
    t.setAttribute("role", "status");
    t.setAttribute("aria-live", "polite");
    document.body.appendChild(t);
  }
  t.innerHTML = '<span></span><button type="button">Anulează</button>';
  t.firstChild.textContent = msg;
  t.hidden = false;
  t.lastChild.onclick = () => {
    clearTimeout(undoTimer);
    t.hidden = true;
    undo();
  };
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => (t.hidden = true), 7000);
}
