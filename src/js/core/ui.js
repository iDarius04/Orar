// Interfața comună: pictograme, redesenare, acțiuni delegate, panoul (<dialog id="sheet">), mesajul cu „Anulează”.
const IC = {
  tablou:
    '<rect x="3.8" y="3.8" width="7" height="9" rx="1.6"/><rect x="13.4" y="3.8" width="6.8" height="5.4" rx="1.6"/><rect x="13.4" y="11.8" width="6.8" height="8.4" rx="1.6"/><rect x="3.8" y="15.4" width="7" height="4.8" rx="1.6"/>',
  azi: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
  orar: '<path d="M4 4.5h16v15H4zM4 9.3h16M9.4 9.3v10.2M14.7 9.3v10.2M4 14.4h16"/>',
  fac: '<path d="M2.6 9 12 4.6 21.4 9 12 13.4z"/><path d="M6.6 11v5c1.5 1.4 3.3 2.1 5.4 2.1s3.9-.7 5.4-2.1v-5M21.4 9v5.2"/>',
  munca: '<path d="M3.6 8h16.8v11.2H3.6zM9 8V5.2h6V8M3.6 12.8h16.8M12 11.6v2.4"/>',
  bani: '<path d="M3.2 6.6h17.6v10.8H3.2z"/><circle cx="12" cy="12" r="2.6"/><path d="M6.4 9.6v.1M17.6 14.3v.1"/>',
  sala: '<path d="M7 6.8v10.4M17 6.8v10.4M3.8 9.4v5.2M20.2 9.4v5.2M7 12h10"/>',
  manc: '<path d="M7 3.6v16.8M4.6 3.6v4.2c0 1.5 1 2.5 2.4 2.5s2.4-1 2.4-2.5V3.6M17 20.4v-6.8h-2.8c0-5 .9-8.4 2.8-10z"/>',
  jur: '<path d="M6.4 3.6h12.4v16.8H6.4zM8 7.8H4.4M8 12H4.4M8 16.2H4.4M11 8.4h4.6M11 12h4.6"/>',
  set: '<path d="M3.8 7.4h8.4M17 7.4h3.2M3.8 16.6H7M11.8 16.6h8.4"/><circle cx="14.6" cy="7.4" r="2.4"/><circle cx="9.4" cy="16.6" r="2.4"/>',
  cauta: '<circle cx="10.6" cy="10.6" r="6.2"/><path d="m15.4 15.4 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  meniu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  bara: '<rect x="3.8" y="4.8" width="16.4" height="14.4" rx="2.4"/><path d="M9.4 4.8v14.4"/>',
  cont: '<circle cx="12" cy="8.2" r="3.8"/><path d="M4.8 19.8c.8-3.7 3.6-5.7 7.2-5.7s6.4 2 7.2 5.7"/>',
  luna: '<path d="M19.8 14.4A8.2 8.2 0 0 1 9.6 4.2a8.2 8.2 0 1 0 10.2 10.2z"/>',
  tema: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>',
  st: '<path d="m14.6 5.4-6.6 6.6 6.6 6.6"/>',
  dr: '<path d="m9.4 5.4 6.6 6.6-6.6 6.6"/>',
  jos: '<path d="m6 9.4 6 6 6-6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  ok: '<path d="m4.8 12.6 4.8 4.8L19.2 7"/>',
  ed: '<path d="m4.4 19.6 1.1-4.4L16 4.7a1.6 1.6 0 0 1 2.3 0l1 1a1.6 1.6 0 0 1 0 2.3L8.8 18.5zM14 6.7l3.3 3.3"/>',
  del: '<path d="M4.4 7h15.2M9 7V4.4h6V7M6.4 7l.9 12.6h9.4L17.6 7M10.2 10.8v5.4M13.8 10.8v5.4"/>',
  muta: '<path d="M4.4 8.4h14M15 5l3.4 3.4L15 11.8M19.6 15.6h-14M9 12.2l-3.4 3.4L9 19"/>',
  loc: '<path d="M12 21c4.2-4.6 6.3-8 6.3-10.7a6.3 6.3 0 0 0-12.6 0C5.7 13 7.8 16.4 12 21z"/><circle cx="12" cy="10.2" r="2.2"/>',
  nota: '<path d="M5 4.2h14v10.6l-5 5H5zM14 19.8v-5h5M8.4 8.4h7.2M8.4 12h4"/>',
  atn: '<path d="M12 4.2 2.8 19.4h18.4zM12 10v4.4M12 16.8v.1"/>',
  tipar: '<path d="M7 8.2V4h10v4.2M7 17H4V8.2h16V17h-3M7 13.8h10V20H7z"/>',
  ochi: '<path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12z"/><circle cx="12" cy="12" r="2.7"/>',
  ochin: '<path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12zM4.4 19.6 19.6 4.4"/>',
  tava: '<path d="M4 13.4 6.6 4.8h10.8l2.6 8.6v5.8H4zM4 13.4h4.6l1.4 2.6h4l1.4-2.6H20"/>',
  poza: '<path d="M3.8 5.4h16.4v13.2H3.8z"/><circle cx="9" cy="10" r="1.6"/><path d="m3.8 16.4 4.6-3.6 3.4 2.6 3.6-3.8 4.8 4.4"/>',
  copie: '<path d="M8.6 8.6h11v11h-11zM5.4 15.4h-1v-11h11v1"/>',
  repet:
    '<path d="M4.6 11.4a7.4 7.4 0 0 1 12.8-4.2l2 2M19.4 4.8v4.4H15M19.4 12.6a7.4 7.4 0 0 1-12.8 4.2l-2-2M4.6 19.2v-4.4H9"/>',
};
const ic = (n) =>
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (IC[n] || "") + "</svg>";
// Bucăți de HTML folosite peste tot. `at` = atribute în plus, ca text.
const btn = (act, label, at = "", cls = "") =>
    `<button type="button" class="btn ${cls}" data-do="${act}" ${at}>${label}</button>`,
  icBtn = (act, icon, label, at = "", cls = "") =>
    `<button type="button" class="ib ${cls}" data-do="${act}" aria-label="${label}" title="${label}" ${at}>${ic(icon)}</button>`,
  // Alegere dintre variante: list = [[valoare, text]].
  seg = (act, list, cur, label, cls = "", at = "") =>
    `<div class="seg ${cls}" role="group" aria-label="${label}">${list
      .map(
        ([v, t]) =>
          `<button type="button" data-do="${act}" data-v="${v}" ${at} aria-pressed="${v == cur}">${t}</button>`,
      )
      .join("")}</div>`,
  // Minus, valoarea (o poți scrie direct), plus. inc = acțiunea butoanelor (data-n = -1 / 1), ch = cea a câmpului.
  stepper = (inc, ch, at, v, name, unit = "", mode = "decimal") =>
    `<span class="stp">${btn(inc, "−", `${at} data-n="-1" aria-label="${name}: mai puțin"`, "sq")}<label><input data-ch="${ch}" ${at} inputmode="${mode}" autocomplete="off" aria-label="${name}" placeholder="–" value="${v}">${unit ? `<small>${unit}</small>` : ""}</label>${btn(inc, "+", `${at} data-n="1" aria-label="${name}: mai mult"`, "sq")}</span>`,
  opt = (v, t, cur) => `<option value="${v}"${String(v) == String(cur) ? " selected" : ""}>${t}</option>`,
  tv = (h) => (h == null ? "" : hm(h).padStart(5, "0")),
  // „09:30” → 9.5; câmp gol → null.
  tn = (v) => (/^\d\d:\d\d/.test(v || "") ? +v.slice(0, 2) + +v.slice(3, 5) / 60 : null);

