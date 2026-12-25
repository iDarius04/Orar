// Widgeturile „Sănătate și jurnal”: priorități, obiceiuri, sală, mâncare, somn, apă, stare, citit, rândul zilei, obiective.
// Contractul e în dash/board.js. Acțiunile sunt cele din Jurnal, Mâncare și Sală, cu ziua dată prin data-d; cele care
// acolo țin de ziua deschisă în pagina lor au aici varianta „wc…”. Desenarea nu creează nimic în stare: ND(), GD() și ZD()
// se cheamă doar după ce S.food, S.gym sau S.zi există. Textele din S.zi sunt salvate escapate, deci se pun direct.
const WC_T = ["t0", "t1", "t2"];
// ===== Bucăți comune =====
// Ultimele n zile, până la k inclusiv.
const wcDays = (k, n) => [...Array(n)].map((_, i) => azAdd(k, i - n + 1)),
  // Câte rânduri de conținut încap. Pe telefon, la toată lățimea, cardul crește cât are nevoie.
  wcRows = (b) => (b.ph && !b.half ? Math.max(3, b.h) : b.h),
  // Înălțimea conținutului în px, la spațierea cea mai strânsă: atât e sigur că încape.
  wcRoom = (b) => (b.ph ? (b.half ? 0 : 999) : 78 * b.h - 76),
  // Un text scris pe loc: se citește întreg, pe cel mult două rânduri, iar când apeși pe el devine câmp.
  wcText = (ch, at, v, name, ph, cls = "") =>
    `<label class="wct ${cls}"><span aria-hidden="true"${v ? "" : ' class="wct-e"'}>${v || ph}</span><input type="text" name="x" data-ch="${ch}" ${at} maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="${name}" placeholder="${ph}" value="${v}"></label>`,
  // Cifra mare care se poate scrie: arată ca vzNum, iar când apeși pe ea devine câmp. f = „sl”, „rd” sau „wt” (ca jrNum),
  // ph = întrebarea care stă în locul cifrei cât nu e notată.
  wcNum = (f, k, v, name, u, ph) =>
    `<label class="wcn"><span aria-hidden="true">${v || !ph ? vzNum(nr(v, 2), u) : ph}</span><input data-ch="jrNum" data-f="${f}" data-d="${k}" inputmode="${f == "sl" ? "decimal" : "numeric"}" autocomplete="off" aria-label="${name}" value="${v ? ziN(v) : ""}"></label>`,
  wcStep = (f, k, name) =>
    `<span class="wcs">${[
      ["-1", "−", "mai puțin"],
      ["1", "+", "mai mult"],
    ]
      .map(([n, t, how]) =>
        btn("jrInc", t, `data-f="${f}" data-d="${k}" data-n="${n}" aria-label="${name}: ${how}"`, "sq"),
      )
      .join("")}</span>`,
  // Ultimele zile ale unei măsuri: linii subțiri și ținta. O zi nenotată rămâne un gol, nu un zero, și nu intră în medie.
  // m = { get: valoarea unei zile, goal, gl: numele țintei, say: textul unei valori, name, none: ce scrie fără date,
  //       avg: textul mediei, on: (câte zile) => „12 nopți notate” }.
  wcPast = (z, b, m) => {
    const tall = wcRows(b) > 2,
      n = b.w > 5 ? 28 : 14,
      l = wcDays(z.k, n).map((d) => ({ d, v: m.get(d) || null })),
      on = l.filter((q) => q.v);
    if (!on.length) return `<div class="wcm-c"><p class="wcm-e">${m.none}</p></div>`;
    return `<div class="wcm-c"><p>În medie <b>${m.avg(on.reduce((s, q) => s + q.v, 0) / on.length)}</b><span>, în ${m.on(on.length)}</span></p>${vzBars(
      l.map(({ d, v }) => ({
        v,
        on: d == z.k,
        tip: `${d == z.k ? "Azi" : cap(kMid(d))}: ${v ? m.say(v) : "nenotat"}`,
      })),
      // Puțin loc deasupra țintei, pentru numele ei.
      {
        goal: m.goal,
        gl: tall ? m.gl : "",
        max: tall ? m.goal * 1.25 : 0,
        thin: true,
        h: b.ph ? (b.half ? 34 : 76) : 20,
        a: `${m.name} în ultimele ${n} zile`,
      },
    )}${wcAxis(z.k, n)}</div>`;
  },
  // Adăugarea într-un rând: obicei sau obiectiv nou.
  wcAdd = (f, ph, name, n, cls = "") =>
    `<form class="add1 wca ${cls}" data-form="jrAdd" data-f="${f}"><input name="n" maxlength="${n}" autocomplete="off" enterkeyhint="done" aria-label="${name}" placeholder="${ph}"><button type="submit" class="btn sq" aria-label="Adaugă" title="Adaugă">${ic("plus")}</button></form>`;

