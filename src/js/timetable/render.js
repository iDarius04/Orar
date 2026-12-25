// Pagina Orar: ziua, săptămâna și luna, plus cardurile de lângă grilă (suprapuneri, ore, echilibru, studiu).
// Grila și blocurile sunt în grid.js. Vederea aleasă („z” zi, „s” săptămână, „l” lună) e ținută minte pe dispozitiv.
let ttView = (() => {
  const v = localStorage.getItem("orar-view");
  return v == "z" || v == "s" || v == "l" ? v : mob.matches ? "z" : "s";
})();
const TT_VIEWS = [
    ["z", "Zi"],
    ["s", "Săptămână"],
    ["l", "Lună"],
  ],
  TT_THE = {
    Curs: ["cursul", "cursurile"],
    Seminar: ["seminarul", "seminarele"],
    Laborator: ["laboratorul", "laboratoarele"],
    Proiect: ["proiectul", "proiectele"],
  },
  // „laboratorul de Statistică matematică”, „tura”, „Dentist”.
  ttThe = (x) =>
    x.k != "Personal"
      ? (cxExam(x) ? "examenul" : TT_THE[x.k][0]) + " de " + nm(x)
      : isWorkShift(x) && !isGym(x)
        ? "tura"
        : nm(x),
  // Cu ce se suprapune activitatea x în săptămâna w.
  ttOver = (x, w) => {
    const me = (y) => y.key == x.key && y.od == x.od;
    return cxList(w)
      .filter((c) => me(c.x) || me(c.y))
      .map((c) => (me(c.x) ? c.y : c.x));
  },
  ttOverText = (l) => "Se suprapune cu " + andList(l.map((x) => ttThe(x) + " (" + ttTime(x) + ")")) + ".",
  // Nota roșie din formulare și din fișa unei ore.
  ttHits = (l) =>
    l.length
      ? `<div class="note red"><p>${ttOverText(l).replace("Se suprapune", "<b>Se suprapune</b>")}</p></div>`
      : "";

