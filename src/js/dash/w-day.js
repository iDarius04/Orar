// Widgeturile de program (acum, programul zilei, mâine, săptămâna, luna, echilibrul, ceasul, ziua pe scurt) și uneltele
// (rândul „scrie orice”, notița, numărătoarea, scurtăturile). Calculele sunt în today/model.js, rândurile unei zile în
// today/render.js, aspectul în styles/w-day.css.
// Doar pe ecran, nesalvate: txt = rândul scris, sh = câmpul lui e îngust, mo = cu câte luni ai mers înainte sau înapoi
// în calendar.
const WA = { txt: "", mo: 0, sh: false };
// Ora ca cifră mare, cu minutele stinse: „9:30”.
const waHour = (h, unit = "") => {
    const [a, b] = hm(h).split(":");
    return `<span class="vn">${a}<i>:${b}</i>${unit ? `<u>${unit}</u>` : ""}</span>`;
  },
  // Cât mai e, ca cifră mare: „25 min”, „1:30 h”, „9 h”.
  waLeft = (min) => {
    const m = Math.max(0, Math.round(min));
    return m < 60 ? vzNum(m, "min") : m % 60 ? waHour(m / 60, "h") : vzNum(m / 60, "h");
  },
  // „11 zile”, „42 de zile”, cu numărul mare.
  waDays = (n) => vzNum(n, plural(n, "zi", "zile").slice(String(n).length + 1)),
  waWeek = (z, w) => wgMemo(z, "week" + w, () => azWeek(w)),
  waSpan = (l) => `${hm(l[0].s)}–${hm(Math.max(...l.map((x) => x.e)))}`,
  waLoad = (l) => balLoad(l.map((x) => [x.s, x.e])),
  waWk = (k) => Math.floor(dayIndex(k) / 7);
// Ce dispare când widgetul se îngustează: .wa-w sub 300 px, .wa-o sub 200 px. Numele unei materii devine codul ei:
// „TAP seminar” spune mai mult decât „Tehnici avansate de p…”.
const waName = (x) => `<span class="wa-f">${x.name}</span><span class="wa-c">${fcCode(x.x)}</span>`;
// Un rând scurt: ora, numele, felul și sala. at = atributele care îl fac buton.
function waLine(x, at = "", t = hm(x.s)) {
  const cls = x.kind == "class",
    tag = at ? "button" : "span",
    more = x.exam
      ? "<small>examen</small>"
      : cls
        ? `<small>${azKind(x)}${x.room ? `<span class="wa-o">, ${x.room}</span>` : ""}</small>`
        : `<small class="wa-o">până la ${hm(x.e)}</small>`;
  return `<${tag} class="wa-l ${azTone(x)}" style="${azHue(x)}"${at ? ` type="button" ${at}` : ""}><span class="d">${t}</span><span class="g"><b>${cls ? waName(x) : x.name}</b> ${more}</span></${tag}>`;
}