// ===== Prioritățile zilei =====
WGD.prio = (z, o, b) => {
  const k = z.k,
    q = ziDay(k),
    free = WC_T.findIndex((t) => !q[t]),
    left = jrLeft(k);
  return `<ul class="wcp">${WC_T.map((t, i) => {
    const x = q[t] || {},
      at = `data-v="${t}" data-d="${k}"`;
    return `<li data-k="${t}"${i == free ? ' class="nx"' : ""}><form data-form="wcNext"><input type="checkbox" class="tkc" data-ch="jrTop" ${at}${x.ok ? " checked" : ""}${x.x ? "" : " disabled"} aria-label="Gata: prioritatea ${i + 1}">${wcText("jrText", at, x.x || "", "Prioritatea " + (i + 1), ["Cel mai important lucru", "Al doilea", "Al treilea"][i], x.ok ? "dn" : "")}</form></li>`;
  }).join(
    "",
  )}</ul>${left.length && free >= 0 ? `<p>${btn("jrCarry", left.length == 1 ? "Adu ce a rămas de ieri" : `Adu ce a rămas de ieri (${left.length})`, `data-d="${k}"`)}</p>` : ""}${wcRows(b) > 3 ? wcPrioHist(k) : ""}`;
};
// Ultimele 14 zile: un punct pentru fiecare prioritate scrisă, plin dacă e gata.
function wcPrioHist(k) {
  const l = wcDays(k, 14).map((d) => {
      const t = WC_T.map((q) => ziDay(d)[q]).filter(Boolean),
        n = t.filter((q) => q.ok).length;
      return { d, t, n, tip: `${cap(kMid(d))}: ${t.length ? n + " din " + t.length + " gata" : "nimic scris"}` };
    }),
    all = l.reduce((s, q) => s + q.t.length, 0);
  if (l.filter((q) => q.t.length).length < 3) return "";
  return `<div class="wcd"><p>${l.reduce((s, q) => s + q.n, 0)} din ${all} gata în 14 zile</p><div class="wcd-p" role="img" aria-label="${vzSay("Prioritățile din ultimele 14 zile", l)}">${l
    .map(
      (q) =>
        `<span data-tip="${q.tip}">${WC_T.map((_, i) => `<i class="${i < q.n ? "on" : i < q.t.length ? "no" : ""}"></i>`).join("")}</span>`,
    )
    .join("")}</div>${wcAxis(k)}</div>`;
}
// Capetele axei pentru ultimele n zile.
const wcAxis = (k, n = 14) =>
  `<div class="wcx" aria-hidden="true"><span>${kShort(azAdd(k, 1 - n))}</span><span>azi</span></div>`;