// ===== Luna =====
const ttMonths = () => {
  const r = [];
  for (let k = MIN_DAY.slice(0, 7); k <= MAX_DAY.slice(0, 7); k = mshift(k, 1)) r.push(k);
  return r;
};
// Prima și ultima săptămână din calendarul unei luni.
function ttMonthWeeks(mk) {
  const last = dayIndex(new Date(Date.UTC(+mk.slice(0, 4), +mk.slice(5), 0)).toISOString().slice(0, 10));
  return [
    Math.floor(Math.max(0, dayIndex(mk + "-01")) / 7),
    Math.floor(Math.min(NW * 7 - 1, last < 0 ? NW * 7 - 1 : last) / 7),
  ];
}
// „Săptămânile 10–12 și vacanță de Crăciun”.
function ttMonthSub(mk) {
  const [a, b] = ttMonthWeeks(mk),
    l = [];
  for (let w = a; w <= b; w++) {
    const o = l[l.length - 1];
    if (!TW[w]) {
      if (!l.includes(perOf(wkey(w))[3])) l.push(perOf(wkey(w))[3]);
    } else if (Array.isArray(o)) o[1] = TW[w];
    else l.push([TW[w], TW[w]]);
  }
  return cap(
    andList(l.map((q) => (!Array.isArray(q) ? q : q[0] == q[1] ? "săptămâna " + q[0] : `săptămânile ${q[0]}–${q[1]}`))),
  );
}
// Pe telefon, turele și examenele rămân scrise, iar restul devine un șir de puncte colorate.
function ttMonth(mk, due) {
  const [a, b] = ttMonthWeeks(mk),
    n = { exam: 0, class: 0, work: 0, study: 0, gym: 0, own: 0, task: 0 };
  let h = "",
    shifts = 0;
  for (let w = a; w <= b; w++) {
    const vis = ttVis(w).filter((x) => !x.xc);
    for (let d = 0; d < 7; d++) {
      const k = dkey(w, d),
        l = vis.filter((x) => x.d == d).sort((p, q) => p.s - q.s),
        of = (...ks) => l.filter((x) => ks.includes(ttKind(x))),
        hrs = balLoad(of("class").map((x) => [x.s, x.e])),
        ex = of("exam"),
        work = of("work"),
        rest = of("study", "gym", "own"),
        td = due.filter((q) => q.d == k),
        out = k.slice(0, 7) != mk,
        // Cât încape pe un rând din calendar; restul e numărat.
        room = Math.max(1, 4 - ex.length - work.length),
        small = rest
          .map((x) => `<span class="mt ${hlOf(x)}" style="${hlVar(x)}"><i>${nm(x)}</i><small>${hs(x.s)}</small></span>`)
          .concat(td.map((q) => `<span class="mt hl hl-task"><i>${esc(q.n)}</i></span>`)),
        shown = small.length > room ? small.slice(0, room - 1 || 1) : small,
        label = [
          kLong(k),
          HOL[k],
          ...ex.map((x) => "examen " + nm(x)),
          ...work.concat(rest).map((x) => nm(x) + " " + ttTime(x)),
          ...td.map((q) => "termen " + esc(q.n)),
          hrs ? nr(hrs) + (hrs == 1 ? " oră" : " ore") + " de facultate" : "",
        ].filter(Boolean);
      if (!out) {
        n.exam += ex.length;
        n.class += hrs;
        n.work += balLoad(work.map((x) => [x.s, x.e]));
        n.study += balLoad(of("study").map((x) => [x.s, x.e]));
        n.gym += of("gym").length;
        n.own += of("own").length;
        n.task += td.length;
        shifts += work.length;
      }
      h += `<button type="button" class="md${out ? " out" : ""}${ttFree(w, d) ? " free" : ""}${w * 7 + d == tIdx() ? " td" : ""}" data-do="ttGo" data-v="${k}" data-k="m${k}" aria-label="${label.join(", ")}"><span class="mn"><b>${+k.slice(8)}</b>${hrs ? `<small>${nr(hrs)} h</small>` : ""}</span>${
        HOL[k] ? `<small class="hol">${HOL[k]}</small>` : ""
      }${ex.map((x) => `<span class="mx">${x.xm ? ttExShort(x) : fcCode(x)}<small>${hs(x.s)}</small></span>`).join("")}${work
        .map((x) => `<span class="mt ${hlOf(x)}" style="${hlVar(x)}"><i>${ttShort(x)}</i></span>`)
        .join("")}${small.length ? `<span class="mds">${shown.join("")}</span>` : ""}${
        shown.length < small.length ? `<small class="more">încă ${small.length - shown.length}</small>` : ""
      }</button>`;
    }
  }
  const key = [
    ["exam", n.exam, "Examene", n.exam],
    ["class", n.class, "Facultate", nr(n.class) + " h"],
    ["work", n.work, "Ture", `${shifts} (${nr(n.work)} h)`],
    ["study", n.study, "Studiu", nr(n.study) + " h"],
    ["gym", n.gym, "Sală", n.gym],
    ["own", n.own, "Personal", n.own],
    ["task", n.task, "Termene", n.task],
  ].filter((q) => q[1]);
  return `${key.length ? `<div class="mkey">${vzKey(key)}</div>` : ""}<div class="month" style="--rows:${b - a + 1}"><div class="mh" aria-hidden="true">${DS.map((d) => `<span>${d}</span>`).join("")}</div>${h}</div>`;
}

// ===== Suprapunerile =====
const ttPair = (c) =>
  `${cap(c.x.k == "Personal" ? nm(c.x) : ttWhat(c.x) + " " + fcCode(c.x))} și ${c.y.k == "Personal" ? (isWorkShift(c.y) && !isGym(c.y) ? "tura " + ttTime(c.y) : nm(c.y)) : ttWhat(c.y) + " " + fcCode(c.y)}`;