// ===== Acum =====
// Ce e în curs sau ce urmează: { n: titlul, s, p: 0…1 cât a trecut, v: cifra, l: textul de sub ea, a: descrierea,
// x: ora, k: ziua ei, rest: ce vine după, [[ora sau „acum”, elementul], …], nd: ziua următoare, dacă mai e loc }.
function waNow(z) {
  const { cur, nx } = azNow(z),
    x = cur[0] || nx[0],
    ends = z.tl.filter((y) => y.past).map((y) => y.e),
    q = azNextDay(z);
  if (x) {
    const from = x.now ? x.s : Math.max(0, x.s - 4, ...ends),
      to = x.now ? x.e : x.s,
      left = (to - z.h) * 60,
      rest = cur.slice(1).concat(x.now ? nx : nx.slice(1));
    return {
      n: x.now ? "Acum" : "Urmează",
      s: rest.length ? "termini la " + hm(Math.max(x.e, ...rest.map((y) => y.e))) : "",
      p: (z.h - from) / (to - from),
      v: waLeft(left),
      l: "până la " + hm(to),
      a: (x.now ? "Mai ai " : "Începe peste ") + azDur(left),
      x,
      k: z.k,
      rest,
      nd: q,
    };
  }
  if (!q) return null;
  const y = q.l[0],
    far = q.n > 1,
    end = Math.max(0, ...ends),
    hours = Math.round(24 - z.h + y.s);
  return {
    n: z.tl.length ? "Gata pe azi" : "Azi e liber",
    s: z.tl.length ? "" : cap(z.free),
    p: far ? 1 - q.n / 14 : (z.h - end) / (24 - end + y.s),
    v: far ? waDays(q.n) : waHour(y.s),
    l: far ? "până " + kMid(q.k) : `mâine<span class="wa-o">, peste ${plural(hours, "oră", "ore")}</span>`,
    a: far ? "Mai sunt " + plural(q.n, "zi", "zile") : "Mâine începi la " + hm(y.s),
    x: y,
    k: q.k,
    rest: q.l.slice(1),
  };
}
WGD.acum = (z, o, b) => {
  const f = waNow(z);
  if (!f) return wgEmpty("Nimic în program în următoarele două săptămâni.", btn("acNew", "Adaugă în orar"));
  const x = f.x,
    w = waWk(f.k),
    at = x.x && x.x.key ? blAt(x.x, w) : "",
    place = azPlace(x),
    st = x.stand,
    skip = !st
      ? ""
      : x.mark
        ? `<span>${azMark(x, z.h)}, ${fcLeft(st)}</span>${azBackBtn(x, z.h, at)}`
        : `<span>${cap(fcLeft(st))}</span>${x.now ? btn("azSkip", "Am lipsit", at) : ""}`,
    row = (y, i, l, head) => `<li>${head && !i ? `<p>${head}</p>` : ""}${waLine(y, "", y.now ? "acum" : hm(y.s))}</li>`,
    // Pe telefon cardul crește cu conținutul, deci îl ținem scurt; pe ecran mare se văd câte rânduri încap.
    rest = f.rest.slice(0, b.ph ? 3 : 12).map((y, i, l) => row(y, i, l, "Apoi")),
    next =
      f.nd && !b.ph ? f.nd.l.map((y, i, l) => row(y, i, l, f.nd.n == 1 ? "Mâine" : cap(kLong(f.nd.k)))).join("") : "",
    // „Examen SD” și „Sală: Picioare” își spun deja felul în nume.
    kind = x.kind == "gym" || /^examen/i.test(x.name) ? "" : cap(azKind(x));
  return {
    n: f.n,
    s: b.h > 2 || b.ph ? f.s : "",
    tn: x.exam ? "exam" : x.now && x.kind != "class" ? x.kind : "",
    // Cadranul are nevoie de înălțime; într-un widget scund îi ia locul bara (alege CSS-ul, după mărimea reală).
    b: `<div class="wa-now"><div class="wa-g">${vzGauge(f.p, { v: f.v, l: f.l, a: f.a })}</div><div class="wa-m"><p>${f.v}<small>${f.l}</small></p>${vzMeter(f.p, { a: f.a, tk: true })}</div><div class="wa-t"><button type="button" class="wa-x" ${azOpen(x, w)}><b>${x.name}</b><small>${kind ? `${kind}<i>, ${ttTime(x)}</i>` : ttTime(x)}</small>${
      place ? `<small class="wa-p">${ic("loc")}<span>${place}${x.move ? ", schimbi clădirea" : ""}</span></small>` : ""
    }</button>${skip ? `<div class="wa-s">${skip}</div>` : ""}</div>${
      rest.length || next ? `<ol class="wa-n${rest.length ? " wa-td" : ""}">${rest.join("")}${next}</ol>` : ""
    }</div>`,
  };
};

