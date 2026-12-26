// Muncă: calendarul lunii, în care ții o tură în mână (un șablon) și apeși pe zile; cifrele lunii, orele pe săptămâni,
// lista turelor și lipirea lor dintr-un text. Calculele sunt în work/model.js.
let woM = azIso(new Date()).slice(0, 7),
  woPick = 0,
  // Ziua la care ajungi cu Tab în calendar; de acolo te miști cu săgețile.
  woF = "";
if (woM < MIN_DAY.slice(0, 7) || woM > MAX_DAY.slice(0, 7)) woM = MIN_DAY.slice(0, 7);
const woEnds = (mk) => [mk + "-01", new Date(Date.UTC(+mk.slice(0, 4), +mk.slice(5), 0)).toISOString().slice(0, 10)],
  woHeld = () => woTpl().find((t) => t.id == woPick),
  // O tură, nu altă activitate personală.
  woIs = (x) => x.k == "Personal" && isWorkShift(x) && !isGym(x),
  woDone = (q) => {
    const t = azIso(new Date());
    return q.d < t || (q.d == t && q.e <= nowH());
  },
  // Cu ce se suprapune o tură: scurt pentru căsuța zilei („AC”, „sală”), pe larg pentru cititorul de ecran.
  woShort = (x) =>
    cxExam(x) ? "examen" : x.k != "Personal" ? fcCode(x) : isGym(x) ? "sală" : woIs(x) ? "altă tură" : nm(x),
  woLong = (l) => "se suprapune cu " + andList(l.map((x) => (woIs(x) ? "altă tură" : ttThe(x)))),
  woOver = (l) => `peste ${woShort(l[0])}${l.length > 1 ? " și încă " + (l.length - 1) : ""}`,
  // Roșu doar la o oră de facultate, unde contează prezența; sala sau o activitate a ta se poate muta.
  woBad = (l) => (l.some((x) => x.k != "Personal" || cxExam(x)) ? "bad" : "wowr"),
  // Ce s-ar suprapune cu o tură pusă în ziua d (0–6), din activitățile date.
  woHits = (t, d, list) => list.filter((y) => clash({ d, s: t.s, e: t.e, k: "Personal" }, y)),
  // „azi”, „mâine”, „joi”, „jo, 17 dec”.
  woWhen = (k) => {
    const n = azDiff(azIso(new Date()), k);
    return n < 2 ? azWhen(n) : n < 7 ? D[kDow(k)].toLowerCase() : kMid(k);
  },
  // „98 h, din care 91 h plătite, cam 2.350 lei”.
  woPay = (s) =>
    nr(s.h) +
    " h" +
    (Math.abs(s.paid - s.h) > 0.01 ? ", din care " + nr(s.paid) + " h plătite" : "") +
    (woRate() ? ", cam " + lei(Math.round(s.pay)) : "");
