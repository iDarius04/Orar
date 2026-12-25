// Cifre și grafice, ca text HTML/SVG, fără biblioteci. Aspectul e în styles/viz.css, regulile în docs/DESIGN.md.
// Culoarea vine din variabila --tn, moștenită (widgetul sau pagina o alege) sau dată prin `t`: numele unei categorii
// („work”, „study”, „gym”, „own”, „task”, „exam”, „class”) sau al unei culori de bază („pen”, „ok”, „warn”, „red”, „ink-2”).
// Textele date funcțiilor sunt HTML gata escapat; `tip` și `a` ajung în atribute, deci trec prin vzA().
const VZ_K = ["class", "work", "study", "gym", "own", "task", "exam"],
  vzT = (t) => (t ? `--tn:var(--${VZ_K.includes(t) ? "k-" + t : t});` : ""),
  vzP = (p) => Math.max(0, Math.min(1, isFinite(p) ? +p : 0)),
  vzR = (x) => +(+x).toFixed(2),
  // Text pentru un atribut: fără etichete și fără entități duble.
  vzA = (s) => azE(String(s == null ? "" : s).replace(/<[^>]*>/g, ""));
// Un număr de cadran: întregul luminos, zecimalele și unitatea stinse. v = număr sau text gata formatat („1.234,50”).
const vzNum = (v, unit = "", d = 1) => {
  const t = typeof v == "number" ? nr(v, d) : String(v),
    i = t.indexOf(",");
  return `<span class="vn">${i < 0 ? t : t.slice(0, i) + `<i>${t.slice(i)}</i>`}${unit ? `<u>${unit}</u>` : ""}</span>`;
};
// O sumă de bani ca vzNum; respectă sumele ascunse.
const vzLei = (x) => (mhide ? vzNum("••••", "lei") : vzNum(lei(x).replace(/ lei$/, ""), "lei"));
// Ore: „7,5 h”.
const vzH = (h) => vzNum(h, "h");

// Cadran semicircular. p = 0…1 (peste 1 rămâne plin). v = cifra (vzNum…), l = textul mic de sub ea, a = descrierea citită.
// goal = 0…1: a doua gradație, ținta.
function vzGauge(p, { v = "", l = "", t = "", a = "", cls = "", goal = null } = {}) {
  const q = vzP(p),
    pt = (f, r) => {
      const u = Math.PI * (1 - f);
      return vzR(100 + r * Math.cos(u)) + " " + vzR(100 - r * Math.sin(u));
    },
    arc = (r) => `M${100 - r} 100A${r} ${r} 0 0 1 ${100 + r} 100`,
    notch = (f, r1, r2, c) => `<path class="${c}" d="M${pt(f, r1)}L${pt(f, r2)}"/>`;
  return `<div class="vg ${cls}" style="${vzT(t)}" role="img" aria-label="${vzA(a || l)}"><svg viewBox="0 0 200 104" aria-hidden="true" focusable="false"><path class="vg-t" d="${arc(90)}"/><path class="vg-k" d="${arc(79)}" pathLength="120"/>${
    q > 0 ? `<path class="vg-v" d="${arc(90)}" pathLength="100" stroke-dasharray="${vzR(q * 100)} 200"/>` : ""
  }${goal == null ? "" : notch(vzP(goal), 84, 96, "vg-g")}${notch(q, 80, 99, "vg-m")}</svg><div class="vg-n">${v}${l ? `<small>${l}</small>` : ""}</div></div>`;
}
// Inel mic (32–72 px, din --vs). p = 0…1.
function vzRing(p, { v = "", t = "", a = "", cls = "" } = {}) {
  const q = vzP(p);
  return `<div class="vr ${cls}" style="${vzT(t)}" role="img" aria-label="${vzA(a)}"><svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle class="vr-t" cx="20" cy="20" r="17"/>${
    q > 0 ? `<circle class="vr-v" cx="20" cy="20" r="17" pathLength="100" stroke-dasharray="${vzR(q * 100)} 200"/>` : ""
  }</svg><span>${v}</span></div>`;
}
// Bară orizontală; tk = rigla gradată de dedesubt, goal = ținta (0…1).
const vzMeter = (p, { t = "", a = "", tk = false, goal = null } = {}) =>
  `<div class="vm${tk ? " tk" : ""}" style="${vzT(t)}" role="img" aria-label="${vzA(a)}"><i style="width:${vzR(vzP(p) * 100)}%"></i>${goal == null ? "" : `<u style="left:${vzR(vzP(goal) * 100)}%"></u>`}</div>`;