// ===== Programul zilei =====
WGD.zi = (z, o, b) => {
  if (!z.tl.length) {
    // Zi liberă: ce poți face și, dacă e loc, prima zi în care ai program.
    const q = azNextDay(z),
      due = waDues(z);
    return {
      s: z.free ? cap(z.free) : "",
      b: `<div class="wa-free"><p>${z.free ? "Zi fără program." : "Azi n-ai nimic în program."}</p>${btn("acNew", ic("plus") + "Adaugă în orar", z.w >= 0 ? `data-d="${z.k}"` : "")}</div>${due}${q ? `<div class="wa-nx"><div class="wa-hd"><h3>${q.n == 1 ? "Mâine" : cap(kLong(q.k))}</h3>${waSee(q.k)}</div>${b.h > 3 || b.ph ? waDayList(q) : ""}</div>` : ""}`,
    };
  }
  const l = o.tr ? z.tl : z.tl.filter((x) => !x.past),
    cx = cxOpen(z.clash, z.k, z.h),
    done = z.tl.every((x) => x.past);
  return {
    s: `${waSpan(z.tl)}, ${nr(waLoad(z.tl))} h`,
    b: `${o.fas ? azStrip(z) : ""}${cx.length ? `<ul class="cxs">${cx.map((c) => ttClash(c, z.k)).join("")}</ul>` : ""}${l.length ? azAgenda(z, l) : ""}${done ? `<p class="mut">Ai terminat pe azi.</p>` : ""}${waDues(z)}`,
  };
};
// Un termen, ca rând scurt care deschide tema.
const waDue = (q) =>
    `<button type="button" class="wa-l hl hl-task" data-do="tkOpen" data-v="${q.id}"><span class="d">${q.h != null ? hm(q.h) : ""}</span><span class="g"><b>${esc(q.n)}</b> <small class="wa-o">termen</small></span></button>`,
  // Termenele de azi, sub program.
  waDues = (z) => {
    const l = z.todo.filter((q) => q.d == z.k);
    return l.length ? `<ul class="wa-due">${l.map((q) => `<li>${waDue(q)}</li>`).join("")}</ul>` : "";
  },
  waSee = (k) => btn("ttGo", "Vezi ziua", `data-v="${k}"`, "lk"),
  // Programul și termenele unei zile (din azNextDay), în ordinea orei.
  waDayList = (q) =>
    `<ul class="wa-ls">${q.l
      .map((x) => [x.s, waLine(x, azOpen(x, waWk(q.k)))])
      .concat(q.due.map((t) => [t.h == null ? 24 : t.h, waDue(t)]))
      .sort((a, b) => a[0] - b[0])
      .map((r) => `<li>${r[1]}</li>`)
      .join("")}</ul>`;

// ===== Ziua următoare =====
WGD.maine = (z) => {
  const q = azNextDay(z, true);
  if (!q) return wgEmpty("Nimic în program în următoarele două săptămâni.", btn("acNew", "Adaugă în orar"));
  return {
    n: q.n == 1 ? "Mâine" : cap(kLong(q.k)),
    s: q.n == 1 ? "" : "peste " + plural(q.n, "zi", "zile"),
    b: `<div class="wa-hd"><p>${
      q.l.length
        ? `${waHour(q.l[0].s)}<small class="wa-o">până la ${hm(Math.max(...q.l.map((x) => x.e)))}<span class="wa-w">, ${nr(waLoad(q.l))} h</span></small>`
        : `<small>${cap(plural(q.due.length, "termen", "termene"))}, fără program</small>`
    }</p>${waSee(q.k)}</div>${waDayList(q)}`,
  };
};