// ===== Obiceiuri =====
WGD.obic = (z, o, b) => {
  const k = z.k,
    l = ziList("hab"),
    add = (ph, cls) => wcAdd("hab", ph, "Obicei nou", 60, cls);
  if (!l.length) return wgEmpty("Un lucru mic, făcut în fiecare zi. Îl bifezi de aici.", add("10 minute de mers"));
  // Câte zile se văd hotărăște lățimea, din CSS: 7, 14 sau 28.
  const days = wcDays(k, b.w > 6 ? 28 : 14),
    has = (d, id) => !!(ziDay(d).hb || {})[id];
  return `<ul class="wch">${l
    .map((h) => {
      const n = ziStreak(h.id, k),
        on = days.slice(-14).filter((d) => has(d, h.id)).length,
        say = `Făcut în ${on} din ultimele 14 zile`;
      return `<li data-k="wh${h.id}"><label><input type="checkbox" class="tkc" data-ch="jrHab" data-v="${h.id}" data-d="${k}"${has(k, h.id) ? " checked" : ""}><span>${h.n}</span></label>${n > 1 ? `<small data-tip="${plural(n, "zi", "zile")} la rând">${plural(n, "zi", "zile")}<span class="sr"> la rând</span></small>` : ""}<span class="wch-c" role="img" aria-label="${say}" data-tip="${say}">${days.map((d) => `<i${has(d, h.id) ? ' class="on"' : ""}></i>`).join("")}</span></li>`;
    })
    .join("")}</ul>${wcRoom(b) >= l.length * 48 + 44 ? add("Încă un obicei", "q") : ""}`;
};

// ===== Sală =====
// Antrenamentul în curs, citit fără să schimbe starea (gyLive() îl poate reface în S.gym). null = niciunul.
function wcLive() {
  const m = gyLiveGet(),
    s = m && ((S.gym && S.gym.ses) || []).find((q) => q.id == m.id);
  return !m || (s && s.e != null) ? null : { pl: m.pl, t0: m.t0, n: s ? gyCount(s) : 0 };
}
// Următorul antrenament din orar, cu mutările și anulările aplicate: { k: ziua, x: ora din azDay, pl: programul }.
// Dacă ai făcut deja sală azi, se caută de mâine.
function wcPlan(z) {
  const g = S.gym;
  if (!g || !(g.sch || []).length) return null;
  const done = (g.ses || []).some((q) => q.d == z.k);
  for (let i = done ? 1 : 0; i < 8; i++) {
    const k = azAdd(z.k, i),
      x = (i ? (i == 1 ? z.tomorrow : azDay(k)) : z.tl).find((q) => q.kind == "gym" && (i || q.e > z.h));
    if (x) return { k, x, pl: ((x.x && g.sch.find((q) => q.id == x.x.gy)) || {}).pl || 0 };
  }
  return null;
}
WGD.sala = (z, o, b) => {
  const k = z.k,
    h = wcRows(b),
    live = wcLive(),
    plan = live ? null : wcPlan(z),
    ses = S.gym ? gySesSorted().reverse() : [],
    name = (pl) => (pl && gyDay(pl) ? esc(gyDay(pl).n) : "Antrenament liber");
  if (!live && !plan && !ses.length)
    return wgEmpty(
      "Niciun antrenament încă.",
      `<div class="rowb">${btn("gyStart", "Începe", "", "pri")}${h > 2 ? btn("nav", "Pune zilele în orar", 'data-p="g"') : ""}</div>`,
    );
  // [cifra, numele, detaliul, butonul]
  const [v, t, sub, go] = live
      ? [
          vzNum(Math.max(0, Math.round((Date.now() - (live.t0 || Date.now())) / 60000)), "min"),
          name(live.pl),
          live.n ? plural(live.n, "set făcut", "seturi făcute") : "niciun set încă",
          btn("nav", "Continuă", 'data-p="g"', "pri"),
        ]
      : plan
        ? [
            wcHour(plan.x.s, wcWhen(k, plan.k)),
            plan.pl ? name(plan.pl) : "Antrenament",
            Math.round((plan.x.e - plan.x.s) * 60) + " min",
            btn("gyStart", "Începe", plan.pl ? `data-v="${plan.pl}"` : ""),
          ]
        : ["", "Nimic în orar", "", btn("gyStart", "Începe")],
    vol = wcVol(k, b);
  return {
    n: live ? "Antrenament în curs" : "",
    b: `<div class="wcg${h > 2 ? "" : " lo"}"><div class="wcg-n">${v}<p><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</p>${go}</div>${vol.b}${
      h > 2 && ses.length
        ? `<ul class="wcg-s">${ses
            .slice(0, b.ph ? h - 2 : Math.max(1, Math.min(6, Math.floor((wcRoom(b) - 72 - vol.h) / 30))))
            .map(
              (s) =>
                `<li data-k="ws${s.id}"><button type="button" data-do="gySes" data-v="${s.id}"><small>${cap(wcWhen(k, s.d))}</small><b>${esc(gyName(s))}</b><small>${plural(gyCount(s), "set", "seturi")}</small></button></li>`,
            )
            .join("")}</ul>`
        : ""
    }</div>`,
  };
};
// „18:00” cu minutele stinse, ca zecimalele unei cifre mari.
const wcHour = (h, u) => {
    const [a, m] = hm(h).split(":");
    return `<span class="vn">${a}<i>:${m}</i><u>${u}</u></span>`;
  },
  // „ieri”, „azi”, „mâine”, „joi”, „29 noi”.
  wcWhen = (k, d) => {
    const n = azDiff(k, d);
    return Math.abs(n) < 2 ? azWhen(n) : Math.abs(n) < 7 ? D[kDow(d)].toLowerCase() : kShort(d);
  };
