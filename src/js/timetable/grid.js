// Grila din Orar (ziua și săptămâna): ce se vede, cum se așază blocurile, blocul, coloana unei zile, termenele, banda zilelor.
// Facultatea e neutră: cursul stins, seminarul mai aprins, laboratorul cel mai aprins; culoarea materiei stă pe margine.
// Restul are culoarea categoriei. Anulat, mutat, examen, absent și suprapus se văd și din formă sau text, nu doar din culoare.
// Ce se vede într-o săptămână: fără orele celeilalte semigrupe; în zilele libere rămân examenele, mutările și ale tale.
const ttVis = (w) =>
    items(w).filter(
      (x) =>
        !x.g &&
        (x.k == "Personal" || !off(w, x.d) || cxExam(x) || x.mv) &&
        (S.showC || x.k != "Curs" || cxExam(x) || x.mv),
    ),
  // Ore de la facultate și examene; restul (ture, sală, studiu, personal) e viața ta.
  isPrint = (x) => x.k != "Personal" || !!x.xm,
  hlOf = (x) =>
    isGym(x)
      ? "hl hl-gym"
      : x.hue != null
        ? "hl hl-hue"
        : "hl " + (isWorkShift(x) ? "hl-work" : exIsStudy(x) ? "hl-study" : "hl-own"),
  hlVar = (x) => (x.hue != null ? "--h:" + x.hue + ";" : ""),
  // Categoria, cu numele folosite de grafice (VZ_K).
  ttKind = (x) =>
    cxExam(x)
      ? "exam"
      : x.k != "Personal"
        ? "class"
        : isGym(x)
          ? "gym"
          : isWorkShift(x)
            ? "work"
            : exIsStudy(x)
              ? "study"
              : "own",
  // „curs”, „laborator”, „tură”, „examen”.
  ttWhat = (x) =>
    ({ exam: "examen", class: x.k.toLowerCase(), gym: "sală", work: "tură", study: "studiu", own: "activitate" })[
      ttKind(x)
    ],
  ttIso = () => dkey(wk, dy);

// Cum arată grila pe dispozitivul ăsta: orele văzute mereu (a–b) și sfârșitul de săptămână liber (we): 0 mai îngust,
// 1 ca celelalte zile, 2 ascuns.
const TTO = (() => {
  const o = { a: 8, b: 20, we: 0 };
  try {
    const d = JSON.parse(localStorage.getItem("orar-grila")) || {};
    Object.assign(o, { a: num(d.a, 6, 10, o.a), b: num(d.b, 18, 24, o.b), we: num(d.we, 0, 2, o.we) });
  } catch (e) {}
  return o;
})();
// Zi fără nimic, nici termen.
const ttIdle = (w, d, vis) => !vis.some((x) => x.d == d) && !tdOpen().some((q) => q.d == dkey(w, d)),
  ttDays = (w, vis) => [0, 1, 2, 3, 4, 5, 6].filter((d) => TTO.we != 2 || d < 5 || !ttIdle(w, d, vis));
// Orele de sus și de jos ale grilei: aceleași toată săptămâna, ca să nu sară când schimbi ziua. Contează și ce e anulat,
// că tot se desenează.
const ttHours = (vis) => [
  Math.max(0, Math.min(TTO.a, ...vis.map((x) => Math.floor(x.s)))),
  Math.min(24, Math.max(TTO.b, ...vis.map((x) => Math.ceil(x.e)))),
];
// Ora din dreptul unui punct dintr-o coloană, la jumătatea de oră de dinainte.
function ttSlotAt(el, y) {
  const r = el.getBoundingClientRect(),
    a = +el.dataset.s,
    b = +el.dataset.e;
  return Math.max(a, Math.min(b - 0.5, a + Math.floor(((y - r.top) / r.height) * (b - a) * 2) / 2));
}