// ===== Săptămâna: o coloană pe zi, un rând de puncte pe oră =====
WGD.sapt = (z, o, b) => {
  // Și din afara calendarului: duminica dinaintea primei săptămâni, cea viitoare e prima.
  const w = Math.floor(azDiff(MIN_DAY, z.k) / 7) + +o.wk,
    n = +o.wk ? "Săptămâna viitoare" : "Săptămâna";
  if (w < 0 || w >= NW)
    return { n, b: wgEmpty("Orarul e gol în afara anului universitar.", btn("ttToday", "Vezi orarul")) };
  const W = waWeek(z, w),
    cats = Object.keys(AZ_CAT)
      .map((c) => [c, W.reduce((s, q) => s + ((q.p.find((p) => p[0] == c) || [])[1] || 0), 0)])
      .filter((c) => c[1]),
    tot = cats.reduce((s, c) => s + c[1], 0),
    a = dkey(w, 0),
    e = dkey(w, 6),
    s = `${a.slice(5, 7) == e.slice(5, 7) ? +a.slice(8) : kShort(a)}–${kShort(e)}`;
  if (!tot)
    return {
      n,
      s,
      b: wgEmpty(
        (off(w, 0) ? cap(off(w, 0)) + ", nimic" : "Nimic") + " în program.",
        btn("ttGo", "Deschide în orar", `data-v="${a}"`),
      ),
    };
  const list = W.map((q) => ({
      k: q.k,
      l: DS[q.d],
      on: q.k == z.k,
      tip:
        cap(kLong(q.k)) +
        ": " +
        (q.p.length ? q.p.map(([c, v]) => AZ_CAT[c].toLowerCase() + " " + nr(v) + " h").join(", ") : "liber"),
      p: q.p.map(([c, v]) => [c, Math.max(0.5, v)]),
    })),
    rows = Math.min(16, Math.max(10, ...list.map((c) => c.p.reduce((t, p) => t + Math.round(p[1]), 0))));
  return {
    n,
    s: `${s}, ${nr(tot)} h`,
    b: `<div class="wa-wk${cats.length > 3 ? " wa-lot" : ""}">${vzDots(list, {
      rows,
      a: "Ore pe zile",
      at: b.half ? null : (c) => `data-do="ttGo" data-v="${c.k}"`,
    })}${vzKey(cats.map(([c, v]) => [c, v, AZ_CAT[c], nr(v) + " h"]))}</div>`,
  };
};

// ===== Luna =====
const waMonth = () => mshift(azIso(new Date()).slice(0, 7), WA.mo),
  // Cât poți merge: lunile din calendar și luna de acum.
  waMonthOk = (mk) => {
    const now = azIso(new Date()).slice(0, 7);
    return mk == now || (mk >= MIN_DAY.slice(0, 7) && mk <= MAX_DAY.slice(0, 7));
  };
WGD.luna = (z, o, b) => {
  const mk = waMonth(),
    days = wgMemo(z, "month" + mk, () => azMonth(mk)),
    nav = (n, icon, label) =>
      icBtn("waMonth", icon, label, `data-n="${n}"${waMonthOk(mshift(mk, n)) ? "" : " disabled"}`),
    exam = (x) => (/^examen/i.test(x.name) ? "" : "examen ") + x.name,
    cell = (q) => {
      const say = [
          kLong(q.k),
          q.free,
          ...q.exam.map(exam),
          ...q.work.map((x) => "tură " + ttTime(x)),
          ...q.due.map((t) => "termen " + esc(t.n)),
        ].filter(Boolean),
        at = `class="wa-d${q.out ? " wd-o" : ""}${q.k == z.k ? " wd-t" : ""}${q.free ? " wd-f" : ""}${q.exam.length ? " wd-x" : ""}" data-k="${q.k}"`,
        body = `<b>${+q.k.slice(8)}</b><i>${q.work.length ? '<u class="wu-w"></u>' : ""}${q.due.length ? '<u class="wu-d"></u>' : ""}</i>`;
      return q.cal && !b.half
        ? `<button type="button" ${at} data-do="ttGo" data-v="${q.k}" aria-label="${vzA(say.join(", "))}"${say.length > 1 ? ` data-tip="${vzA(cap(say.slice(1).join(", ")))}"` : ""}>${body}</button>`
        : `<span ${at}>${body}</span>`;
    },
    // Lângă calendar, dacă e loc: examenele, termenele și sărbătorile lunii, de azi înainte.
    row = (q, c, h, name, go) =>
      `<li><button type="button" class="wa-l ${c}" ${go}><span class="d">${DS[kDow(q.k)].toLowerCase()} ${+q.k.slice(8)}</span><span class="g"><b>${name}</b>${h == null ? "" : ` <small>${hm(h)}</small>`}</span></button></li>`,
    list =
      b.w > 4 && !b.ph
        ? days
            .filter((q) => !q.out && (q.k >= z.k || WA.mo))
            .flatMap((q) => [
              ...(HOL[q.k] ? [row(q, "wa-k", null, HOL[q.k], `data-do="ttGo" data-v="${q.k}"`)] : []),
              ...q.exam.map((x) =>
                row(q, "wa-k exm", x.s, cap(x.name.replace(/^examen\s*(la\s+)?(?=.)/i, "")), azOpen(x, waWk(q.k))),
              ),
              ...q.due.map((t) => row(q, "hl hl-task", t.h, esc(t.n), `data-do="tkOpen" data-v="${t.id}"`)),
            ])
        : [];
  return {
    n: cap(mlabel(mk)),
    b: `<div class="wa-nav">${nav(-1, "st", "Luna dinainte")}${nav(1, "dr", "Luna următoare")}</div><div class="wa-mo"><div class="wa-cal"><div class="wa-dw" aria-hidden="true">${DS.map((d) => `<span>${d}</span>`).join("")}</div><div class="wa-ds">${days.map(cell).join("")}</div><ul class="vk wa-lg"><li><u class="wu-w"></u>tură</li><li><u class="wu-x"></u>examen</li><li><u class="wu-d"></u>termen</li><li><u class="wu-f"></u>liber</li></ul></div>${list.length ? `<ul class="wa-ls">${list.join("")}</ul>` : ""}</div>`,
  };
};
DO.waMonth = (el) => {
  WA.mo += +el.dataset.n;
  render();
};