// Seturile de lucru pe grupe musculare; lunea, până la primul set, rămân cele de săptămâna trecută.
// → { b: HTML, h: cât ocupă sub antrenament, în px } (lat, stau alături, deci nu ocupă nimic).
function wcVol(k, b) {
  if (!S.gym) return { b: "", h: 0 };
  const now = gyWeekVol(k),
    v = Object.keys(now).length ? now : gyWeekVol(azAdd(k, -7)),
    l = Object.keys(v)
      .filter((g) => GY_GR[g] && v[g])
      .sort((x, y) => v[y] - v[x]),
    top = Math.max(...l.map((g) => v[g]));
  if (!l.length) return { b: "", h: 0 };
  return {
    h: b.w > 5 ? 0 : 27 + 29 * Math.ceil(l.length / (b.w > 3 ? 3 : 2)),
    b: `<div class="wcv"><p><span>Seturi ${v === now ? "săptămâna asta" : "săptămâna trecută"}</span><b class="d">${l.reduce((s, g) => s + v[g], 0)}</b></p><ul>${l
      .map(
        (g) =>
          `<li><span>${GY_GR[g][0]}</span><b class="d">${v[g]}</b><i class="wcb" style="--p:${vzR((v[g] / top) * 100)}%"></i></li>`,
      )
      .join("")}</ul></div>`,
  };
}

// ===== Mâncare =====
// Fără culori de avertizare și fără judecăți: cât ai notat și cât e ținta. Cu „Fără calorii” rămân proteinele și restul.
WGD.manc = (z, o, b) => {
  const t = nutToday(),
    lo = wcRows(b) < 3;
  if (!t) return wgEmpty("Nimic notat încă.", btn("wcFood", ic("plus") + "Adaugă"));
  const hk = !!nutBody().hk,
    of = (g, u) => (g ? `din&nbsp;${nr(g, 0)}${u ? "&nbsp;" + u : ""}` : ""),
    bar = (v, g) => `<i class="wcb" style="--p:${vzR(vzP(v / g) * 100)}%"></i>`,
    big = (v, g, u, name) =>
      `<li data-k="${name}">${vzGauge(v / g, { v: vzNum(nr(v, 0), u), a: `${nr(v, 0)} ${u ? "g de " + name : name}${g ? ` din ${nr(g, 0)}` : ""}` })}<p>${name} ${of(g, u)}</p>${bar(v, g)}</li>`,
    small = (v, g, name) =>
      `<li data-tip="${name}: ${nr(v, 0)}${g ? " din " + nr(g, 0) : ""} g"><span>${name}</span><b class="d">${nr(v, 0)} g</b>${bar(v, g)}</li>`,
    // Mesele de azi, când e loc sub cadrane sau lângă ele; altfel, un singur buton.
    meals = wcRows(b) > 3 || (!lo && b.w > 5) ? nutDay(z.k).by : null;
  return `<div class="wcf${lo ? " lo" : ""}${meals ? (b.w > 5 ? " hi sd" : " hi") : ""}"><ul class="wcf-m">${hk ? "" : big(t.kcal, t.tk, "", "kcal")}${big(t.p, t.tp, "g", "proteine")}</ul><ul class="wcf-s">${small(t.c, t.tc, "Carbohidrați")}${small(t.f, t.tf, "Grăsimi")}</ul>${btn("wcFood", ic("plus") + (lo ? "" : "<span>Adaugă o masă</span>"), 'aria-label="Adaugă o masă"')}${
    meals
      ? `<ul class="wcf-d">${NUT_MEALS.map(([m, name]) => {
          const x = meals[m].reduce((s, r) => s + (hk ? r.a.p : r.a.kcal), 0);
          return `<li><span>${name}</span>${meals[m].length && meals[m].every(nutBlank) ? '<b class="d">fără valori</b>' : meals[m].length ? `<b class="d">${nr(x, 0)} ${hk ? "g prot." : "kcal"}</b>` : ""}${icBtn("wcFood", "plus", "Adaugă la " + name.toLowerCase(), `data-v="${m}"`)}</li>`;
        }).join("")}</ul>`
      : ""
  }</div>`;
};