// ===== Redesenare: schimbă în pagină doar ce diferă, deci focusul, textul scris și secțiunile deschise rămân. =====
function paint(root, html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  const on = document.activeElement,
    mine = on && on !== root && root.contains(on);
  let sel = null;
  // Unele câmpuri (număr, dată) nu au selecție.
  if (mine && /^(INPUT|TEXTAREA)$/.test(on.nodeName)) sel = [on.selectionStart, on.selectionEnd, on.selectionDirection];
  paintKids(root, t.content);
  // Un rând mutat în listă e scos o clipă din pagină și pierde focusul.
  if (!mine || !on.isConnected || document.activeElement !== document.body) return;
  on.focus({ preventScroll: true });
  if (sel && sel[0] != null) on.setSelectionRange(...sel);
}
const paintKey = (n) => (n.nodeType == 1 ? n.id || n.getAttribute("data-k") || "" : ""),
  paintSame = (a, b) =>
    a.nodeType == b.nodeType &&
    a.nodeName == b.nodeName &&
    paintKey(a) == paintKey(b) &&
    (a.nodeName != "INPUT" || (a.type == b.type && a.name == b.name));
function paintKids(a, b) {
  const keyed = new Map();
  for (const n of a.childNodes) if (paintKey(n)) keyed.set(paintKey(n), n);
  let x = a.firstChild;
  for (const n of [...b.childNodes]) {
    const old = keyed.get(paintKey(n));
    if (old && old !== x && paintSame(old, n)) a.insertBefore(old, x);
    const m = old && paintSame(old, n) ? old : x;
    if (m && paintSame(m, n)) {
      paintNode(m, n);
      x = m.nextSibling;
    } else a.insertBefore(n, x);
  }
  while (x) {
    const y = x.nextSibling;
    x.remove();
    x = y;
  }
}
function paintNode(m, n) {
  if (m.nodeType != 1) {
    if (m.data !== n.data) m.data = n.data;
    return;
  }
  // Un câmp legat direct de date (data-ch) arată mereu starea; celelalte își păstrează ce ai scris până se schimbă datele.
  const tag = m.nodeName,
    live = m.hasAttribute("data-ch"),
    was = tag == "SELECT" ? paintSel(m) : tag == "INPUT" ? m.getAttribute("value") : null,
    chk = tag == "INPUT" && m.hasAttribute("checked");
  for (const { name, value } of [...n.attributes]) if (m.getAttribute(name) !== value) m.setAttribute(name, value);
  for (const { name } of [...m.attributes])
    if (!n.hasAttribute(name) && !(name == "open" && (tag == "DETAILS" || tag == "DIALOG"))) m.removeAttribute(name);
  if (tag == "TEXTAREA") {
    if (m.defaultValue !== n.textContent) {
      m.textContent = n.textContent;
      m.value = n.textContent;
    }
    return;
  }
  paintKids(m, n);
  if (tag == "INPUT") {
    const v = n.getAttribute("value");
    if (m.type == "checkbox" || m.type == "radio") {
      if (live || chk != n.hasAttribute("checked")) m.checked = n.hasAttribute("checked");
    } else if (m.type != "file" && (was !== v || (live && m !== document.activeElement))) m.value = v || "";
  }
  if (tag == "SELECT") {
    const i = paintSel(n);
    if (i >= 0 && (live || was != i)) m.selectedIndex = i;
  }
}
const paintSel = (s) => [...s.querySelectorAll("option")].findIndex((o) => o.hasAttribute("selected"));