// ===== Echilibrul: orele ocupate pe zile, față de limita ta, și ce merită văzut întâi =====
WGD.echil = (z, o, b) => {
  if (z.w < 0) return wgEmpty("Orarul e gol în afara anului universitar.", btn("ttToday", "Vezi orarul"));
  if (!balOn())
    return wgEmpty("Verificarea săptămânii e oprită.", btn("seOpen", "Pornește-o din Setări", 'data-v="bal"'));
  const W = waWeek(z, z.w),
    max = balTh().day,
    all = wgMemo(z, "bal", () => balObs(z.w)),
    warn = all.filter((q) => q.sev != "bine"),
    // Întâi cea despre azi, dacă există.
    top = warn.find((q) => q.d === z.d && q.sev == "atentie") || warn[0] || all[0],
    more = b.ph ? 2 : b.h > 4 || (b.w > 4 && b.h > 3) ? 3 : b.w > 4 && b.h > 2 ? 2 : 1,
    show = [top, ...warn.filter((q) => q !== top)].filter(Boolean).slice(0, more),
    left = warn.filter((q) => !show.includes(q)).length;
  return {
    s: `${nr(W.reduce((s, q) => s + q.load, 0))} h ocupate`,
    b: `<div class="wa-eq">${vzBars(
      W.map((q) => ({
        v: q.load,
        l: DS[q.d],
        on: q.k == z.k,
        t: q.load > max ? "warn" : "",
        tip: `${D[q.d]}: ${q.load ? nr(q.load) + " h" : "liber"}${q.load > max ? ", peste limită" : ""}`,
      })),
      // Loc deasupra liniei pentru numele ei.
      { goal: max, gl: `limita, ${nr(max)} h`, max: max * 1.25, h: 44, a: "Ore ocupate pe zile" },
    )}<div class="wa-ob">${
      show.length
        ? show
            .map(
              (q) =>
                `<p class="${q.sev}">${ic(q.sev == "bine" ? "ok" : "atn")}<span>${azE(q.msg)}${q.tip ? ` <small>${azE(q.tip)}</small>` : ""}</span></p>`,
            )
            .join("")
        : `<p class="bine">${ic("ok")}<span>Săptămână echilibrată, nimic de semnalat.</span></p>`
    }${left ? btn("ttToday", left == 1 ? "Încă o observație" : "Încă " + plural(left, "observație", "observații"), "", "lk") : ""}</div></div>`,
  };
};