// ===== Așezarea =====
const ttMeet = (x, y) => x !== y && x.s < y.e && y.s < x.e;
// Coloanele blocurilor care se suprapun: x → { i: coloana, n: din câte, k: pe câte se întinde, g: grupul lui }.
function ttLanes(list) {
  const r = new Map();
  let g = [],
    end = -1;
  const flush = () => {
    const n = 1 + Math.max(0, ...g.map((x) => r.get(x).i));
    g.forEach((x) => {
      const o = r.get(x),
        right = g.map((y) => (ttMeet(x, y) && r.get(y).i > o.i ? r.get(y).i : n));
      Object.assign(o, { n, k: Math.min(...right) - o.i, g });
    });
    g = [];
  };
  [...list]
    .sort((p, q) => p.s - q.s || q.e - p.e)
    .forEach((x) => {
      if (x.s >= end) flush();
      const used = g.filter((y) => y.e > x.s).map((y) => r.get(y).i);
      let i = 0;
      while (used.includes(i)) i++;
      r.set(x, { i });
      end = g.length ? Math.max(end, x.e) : x.e;
      g.push(x);
    });
  flush();
  return r;
}
// Un bloc lung (de obicei tura) cu altele mai scurte peste el stă în spate, pe toată lățimea, iar ele stau în față, puțin mai
// înguste: se vede și cât ține tura, și ce ai în timpul ei. Celelalte suprapuneri stau unele lângă altele.
// → x → { l, w: locul pe lățime (0…1), back: stă în spate, ov: stă peste unul din spate, a, b: bucata în care încape textul,
//         hit: se suprapune cu ceva obligatoriu, bad: poartă semnul suprapunerii }.
function ttPlace(list) {
  const live = list.filter((x) => !x.xc),
    len = (x) => x.e - x.s,
    back = new Set(
      live.filter((x) => !cxExam(x) && len(x) >= 3 && list.some((y) => ttMeet(x, y) && len(y) <= len(x) * 0.6)),
    ),
    // Prima bucată de cel puțin o oră pe care n-o acoperă nimic; dacă nu e, cea mai lungă.
    room = (x) => {
      const r = [];
      let at = x.s;
      list
        .filter((y) => !back.has(y) && ttMeet(x, y))
        .sort((p, q) => p.s - q.s)
        .forEach((y) => {
          if (y.s > at) r.push([at, y.s]);
          at = Math.max(at, y.e);
        });
      if (at < x.e) r.push([at, x.e]);
      return r.find(([a, b]) => b - a >= 1) || r.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0] || [x.s, x.s];
    },
    tight = (x) => room(x)[1] - room(x)[0] < 0.75;
  // Acoperit aproape de tot, un bloc n-ar mai avea unde să-și arate numele, deci stă lângă celelalte.
  for (let x = [...back].find(tight); x; x = [...back].find(tight)) back.delete(x);
  const B = ttLanes([...back]),
    F = ttLanes(list.filter((x) => !back.has(x))),
    r = new Map();
  list.forEach((x) => {
    const bk = back.has(x),
      q = (bk ? B : F).get(x),
      [a, b] = bk ? room(x) : [x.s, x.e],
      cx = x.xc ? [] : live.filter((y) => clash(x, y));
    r.set(x, {
      l: vzR(q.i / q.n),
      w: vzR(q.k / q.n),
      back: bk,
      ov: !bk && q.g.some((y) => [...back].some((z) => ttMeet(y, z))),
      a,
      b,
      hit: cx.length > 0,
      bad: cx.some((y) => !bk || back.has(y)),
    });
  });
  return r;
}

// ===== Blocul =====
// Cuvintele lungi primesc locuri de despărțire în silabe („Vo-lun-ta-riat”), ca într-un bloc îngust să nu se rupă oriunde.
const ttShy = (s) =>
  s.replace(/\p{L}{8,}/gu, (w) =>
    w
      .replace(/(\p{L}[aeiouăâî])(?=([^aeiouăâî]|[bcdfghptv][lr])[aeiouăâî])/giu, "$1\u00AD")
      .replace(/([aeiouăâî][^aeiouăâî\u00AD])(?=[^aeiouăâî\u00AD][aeiouăâî])/giu, "$1\u00AD"),
  );