// ===== Somn, apă, citit: cifra de azi, scrisă pe loc, și ultimele zile =====
WGD.somn = (z, o, b) => {
  const k = z.k,
    goal = ziSleepGoal();
  return {
    s: "noaptea trecută",
    b: `<div class="wcm${wcRows(b) > 2 ? "" : " lo"}"><div class="wcm-n">${wcNum("sl", k, ziDay(k).sl || 0, "Ore de somn", "h", "Câte ore?")}${wcStep("sl", k, "Ore de somn")}</div>${wcPast(
      z,
      b,
      {
        get: (d) => ziDay(d).sl,
        goal,
        gl: `ținta ${nr(goal)} h`,
        name: "Orele de somn",
        say: (v) => nr(v, 2) + " ore",
        avg: (v) => nr(v) + " h",
        on: (n) => plural(n, "noapte notată", "nopți notate"),
        none: `Nopțile notate se adună aici, lângă ținta de ${nr(goal)} h.`,
      },
    )}</div>`,
  };
};
WGD.apa = (z, o, b) => {
  const k = z.k,
    v = ziWater(k),
    goal = ziWaterGoal(),
    n = Math.max(goal, v),
    // Peste 12 pahare se împart pe mai multe rânduri, ca fiecare să se poată apăsa.
    cols = Math.ceil(n / Math.ceil(n / 12));
  return `<div class="wcm${wcRows(b) > 2 ? "" : " lo"}"><div class="wcm-n">${wcNum("wt", k, v, "Pahare de apă", "din " + goal)}${wcStep("wt", k, "Pahare de apă")}</div><div class="wcw" role="group" aria-label="Paharele de azi" style="--n:${cols}">${[
    ...Array(n),
  ]
    .map(
      (_, i) =>
        `<button type="button" tabindex="-1" data-do="wcWater" data-d="${k}" data-v="${i + 1}"${i < v ? ' class="on"' : ""} aria-label="${plural(i + 1, "pahar", "pahare")}" aria-pressed="${i < v}"></button>`,
    )
    .join("")}</div>${
    wcRows(b) > 2 || b.w > 5
      ? wcPast(z, b, {
          get: ziWater,
          goal,
          gl: "ținta " + goal,
          name: "Paharele de apă",
          say: (x) => plural(x, "pahar", "pahare"),
          avg: (x) => nr(x),
          on: (d) => plural(d, "zi notată", "zile notate"),
          none: "Zilele notate se adună aici.",
        })
      : ""
  }</div>`;
};
WGD.citit = (z, o, b) => {
  const k = z.k,
    v = ziDay(k).rd || 0,
    goal = ziReadGoal(),
    p = vzP(v / goal);
  return `<div class="wcm rd${wcRows(b) > 2 ? "" : " lo"}"><div class="wcm-n"><div class="wcr">${vzGauge(p, { a: `${plural(v, "pagină", "pagini")} din ${nr(goal)}` })}<div class="wcr-v">${wcNum("rd", k, v, "Pagini citite", "")}<small>din ${nr(goal)}<span> ${plural(goal, "pagină", "pagini").replace(/^\d+ /, "")}</span></small></div></div><div class="wcr-b">${wcStep("rd", k, "Pagini citite")}<i class="wcb" style="--p:${vzR(p * 100)}%"></i>${wcText("jrSet", 'data-f="bk"', (S.zi && S.zi.bk) || "", "Cartea pe care o citești", "Ce carte citești?")}</div></div>${
    wcRows(b) > 2 || b.w > 5
      ? wcPast(z, b, {
          get: (d) => ziDay(d).rd,
          goal,
          gl: "ținta " + nr(goal),
          name: "Paginile citite",
          say: (x) => plural(x, "pagină", "pagini"),
          avg: (x) => nr(x, 0),
          on: (d) => plural(d, "zi notată", "zile notate"),
          none: "Zilele notate se adună aici.",
        })
      : ""
  }</div>`;
};