// ===== Ceasul =====
// Pe cadran, programul următoarelor 12 ore stă pe margine, ca arcuri în culoarea categoriei.
function waDial(z) {
  const h = Math.floor(z.h),
    m = Math.round((z.h - h) * 60),
    turn = (deg) => `transform="rotate(${vzR(deg)} 50 50)"`,
    ring = (c, r, at) => `<circle class="${c}" cx="50" cy="50" r="${r}" ${at}/>`,
    hand = (c, deg, y) => `<path class="${c}" d="M50 54V${y}" ${turn(deg)}/>`;
  return `<svg class="wa-dial" viewBox="0 0 100 100" role="img" aria-label="Ora ${hm(z.h)}">${ring("wc-r", 48, "")}${z.tl
    .filter((x) => x.e > z.h && x.s < z.h + 12)
    .map((x) => {
      const from = Math.max(x.s, z.h),
        len = Math.min(x.e, z.h + 12) - from;
      return `<circle class="wc-a ${azTone(x)}" style="${azHue(x)}" cx="50" cy="50" r="48" pathLength="12" stroke-dasharray="${vzR(len)} 12" ${turn((from % 12) * 30 - 90)}/>`;
    })
    .join(
      "",
    )}${ring("wc-m", 42.5, 'pathLength="60"')}${ring("wc-h", 41, 'pathLength="12"')}${hand("wc-hh", (h % 12) * 30 + m / 2, 27)}${hand("wc-mh", m * 6, 14)}${ring("wc-c", 2.6, "")}</svg>`;
}
WGD.ceas = (z, o, b) => {
  const { cur, nx } = azNow(z),
    // Ce mai e azi, dacă e loc.
    rest = cur
      .concat(nx)
      .slice(0, b.ph ? 3 : 9)
      .map((x) => `<li>${waLine(x, "", x.now ? "acum" : hm(x.s))}</li>`)
      .join(""),
    list = rest && !b.half ? `<ol class="wa-n">${rest}</ol>` : "",
    wl = z.wl || "în afara anului universitar";
  return o.f == "a"
    ? {
        n: cap(kMid(z.k)),
        s: b.w > 2 ? cap(wl) : z.w >= 0 && TW[z.w] ? "Săpt. " + parName(par(z.w)) : "",
        b: `<div class="wa-ck wa-an">${waDial(z)}${list}</div>`,
      }
    : {
        b: `<div class="wa-ck"><div>${waHour(z.h)}<p>${cap(kLong(z.k))}</p><small>${cap(wl)}</small></div>${list}</div>`,
      };
};

// ===== Ziua pe scurt =====
WGD.salut = (z, o, b) => {
  // Mai înalt, sub propoziție stau cifrele zilei; fiecare deschide pagina ei.
  const ex = z.exams[0],
    soon = z.todo.filter((q) => q.d && q.d <= azAdd(z.k, 7)).length,
    left = ex && azDiff(z.k, ex.d),
    m = z.money,
    facts = [
      z.tl.length && [vzH(waLoad(z.tl)), "de program azi", 'data-do="nav" data-p="t"'],
      [vzNum(soon), "de predat în 7 zile", 'data-do="faOpen" data-v="teme"'],
      ex && [left ? waDays(left) : vzNum("azi"), "până la examen", 'data-do="faOpen" data-v="ex"'],
      m &&
        m.bud != null && [
          vzLei(m.today < 0 ? -m.today : Math.floor(m.today)),
          m.today < 0 ? "peste partea de azi" : "mai poți cheltui azi",
          'data-do="nav" data-p="m"',
        ],
    ].filter(Boolean);
  return {
    n: z.date,
    s: cap(z.free && z.free != z.wl ? z.free + ", " + z.wl : z.wl),
    b: `<p class="wa-say">${z.say}</p>${
      b.h > 2 || b.ph
        ? `<div class="wa-ft">${facts.map(([v, l, at]) => `<button type="button" ${at}>${v}<small>${l}</small></button>`).join("")}</div>`
        : ""
    }`,
  };
};