// Descrierea citită de cititoarele de ecran pentru un grafic: toate valorile, din explicațiile de la fiecare marcaj.
const vzSay = (a, list) => vzA([a, ...list.map((c) => c.tip).filter(Boolean)].filter(Boolean).join("; "));
// Etichetele axei: every = una la câte coloane.
const vzX = (list, every = 1) =>
  list.some((c) => c.l)
    ? `<div class="vx" aria-hidden="true">${list.map((c, i) => `<span${c.on ? ' class="on"' : ""}>${i % every ? "" : c.l || ""}</span>`).join("")}</div>`
    : "";
// Linia de referință, cu numele și valoarea ei. y = 0…1 de jos.
const vzRef = (y, name) =>
  `<u class="vf" style="bottom:${vzR(vzP(y) * 100)}%">${name ? `<span>${name}</span>` : ""}</u>`;
// Coloane. list = [{ v, l: eticheta axei, tip: explicația, on: cea curentă, t: culoarea ei }].
// goal + gl = ținta și numele ei; thin = linii subțiri (pentru multe zile); h = înălțimea minimă în px.
function vzBars(list, { max = 0, goal = null, gl = "", t = "", a = "", thin = false, h = 72, every = 1 } = {}) {
  const top = Math.max(max, goal || 0, ...list.map((c) => c.v || 0)) || 1;
  return `<div class="vb${thin ? " thin" : ""}" style="${vzT(t)}--vh:${h}px" role="img" aria-label="${vzSay(a, list)}"><div class="vb-p">${goal ? vzRef(goal / top, gl) : ""}${list
    .map(
      (c) =>
        `<span class="vb-c${c.on ? " on" : ""}" style="${vzT(c.t)}--v:${vzR(((c.v || 0) / top) * 100)}%"${c.tip ? ` data-tip="${vzA(c.tip)}"` : ""}>${c.v ? "<i></i>" : ""}</span>`,
    )
    .join("")}</div>${vzX(list, every)}</div>`;
}
// Coloane pe categorii. list = [{ l, tip, on, p: [[categoria, valoarea], …] de jos în sus }].
function vzStack(list, { max = 0, goal = null, gl = "", a = "", h = 72, every = 1 } = {}) {
  const sum = (c) => c.p.reduce((s, q) => s + q[1], 0),
    top = Math.max(max, goal || 0, ...list.map(sum)) || 1;
  return `<div class="vb vs" style="--vh:${h}px" role="img" aria-label="${vzSay(a, list)}"><div class="vb-p">${goal ? vzRef(goal / top, gl) : ""}${list
    .map(
      (c) =>
        `<span class="vb-c${c.on ? " on" : ""}"${c.tip ? ` data-tip="${vzA(c.tip)}"` : ""}>${c.p
          .filter((q) => q[1] > 0)
          .map(([k, v]) => `<i style="${vzT(k)}height:${vzR((v / top) * 100)}%"></i>`)
          .reverse()
          .join("")}</span>`,
    )
    .join("")}</div>${vzX(list, every)}</div>`;
}
// Matrice de puncte: o coloană pentru fiecare element, un rând de puncte pentru fiecare unitate (ex. o oră), pe categorii.
// list ca la vzStack; rows = câte puncte are o coloană; u = distanța dintre puncte, în px; at(c, i) = atribute pentru coloană.
function vzDots(list, { rows = 10, u = 10, a = "", at = null } = {}) {
  return `<div class="vd" style="--rows:${rows};--u:${u}px"${at ? "" : ` role="img" aria-label="${vzSay(a, list)}"`}>${list
    .map((c, i) => {
      let left = rows;
      const seg = c.p
        .map(([k, v]) => {
          const n = Math.min(left, Math.round(v));
          left -= n;
          return n ? `<i style="${vzT(k)}--n:${n}"></i>` : "";
        })
        .join("");
      const tag = at ? "button" : "span";
      return `<${tag} class="vd-c${c.on ? " on" : ""}"${at ? ` type="button" ${at(c, i)}` : ""}${c.tip ? ` data-tip="${vzA(c.tip)}"` : ""}${at ? ` aria-label="${vzA(c.tip || c.l)}"` : ""}><span class="vd-p" aria-hidden="true">${seg}</span>${c.l ? `<small>${c.l}</small>` : ""}</${tag}>`;
    })
    .join("")}</div>`;
}
// Curbă netedă care nu trece peste valori (Fritsch–Carlson). pts = [[x, y], …].
function vzCurve(pts) {
  const n = pts.length;
  if (n < 2) return n ? `M${pts[0].map(vzR).join(" ")}` : "";
  const dx = [],
    m = [],
    k = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1][0] - pts[i][0]);
    m.push((pts[i + 1][1] - pts[i][1]) / dx[i]);
  }
  k.push(m[0]);
  for (let i = 1; i < n - 1; i++)
    k.push(
      m[i - 1] * m[i] <= 0
        ? 0
        : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]),
    );
  k.push(m[n - 2]);
  let d = `M${pts[0].map(vzR).join(" ")}`;
  for (let i = 0; i < n - 1; i++)
    d += `C${vzR(pts[i][0] + dx[i] / 3)} ${vzR(pts[i][1] + (k[i] * dx[i]) / 3)} ${vzR(pts[i + 1][0] - dx[i] / 3)} ${vzR(pts[i + 1][1] - (k[i + 1] * dx[i]) / 3)} ${vzR(pts[i + 1][0])} ${vzR(pts[i + 1][1])}`;
  return d;
}
// Linie în timp. list = [{ v (null = lipsește), l, tip }]; ghost = a doua serie, stinsă (ex. luna trecută): [v, …].
// Ultimul punct are marcaj. zero = axa pornește de la 0. xs = etichetele axei, când seria stinsă e mai lungă: [text, …].
function vzLine(
  list,
  {
    t = "",
    a = "",
    h = 72,
    goal = null,
    gl = "",
    ghost = null,
    zero = true,
    area = true,
    every = 1,
    max = 0,
    xs = null,
  } = {},
) {
  const all = list.concat((ghost || []).map((v) => ({ v }))).filter((c) => c.v != null),
    hi = Math.max(max, goal || 0, ...all.map((c) => c.v)),
    lo = zero ? Math.min(0, ...all.map((c) => c.v)) : Math.min(...all.map((c) => c.v)),
    span = hi - lo || 1,
    n = Math.max(list.length, (ghost || []).length),
    x = (i) => (n > 1 ? (i / (n - 1)) * 100 : 50),
    y = (v) => 100 - ((v - lo) / span) * 100,
    path = (vs) => vs.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean),
    main = path(list.map((c) => c.v)),
    end = main[main.length - 1],
    names = xs || list.map((c) => c.l || ""),
    axis = names.some(Boolean)
      ? `<div class="vx" aria-hidden="true">${names.map((q, i) => (i % every || !q ? "" : `<span class="${i == n - 1 ? "z" : ""}" style="left:${vzR(x(i))}%">${q}</span>`)).join("")}</div>`
      : "";
  return `<div class="vl" style="${vzT(t)}--vh:${h}px" role="img" aria-label="${vzSay(a, list)}"><div class="vl-p"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">${
    ghost ? `<path class="vl-o" d="${vzCurve(path(ghost))}"/>` : ""
  }${area && main.length > 1 ? `<path class="vl-a" d="${vzCurve(main)}L${vzR(end[0])} 100L${vzR(main[0][0])} 100Z"/>` : ""}<path class="vl-v" d="${vzCurve(main)}"/></svg>${goal ? vzRef((goal - lo) / span, gl) : ""}${
    end ? `<i class="vl-e" style="left:${vzR(end[0])}%;top:${vzR(end[1])}%"></i>` : ""
  }<div class="vl-h">${list.map((c, i) => `<span style="left:${vzR(x(i))}%;width:${vzR(100 / Math.max(1, n - 1))}%;--y:${c.v == null ? 100 : vzR(y(c.v))}%"${c.tip ? ` data-tip="${vzA(c.tip)}"` : ""}${c.v == null ? ' class="no"' : ""}></span>`).join("")}</div></div>${axis}</div>`;
}
// Un întreg împărțit pe categorii: parts = [[culoare: categorie sau „#hex”, valoare, nume, textul valorii]].
const vzCol = (c) => (/^#/.test(c) ? `--tn:${c};` : vzT(c));
const vzSplit = (parts, a = "") => {
  const l = parts.filter((q) => q[1] > 0);
  return `<div class="vp" role="img" aria-label="${vzA([a, ...l.map((q) => q[2] + " " + (q[3] || q[1]))].filter(Boolean).join("; "))}">${l.map((q) => `<i style="${vzCol(q[0])}flex-grow:${vzR(q[1])}" data-tip="${vzA(q[2] + ": " + (q[3] || q[1]))}"></i>`).join("")}</div>`;
};
// Legendă: aceleași elemente ca la vzSplit; fără valori dacă graficul le arată deja.
const vzKey = (parts, vals = true) =>
  `<ul class="vk">${parts.map((q) => `<li style="${vzCol(q[0])}"><i></i><span>${q[2]}</span>${vals && q[3] ? `<b>${q[3]}</b>` : ""}</li>`).join("")}</ul>`;
// Cifră cu etichetă, pentru rândul de sus al unei pagini: l = eticheta, v = cifra, s = explicația, viz = un grafic mic.
// at = atribute (ex. data-do) care o fac buton.
const vzKpi = ({ l, v, s = "", t = "", viz = "", at = "", cls = "" }) =>
    `<${at ? `button type="button" ${at}` : "div"} class="kpi card ${cls}" style="${vzT(t)}"><span class="kl">${l}</span>${v}${s ? `<span class="ks">${s}</span>` : ""}${viz}</${at ? "button" : "div"}>`,
  vzKpis = (list) => `<div class="kpis">${list.filter(Boolean).map(vzKpi).join("")}</div>`;

// ===== Explicația de la cursor sau de sub deget: orice element cu data-tip. =====
{
  let el = null,
    off = 0;
  const box = document.createElement("div");
  box.id = "tip";
  box.setAttribute("aria-hidden", "true");
  if ("popover" in box) box.popover = "manual";
  const hide = () => {
      el = null;
      clearTimeout(off);
      if (box.popover && box.matches(":popover-open")) box.hidePopover();
      box.classList.remove("on");
    },
    show = (x) => {
      if (!box.isConnected) document.body.appendChild(box);
      el = x;
      box.textContent = x.dataset.tip;
      // Lățimea se măsoară cu tot ecranul la dispoziție, nu din locul explicației de dinainte.
      box.style.left = "0";
      if (box.popover && !box.matches(":popover-open")) box.showPopover();
      box.classList.add("on");
      const r = x.getBoundingClientRect(),
        b = box.getBoundingClientRect(),
        top = r.top - b.height - 8,
        // data-side="r": în dreapta elementului, pentru butoane așezate unul sub altul.
        side = x.dataset.side == "r";
      box.style.left =
        (side
          ? r.right + 10
          : Math.max(
              8,
              Math.min(document.documentElement.clientWidth - b.width - 8, r.left + r.width / 2 - b.width / 2),
            )) + "px";
      box.style.top =
        (side
          ? r.top + (r.height - b.height) / 2
          : top < 8
            ? Math.min(innerHeight - b.height - 8, r.bottom + 8)
            : top) + "px";
    },
    at = (e) => e.target.closest && e.target.closest("[data-tip]");
  document.addEventListener("pointerover", (e) => {
    const x = at(e);
    if (e.pointerType == "touch" || x === el) return;
    if (x) show(x);
    else if (el) hide();
  });
  document.addEventListener("pointerdown", (e) => {
    const x = at(e);
    hide();
    if (e.pointerType != "touch" || !x) return;
    show(x);
    off = setTimeout(hide, 2200);
  });
  document.addEventListener("focusin", (e) => {
    const x = at(e);
    if (x && x.matches(":focus-visible")) show(x);
    else hide();
  });
  document.addEventListener("scroll", hide, { capture: true, passive: true });
  document.addEventListener("keydown", (e) => e.key == "Escape" && hide());
}