// ===== Stare și energie =====
// Cinci trepte, pline până la cea aleasă; încă o apăsare pe aceeași treaptă o șterge (jrScale). Starea are culoarea
// widgetului, energia e gri, și în trepte, și în grafic.
WGD.stare = (z, o, b) => {
  const k = z.k,
    q = ziDay(k),
    l = wcMoods(k),
    some = l.some((x) => x.md || x.en),
    row = (f, name, label, words) =>
      `<div class="wce-r wce-${f}" role="group" aria-label="${name}"><span>${label}</span><span class="wce-h" aria-hidden="true">${some ? l.map((x) => `<i style="--v:${x[f]}"></i>`).join("") : ""}</span><b aria-hidden="true">${q[f] ? words[q[f] - 1] : ""}</b><div>${words
        .map(
          (t, i) =>
            `<button type="button" data-do="jrScale" data-f="${f}" data-d="${k}" data-v="${i + 1}"${i < q[f] ? ' class="on"' : ""} aria-pressed="${i + 1 == q[f]}" aria-label="${t}" data-tip="${t}"><span>${t}</span></button>`,
        )
        .join("")}</div></div>`;
  return `<div class="wce${wcRows(b) > 2 && some ? " hi" : ""}">${row("md", "Starea", "Stare", ZI_MOOD)}${row("en", "Energia", "Energie", ZI_EN)}${wcRows(b) > 2 && some ? wcMood(k, l) : ""}</div>`;
};
// Starea și energia din ultimele 14 zile, până la k; 0 = nenotat.
const wcMoods = (k) =>
  wcDays(k, 14).map((d) => {
    const { md = 0, en = 0 } = ziDay(d),
      say = [md && "stare: " + ZI_MOOD[md - 1].toLowerCase(), en && "energie: " + ZI_EN[en - 1].toLowerCase()];
    return { md, en, tip: `${jrName(d)}, ${say.filter(Boolean).join(", ") || "nenotat"}` };
  });
// Aceleași 14 zile pe un grafic (și în Jurnal): punct plin = starea, inel = energia. Unde lipsește o zi, linia se întrerupe.
function wcMood(k, l) {
  const x = (i) => vzR(((i + 0.5) / l.length) * 100),
    y = (v) => vzR(100 - ((v - 0.5) / 5) * 100),
    line = (f) =>
      `<path class="wce-${f}" d="${l.map((q, i) => (q[f] ? (i && l[i - 1][f] ? "L" : "M") + x(i) + " " + y(q[f]) : "")).join("")}"/>`,
    dot = (q, f) => (q[f] ? `<i class="wce-${f}" style="--v:${q[f]}"></i>` : "");
  return `<div class="wce-c"><div class="wce-p" role="img" aria-label="${vzSay("Starea și energia în ultimele 14 zile", l)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">${line("en")}${line("md")}</svg>${l.map((q) => `<span data-tip="${q.tip}">${dot(q, "en")}${dot(q, "md")}</span>`).join("")}</div><div class="wcx" aria-hidden="true"><span>${kShort(azAdd(k, -13))}</span><span class="wce-k"><i class="wce-md"></i>Stare<i class="wce-en"></i>Energie</span><span>${jrEnd(k)}</span></div></div>`;
}