// ===== Scrie orice =====
// Ce s-a înțeles din rândul scris: { t: felul, k: culoarea, x: în cuvinte, why: ce lipsește sau ce e de văzut,
// go: ce scrie pe buton }, sau null. Fără why se salvează direct cu Enter; altfel se deschide panoul „Adaugă”, completat.
function waRead(text) {
  // Categoriile vin din MD(), care pornește Bani la prima folosire. Cât doar scrii, Bani rămâne nepornit.
  const none = !S.money,
    r = waGuess(text);
  if (none) delete S.money;
  return r;
}
function waGuess(text) {
  const today = azIso(new Date()),
    q = quickParse(text, today, nowH());
  if (!q) return null;
  const day = q.d ? (q.d >= azAdd(today, -1) && q.d <= azAdd(today, 1) ? azWhen(azDiff(today, q.d)) : kMid(q.d)) : "",
    timed = q.type == "own" || q.type == "work" || q.type == "exam",
    i = q.d ? dayIndex(q.d) : -1,
    hits = timed ? qkHits(q) : [],
    // Cu o oră, același text ar fi fost examen sau tură: deci ora lipsește.
    meant = q.type == "todo" ? (quickParse(text + " azi 10-12", today, 0) || q).type : q.type;
  let t = QK_TYPES[q.type],
    x = "",
    why = "";
  if (timed) {
    x = [q.type == "work" ? "" : esc(q.name), day, hm(q.s) + "–" + hm(q.e)].filter(Boolean).join(", ");
    if (i < 0 || i >= NW * 7) why = "e în afara anului universitar";
    else if (hits.length) why = "se suprapune cu " + ttThe(hits[0]);
    else if (q.type == "exam" && !q.c) why = "alege materia";
  } else if (q.type == "cash") {
    const c = MD().cats.find((y) => y.id == q.cat);
    x = [lei(q.amt), esc(q.name), day].filter(Boolean).join(", ");
    if (!q.amt) why = "scrie suma";
    else if (q.cat == qkCat("")) why = "alege categoria";
    else if (c) t += " la " + esc(c.name);
  } else {
    x = [esc(q.name), day ? "până " + day + (q.h != null ? ", " + hm(q.h) : "") : "fără termen"].join(", ");
    if (meant == "exam" || meant == "work") {
      t = QK_TYPES[meant];
      x = [esc(q.name), day].filter(Boolean).join(", ");
      why = q.d ? "scrie și ora" : "scrie ziua și ora";
    }
  }
  return {
    t,
    k: { cash: "ok", todo: "task" }[q.type] || q.type,
    x,
    why,
    go: !why ? "Adaugă" : /^(scrie|alege)/.test(why) ? "Completează" : "Verifică",
  };
}
// Conținutul widgetului; se redesenează singur la fiecare literă, fără restul paginii.
function waAsk() {
  const r = waRead(WA.txt);
  return `<form class="wa-ask" data-form="waAsk" style="${r ? vzT(r.k) : ""}"><span class="wa-orb" aria-hidden="true"></span><label class="sr" for="waq">Scrie ce adaugi</label><input id="waq" data-in="waAsk" maxlength="160" autocomplete="off" enterkeyhint="done" placeholder="Scrie ce adaugi${WA.sh ? "" : ", ca într-un mesaj"}" value="${esc(WA.txt)}">${
    r
      ? `<p class="wa-un" role="status"><b>${r.t}</b> <span>${r.x}</span>${r.why ? ` <small>${r.why}</small>` : ""}</p><button type="submit" class="btn pri" aria-label="${r.go}">${ic(r.why ? "ed" : "plus")}<span>${r.go}</span></button>`
      : `<div class="wa-un wa-ex">${[QK_EX[0], QK_EX[4], QK_EX[2]].map((t) => `<button type="button" class="chip" data-do="waEx" data-v="${t}">${t}</button>`).join("")}</div>`
  }</form>`;
}
WGD.scrie = (z, o, b) => {
  WA.sh = b.half || (b.w < 4 && !b.ph);
  return waAsk();
};
const waAskPaint = () => {
  const f = $("waq");
  if (f) paint(f.closest(".wgb"), waAsk());
};
DOI.waAsk = (el) => {
  WA.txt = el.value;
  waAskPaint();
};
DO.waEx = (el) => {
  WA.txt = el.dataset.v;
  waAskPaint();
  $("waq").focus();
};
DOF.waAsk = () => {
  const text = WA.txt,
    r = waRead(text);
  if (!r) return $("waq").focus();
  Object.assign(QK, { text, q: null, own: {}, err: "" });
  qkRead();
  // Rândul se golește doar dacă s-a adăugat ceva.
  const last = idLast;
  if (!r.why) {
    WA.txt = "";
    DOF.qk();
    if (idLast == last) WA.txt = text;
    return render();
  }
  sheet(qkDraw);
  $("sheet").addEventListener(
    "close",
    () => {
      if (idLast == last) return;
      WA.txt = "";
      render();
    },
    { once: true },
  );
};

