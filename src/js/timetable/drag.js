// Mouse-ul în grilă, din jumătate în jumătate de oră:
//   un bloc tras ajunge la altă oră sau în altă zi (o activitate fără repetare își schimbă data și ora, restul se mută
//   doar de data asta, în S.dx, ca din fișa orei);
//   tras pe un loc liber alege intervalul unei activități noi, iar locul de sub cursor arată ora la care ar începe.
// Pe telefon tragerea derulează pagina: mutarea rămâne în fișă, iar adăugarea la o apăsare.
// TG.x = blocul mutat; TG.col + TG.from = coloana și ora de la care alegi un interval.
const TG = { x: null, col: null, el: null, w: 0, on: false, skip: false, box: null, at: null };
function tgEnd() {
  if (TG.box) TG.box.remove();
  if (TG.el) TG.el.classList.remove("src");
  document.documentElement.classList.remove("dragging");
  Object.assign(TG, { x: null, col: null, el: null, on: false, box: null, at: null });
}
// Chenarul din coloana el: de la ora s, h ore.
function tgBox(el, cls, s, h, text) {
  const b = (TG.box = TG.box || document.createElement("div"));
  b.className = cls;
  b.textContent = text;
  b.style.cssText = `--t:${s - +el.dataset.s};--d:${h}`;
  if (b.parentNode !== el) el.appendChild(b);
}
// Coloana (ziua) și ora de sub mouse; blocul rămâne prins de locul în care l-ai apucat.
function tgAt(e) {
  const cols = [...$("tt").querySelectorAll(".dc")].map((el) => [el, el.getBoundingClientRect()]),
    [el, r] = cols.find(([, q]) => e.clientX < q.right) || cols[cols.length - 1] || [];
  if (!el) return null;
  const a = +el.dataset.s,
    b = +el.dataset.e,
    len = TG.x.e - TG.x.s,
    h = a + ((e.clientY - TG.dy - r.top) / r.height) * (b - a);
  // Mutat doar în altă zi, blocul își păstrează ora exactă (15:40 nu devine 15:30).
  const s = Math.abs(h - TG.x.s) < 0.25 ? TG.x.s : Math.round(h * 2) / 2;
  return { el, d: +el.dataset.d, s: Math.max(a, Math.min(b - len, s)) };
}
function tgShow(p) {
  const len = TG.x.e - TG.x.s,
    me = Object.assign({}, TG.x, { d: p.d, s: p.s, e: p.s + len }),
    hit = ttVis(TG.w).some((y) => !y.xc && !(y.key == TG.x.key && y.od == TG.x.od) && clash(me, y));
  tgBox(p.el, "dgh" + (hit ? " bad" : ""), p.s, len, DS[p.d] + " " + ttTime(me));
}
// Intervalul ales pe un loc liber, de la prima până la ultima jumătate de oră atinsă.
function tgRange(e) {
  const h = ttSlotAt(TG.col, e.clientY),
    s = Math.min(TG.from, h);
  TG.at = { d: +TG.col.dataset.d, s, e: Math.max(TG.from, h) + 0.5 };
  tgBox(TG.col, "dgh", s, TG.at.e - s, DS[TG.at.d] + " " + ttTime(TG.at));
}
// Mută activitatea x din săptămâna w pe ziua d, la ora s. Întoarce textul pentru mesaj.
function tgMove(x, w, d, s) {
  const key = x.od + "|" + x.key,
    k = dkey(w, d),
    e = s + x.e - x.s,
    one = x.k == "Personal" && !x.rec && S.one.find((q) => q.id == x.pid),
    when = ttUnesc(nm(x)) + ", " + kMid(k) + ", la " + hm(s);
  if (one && one.days.length == 1 && !S.dx[key]) {
    Object.assign(one, { wk: wkey(w), days: [d], s, e });
    return "Mutat: " + when;
  }
  return (blDx(x, k, s, e) ? "Mutat doar de data asta: " : "Înapoi la ora obișnuită: ") + when;
}
$("tt").addEventListener("pointerdown", (e) => {
  if (e.pointerType != "mouse" || e.button) return;
  const b = e.target.closest(".bl"),
    p = { on: false, px: e.clientX, py: e.clientY };
  if (!b) {
    const col = e.target.closest(".dc");
    if (col) Object.assign(TG, p, { col, from: ttSlotAt(col, e.clientY) });
    return;
  }
  const x = ttFind(b.dataset.key, +b.dataset.w);
  // Sala vine din planul ei săptămânal, iar o oră anulată nu mai are ce muta.
  if (!x || x.xc || isGym(x) || b.classList.contains("xc")) return;
  Object.assign(TG, p, { x, el: b, w: +b.dataset.w, dy: e.clientY - b.getBoundingClientRect().top });
});
document.addEventListener("pointermove", (e) => {
  if (!TG.x && !TG.col) return tgHover(e);
  // Sub câțiva pixeli e tot o apăsare, nu o tragere.
  if (!TG.on && Math.hypot(e.clientX - TG.px, e.clientY - TG.py) < 6) return;
  if (!TG.on) document.documentElement.classList.add("dragging");
  TG.on = true;
  if (TG.col) return tgRange(e);
  TG.el.classList.add("src");
  TG.at = tgAt(e);
  if (TG.at) tgShow(TG.at);
});
// Locul liber de sub cursor: ora la care ar începe activitatea dacă apeși acolo.
function tgHover(e) {
  const el = e.pointerType == "mouse" && !e.buttons && e.target.classList?.contains("dc") ? e.target : null;
  if (el) {
    const s = ttSlotAt(el, e.clientY);
    tgBox(el, "slt", s, Math.min(1, +el.dataset.e - s), hm(s));
  } else if (TG.box) tgEnd();
}
document.addEventListener("pointerup", () => {
  const { x, w, on, at } = TG;
  tgEnd();
  // Apăsarea care urmează după tragere (sau după Escape) nu trebuie să deschidă fișa sau formularul.
  TG.skip = TG.skip || on;
  setTimeout(() => (TG.skip = false), 0);
  if (!on) return;
  if (!x) return at && acNew({ d: dkey(wk, at.d), s: at.s, e: at.e });
  if (!at || (at.d == x.d && at.s == x.s)) return;
  let msg = "";
  act(
    () => msg,
    () => {
      msg = tgMove(x, w, at.d, at.s);
    },
  );
});
document.addEventListener("pointercancel", tgEnd);
document.addEventListener("keydown", (e) => {
  if (e.key != "Escape" || !(TG.x || TG.col)) return;
  TG.skip = TG.on;
  tgEnd();
});
window.addEventListener(
  "click",
  (e) => {
    if (!TG.skip) return;
    TG.skip = false;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