// ===== Acțiuni: un singur ascultător pe document. Fiecare pagină își adaugă funcțiile în aceste obiecte. =====
// data-do="nume" → DO.nume(element, eveniment) la click; data-ch → DOC la schimbare; data-in → DOI la scris;
// <form data-form="nume"> → DOF la trimitere.
const DO = {},
  DOC = {},
  DOI = {},
  DOF = {};
[
  ["click", "do", DO],
  ["change", "ch", DOC],
  ["input", "in", DOI],
].forEach(([ev, k, reg]) =>
  document.addEventListener(ev, (e) => {
    const el = e.target.closest && e.target.closest("[data-" + k + "]");
    if (el && !el.disabled && reg[el.dataset[k]]) reg[el.dataset[k]](el, e);
  }),
);
document.addEventListener("submit", (e) => {
  const f = e.target.closest("form[data-form]");
  if (!f) return;
  e.preventDefault();
  if (DOF[f.dataset.form]) DOF[f.dataset.form](f, e);
});

// ===== O schimbare de date care se poate anula =====
// fn schimbă starea S (și poate întoarce false ca să renunțe). Salvează, redesenează și arată mesajul.
// msg poate fi și o funcție, dacă textul se știe abia după schimbare.
// „Anulează” scoate doar schimbarea aceasta: ce a venit între timp de pe alt dispozitiv rămâne.
function act(msg, fn) {
  const before = pack();
  if (fn() === false) return false;
  actKeep(before);
  const after = pack();
  if (!eq(before, after)) {
    save();
    const t = typeof msg == "function" ? msg() : msg;
    if (t) toast(t, () => actUndo(before, after));
  }
  render();
  return true;
}
// O zonă nouă (S.ui, S.fac …) din care nu mai rămâne nimic se salvează goală, nu dispare: pentru celelalte dispozitive din
// cont, o cheie lipsă înseamnă că a scris varianta veche a aplicației, iar ele ar pune totul la loc (fromOld, sync/auth.js).
function actKeep(was) {
  if (!UID && !localStorage.getItem("orar-user")) return;
  OLD_KEYS.forEach((k) => {
    if (was[k] !== undefined && S[k] === undefined) S[k] = clean({ [k]: Array.isArray(was[k]) ? [] : {} })[k];
  });
}
function actUndo(before, after) {
  const now = pack();
  SK.forEach((k) => {
    if (k == "ts" || eq(before[k], after[k])) return;
    if (before[k] === undefined) {
      if (eq(now[k], after[k])) return delete S[k];
      // Între timp s-a mai schimbat ceva: scoatem doar ce adăugase acțiunea.
      before[k] = Array.isArray(after[k]) ? [] : {};
    }
    S[k] = m3(after[k], before[k], now[k]);
  });
  actKeep(after);
  save();
  render();
}
let toastT = 0,
  toastMs = 0;