// O suprapunere și ce poți face cu ea. Aceeași bucată apare în Orar, Azi și Muncă.
function ttClash(c, today) {
  const x = c.x,
    key = x.od + "|" + x.key,
    k = dkey(c.w, c.d),
    at = blAt(x, c.w),
    cls = x.k != "Personal",
    alt = cls && !x.mv ? cxAlt(x, c.w, today).filter((q) => !q.busy)[0] : null,
    st = cls ? fcFor(x, c.w) : null,
    // Între două lucruri ale tale, cel care se mută mai ușor nu e nici tura, nici sala, nici examenul.
    own = cls ? null : [c.y, x].find((q) => ttKind(q) == "own" || ttKind(q) == "study");
  let how = "";
  if (alt)
    how = `<span class="mut">Liber la cealaltă semigrupă: ${kMid(alt.k)}, ${hm(alt.s)}${alt.r ? ", " + alt.r : ""}.</span><span class="rowb">${btn("cxGo", "Merg atunci", at)}${st && st.left > 0 ? btn("cxSkip", "Voi lipsi", at, "lk") : ""}</span>`;
  else if (st)
    how =
      st.left > 0
        ? `<span class="mut">${cap(fcLeft(st))} la ${x.k.toLowerCase()}.</span><span class="rowb">${btn("cxSkip", "Voi lipsi", at)}</span>`
        : `<span class="bad">${cap(fcLeft(st))} la ${x.k.toLowerCase()}. Schimbă tura sau recuperează ora.</span>`;
  else if (own)
    how = `<span class="rowb">${btn(own.rec ? "blShift" : "acEdit", "Mută „" + esc(ttCut(ttUnesc(nm(own)), 26)) + "”", blAt(own, c.w), "lk")}</span>`;
  return `<li class="cx" data-k="cx${key}${c.y.key}${c.d}"><button type="button" class="g" data-do="ttOpen" ${at}><b>${ttPair(c)}</b><small>${kMid(k)}, ${hm(c.s)}–${hm(c.e)}</small></button>${how}</li>`;
}
// Suprapunerile nerezolvate: cele la care n-ai marcat deja că lipsești.
const cxOpen = (list, today, now = 0) =>
  list.filter((c) => {
    const k = dkey(c.w, c.d);
    return (k > today || (k == today && c.e > now)) && !(c.x.k != "Personal" && fcAt(c.x.od + "|" + c.x.key));
  });
const nowH = () => new Date().getHours() + new Date().getMinutes() / 60;

// ===== Cardurile de lângă grilă =====
const TT_K = [
  ["exam", "Examene"],
  ["class", "Facultate"],
  ["work", "Ture"],
  ["study", "Studiu"],
  ["gym", "Sală"],
  ["own", "Personal"],
];
// Orele săptămânii, pe zile și pe categorii. Două lucruri în același timp se numără o singură dată în total și în coloana
// zilei, ca totalul să se poată compara cu limita ta; legenda arată fiecare categorie cu orele ei întregi.
function ttSums(vis) {
  const live = vis.filter((x) => !x.xc),
    sum = (l) => l.reduce((a, b) => a + b, 0),
    days = DS.map((_, d) => {
      let all = [],
        h = 0;
      const own = [],
        p = TT_K.map(([k]) => {
          const l = live.filter((x) => x.d == d && ttKind(x) == k).map((x) => [x.s, x.e]),
            was = h;
          all = all.concat(l);
          own.push(balLoad(l));
          h = balLoad(all);
          return [k, h - was];
        });
      return { h, p, own };
    });
  return {
    days,
    h: sum(days.map((q) => q.h)),
    kinds: TT_K.map(([k, n], i) => {
      const h = sum(days.map((q) => q.own[i]));
      return [k, h, n, nr(h) + " h"];
    }).filter((q) => q[1]),
  };
}
function ttHoursCard(w, vis) {
  const s = ttSums(vis);
  if (!s.h) return "";
  const lim = balOn() ? balTh().day : 0,
    top = s.days.reduce((m, q, d) => (q.h > s.days[m].h ? d : m), 0),
    on = ttView == "z" ? dy : tIdx() - w * 7,
    tip = (q, d) =>
      q.h
        ? `${D[d]}: ${nr(q.h)} h. ${q.own
            .map((h, i) => (h ? TT_K[i][1].toLowerCase() + " " + nr(h) + " h" : ""))
            .filter(Boolean)
            .join(", ")}${q.own.reduce((a, b) => a + b, 0) > q.h + 0.01 ? ", în parte în același timp" : ""}`
        : D[d] + ": liber";
  return `<section class="tth" data-k="tth"><h2>Săptămâna în ore</h2><div class="fig">${vzH(s.h)}<span>Cea mai plină zi e ${D[top].toLowerCase()}, cu ${nr(s.days[top].h)} h.</span></div>${vzStack(
    s.days.map((q, d) => ({ l: DS[d], p: q.p, on: d == on, tip: tip(q, d) })),
    { h: 92, max: lim * 1.28, goal: lim || null, gl: "limita " + nr(lim) + " h", a: "Ore pe zile" },
  )}${vzKey(s.kinds)}</section>`;
}
// Ajutorul arată la fel în fiecare săptămână: nu apare și nu se deschide singur după cât de plin e programul
// (docs/agents/spec-balance.md, §4).
const TT_HELP =
  '<details class="help" data-k="help"><summary>Ajutor</summary><p>Dacă simți că e prea mult, nu trebuie să te descurci pe cont propriu. Vorbește cu cineva de încredere sau cu centrul de consiliere al universității. Linia gratuită de sprijin emoțional ARPS: <a class="nw" href="tel:0800801200">0800 801 200</a>. În caz de urgență: <a href="tel:112">112</a>.</p></details>';