// Explicația de la cursor, doar unde există cursor: pe telefon apăsarea deschide direct fișa.
const ttHover = matchMedia("(hover: hover) and (pointer: fine)");
// Numele unui examen scris de tine, fără cuvântul „examen” din față; codul materiei, dacă se recunoaște din nume.
const ttExName = (x) => esc(ttUnesc(x.nm).replace(/^examen\s*(la\s+)?(?=.)/i, ""));
function ttExCode(x) {
  const c = qkSubject(ttUnesc(ttExName(x)), semOf(Math.floor(Math.max(0, dayIndex(x.od)) / 7)));
  return c && C[c] ? c : "";
}
const ttExShort = (x) => ttExCode(x) || esc(ttCut(cap(ttUnesc(ttExName(x))), 12));
// Starea unei întâlniri, ca text: anulat, mutat (locul de unde a plecat), mutat aici, absent, recuperat.
function ttState(x) {
  if (x.xc) return x.mvto ? "mutat" : "anulat";
  const ab = isPrint(x) ? fcAt(x.od + "|" + x.key) : null;
  return x.mv ? "mutat aici" : ab ? (ab.st == 1 ? "absent" : "recuperat") : "";
}
// Pictograma stării, pentru blocurile în care cuvântul nu încape.
const TT_ST = { anulat: "x", mutat: "muta", "mutat aici": "muta", absent: "x", recuperat: "ok" };
// Rândurile unui bloc din săptămână, în ordinea importanței: cele care nu mai încap pe înălțime dispar întregi.
function ttLines(x, st) {
  const pr = isPrint(x),
    ex = cxExam(x),
    code = x.xm ? ttExCode(x) : pr ? fcCode(x) : "",
    line = (c, t) => (t ? `<span class="${c}">${t}</span>` : ""),
    two = (long, short) => `<span class="lng">${long}</span><span class="shr">${short}</span>`,
    state = st ? line("bs" + (st == "absent" ? " bad" : ""), two(st, ic(TT_ST[st]))) : "",
    what = ex
      ? line("bk red", "examen")
      : pr
        ? line("bk", two(ttWhat(x), ttWhat(x).length > 5 ? ttWhat(x).slice(0, 3) + "." : ttWhat(x)))
        : "",
    when = line("bh", ttTime(x));
  return (
    (code ? `<b class="cd">${code}</b>` : `<b>${ttShy(x.xm ? cap(ttExName(x)) : nm(x))}</b>`) +
    state +
    what +
    (!pr || ex || x.mv ? when : "") +
    line("br", x.r) +
    line("bw", x.t)
  );
}
// Blocul din vederea de zi: numele întreg, clădirea, durata, câte absențe mai ai, notița.
function ttMore(x, st, stand, note) {
  const pr = isPrint(x),
    b = pr && x.r ? fcBld(ttUnesc(x.r)) : null,
    len = x.e - x.s,
    paid = isWorkShift(x) && !isGym(x) && !pr ? woPaid(len) : len,
    q = !x.xc && pr && stand.find((y) => y.id == fcSid(x) + "|" + x.k && y.allow != null),
    line = (c, t) => (t ? `<span class="${c}">${t}</span>` : "");
  return `<span class="bm"><b>${nm(x)}</b>${line(
    "bk",
    `${pr ? `<span${cxExam(x) ? ' class="red"' : ""}>${cap(ttWhat(x))}</span>, ` : ""}${ttTime(x)}${pr ? "" : ", " + azDur(len * 60)}${paid != len ? ", din care " + nr(paid, 2) + " h plătite" : ""}`,
  )}${line("br", x.r ? x.r + (b ? `<i>, ${b.name}${b.addr ? ", " + b.addr : ""}</i>` : "") : "")}${line("bw", x.t)}</span>${
    st || q || note
      ? `<span class="bx">${line("bs" + (st == "absent" ? " bad" : ""), cap(st))}${q ? line(q.left < 0 ? "bad" : "bw", cap(fcLeft(q))) : ""}${note ? `<span class="bn">${ic("nota")}<span>${note}</span></span>` : ""}</span>`
      : ""
  }`;
}
// p = locul din ttPlace; stand = situația absențelor (doar în vederea de zi).
function ttBlock(x, w, p, RS, big, stand) {
  const key = x.od + "|" + x.key,
    ex = cxExam(x),
    pr = isPrint(x),
    st = ttState(x),
    note = ((S.fac && S.fac.note) || {})[key],
    hue = isGym(x) ? null : pr && !x.xm ? S.col[x.c] : x.hue,
    d = x.e - x.s,
    label = [
      nm(x),
      ttWhat(x),
      D[x.d].toLowerCase() + " " + ttTime(x),
      x.r,
      st,
      p.hit && "se suprapune",
      note && "are notiță",
    ]
      .filter(Boolean)
      .join(", "),
    cls = [
      "bl",
      pr ? "fac k-" + (x.xm ? "Ex" : x.k) + (hue != null ? " hl-hue" : "") : hlOf(x),
      ex && "exm",
      x.xc && "xc",
      x.mv && "mv",
      p.back ? "back" : p.ov && "ov",
    ],
    pos = `--t:${vzR(x.s - RS)};--d:${vzR(d)};--l:${p.l};--w:${p.w}${p.back ? `;--a:${vzR((p.a - x.s) / d)};--b:${vzR((p.b - p.a) / d)}` : ""}`;
  return `<button type="button" class="${cls.filter(Boolean).join(" ")}" data-do="ttOpen" data-key="${key}" data-w="${w}" data-k="${key + (x.mv ? "m" : "") + x.d}" aria-label="${label}"${ttHover.matches && !big ? ` data-tip="${label}"` : ""} style="${hue != null ? "--h:" + hue + ";" : ""}${pos}"><span class="bi"><span class="bt">${
    big ? ttMore(x, st, stand, note) : ttLines(x, st)
  }</span>${p.bad ? '<i class="bc">!</i>' : ""}${note && !big ? `<i class="bnt">${ic("nota")}</i>` : ""}</span></button>`;
}