// ===== Notița: se scrie direct în widget =====
WGD.nota = (z, o, b, w) =>
  `<textarea class="wa-note" data-ch="waNote" data-id="${w.id}" maxlength="1000" rows="${Math.max(3, o.txt.split("\n").length)}" aria-label="Textul notiței" placeholder="Scrie aici. Se salvează singur.">${esc(o.txt)}</textarea>`;
DOC.waNote = (el) => act("Notița e salvată", () => wgSet(+el.dataset.id, { x: { txt: el.value.trim() || null } }));

// ===== Numărătoarea =====
WGD.pana = (z, o, b, w) => {
  const n = o.nm ? esc(o.nm) : "Numărătoare";
  if (!o.dt) return { n, b: wgEmpty("Până la ce numeri?", btn("wgOpt", "Alege data", `data-id="${w.id}"`)) };
  const left = azDiff(z.k, o.dt),
    day = cap(kMid(o.dt)) + (o.dt.slice(0, 4) == z.k.slice(0, 4) ? "" : " " + o.dt.slice(0, 4)),
    v = left ? waDays(Math.abs(left)) : vzNum("azi"),
    all = o.de && o.de < o.dt && left >= 0 ? azDiff(o.de, o.dt) : 0,
    gone = Math.max(0, all - left),
    wks = Math.floor(left / 7),
    // Al doilea rând, dacă e loc: cât a trecut din drum sau câte săptămâni mai sunt.
    more = all
      ? `${cap(plural(gone, "zi", "zile"))} din ${all} au trecut`
      : wks > 1
        ? cap(plural(wks, "săptămână", "săptămâni")) + (left % 7 ? " și " + plural(left % 7, "zi", "zile") : "")
        : "";
  return {
    n,
    b: `<div class="wa-cd${all ? " wa-gg" : ""}">${
      all ? vzGauge(gone / all, { v, a: `Mai sunt ${plural(left, "zi", "zile")} din ${all}` }) : `<div>${v}</div>`
    }<p>${left < 0 ? "de la " + day[0].toLowerCase() + day.slice(1) : day}</p>${more ? `<small>${more}</small>` : ""}</div>`,
  };
};

// ===== Scurtăturile: [pictograma, atributele butonului] pentru fiecare variantă din WG.scurt =====
const WA_GO = {
  quick: ["plus", 'data-do="quick"'],
  cauta: ["cauta", 'data-do="search"'],
  tura: ["munca", 'data-do="acNew" data-v="work"'],
  chelt: ["bani", 'data-do="waCash"'],
  teme: ["ok", 'data-do="faOpen" data-v="teme"'],
  prez: ["fac", 'data-do="faOpen" data-v="prez"'],
  ex: ["atn", 'data-do="faOpen" data-v="ex"'],
  note: ["nota", 'data-do="faOpen" data-v="note"'],
  orar: ["orar", 'data-do="nav" data-p="t"'],
  munca: ["munca", 'data-do="nav" data-p="w"'],
  bani: ["bani", 'data-do="nav" data-p="m"'],
  sala: ["sala", 'data-do="nav" data-p="g"'],
  manc: ["manc", 'data-do="nav" data-p="n"'],
  jurnal: ["jur", 'data-do="nav" data-p="j"'],
  set: ["set", 'data-do="nav" data-p="s"'],
};
WGD.scurt = (z, o, b, w) => {
  const names = Object.fromEntries(WG.scurt.x[0].l),
    l = o.l.filter((k) => WA_GO[k]);
  return l.length
    ? `<div class="wa-go">${l
        .map((k) => `<button type="button" ${WA_GO[k][1]}>${ic(WA_GO[k][0])}<span>${names[k]}</span></button>`)
        .join("")}</div>`
    : wgEmpty("N-ai ales niciun buton.", btn("wgOpt", "Alege butoanele", `data-id="${w.id}"`));
};
// Cheltuială nouă: pagina Bani, cu cursorul în câmpul sumei.
DO.waCash = () => {
  setTab("m");
  if (moTab != "luna") DO.moTab({ dataset: { v: "luna" } });
  const f = $("mn").querySelector('input[name="a"]');
  if (f) f.focus();
};