// Mesajul dispare singur, dar așteaptă cât timp ții cursorul sau focusul pe el.
const toastWait = () => {
  clearTimeout(toastT);
  toastT = setTimeout(() => ($("toast").hidden = true), toastMs);
};
["pointerenter", "focusin"].forEach((k) => $("toast").addEventListener(k, () => clearTimeout(toastT)));
["pointerleave", "focusout"].forEach((k) => $("toast").addEventListener(k, toastWait));
// Unde se întoarce focusul după „Anulează” de la tastatură: elementul de dinainte, cel desenat din nou în locul lui
// (aceleași id, name și data-*), altfel primul element apropiat pe care se poate ajunge.
const focusKey = (el) =>
    el.nodeName +
    [...el.attributes]
      .filter((a) => a.name == "id" || a.name == "name" || a.name.startsWith("data-"))
      .map((a) => a.name + "=" + a.value)
      .sort()
      .join("|"),
  focusOk = (el) => el.isConnected && !el.disabled && !el.closest("[inert], #toast") && el.checkVisibility();
function focusBack(el) {
  const up = [];
  for (let p = el && el.parentElement; p && p !== document.body; p = p.parentElement) up.push(p);
  const key = el && el !== document.body ? focusKey(el) : "";
  return () => {
    const root = $("sheet").open ? $("sheet") : $("main"),
      all = "button, a[href], input, select, textarea, summary",
      first = (p) => [...p.querySelectorAll(all)].find(focusOk),
      near = up.find((p) => p !== document.documentElement && p.isConnected && first(p)),
      to =
        (key && focusOk(el) && el) ||
        (key && [...document.querySelectorAll(el.nodeName)].find((q) => focusKey(q) == key && focusOk(q))) ||
        (near && first(near)) ||
        root.querySelector("h2[tabindex]") ||
        root;
    to.focus({ preventScroll: root === to });
  };
}
// undo = ce face butonul din mesaj, de obicei „Anulează”.
function toast(msg, undo, label = "Anulează") {
  const back = undo && focusBack(document.activeElement.closest("#toast") ? null : document.activeElement);
  const t = $("toast"),
    d = $("sheet"),
    host = d && d.open ? d : document.body;
  if (t.parentNode !== host) host.appendChild(t);
  t.hidden = true;
  paint(t, `<span>${azE(msg)}</span>${undo ? `<button type="button">${label}</button>` : ""}`);
  const b = t.querySelector("button");
  if (b)
    b.onclick = (e) => {
      t.hidden = true;
      undo();
      // detail = 0: apăsat de la tastatură. Cu mouse-ul sau cu degetul, focusul rămâne unde e.
      if (!e.detail) back();
    };
  // Ascuns și arătat din nou: animația pornește și cititoarele de ecran anunță mesajul.
  requestAnimationFrame(() => (t.hidden = false));
  toastMs = undo ? 8000 : 4500;
  toastWait();
}