// ===== Coloana unei zile =====
// Pauzele de cel puțin o jumătate de oră dintre activitățile zilei, cu clădirea în care mergi după ele.
function ttGaps(list, RS) {
  const a = list.filter((x) => !x.xc).sort((p, q) => p.s - q.s),
    bld = (x) => (isPrint(x) && x.r ? fcBld(ttUnesc(x.r)) : null);
  let h = "",
    end = null,
    last = null;
  a.forEach((x) => {
    const b = bld(x);
    if (end != null && x.s - end >= 0.5)
      h += `<p class="gap" style="--t:${vzR(end - RS)};--d:${vzR(x.s - end)}"><span>Pauză, ${azDur((x.s - end) * 60)}${last && b && b.name != last.name ? `<i>. Schimbi clădirea: ${b.name}</i>` : ""}</span></p>`;
    end = Math.max(end ?? 0, x.e);
    if (b) last = b;
  });
  return h;
}
// Zi liberă: sărbătoare sau vacanță. În sesiune și în restanțe nu sunt ore, dar zilele nu sunt libere.
const ttFree = (w, d) => !!HOL[dkey(w, d)] || (!!off(w, d) && /^(did|vac)$/.test(wtype(w)));
// big = vederea de o zi.
function ttCol(w, d, vis, RS, RE, big, stand) {
  const list = vis.filter((x) => x.d == d).sort((p, q) => p.s - q.s || q.e - p.e),
    P = ttPlace(list),
    i = tIdx(),
    td = w * 7 + d == i,
    now = Math.floor(i / 7) == w && (td || !big) ? nowH() : -1;
  return `<div class="dc${ttFree(w, d) ? " free" : ""}${td ? " td" : ""}" data-do="ttSlot" data-k="dc${d}" data-d="${d}" data-s="${RS}" data-e="${RE}">${
    big ? ttGaps(list, RS) : ""
  }${list.map((x) => ttBlock(x, w, P.get(x), RS, big, stand)).join("")}${
    now >= RS && now <= RE ? `<i class="now${td ? "" : " far"}" style="--t:${vzR(now - RS)}"></i>` : ""
  }</div>`;
}
// Ce ține de toată ziua, pe rândul de sub antet: [[numele zilei libere sau "", temele de predat, ziua], …]. Fără nimic, rândul lipsește.
function ttDue(l) {
  if (!l.some(([h, a]) => h || a.length)) return '<div class="gap0" data-k="gap0"></div>';
  return `<div class="gc" data-k="gc">${l.some(([, a]) => a.length) ? ic("ok") : ""}</div>${l
    .map(
      ([free, a, d]) =>
        `<div class="due" data-k="due${d}">${free ? `<p class="mt hd"${ttHover.matches ? ` data-tip="${free}"` : ""}><i>${free}</i></p>` : ""}${a
          .map((q) => {
            const t = esc(q.n),
              h = q.h != null ? hm(q.h) : "";
            return `<button type="button" class="mt hl hl-task" data-do="tkOpen" data-v="${q.id}" data-k="td${q.id}"${ttHover.matches ? ` data-tip="${t}${h ? ", până la " + h : ""}"` : ""} aria-label="Termen: ${t}${h ? ", " + h : ""}"><i><span class="lng">${t}</span><span class="shr">${q.c && C[q.c] ? q.c : t}</span></i>${h ? `<small class="lng">${h}</small>` : ""}</button>`;
          })
          .join("")}</div>`,
    )
    .join("")}`;
}
function ttGrid(w, vis, days, big) {
  const [RS, RE] = ttHours(vis),
    due = days.map((d) => [
      HOL[dkey(w, d)] || (wtype(w) == "did" ? cap(off(w, d)) : ""),
      tdOpen().filter((q) => q.d == dkey(w, d)),
      d,
    ]),
    now = nowH(),
    today = tIdx(),
    on = days.includes(today - w * 7) && now >= RS && now <= RE,
    stand = big && vis.some((x) => x.d == days[0] && x.k != "Personal") ? fcStand(semOf(w)) : [],
    // Un sfârșit de săptămână liber ocupă jumătate din lățimea unei zile obișnuite.
    half = (d) => d > 4 && !TTO.we && !big && ttIdle(w, d, vis);
  return `<div class="grid${big ? " one" : ""}" data-k="g${w}${big ? "d" + days[0] : ""}" style="--n:${RE - RS};--dl:${Math.max(...due.map(([h, a]) => a.length + !!h))};--cols:${days
    .map((d) => (half(d) ? "minmax(0,.5fr)" : "minmax(0,1fr)"))
    .join(" ")}">${
    big
      ? ""
      : `<div class="gc cor"></div>${days
          .map((d) => {
            const k = dkey(w, d);
            return `<button type="button" class="gh${w * 7 + d == today ? " td" : ""}" data-do="ttDay" data-v="${d}" aria-label="Vezi ziua: ${D[d].toLowerCase()} ${kDay(k)}"><span class="lng">${half(d) ? DS[d] : D[d]}</span><span class="shr">${DS[d]}</span><b>${+k.slice(8)}</b></button>`;
          })
          .join("")}`
  }${ttDue(due)}<div class="hrs" data-k="hrs" aria-hidden="true">${[...Array(RE - RS + 1)]
    .map((_, i) => `<span style="--t:${i}"${on && Math.abs(RS + i - now) < 0.34 ? " hidden" : ""}>${RS + i}</span>`)
    .join(
      "",
    )}${on ? `<b class="nw" style="--t:${vzR(now - RS)}">${hm(now)}</b>` : ""}</div>${days.map((d) => ttCol(w, d, vis, RS, RE, big, stand)).join("")}</div>`;
}
// Banda cu cele șapte zile (vederea de zi): sub dată, câte un semn pentru fiecare fel de lucru din ziua aceea.
const TT_SG = {
  exam: "examen",
  class: "facultate",
  work: "tură",
  study: "studiu",
  gym: "sală",
  own: "activități",
  task: "termen",
};
function ttStrip(w, vis) {
  return `<div class="strip" role="group" aria-label="Zilele săptămânii">${DS.map((n, d) => {
    const k = dkey(w, d),
      has = new Set(vis.filter((x) => x.d == d && !x.xc).map(ttKind));
    if (tdOpen().some((q) => q.d == k)) has.add("task");
    const l = Object.keys(TT_SG).filter((q) => has.has(q));
    return `<button type="button" data-do="ttPick" data-v="${d}" aria-pressed="${d == dy}"${w * 7 + d == tIdx() ? ' class="td"' : ""} aria-label="${D[d]} ${kDay(k)}: ${l.map((q) => TT_SG[q]).join(", ") || "liber"}"><span>${n}</span><b>${+k.slice(8)}</b><i class="sg">${l.map((q) => `<i class="${q == "exam" ? "x" : ""}" style="${vzT(q)}"></i>`).join("")}</i></button>`;
  }).join("")}</div>`;
}