function ttSide(w, vis) {
  const today = azIso(new Date()),
    cx = cxOpen(cxList(w), today, nowH()).map((c) => ttClash(c, today)),
    // Primele trei se văd mereu; restul se deschide, dacă sunt cel puțin două.
    few = cx.length > 4 ? 3 : 4,
    bal = balPick(balObs(w)),
    study =
      Math.floor(tIdx() / 7) == w
        ? balStudy(tIdx(), nowH())
            .filter((q) => !q.added)
            .slice(0, 3)
        : [];
  return `<aside class="notes" aria-label="Despre săptămâna asta">${
    cx.length
      ? `<section data-k="cx"><h2 class="bad">${cx.length == 1 ? "O suprapunere" : plural(cx.length, "suprapunere", "suprapuneri")}</h2><ul class="cxs">${cx.slice(0, few).join("")}</ul>${
          cx.length > few
            ? `<details data-k="cxm"><summary>Încă ${plural(cx.length - few, "suprapunere", "suprapuneri")}</summary><ul class="cxs">${cx.slice(few).join("")}</ul></details>`
            : ""
        }</section>`
      : ""
  }${ttHoursCard(w, vis)}${
    balOn()
      ? `<section data-k="bal"><h2>Echilibru</h2>${
          bal.length
            ? `<ul class="bals">${bal
                .map(
                  (o) =>
                    `<li class="${o.sev}" data-k="b${o.k}"><div class="g"><p>${o.msg}</p>${o.tip ? `<p class="st">${o.tip}</p>` : ""}</div>${icBtn("balHide", "x", "Ascunde săptămâna asta", `data-v="${o.k}" data-w="${w}"`)}</li>`,
                )
                .join("")}</ul>`
            : `<p class="mut">Săptămână echilibrată, nimic de semnalat.</p>`
        }${TT_HELP}</section>`
      : ""
  }${
    study.length
      ? `<section data-k="study"><h2>Timp de studiu</h2><ul>${study
          .map(
            (q, i) =>
              `<li class="li" data-k="st${q.j}-${q.s}"><span class="g">${q.name}<small>${kMid(azAdd(MIN_DAY, q.j))}, ${hm(q.s)}–${hm(q.e)}</small></span>${btn("balAdd", "Pune în orar", `data-v="${i}"`)}</li>`,
          )
          .join("")}</ul></section>`
      : ""
  }</aside>`;
}