// ===== Panoul =====
// draw() întoarce HTML-ul; e chemată din nou la fiecare render(). null = obiectul nu mai există, panoul se închide.
const SH = { draw: null };
function sheet(draw, wide = false) {
  const d = $("sheet"),
    h = draw();
  if (h == null) return;
  SH.draw = draw;
  d.classList.toggle("wider", wide);
  // Conținut nou, nu o redesenare: fără resturi din panoul de dinainte.
  $("sheetb").replaceChildren();
  paint($("sheetb"), h);
  if (!d.open) d.showModal();
  // Abia acum: cât e închis, panoul nu ține minte derularea și ar rămâne cea de data trecută.
  $("sheetb").scrollTop = 0;
  const f = $("sheetb").querySelector("[data-first]") || $("sheetb").querySelector("h2");
  if (f) f.focus({ preventScroll: true });
}
function sheetDraw() {
  if (!SH.draw || !$("sheet").open) return;
  const h = SH.draw();
  if (h == null) sheetClose();
  else paint($("sheetb"), h);
}
const sheetClose = () => {
  if ($("sheet").open) $("sheet").close();
};
// Antetul panoului: titlu, o linie de explicație și închiderea.
const shHead = (t, sub = "") =>
  `<div class="shh"><div><h2 tabindex="-1" id="sheett">${t}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${icBtn("shClose", "x", "Închide")}</div>`;
DO.shClose = () => sheetClose();
// Browserul anunță închiderea abia după codul care a cerut-o. Dacă între timp s-a deschis alt panou, anunțul e al celui vechi.
$("sheet").addEventListener("close", () => {
  if ($("sheet").open) return;
  SH.draw = null;
  if ($("toast").parentNode === $("sheet")) document.body.appendChild($("toast"));
});
// Apăsarea în afara panoului îl închide, dar nu și când ai selectat text și ai ieșit cu mouse-ul din el.
let sheetDown = null;
$("sheet").addEventListener("pointerdown", (e) => (sheetDown = e.target));
$("sheet").addEventListener("click", (e) => {
  if (e.target === $("sheet") && sheetDown === e.target) sheetClose();
});
// Întrebare cu două răspunsuri, pentru lucruri care nu se pot anula. → Promise<boolean>
// dismiss = răspunsul dacă panoul e închis fără să alegi.
function ask(title, text, yes, no = "Renunță", { danger = true, dismiss = false } = {}) {
  return new Promise((res) => {
    let r = dismiss;
    const end = (v) => () => {
      r = v;
      sheetClose();
    };
    sheetClose();
    DO.askYes = end(true);
    DO.askNo = end(false);
    const draw = () =>
      shHead(title) +
      `<p>${text}</p><div class="sha two">${btn("askYes", yes, "", danger ? "dng" : "pri")}${btn("askNo", no)}</div>`;
    sheet(draw);
    $("sheet").addEventListener("close", function done() {
      // Încă deschis = s-a închis panoul de dinaintea întrebării, nu ea.
      if ($("sheet").open && SH.draw === draw) return;
      $("sheet").removeEventListener("close", done);
      res(r);
    });
  });
}
