// Azi: tabloul zilei (#az), o grilă de carduri; fiecare se deschide în tabul lui. Fișierul acesta doar citește starea.
// azSummary(now) face tot calculul (un obiect simplu, ușor de testat); azRender() doar desenează.
// Fiecare card: [titlu, tabul pe care îl deschide]. Cheile „p-…” sunt taburi proprii (today/zi.js). Ordinea = ordinea în grilă.
const AZ_DEF = {
    next: ["Următoarea oră", "t"],
    inbox: ["Golește-ți mintea", "p-inbox"],
    top: ["Top 3", "p-top"],
    tl: ["Programul zilei", "t"],
    sleep: ["Somn", "p-sleep"],
    water: ["Apă", "p-water"],
    hab: ["Obiceiuri", "p-hab"],
    read: ["Citit", "p-read"],
    gym: ["Sală", "g"],
    mood: ["Stare", "p-mood"],
    food: ["Mâncare", "n"],
    money: ["Bani", "m"],
    dl: ["Termene", "p-dl"],
    bal: ["Echilibru", "p-bal"],
    line: ["Un rând pe zi", "p-line"],
    goal: ["Obiective", "p-goal"],
  },
  AZ_CARDS = Object.keys(AZ_DEF);
// Escapare care nu dublează entitățile deja escapate (numele din S.one/S.dl sunt salvate escapate).
const azE = (s) =>
    String(s == null ? "" : s)
      .replace(/&(?!(amp|lt|gt|quot|#\d+);)/g, "&amp;")
      .replace(/[<>"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]),
  azP2 = (n) => String(n).padStart(2, "0"),
  azIso = (n) => n.getFullYear() + "-" + azP2(n.getMonth() + 1) + "-" + azP2(n.getDate()),
  azAdd = (k, n) => new Date(Date.parse(k + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10),
  azDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY),
  azNum = (v) => (typeof v == "number" && isFinite(v) ? v : null);
// „25 min”, „2 h”, „1 h 05 min”.
function azDur(min) {
  min = Math.max(0, Math.round(min));
  if (min < 60) return min + " min";
  const h = Math.floor(min / 60),
    m = min % 60;
  return h + " h" + (m ? " " + azP2(m) + " min" : "");
}
// Ce e programat într-o zi ("AAAA-LL-ZZ"): ore, laboratoare, ture, activități personale și sala.
function azDay(k) {
  const out = [],
    i = dayIndex(k),
    sem = i >= 0 && i < NW * 7,
    gyIt = sem && typeof gyItems == "function",
    gym = (s, e, name, hue) => ({
      s,
      e,
      name,
      type: "Sală",
      room: "",
      prof: "",
      hue,
      cls: "az-gym",
      exam: false,
      tab: "g",
    });
  if (sem) {
    const w = Math.floor(i / 7),
      d = i % 7,
      o = off(w, d),
      ex = S.exam || {};
    items(w).forEach((x) => {
      if (x.d != d || x.g || x.xc) return;
      // Sala vine deja în items() (gyItems), cu excepțiile (anulat/mutat) aplicate.
      if (x.kind == "gym" || x.gy != null) {
        out.push(gym(x.s, x.e, nm(x) || "Sală", x.hue == null ? null : x.hue));
        return;
      }
      const pr = x.k == "Personal",
        exam = !!ex[x.od + "|" + x.key] || !!x.xm;
      // Ca în orar: în zilele libere, vacanță sau sesiune rămân doar examenele, mutările și activitățile personale.
      if (!pr && !exam && !x.mv && o) return;
      if (!pr && !exam && x.k == "Curs" && !S.showC) return;
      const work = pr && isWorkShift(x);
      out.push({
        s: x.s,
        e: x.e,
        name: nm(x) || "",
        type: exam ? "Examen" : pr ? (work ? "Muncă" : "Personal") : x.k,
        room: pr ? "" : x.r || "",
        prof: pr ? "" : x.t || "",
        hue: pr ? (x.hue == null ? null : x.hue) : S.col && S.col[x.c] != null ? S.col[x.c] : null,
        cls: "t-" + (pr ? "Personal" : x.k) + (work ? " az-work" : ""),
        exam,
        tab: "t",
      });
    });
  }
  // În afara semestrului (sau fără gyItems) luăm sala direct din gyPlanned.
  let g = [];
  try {
    g = !gyIt && typeof gyPlanned == "function" ? gyPlanned(k) : [];
  } catch (e) {}
  (Array.isArray(g) ? g : []).forEach((x) => {
    const s = azNum(x && x.s),
      e = azNum(x && x.e);
    if (s != null && e != null && e > s) out.push(gym(s, e, azE((x && x.name) || "Sală"), null));
  });
  return out.sort((a, b) => a.s - b.s || a.e - b.e);
}
// Termene (S.dl) și examene în următoarele 7 zile, cel mai apropiat primul.
function azDeadlines(k, days = 7, max = 6) {
  const end = azAdd(k, days),
    a = [];
  (S.dl || []).forEach((q) => {
    if (q && isK(q.d) && q.d >= k && q.d <= end) a.push({ name: q.name || "Termen", d: q.d, exam: false });
  });
  (S.one || []).forEach((q) => {
    const wi = q && q.exam ? dayIndex(q.wk) : -1;
    if (wi < 0) return;
    (q.days || []).forEach((d) => {
      const dk = dkey(Math.floor(wi / 7), d);
      if (dk >= k && dk <= end) a.push({ name: q.name || "Examen", d: dk, exam: true });
    });
  });
  for (const x in S.exam || {}) {
    const dk = x.slice(0, 10),
      name = ttKeyName(x.slice(11));
    if (dk >= k && dk <= end && name) a.push({ name, d: dk, exam: true });
  }
  return a
    .map((x) => Object.assign(x, { n: azDiff(k, x.d) }))
    .sort((a, b) => a.d.localeCompare(b.d) || a.name.localeCompare(b.name))
    .slice(0, max);
}
// Cât mai poți cheltui azi și luna aceasta. null = Bani nefolosit; { bud: null } = fără buget pe lună.
function azMoney(k) {
  const m = S.money;
  if (!m || !m.b) return null;
  const mk = ymk(k);
  if (m.b[mk] == null) return { bud: null };
  const bud = m.b[mk] + ((m.carry || {})[mk] || 0),
    it = mitems(mk),
    sv = (x) => mcat(x.c).sav,
    sum = (f) => it.filter(f).reduce((s, x) => s + x.a, 0),
    spent = sum((x) => !sv(x)),
    put = sum(sv),
    left = bud - spent - put,
    todaySp = sum((x) => !sv(x) && x.d == k),
    dim = new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate(),
    days = dim - +k.slice(8) + 1;
  // Bugetul zilei = ce rămăsese la începutul zilei împărțit la zilele rămase, minus ce ai cheltuit azi.
  const today = (left + todaySp) / days - todaySp;
  return { bud, left, today: Math.round(today * 100) / 100, spentToday: todaySp, days };
}
function azFood() {
  let n = null;
  try {
    n = typeof nutToday == "function" ? nutToday() : null;
  } catch (e) {}
  if (!n || typeof n != "object") return null;
  let hk = false;
  try {
    hk = typeof nutBody == "function" && !!(nutBody() || {}).hk;
  } catch (e) {}
  const tk = azNum(n.tk),
    tp = azNum(n.tp);
  return {
    hk,
    kcal: Math.round(azNum(n.kcal) || 0),
    p: Math.round(azNum(n.p) || 0),
    tk: tk ? Math.round(tk) : null,
    tp: tp ? Math.round(tp) : null,
  };
}
// Pe Azi apare o singură observație (spec-balance.md): cea mai importantă dintre cele de azi și cele despre
// toată săptămâna (d == null). Atenție > info > bine; la egalitate, cea de azi, apoi ordinea din balObs.
const AZ_SEV = { atentie: 0, info: 1, bine: 2 };
function azBal(w, d) {
  let a = [];
  try {
    a = typeof balObs == "function" ? balObs(w) : [];
  } catch (e) {}
  const all = (Array.isArray(a) ? a : []).filter((o) => o && o.msg),
    rel = all
      .filter((o) => o.d === d || o.d == null)
      .map((o, i) => ({ o, i, sev: o.sev in AZ_SEV ? o.sev : "info" }))
      .sort((x, y) => AZ_SEV[x.sev] - AZ_SEV[y.sev] || (x.o.d == null) - (y.o.d == null) || x.i - y.i);
  if (!rel.length) return { obs: null, more: 0 };
  const { o, sev } = rel[0];
  return { obs: { sev, msg: azE(o.msg), tip: o.tip ? azE(o.tip) : "" }, more: all.length - 1 };
}
// Rezumatul într-o privire: următoarea oră/tură, sala de azi, caloriile rămase. Părțile fără date lipsesc.
function azLine(z) {
  const p = [],
    x = z.tl.find((t) => t.tab == "t" && t.e > z.h),
    g = z.tl.find((t) => t.tab == "g" && t.e > z.h),
    f = z.food;
  if (x) {
    const what = x.exam ? "examen" : x.type == "Muncă" ? "tură" : x.type.toLowerCase();
    p.push(x.s <= z.h ? what + " acum, până la " + hm(x.e) : what + " la " + hm(x.s));
  }
  if (g) p.push(g.s <= z.h ? "sală acum" : "sală la " + hm(g.s));
  if (f && !f.hk && f.tk) {
    const r = f.tk - f.kcal;
    p.push(r >= 0 ? r.toLocaleString("ro-RO") + " kcal rămase" : (-r).toLocaleString("ro-RO") + " kcal peste țintă");
  }
  return p.length ? "Azi: " + p.join(" · ") : "";
}
function azSummary(now) {
  now = now instanceof Date ? now : new Date();
  const k = azIso(now),
    h = now.getHours() + now.getMinutes() / 60,
    i = dayIndex(k),
    w = i >= 0 && i < NW * 7 ? Math.floor(i / 7) : -1,
    tl = azDay(k).map((x) => Object.assign(x, { past: x.e <= h, now: x.s <= h && h < x.e })),
    cur = tl.find((x) => x.now),
    nx = tl.find((x) => x.s > h),
    hr = now.getHours(),
    cfg = (S.cfg && S.cfg.azi) || {};
  let next = null;
  if (cur) next = Object.assign({}, cur, { left: (cur.e - h) * 60, prog: (h - cur.s) / (cur.e - cur.s) });
  else if (nx) next = Object.assign({}, nx, { inMin: (nx.s - h) * 60 });
  const z = {
    k,
    h,
    greet: hr < 5 ? "Noapte bună" : hr < 12 ? "Bună dimineața" : hr < 18 ? "Bună ziua" : "Bună seara",
    date: D[(now.getDay() + 6) % 7] + ", " + now.getDate() + " " + MONTHS[now.getMonth()],
    wl: w >= 0 ? wlab(w) : "",
    tl,
    next,
    tomorrow: next ? null : azDay(azAdd(k, 1))[0] || null,
    dl: azDeadlines(k),
    food: azFood(),
    money: azMoney(k),
    bal: w >= 0 ? azBal(w, i % 7) : { obs: null, more: 0 },
    hide: Array.isArray(cfg.hide) ? cfg.hide.filter((c) => AZ_CARDS.includes(c)) : [],
  };
  z.line = azLine(z);
  return z;
}
// ===== Desenarea =====
// Fiecare az…Html() întoarce conținutul unui card; azCard() îl pune în ramă, cu titlul care deschide tabul.
const azHue = (x) => (x.hue != null ? ' style="--h:' + x.hue + '"' : ""),
  azWhen = (n) => (n == 0 ? "azi" : n == 1 ? "mâine" : "în " + n + " zile"),
  azMsg = (s) => '<div class="st">' + s + "</div>";
function azCard(c, body, cls = "", attr = "") {
  const [title, go] = AZ_DEF[c];
  return (
    '<section class="az-card az-c az-c-' +
    c +
    (cls ? " " + cls : "") +
    '" data-go="' +
    go +
    '"' +
    attr +
    '><h2><button type="button" class="az-ttl" data-go="' +
    go +
    '">' +
    title +
    '<span aria-hidden="true">↗</span></button></h2>' +
    body +
    "</section>"
  );
}
function azNextHtml(z) {
  const x = z.next;
  if (!x) {
    const t = z.tomorrow;
    return azCard(
      "next",
      '<b class="az-sub">Gata pe azi</b>' +
        azMsg(t ? "Mâine: " + t.name + " la " + hm(t.s) : z.tl.length ? "Nimic altceva programat." : "Nicio oră azi."),
      "az-next az-done",
    );
  }
  const pct = x.prog != null ? Math.round(x.prog * 100) : null;
  return azCard(
    "next",
    '<span class="az-sub">' +
      x.name +
      '</span><span class="tm">' +
      [x.type, x.room, x.prof].filter(Boolean).join(" · ") +
      " · " +
      hm(x.s) +
      "–" +
      hm(x.e) +
      '</span><span class="az-cd">' +
      (x.left != null ? "acum · mai sunt " + azDur(x.left) : "în " + azDur(x.inMin)) +
      "</span>" +
      (pct != null
        ? '<span class="az-prog" role="progressbar" aria-label="Cât a trecut din oră" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
          pct +
          '"><i style="width:' +
          pct +
          '%"></i></span>'
        : ""),
    "az-next az-live " + x.cls + (x.exam ? " az-exam" : ""),
    azHue(x),
  );
}
function azTlHtml(z) {
  if (!z.tl.length) return azCard("tl", azMsg("Nimic programat azi."));
  let h = "",
    line = false;
  z.tl.forEach((x) => {
    if (!line && x.s > z.h) {
      h += '<div class="az-now" aria-hidden="true"></div>';
      line = true;
    }
    h +=
      '<button type="button" class="az-ti ' +
      x.cls +
      (x.past ? " az-past" : "") +
      (x.now ? " az-cur" : "") +
      '" data-go="' +
      x.tab +
      '"' +
      azHue(x) +
      '><span class="az-t">' +
      hm(x.s) +
      "<br>" +
      hm(x.e) +
      '</span><span class="az-cb"></span><span class="az-tx"><b>' +
      x.name +
      (x.exam ? ' <span class="az-ex">examen</span>' : "") +
      '</b><span class="st">' +
      [x.type, x.room].filter(Boolean).join(" · ") +
      "</span></span></button>";
  });
  return azCard("tl", h, "az-tl" + (z.tl.length > 2 ? " az-long" : ""));
}
const azDlRow = (q, extra = "") =>
  '<div class="az-dr"><span>' +
  (q.exam ? '<span class="az-ex">examen</span> ' : "") +
  q.name +
  '<span class="st"> · ' +
  q.d.slice(8) +
  "." +
  q.d.slice(5, 7) +
  '</span></span><span class="az-due' +
  (q.n <= 2 ? " az-soon" : "") +
  '">' +
  azWhen(q.n) +
  "</span>" +
  extra +
  "</div>";
function azDlHtml(z) {
  if (!z.dl.length) return azCard("dl", azMsg("Niciun termen în următoarele 7 zile."));
  return azCard("dl", z.dl.map((q) => azDlRow(q)).join(""), "az-dl");
}
function azBar(v, t, unit, label) {
  const pct = t ? Math.min(100, Math.round((v / t) * 100)) : 0;
  return (
    '<div class="az-fl"><span>' +
    label +
    "</span><b>" +
    v +
    (t ? " / " + t : "") +
    " " +
    unit +
    '</b></div><div class="az-bar' +
    (t && v > t ? " az-over" : "") +
    '" role="progressbar" aria-label="' +
    label +
    '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    pct +
    '"><i style="width:' +
    pct +
    '%"></i></div>'
  );
}
function azFoodHtml(z) {
  const f = z.food;
  if (!f) return azCard("food", azMsg("Fără obiective încă. Deschide ca să le setezi."));
  return azCard(
    "food",
    (f.hk ? "" : azBar(f.kcal, f.tk, "kcal", "Calorii")) + azBar(f.p, f.tp, "g", "Proteină"),
    "az-food",
  );
}
function azMoneyHtml(z) {
  const m = z.money;
  if (!m || m.bud == null) return azCard("money", azMsg("Nu ai setat bugetul lunii."), "az-money");
  return azCard(
    "money",
    '<span class="st">Azi poți cheltui</span><b class="az-big ' +
      (m.today < 0 ? "az-neg" : "az-pos") +
      '">' +
      lei(m.today, 0) +
      '</b><span class="st">Rămas luna aceasta: ' +
      lei(m.left, 0) +
      " · " +
      m.days +
      (m.days == 1 ? " zi" : " zile") +
      (m.spentToday ? " · cheltuit azi " + lei(m.spentToday, 0) : "") +
      "</span>",
    "az-money",
  );
}
function azObsHtml(o) {
  const ic = { bine: "✓", info: "i", atentie: "!" },
    tone = { bine: " bl-good", info: "", atentie: " bl-warn" };
  return (
    '<div class="bl-obs' +
    tone[o.sev] +
    '"><span class="az-ic" aria-hidden="true">' +
    ic[o.sev] +
    "</span><span>" +
    o.msg +
    (o.tip ? '<span class="st az-tip">' + o.tip + "</span>" : "") +
    "</span></div>"
  );
}
function azBalHtml(z) {
  const o = z.bal.obs;
  if (!o) return azCard("bal", azMsg("Nicio observație azi."));
  return azCard("bal", azObsHtml(o) + (z.bal.more ? azMsg("Vezi toate (" + (z.bal.more + 1) + ")") : ""));
}
function azGymHtml(z) {
  const g = z.tl.find((x) => x.tab == "g");
  return azCard(
    "gym",
    g
      ? '<b class="az-big">' + hm(g.s) + "</b>" + azMsg(g.name.replace(/^Sală · /, ""))
      : '<b class="az-big">—</b>' + azMsg("Nimic planificat"),
  );
}
const AZ_HTML = {
  next: azNextHtml,
  tl: azTlHtml,
  dl: azDlHtml,
  food: azFoodHtml,
  money: azMoneyHtml,
  bal: azBalHtml,
  gym: azGymHtml,
};
function azCfgHtml(z) {
  return (
    '<details class="az-cfg"><summary>Personalizează tabloul</summary><div class="az-cfgl">' +
    AZ_CARDS.map(
      (c) =>
        '<label><input type="checkbox" data-az="' +
        c +
        '"' +
        (z.hide.includes(c) ? "" : " checked") +
        "> " +
        AZ_DEF[c][0] +
        "</label>",
    ).join("") +
    "</div></details>"
  );
}
function azHtml(z) {
  // Cardurile cu date proprii (top 3, somn, obiceiuri…) le desenează ziCard() din today/zi.js.
  const card = (c) => (AZ_HTML[c] ? AZ_HTML[c](z) : typeof ziCard == "function" ? azCard(c, ziCard(c, z.k, "a")) : "");
  return (
    '<div class="az"><div class="az-grid"><header class="az-card az-hero"><div class="az-day" aria-hidden="true"><b>' +
    +z.k.slice(8) +
    "</b> " +
    MONTHS[+z.k.slice(5, 7) - 1].slice(0, 3) +
    "</div><h1>" +
    z.greet +
    '</h1><p class="st az-date">' +
    z.date +
    (z.wl ? " · " + z.wl : "") +
    "</p>" +
    (z.line ? '<p class="az-line">' + z.line + "</p>" : "") +
    "</header>" +
    AZ_CARDS.filter((c) => !z.hide.includes(c))
      .map(card)
      .join("") +
    "</div>" +
    azCfgHtml(z) +
    "</div>"
  );
}
// Countdown-ul se reîmprospătează la fiecare minut, doar cât timp tabul Azi e deschis și pagina e vizibilă.
let azTimer = 0;
function azTick() {
  if (typeof mtab == "undefined" || mtab != "a") {
    clearInterval(azTimer);
    azTimer = 0;
    return;
  }
  if (!document.hidden) azRender();
}
function azRender() {
  const el = $("az");
  if (!el) return;
  keepUI(() => (el.innerHTML = azHtml(azSummary(new Date()))), ziStale(el), ["az"]);
  if (!azTimer) azTimer = setInterval(azTick, 60000);
}
function azOpen(t) {
  if (t == "t") {
    toToday();
    setTab("t");
    render();
  } else if (ziIsPage(t)) ziOpen(t.slice(2));
  else setTab(t);
  window.scrollTo(0, 0);
}
$("az").onclick = (e) => {
  if (ziClick(e)) return;
  const b = e.target.closest("[data-go]");
  // Tot cardul deschide tabul, dar nu și când scrii sau apeși ceva din el.
  if (b && !e.target.closest("input,textarea,form,label")) azOpen(b.dataset.go);
};
$("az").onchange = (e) => {
  const c = e.target.dataset && e.target.dataset.az;
  if (!c) return;
  const hide = new Set(((S.cfg && S.cfg.azi) || {}).hide || []);
  if (e.target.checked) hide.delete(c);
  else hide.add(c);
  CD().azi = azCleanCfg({ hide: [...hide] });
  save();
  azRender();
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && typeof mtab != "undefined" && mtab == "a") azRender();
});
// Validează setările tabloului Azi (S.cfg.azi): { hide: [cardurile ascunse] }.
function azCleanCfg(d) {
  const h = d && Array.isArray(d.hide) ? d.hide : [];
  return { hide: AZ_CARDS.filter((c) => h.includes(c)) };
}