// ===== Pagina =====
// Rândul de deasupra grilei: vacanța sau sesiunea, orarul care lipsește, ziua sau săptămâna fără nimic.
function ttAbove(w, vis, days) {
  const p = perOf(wkey(w)),
    did = p[2] == "did",
    empty = days.every((d) => ttIdle(w, d, vis));
  if (semOf(w) == 2 && !s2Get().length && did)
    return `<div class="wkf two"><p>Orarul semestrului II nu e încă aici. Când îl publică facultatea, îl lipești din tabel și apare în toate săptămânile.</p>${btn("s2Open", "Adaugă orarul semestrului II")}</div>`;
  const t = [
    !did && S.struct ? `<b>${cap(p[3])}, ${kShort(p[0])} – ${kShort(p[1])}</b>` : "",
    empty ? "Nimic în program" + (days.length > 1 ? " săptămâna asta" : "") + "." : "",
  ].filter(Boolean);
  return t.length ? `<div class="wkf"><p>${t.join(". ")}</p></div>` : "";
}
function ttRender() {
  const vis = ttVis(wk),
    k = ttIso(),
    mk = k.slice(0, 7),
    mo = ttView == "l",
    day = ttView == "z",
    a = dkey(wk, 0),
    z = dkey(wk, 6),
    range = a.slice(5, 7) == z.slice(5, 7) ? +a.slice(8) + " – " + kDay(z) : kShort(a) + " – " + kShort(z),
    title = mo ? cap(mlabel(mk)) : day ? D[dy] + ", " + kDay(k) : range,
    pick = mo
      ? ttMonths().map((m) => opt(m, cap(mlabel(m)), mk))
      : [...Array(NW)].map((_, w) => opt(w, kShort(dkey(w, 0)) + " – " + kShort(dkey(w, 6)) + ", " + wlab(w), wk)),
    days = day ? [dy] : ttDays(wk, vis),
    unit = mo
      ? ["Luna dinainte", "Luna următoare"]
      : day
        ? ["Ziua dinainte", "Ziua următoare"]
        : ["Săptămâna dinainte", "Săptămâna următoare"];
  ttPaint(
    $("tt"),
    `<header class="ph"><div class="tt"><h1><label class="jump">${title}${ic("jos")}<select data-ch="ttJump" aria-label="${mo ? "Alege luna" : "Alege săptămâna"}">${pick.join("")}</select></label></h1><p class="sub">${mo ? ttMonthSub(mk) : cap(wlab(wk))}</p></div><div class="tools"><div class="ttn">${icBtn("ttPrev", "st", unit[0])}${btn("ttToday", "Azi", "", wk * 7 + dy == tIdx() ? "here" : "")}${icBtn("ttNext", "dr", unit[1])}</div>${seg("ttView", TT_VIEWS, ttView, "Ce vezi")}<div class="ttn">${icBtn("ttOpts", "set", "Ce apare în orar")}${icBtn("ttPrint", "tipar", "Tipărește săptămâna", "", "deskp")}</div></div></header>${
      mo
        ? `<div class="card">${ttMonth(
            mk,
            tdOpen().filter((q) => q.d),
          )}</div>`
        : `<div class="cols"><div>${day ? ttStrip(wk, vis) : ""}<div class="card tbl">${ttAbove(wk, vis, days)}${ttGrid(wk, vis, days, day)}</div><p class="st hint">Apasă pe un loc liber ca să adaugi ceva acolo.<span class="mouse"> Trage un bloc cu mouse-ul ca să-l muți.</span></p></div>${ttSide(wk, vis)}</div>`
    }`,
  );
}
// O apăsare care își scoate butonul din pagină ar lăsa focusul nicăieri: merge la primul element găsit din `list`,
// iar cu panoul deschis, la titlul lui.
function ttFocus(...list) {
  if (document.activeElement && document.activeElement != document.body) return;
  const el = $("sheet").open
    ? $("sheett")
    : list.map((q) => document.querySelector(".pg:not([hidden]) " + q)).find(Boolean);
  if (el) el.focus({ preventScroll: true });
}
// paint(), dar cu focusul păstrat: un element mutat în pagină (fiindcă ceva de dinaintea lui a dispărut) îl pierde.
function ttPaint(root, html) {
  const f = document.activeElement;
  paint(root, html);
  if (f && f != document.activeElement && root.contains(f)) f.focus({ preventScroll: true });
}
// ===== Mișcarea prin calendar =====
function ttStep(n) {
  if (ttView == "l") {
    const mk = mshift(ttIso().slice(0, 7), n),
      t = azIso(new Date());
    if (mk < MIN_DAY.slice(0, 7) || mk > MAX_DAY.slice(0, 7)) return;
    const k = t.startsWith(mk) ? t : mk + "-01";
    toDay(k < MIN_DAY ? MIN_DAY : k);
  } else {
    const i = wk * 7 + dy + n * (ttView == "z" ? 1 : 7);
    if (i < 0 || i >= NW * 7) return;
    wk = Math.floor(i / 7);
    dy = i % 7;
  }
  render();
}
Object.assign(DO, {
  ttPrev: () => ttStep(-1),
  ttNext: () => ttStep(1),
  ttToday: () => {
    toToday();
    if (mtab != "t") return setTab("t");
    render();
  },
  ttView: (el) => ttSetView(el.dataset.v),
  ttDay: (el) => {
    dy = +el.dataset.v;
    ttSetView("z");
    ttFocus('.strip [aria-pressed="true"]');
  },
  ttPick: (el) => {
    dy = +el.dataset.v;
    render();
  },
  // O zi anume, din lună, din Azi sau din căutare.
  ttGo: (el) => {
    if (!toDay(el.dataset.v)) return;
    sheetClose();
    if (mtab == "t") {
      ttSetView("z");
      return ttFocus('.strip [aria-pressed="true"]');
    }
    ttSetView("z", true);
    setTab("t");
  },
  ttOpts: () =>
    sheet(
      () =>
        `${shHead("Ce apare în orar")}<div class="stack"><div><label class="ck"><input type="checkbox" data-ch="ttShowC"${S.showC ? " checked" : ""}> Cursurile</label><label class="ck"><input type="checkbox" data-ch="ttStruct"${S.struct ? " checked" : ""}> Vacanțele, sesiunea și zilele libere ale facultății</label></div><div class="fr"><label class="fl">Grila începe la<select data-ch="ttGrid" data-f="a">${[6, 7, 8, 9, 10].map((h) => opt(h, h + ":00", TTO.a)).join("")}</select></label><label class="fl">și ține până la<select data-ch="ttGrid" data-f="b">${[18, 19, 20, 21, 22, 23, 24].map((h) => opt(h, h + ":00", TTO.b)).join("")}</select></label></div><p class="st">Dacă ai ceva mai devreme sau mai târziu, grila se lungește singură.</p><label class="fl">Sâmbăta și duminica, când sunt libere<select data-ch="ttGrid" data-f="we">${opt(0, "mai înguste", TTO.we)}${opt(1, "ca celelalte zile", TTO.we)}${opt(2, "ascunse", TTO.we)}</select></label></div><div class="sha">${btn("faOpen", "Materii, semigrupe și culori", 'data-v="mat"')}${btn("ttPrint", ic("tipar") + "Tipărește săptămâna")}</div>`,
    ),
  ttPrint: () => {
    sheetClose();
    ttSetView("s", true);
    if (mtab != "t") setTab("t");
    else render();
    setTimeout(() => window.print(), 60);
  },
  // Apăsare pe un loc liber din grilă: ora se citește din poziție, rotunjită la jumătate de oră.
  ttSlot: (el, e) => acNew({ d: dkey(wk, +el.dataset.d), s: ttSlotAt(el, e.clientY) }),
  cxGo: (el) => {
    const x = ttFind(el.dataset.key, +el.dataset.w),
      a = x && cxAlt(x, +el.dataset.w, azIso(new Date())).filter((q) => !q.busy)[0];
    if (a) act("Mergi " + kMid(a.k) + ", la " + hm(a.s), () => cxTake(x, a));
    ttFocus(".cx button", "h1 select");
  },
  cxSkip: (el) => {
    const x = ttFind(el.dataset.key, +el.dataset.w);
    if (x)
      act("Absență marcată: " + ttWhat(x) + " " + fcCode(x), () =>
        fcMark({ k: el.dataset.key, c: fcSid(x), t: x.k }, 1),
      );
    ttFocus(".cx button", "h1 select");
  },
  balHide: (el) => {
    act("Ascuns săptămâna asta", () => {
      const w = wkey(+el.dataset.w);
      balSet((b) => (b.dis[w] = (b.dis[w] || []).concat(el.dataset.v)));
    });
    ttFocus('[data-do="balHide"]', ".help summary");
  },
  balAdd: (el) => {
    const q = balStudy(tIdx(), nowH()).filter((y) => !y.added)[+el.dataset.v];
    if (q) act("Pus în orar: " + kMid(azAdd(MIN_DAY, q.j)) + ", " + hm(q.s), () => balAddStudy(q));
    ttFocus('[data-do="balAdd"]', "h1 select");
  },
});
Object.assign(DOC, {
  ttJump: (el) => {
    if (ttView == "l") toDay(el.value + "-01" < MIN_DAY ? MIN_DAY : el.value + "-01");
    else wk = Math.max(0, Math.min(NW - 1, +el.value));
    render();
  },
  ttShowC: (el) => act("", () => (S.showC = el.checked ? 1 : 0)),
  ttStruct: (el) => act("", () => (S.struct = el.checked ? 1 : 0)),
  ttGrid: (el) => {
    TTO[el.dataset.f] = +el.value;
    try {
      localStorage.setItem("orar-grila", JSON.stringify(TTO));
    } catch (e) {}
    render();
  },
});
function ttSetView(v, quiet) {
  ttView = v;
  try {
    localStorage.setItem("orar-view", v);
  } catch (e) {}
  if (!quiet) render();
}
if (mob.addEventListener) mob.addEventListener("change", () => mtab == "t" && render());
// Telefon: tragi grila la stânga sau la dreapta ca să schimbi ziua sau săptămâna.
let ttTouch = null;
$("tt").addEventListener(
  "touchstart",
  (e) =>
    (ttTouch = e.touches.length == 1 && e.target.closest(".tbl") ? [e.touches[0].clientX, e.touches[0].clientY] : null),
  { passive: true },
);
$("tt").addEventListener(
  "touchend",
  (e) => {
    if (!ttTouch) return;
    const dx = e.changedTouches[0].clientX - ttTouch[0],
      dy2 = e.changedTouches[0].clientY - ttTouch[1];
    ttTouch = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2.2 * Math.abs(dy2)) ttStep(dx < 0 ? 1 : -1);
  },
  { passive: true },
);