function woGo(m) {
  if (m < MIN_DAY.slice(0, 7) || m > MAX_DAY.slice(0, 7)) return;
  woM = m;
  render();
}
const woStep = (n) => woGo(mshift(woM, n));
function woRender() {
  const [a, z] = woEnds(woM),
    today = azIso(new Date()),
    w0 = Math.floor(Math.max(0, dayIndex(a)) / 7),
    w1 = Math.min(NW - 1, Math.floor(dayIndex(z) / 7)),
    first = dkey(w0, 0),
    last = dkey(w1, 6),
    all = woList(first, last),
    mine = all.filter((q) => q.d >= a && q.d <= z),
    sum = woSum(mine),
    cx = cxOpen(
      cxRange(first, last).filter((c) => woIs(c.x) || woIs(c.y)),
      today,
      nowH(),
    ),
    hits = new Map();
  cx.forEach((c) => {
    const l = hits.get(c.k) || [],
      x = woIs(c.x) ? c.y : c.x;
    hits.set(c.k, x.k == "Personal" ? l.concat(x) : [x, ...l]);
  });
  if (woF < first || woF > last) woF = today.startsWith(woM) ? today : a < first ? first : a;
  ttPaint(
    $("wo"),
    `<header class="ph"><div class="tt"><h1><label class="jump">Ture, ${mlabel(woM)}${ic("jos")}<select data-ch="woJump" aria-label="Alege luna">${ttMonths()
      .map((m) => opt(m, cap(mlabel(m)), woM))
      .join(
        "",
      )}</select></label></h1><p class="sub">${sum.n ? `${plural(sum.n, "tură", "ture")}, ${nr(sum.h)} h${sum.h - sum.paid > 0.01 ? " cu tot cu pauze" : ""}` : "Nicio tură în luna asta"}</p></div><div class="tools">${icBtn("woPrev", "st", "Luna dinainte")}${btn("woNow", "Luna asta", "", today.startsWith(woM) ? "here" : "")}${icBtn("woNext", "dr", "Luna următoare")}</div></header>${woTop(mine, sum, hits)}<div class="cols" data-k="wocols"><div class="womain">${woCal({ w0, w1, all, hits, today })}${woShifts(mine, sum, hits)}</div>${woSide(
      all,
      cx.filter((c) => c.k >= a && c.k <= z),
      w0,
      w1,
    )}</div>`,
  );
}
// ===== Cifrele lunii =====
function woTop(mine, sum, hits) {
  const pm = mshift(woM, -1),
    pn = MONTHS[+pm.slice(5) - 1],
    prev = pm < MIN_DAY.slice(0, 7) ? woSum([]) : woSum(woList(...woEnds(pm))),
    done = woSum(mine.filter(woDone)),
    today = azIso(new Date()),
    next = woList(today, azAdd(today, 60)).find((q) => !woDone(q)),
    now = next && next.d == today && next.s <= nowH(),
    part = done.n > 0 && done.n < sum.n,
    top = Math.max(sum.paid, prev.paid) || 1,
    pc = (h) => Math.round((h / top) * 1000) / 10 + "%";
  if (!sum.n && !prev.n && !next) return "";
  return vzKpis([
    {
      l: "Ore plătite",
      t: "work",
      v: vzH(sum.paid),
      s: [part && nr(done.paid) + " h făcute", prev.n ? `în ${pn} au fost ${nr(prev.paid)} h` : ""]
        .filter(Boolean)
        .join(", "),
      viz: `<div class="vm tk wome" role="img" aria-label="Ore plătite: ${nr(sum.paid)}, din care făcute ${nr(done.paid)}${prev.n ? `; în ${pn}, ${nr(prev.paid)}` : ""}"><b style="width:${pc(sum.paid)}"></b><i style="width:${pc(done.paid)}"></i>${prev.n ? `<u style="left:${pc(prev.paid)}" data-tip="${cap(pn)}: ${nr(prev.paid)} h plătite"></u>` : ""}</div>`,
    },
    {
      l: "Ture",
      t: "work",
      v: part ? vzNum(done.n, "din " + sum.n) : vzNum(sum.n),
      s: !sum.n
        ? "alege o tură și apasă pe zile"
        : part
          ? "făcute, mai ai " + (sum.n - done.n)
          : done.n
            ? "toate făcute"
            : "toate urmează",
      viz: sum.n
        ? `<div class="wops" role="img" aria-label="${plural(done.n, "tură făcută", "ture făcute")} din ${sum.n}">${mine
            .map(
              (q) =>
                `<i class="${woDone(q) ? "on" : hits.has(q.d) && woBad(hits.get(q.d)) == "bad" ? "hit" : ""}" data-tip="${vzA(cap(kMid(q.d)) + ", " + ttTime(q) + (!woDone(q) && hits.has(q.d) ? ", " + woOver(hits.get(q.d)) : ""))}"></i>`,
            )
            .join("")}</div>`
        : "",
    },
    woRate()
      ? {
          l: "Plata lunii",
          v: vzLei(Math.round(sum.pay)),
          s: (part ? "până acum " + lei(Math.round(done.pay)) + ", " : "") + "cu " + lei(woRate()) + " pe oră",
        }
      : {
          l: "Plata lunii",
          at: 'data-do="seOpen" data-v="munca"',
          v: '<span class="wolk">Pune plata pe oră</span>',
          s: "ca să vezi cât iese",
        },
    next && {
      l: now ? "În tură până la" : "Următoarea tură",
      at: `data-do="woSee" data-v="${next.d}"`,
      v: now ? vzNum(hm(next.e)) : vzNum(hm(next.s), woWhen(next.d)),
      s: now
        ? "mai ai " + azDur((next.e - nowH()) * 60)
        : `până la ${hm(next.e)}, ${nr(next.paid, 2)} h plătit${next.paid == 1 ? "ă" : "e"}`,
    },
  ]);
}
// ===== Calendarul =====
function woCal({ w0, w1, all, hits, today }) {
  const pick = woHeld(),
    hol = [];
  let g = "";
  for (let w = w0; w <= w1; w++) {
    const vis = ttVis(w).filter((x) => !x.xc);
    for (let d = 0; d < 7; d++) {
      const k = dkey(w, d),
        out = k.slice(0, 7) != woM,
        l = all.filter((q) => q.d == k),
        day = vis.filter((x) => x.d == d),
        cls = balLoad(day.filter((x) => isPrint(x) && !cxExam(x) && x.k != "Curs").map((x) => [x.s, x.e])),
        ex = day.some(cxExam),
        hit = hits.get(k) || [],
        same = pick && l.some((q) => q.s == pick.s && q.e == pick.e),
        no = pick && !same ? woHits(pick, d, day) : [],
        label = [
          kLong(k),
          HOL[k],
          ...l.map((q) => "tură " + ttTime(q)),
          hit.length && woLong(hit),
          cls && nr(cls) + " ore obligatorii la facultate",
          ex && "examen",
        ]
          .filter(Boolean)
          .join(", ");
      if (HOL[k] && !out) hol.push(+k.slice(8) + ", " + HOL[k]);
      g += `<button type="button" class="wod${out ? " out" : ""}${HOL[k] ? " free" : ""}${k == today ? " td" : ""}${k < today ? " past" : ""}${same ? " same" : ""}" data-do="woDay" data-v="${k}" data-k="w${k}" tabindex="${k == woF ? 0 : -1}"${k == today ? ' aria-current="date"' : ""} aria-label="${label}${pick ? (same ? ". Apasă ca să scoți tura" : `. Apasă ca să pui tura ${ttTime(pick)}${no.length ? ", care " + woLong(no) : ""}`) : ""}"><span class="won"><b>${+k.slice(8)}</b>${cls ? `<small>fac. ${nr(cls)} h</small>` : ""}</span>${ex ? '<small class="wox bad">examen</small>' : ""}${l
        .map(
          (q) =>
            `<span class="wot hl ${q.x.hue != null ? "hl-hue" : "hl-work"}${ttShort(q).length > 5 ? " two" : ""}"${q.x.hue != null ? ` style="--h:${q.x.hue}"` : ""}><b>${hs(q.s)}</b><i>–</i><b>${hs(q.e)}</b></span>`,
        )
        .join(
          "",
        )}${hit.length ? `<small class="wox ${woBad(hit)}"><i>peste </i>${woShort(hit[0])}${hit.length > 1 ? " +" + (hit.length - 1) : ""}</small>` : ""}${HOL[k] ? `<small class="woh">${HOL[k]}</small>` : ""}${
        pick
          ? `<span class="wog">${same ? "scoate" : "pune"} ${ttShort(pick)}${no.length ? `<small class="${woBad(no)}">${woOver(no)}</small>` : ""}</span>`
          : ""
      }</button>`;
    }
  }
  return `<section class="card wocal${pick ? " pen" : ""}" aria-label="Calendarul turelor"><div class="wobar"><p class="wosay" aria-live="polite">${
    pick
      ? `<b>Ții în mână tura ${ttTime(pick)}.</b> <span>Apasă pe zile ca s-o pui sau s-o scoți.</span>`
      : "<b>Alege o tură, apoi apasă pe zilele în care lucrezi.</b> <span>Fără tură aleasă, o zi îți arată detaliile ei.</span>"
  }</p>${pick ? btn("woDrop", ic("x") + "Las-o jos") : btn("woPaste", ic("copie") + "Lipește ture dintr-un text")}</div><div class="wopn"><div role="group" aria-label="Alege tura pe care o pui în calendar">${woTpl()
    .map(
      (t) =>
        `<button type="button" class="wopb" data-do="woPick" data-v="${t.id}" aria-pressed="${t.id == woPick}">${t.n ? `<span>${esc(t.n)}</span> ` : ""}${ttShort(t)}</button>`,
    )
    .join(
      "",
    )}</div>${icBtn("seOpen", "set", "Ture obișnuite, pauze și plată", 'data-v="munca"')}</div><div class="wom"><div class="womh" aria-hidden="true">${DS.map((d) => `<span>${d}</span>`).join("")}</div><div class="womd" role="group" aria-label="Zilele, ${mlabel(woM)}. Te miști cu săgețile.">${g}</div></div>${hol.length ? `<p class="st wohl">Zile libere: ${hol.join("; ")}.</p>` : ""}</section>`;
}
// ===== Lista turelor din lună: întâi cele care urmează =====
function woShifts(mine, sum, hits) {
  if (!mine.length) return "";
  const row = (q) =>
      `<li data-k="wl${q.id}-${q.d}"><button type="button" class="li wor" data-do="woSee" data-v="${q.d}"><b>${cap(kMid(q.d))}</b><span class="d">${ttTime(q)}</span><span class="wori">${nr(q.paid, 2)} h plătite${q.name != "Muncă" ? ", " + q.name : ""}${!woDone(q) && hits.has(q.d) ? `, <span class="${woBad(hits.get(q.d))}">${woOver(hits.get(q.d))}</span>` : ""}</span>${woRate() ? `<span class="r d">${lei(Math.round(q.paid * woRate()))}</span>` : ""}</button></li>`,
    next = mine.filter((q) => !woDone(q)),
    past = mine.filter(woDone),
    split = next.length && past.length;
  return `<section class="card sec"><div class="sh"><h2>Turele din ${MONTHS[+woM.slice(5) - 1]}</h2>${btn("woCopy", ic("copie") + "Copiază lista", "", "lk")}</div><ul>${(split ? next : mine).map(row).join("")}</ul>${
    split
      ? `<details data-k="wopast"><summary>Făcute până acum: ${plural(past.length, "tură", "ture")}, ${woPay(woSum(past))}</summary><ul>${past.map(row).join("")}</ul></details>`
      : ""
  }</section>`;
}
// ===== Marginea: suprapunerile și orele pe săptămâni =====
function woSide(all, cx, w0, w1) {
  const today = azIso(new Date()),
    weeks = [];
  for (let w = w0; w <= w1; w++) weeks.push([w, woSum(all.filter((q) => q.w == w))]);
  const used = weeks.filter((q) => q[1].n),
    avg = used.length ? used.reduce((s, q) => s + q[1].h, 0) / used.length : 0,
    // Ora de la facultate prima: la ea contează prezența. Restul se poate muta.
    sort = [...cx].sort((p, q) => (p.x.k == "Personal") - (q.x.k == "Personal")),
    rest = sort.slice(3);
  if (!used.length)
    return `<aside class="notes"><section><h2>Cum pui ture</h2><ol class="steps wohow"><li>Alege o tură de deasupra calendarului și apasă pe zilele în care lucrezi.</li><li>Ai lista de la muncă? Lipește-o întreagă: fiecare rând cu data și orele.</li><li>Pentru o singură tură, scrie la Adaugă, de exemplu „tură mâine 15:30-22”.</li></ol></section></aside>`;
  return `<aside class="notes">${
    cx.length
      ? `<section data-k="cx"><h2 class="bad">${cx.length == 1 ? "O suprapunere" : plural(cx.length, "suprapunere", "suprapuneri")}</h2><ul class="cxs">${sort
          .slice(0, 3)
          .map((c) => ttClash(c, today))
          .join(
            "",
          )}</ul>${rest.length ? `<details data-k="wocx"><summary>Încă ${rest.length}</summary><ul class="cxs">${rest.map((c) => ttClash(c, today)).join("")}</ul></details>` : ""}</section>`
      : ""
  }<section data-k="wk"><h2>Ore de muncă pe săptămână</h2><div class="wowk">${vzBars(
    weeks.map(([w, s]) => ({
      v: s.h,
      l: kShort(dkey(w, 0)),
      on: Math.floor(tIdx() / 7) == w,
      tip: `${kShort(dkey(w, 0))} – ${kShort(dkey(w, 6))}: ${s.n ? `${nr(s.h)} h în ${plural(s.n, "tură", "ture")}, ${nr(s.paid)} h plătite` : "nicio tură"}`,
    })),
    {
      t: "work",
      h: 120,
      goal: used.length > 1 ? avg : null,
      gl: "în medie " + nr(avg) + " h",
      a: "Ore de muncă pe săptămână" + (used.length > 1 ? ", în medie " + nr(avg) : ""),
    },
  )}</div></section></aside>`;
}
// ===== O zi =====
let woK = "";
// Ziua ca o riglă, de la 7 la 24: sus facultatea și restul, jos turele.
function woRule(l, day) {
  const a = Math.min(7, ...l.concat(day).map((x) => Math.floor(x.s))),
    at = (h) => Math.round(((h - a) / (24 - a)) * 1000) / 10 + "%",
    bar = (x, k) => `<i style="--tn:var(--k-${k});left:${at(x.s)};width:${at(a + x.e - x.s)}"></i>`;
  return `<div class="worl" data-k="rule" aria-hidden="true"><div>${day.map((x) => bar(x, x.exam ? "exam" : x.kind)).join("")}</div><div>${l.map((q) => bar(q, "work")).join("")}</div><p>${[9, 12, 15, 18, 21].map((h) => `<span style="left:${at(h)}">${h}</span>`).join("")}</p></div>`;
}
function woDayDraw() {
  const l = woList(woK, woK),
    w = Math.floor(dayIndex(woK) / 7),
    d = kDow(woK),
    day = azDay(woK).filter((x) => x.kind != "work"),
    free = HOL[woK] || off(w, d),
    cx = cxRange(woK, woK),
    today = azIso(new Date()),
    put = woTpl().filter((t) => !l.some((q) => q.s == t.s && q.e == t.e)),
    what = (x) =>
      x.exam ? "examen" : x.kind == "class" ? x.type.toLowerCase() : x.kind == "gym" ? "sală" : "activitate";
  return `${shHead(cap(kLong(woK)), free ? cap(free) : "")}<div class="stack">${l.length || day.length ? woRule(l, day) : ""}${
    l.length
      ? `<ul data-k="on">${l
          .map(
            (q) =>
              `<li class="li" data-k="s${q.s}-${q.e}"><span class="g"><b class="mark hl hl-work">${ttTime(q)}</b><small>${azDur(q.h * 60)}${q.paid != q.h ? ", " + nr(q.paid, 2) + " h plătite" : ""}${q.name != "Muncă" ? ", " + q.name : ""}</small></span>${icBtn("acEdit", "ed", "Schimbă tura", blAt(q.x, q.w))}${icBtn("woDel", "del", "Scoate tura", blAt(q.x, q.w))}</li>`,
          )
          .join("")}</ul>`
      : ""
  }${cx.length ? `<ul class="cxs" data-k="cx">${cx.map((c) => ttClash(c, today)).join("")}</ul>` : ""}<div data-k="put"><h3>${l.length ? "Încă o tură" : "Pune o tură"}</h3><div class="wopt">${put
    .map((t) => {
      const no = woHits(
        t,
        d,
        day.filter((x) => x.x).map((x) => x.x),
      );
      return `<button type="button" data-k="p${t.id}" data-do="woPut" data-s="${t.s}" data-e="${t.e}"><b>${ttTime(t)}</b> <small>${nr(woPaid(t.e - t.s), 2)} h plătite</small>${no.length ? ` <small class="${woBad(no)}">${woOver(no)}</small>` : ""}</button>`;
    })
    .join(
      "",
    )}${btn("acNew", "Altă oră", `data-d="${woK}" data-v="work"`)}</div></div><div data-k="rest"><h3>Restul zilei</h3>${
    day.length
      ? `<ul class="wors">${day.map((x) => `<li><span class="d">${hs(x.s)}–${hs(x.e)}</span><span>${x.name} <span class="mut">${what(x)}</span></span></li>`).join("")}</ul>`
      : `<p class="mut">Nimic altceva în program.</p>`
  }</div></div>`;
}
Object.assign(DO, {
  woPrev: () => woStep(-1),
  woNext: () => woStep(1),
  woNow: () => woGo(azIso(new Date()).slice(0, 7)),
  woPick: (el) => {
    woPick = woPick == +el.dataset.v ? 0 : +el.dataset.v;
    render();
  },
  woDrop: () => {
    woPick = 0;
    render();
  },
  woDay: (el) => {
    const k = el.dataset.v,
      t = woHeld();
    woF = k;
    if (!t) return DO.woSee(el);
    const old = woList(k, k).find((q) => q.s == t.s && q.e == t.e);
    act((old ? "Tură scoasă: " : "Tură pusă: ") + kMid(k) + ", " + ttTime(t), () =>
      old ? woDel(old) : woAdd(k, t.s, t.e),
    );
  },
  woSee: (el) => {
    woK = el.dataset.v;
    sheet(woDayDraw);
  },
  woPut: (el) => {
    act("Tură pusă: " + kMid(woK), () => woAdd(woK, +el.dataset.s, +el.dataset.e));
    ttFocus();
  },
  woDel: (el) => {
    const x = elX(el),
      q = x && woList(woK, woK).find((y) => y.x.key == x.key && y.x.od == x.od);
    if (q) act("Tură scoasă: " + kMid(q.d) + ", " + ttTime(q), () => woDel(q));
    ttFocus();
  },
  woPaste: () => {
    Object.assign(WP, { text: "", rows: null, bad: [], late: [], err: "", from: null, gone: [], busy: false });
    sheet(wpDraw);
  },
  wpBack: () => {
    WP.rows = null;
    sheetDraw();
  },
  woCopy: async () => {
    const [a, z] = woEnds(woM),
      l = woList(a, z),
      text = `Ture, ${mlabel(woM)}\n${l.map((q) => kMid(q.d) + "  " + ttTime(q)).join("\n")}\nTotal: ${plural(l.length, "tură", "ture")}, ${woPay(woSum(l))}`;
    try {
      await navigator.clipboard.writeText(text);
      toast("Lista e copiată. O poți lipi într-un mesaj.");
    } catch (e) {
      sheet(() => `${shHead("Lista turelor")}<textarea rows="14" readonly data-first>${esc(text)}</textarea>`);
    }
  },
});
DOC.woJump = (el) => woGo(el.value);
// Tastele din calendar: săgeți pentru zile, Home și End pentru săptămână, Page Up și Page Down pentru lună,
// Escape lasă jos tura din mână. Ascultătorul e pe pagină, deci le prinde înaintea săgeților din core/nav.js.
$("wo").addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key == "Escape" && woPick) return DO.woDrop();
  const el = e.target.closest(".wod");
  if (!el) return;
  const k = el.dataset.v,
    m = { PageUp: -1, PageDown: 1 }[e.key],
    n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -kDow(k), End: 6 - kDow(k) }[e.key];
  if (m == null && n == null) return;
  e.preventDefault();
  let to = n == null ? "" : azAdd(k, n);
  if (m) {
    const [a, z] = woEnds(mshift(k.slice(0, 7), m));
    to = z.slice(8) < k.slice(8) ? z : a.slice(0, 8) + k.slice(8);
  }
  if (to < MIN_DAY || to > MAX_DAY) return;
  const cell = () => $("wo").querySelector(`[data-k="w${to}"]`);
  woF = to;
  if (m || !cell()) woGo(to.slice(0, 7));
  else {
    el.tabIndex = -1;
    cell().tabIndex = 0;
  }
  cell().focus();
});
// ===== Lipirea turelor dintr-un text =====
// WP.from = elementul din Inbox de la care vine lista; atunci WP.gone = turele din program care nu mai sunt în ea.
const WP = { text: "", rows: null, bad: [], late: [], err: "", from: null, gone: [], busy: false };
// Lista venită prin Inbox se deschide direct la turele găsite.
function wpOpen(it) {
  Object.assign(WP, { text: it.txt, rows: null, bad: [], late: [], err: "", from: it, gone: [], busy: false });
  wpFind();
  sheet(wpDraw);
}
function wpDraw() {
  if (!WP.rows)
    return `${shHead("Lipește turele", "Câte una pe rând, cu data și orele.")}<form data-form="wp" class="stack"><label class="fl">Turele<textarea name="t" rows="8" data-in="wp" data-first spellcheck="false" placeholder="07.12 15:30-22:00&#10;marți 8 dec 13-22">${esc(WP.text)}</textarea></label><p class="err" role="alert">${WP.err}</p><div class="sha"><button type="submit" class="btn pri">Arată turele găsite</button></div></form>`;
  const add = WP.rows.filter((q) => q.on && !q.old),
    out = WP.gone.filter((q) => q.on),
    sum = woSum(add),
    all = woSum(WP.rows).paid,
    it = WP.from,
    same = it && it.total && Math.abs(all - it.total) < 0.01;
  return `${shHead(plural(WP.rows.length, "tură găsită", "ture găsite"), "Scoate bifa de la cele pe care nu le vrei.")}${it && it.note ? `<div class="note red"><p>${esc(it.note)}</p></div>` : ""}<form data-form="wpSave"><ul>${WP.rows
    .map(
      (q, i) =>
        `<li><label class="li wpr"><input type="checkbox" data-ch="wpRow" data-i="${i}"${q.on && !q.old ? " checked" : ""}${q.old ? " disabled" : ""}><span class="g"><b>${cap(kMid(q.d))}, ${ttTime(q)}</b>${q.old ? "<small>e deja în program</small>" : q.hit ? `<small class="bad">se suprapune cu ${q.hit}</small>` : ""}</span><span class="r mut">${nr(q.paid, 2)} h</span></label></li>`,
    )
    .join("")}</ul>${
    it && it.total
      ? `<div class="note${same ? "" : " red"}"><p>${same ? `Totalul se potrivește: ${nr(it.total, 2)} h plătite.` : `<b>Totalul nu se potrivește:</b> ${nr(it.total, 2)} h în poză, ${nr(all, 2)} h aici. Verifică orele.`}</p></div>`
      : ""
  }${
    WP.gone.length
      ? `<h3>Nu mai sunt în listă</h3><p class="st">Sunt în programul tău, dar nu și în lista primită. Bifează-le pe cele de scos.</p><ul>${WP.gone
          .map(
            (q, i) =>
              `<li><label class="li wpr"><input type="checkbox" data-ch="wpGone" data-i="${i}"${q.on ? " checked" : ""}><span class="g"><b>${cap(kMid(q.d))}, ${ttTime(q)}</b></span><span class="r mut">${nr(q.paid, 2)} h</span></label></li>`,
          )
          .join("")}</ul>`
      : ""
  }${WP.bad.length ? `<div class="note red"><p><b>Rânduri neînțelese:</b> ${WP.bad.map(esc).join("; ")}.</p></div>` : ""}${WP.late.length ? `<div class="note red"><p><b>După sfârșitul calendarului:</b> ${andList(WP.late)}.</p></div>` : ""}<p class="err" role="alert">${WP.err}</p><div class="sha">${
    it && !add.length && !out.length
      ? btn("inDone", "Nu schimba nimic", "", "pri")
      : `<button type="submit" class="btn pri"${add.length + out.length ? "" : " disabled"}>${add.length || !out.length ? `Pune ${plural(add.length, "tură", "ture")} în program` : ""}${out.length ? (add.length ? ", scoate " : "Scoate ") + (add.length ? out.length : plural(out.length, "tură", "ture")) : ""}</button>`
  }${btn("wpBack", "Înapoi la text")}</div>${add.length ? `<p class="st wpt">În total ${woPay(sum)}.</p>` : ""}</form>`;
}
DOI.wp = (el) => (WP.text = el.value);
DOC.wpRow = (el) => {
  WP.rows[+el.dataset.i].on = el.checked;
  sheetDraw();
};
function wpFind() {
  const r = woParse(WP.text, azIso(new Date())),
    // Același rând lipit de două ori e o singură tură; ce trece de sfârșitul calendarului nu se poate pune.
    rows = r.rows.filter(
      (q, i) => q.d <= MAX_DAY && r.rows.findIndex((y) => y.d == q.d && y.s == q.s && y.e == q.e) == i,
    ),
    late = r.rows.filter((q) => q.d > MAX_DAY).map((q) => kDay(q.d) + " " + q.d.slice(0, 4));
  WP.err = rows.length
    ? ""
    : late.length
      ? "Calendarul ține până pe " + kDay(MAX_DAY) + " " + MAX_DAY.slice(0, 4) + "."
      : "Nu am găsit nicio tură. Scrie data și orele, de exemplu 07.12 15:30-22:00.";
  WP.bad = r.bad;
  WP.late = late;
  WP.rows = rows.length
    ? rows.map((q) => {
        const i = dayIndex(q.d),
          hit = woHits(
            q,
            i % 7,
            ttVis(Math.floor(i / 7)).filter((y) => !y.xc && y.k != "Personal"),
          )[0];
        return Object.assign(q, {
          on: true,
          h: q.e - q.s,
          paid: woPaid(q.e - q.s),
          old: woList(q.d, q.d).some((y) => y.s == q.s && y.e == q.e),
          hit: hit ? ttWhat(hit) + " " + fcCode(hit) : "",
        });
      })
    : null;
  WP.gone = WP.from && WP.rows ? inGone(WP.rows).map((q) => ({ d: q.d, s: q.s, e: q.e, paid: q.paid, on: false })) : [];
}
DOF.wp = (f) => {
  WP.text = f.elements.t.value;
  wpFind();
  sheetDraw();
};
DOC.wpGone = (el) => {
  WP.gone[+el.dataset.i].on = el.checked;
  sheetDraw();
};
DOF.wpSave = async () => {
  const l = WP.rows.filter((q) => q.on && !q.old),
    out = WP.gone.filter((q) => q.on),
    from = WP.from;
  if (WP.busy || !(l.length + out.length)) return;
  if (from) {
    WP.busy = true;
    WP.err = await inClaim(from);
    if (WP.from === from) WP.busy = false;
    if (WP.err) return sheetDraw();
  }
  inNext(from);
  woM = (l[0] || out[0]).d.slice(0, 7);
  act(
    [
      l.length && plural(l.length, "tură pusă", "ture puse"),
      out.length && plural(out.length, "tură scoasă", "ture scoase"),
    ]
      .filter(Boolean)
      .join(", ") + (out.length ? "" : " în program"),
    () => {
      l.forEach((q) => woAdd(q.d, q.s, q.e));
      // Căutate din nou: programul se poate schimba prin sincronizare cât e panoul deschis.
      out.forEach((q) => {
        const t = woList(q.d, q.d).find((y) => y.s == q.s && y.e == q.e);
        if (t) woDel(t);
      });
    },
  );
};