// ===== Un rând pe zi =====
WGD.rand = (z, o, b) => {
  const k = z.k,
    n = b.ph ? b.h - 1 : Math.max(1, Math.floor((wcRoom(b) - (b.w > 5 ? 0 : 62)) / 30)),
    past = Object.keys((S.zi && S.zi.d) || {})
      .filter((d) => d < k && ziDay(d).ln)
      .sort()
      .reverse()
      .slice(0, n);
  return `<div class="wcj"><textarea data-ch="jrText" data-v="ln" data-d="${k}" maxlength="280" aria-label="Rândul de azi" placeholder="Ce merită ținut minte din ziua asta?">${ziDay(k).ln || ""}</textarea>${
    past.length
      ? `<ul>${past.map((d) => `<li data-k="wr${d}"><button type="button" data-do="jrGo" data-v="${d}"><small>${cap(wcWhen(k, d))}</small><span>${ziDay(d).ln}</span></button></li>`).join("")}</ul>`
      : ""
  }</div>`;
};

// ===== Obiective =====
// Un pas bifat rămâne scris, tăiat, iar rândul așteaptă pasul următor; cum îl scrii, bifa dispare.
WGD.obiect = (z, o, b) => {
  const l = ziList("goal"),
    add = (ph, cls) => wcAdd("goal", ph, "Obiectiv nou", 80, cls);
  if (!l.length) return wgEmpty("Ceva pe termen lung, cu un singur pas următor la vedere.", add("Obiectiv nou"));
  return `<ul class="wco">${l
    .map(
      (g) =>
        `<li data-k="wo${g.id}"><p><b>${g.n}</b>${g.ok && g.next ? ` <s>${g.next}</s>` : ""}</p><div><input type="checkbox" class="tkc" data-ch="jrStepOk" data-v="${g.id}"${g.ok ? " checked" : ""}${g.next ? "" : " disabled"} aria-label="Pasul următor pentru ${g.n} e făcut">${wcText("jrStep", `data-v="${g.id}"`, g.ok ? "" : g.next || "", "Pasul următor pentru " + g.n, g.ok ? "Ce urmează?" : "Pasul următor")}</div></li>`,
    )
    .join(
      "",
    )}</ul>${wcRoom(b) >= Math.ceil(l.length / (b.w > 5 ? 2 : 1)) * (b.w < 3 ? 78 : 60) + 38 ? add("Obiectiv nou", "q") : ""}`;
};

// ===== Acțiuni =====
Object.assign(DO, {
  // Alegerea alimentului, pentru azi și masa orei curente (sau cea din data-v), oricare ar fi ziua deschisă în Mâncare.
  wcFood: (el) => {
    nutSeed();
    nday = mtoday();
    NU.wk = 0;
    nutOpen({ m: "pick", meal: el.dataset.v || nutMealNow() });
  },
  // Apeși pe un pahar ca să umpli până la el; încă o dată, ca să-l golești.
  wcWater: (el) =>
    act("", () => {
      const w = ND().water,
        { d, v } = el.dataset,
        n = +v == w[d] ? v - 1 : +v;
      if (n) w[d] = Math.min(50, n);
      else delete w[d];
    }),
});
// Enter pe o prioritate trece la următoarea liberă; după ultima, tastatura telefonului se închide.
DOF.wcNext = (f) => {
  const l = [...f.closest("ul").querySelectorAll('input[type="text"]')],
    el = f.elements.x,
    next = l.slice(l.indexOf(el) + 1).find((q) => !q.value);
  if (next) next.focus();
  else el.blur();
};
