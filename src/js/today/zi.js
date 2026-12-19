// Azi: datele zilei (S.zi), cardurile lor și taburile proprii care se deschid din carduri.
// S.zi = {
//   d: { "AAAA-LL-ZZ": { t0,t1,t2: {x, ok}, sl: ore de somn, rd: pagini, md: stare 1–5, en: energie 1–5, ln: rândul zilei, hb: {id: 1} } },
//   hab: [{id, n}], goal: [{id, n, next, ok}], note: [{id, x, d}], rdg: ținta de pagini, slg: ținta de somn, bk: cartea curentă
// }
// Textele se salvează escapate (san), ca numele din orar. Apa rămâne în S.food.water, comună cu tabul Mâncare.
const ZD = () => {
    const z = (S.zi = S.zi || {});
    z.d = z.d || {};
    ["hab", "goal", "note"].forEach((k) => (z[k] = Array.isArray(z[k]) ? z[k] : []));
    return z;
  },
  // Citirea nu creează nimic în stare; doar scrierea (ziSet) adaugă ziua.
  ziDay = (k) => ((S.zi && S.zi.d) || {})[k] || {},
  ziList = (k) => (S.zi && Array.isArray(S.zi[k]) ? S.zi[k] : []),
  ziSet = (k, f, v) => {
    const d = ZD().d,
      o = (d[k] = d[k] || {});
    if (v == null || v === "") delete o[f];
    else o[f] = v;
    if (!Object.keys(o).length) delete d[k];
  },
  ziToday = () => azIso(new Date()),
  ziReadGoal = () => (S.zi && S.zi.rdg) || 20,
  ziSleepGoal = () => (S.zi && S.zi.slg) || 8,
  ziWaterGoal = () => (S.food && S.food.goal && S.food.goal.water) || 8,
  ziWater = (k) => ((S.food && S.food.water) || {})[k] || 0,
  ziN = (v) => String(v).replace(".", ",");
const ZI_MOOD = ["Greu", "Așa-așa", "Ok", "Bine", "Super"],
  ZI_EN = ["Gol", "Puțină", "Medie", "Bună", "Plin"];
// Validarea datelor la import și sincronizare (chemată din clean(), core/backup.js).
function cleanZi(d) {
  const o = { d: {}, hab: [], goal: [], note: [] },
    ds = d.d && typeof d.d == "object" ? d.d : {},
    arr = (a, n) => (Array.isArray(a) ? a : []).filter((q) => q && num(q.id, 1, 9e15, null) != null).slice(-n),
    id = (q) => Math.floor(+q.id);
  Object.keys(ds)
    .filter((k) => isK(k) && ds[k] && typeof ds[k] == "object")
    .sort()
    .slice(-800)
    .forEach((k) => {
      const q = ds[k],
        r = {};
      ["t0", "t1", "t2"].forEach((t) => {
        const x = q[t] && san(q[t].x, 80);
        if (x) r[t] = { x, ok: q[t].ok ? 1 : 0 };
      });
      const n = (f, a, b) => {
        const v = q[f] == null ? null : num(q[f], a, b, null);
        if (v != null) r[f] = v;
      };
      n("sl", 0, 16);
      n("rd", 0, 2000);
      n("md", 1, 5);
      n("en", 1, 5);
      if (q.ln) r.ln = san(q.ln, 280);
      const hb = {};
      for (const h in q.hb || {}) if (/^\d{1,16}$/.test(h) && q.hb[h]) hb[h] = 1;
      if (Object.keys(hb).length) r.hb = hb;
      if (Object.keys(r).length) o.d[k] = r;
    });
  arr(d.hab, 30).forEach((q) => q.n && o.hab.push({ id: id(q), n: san(q.n, 60) }));
  arr(d.goal, 30).forEach(
    (q) => q.n && o.goal.push({ id: id(q), n: san(q.n, 80), next: san(q.next, 80), ok: q.ok ? 1 : 0 }),
  );
  arr(d.note, 300).forEach(
    (q) => q.x && o.note.push({ id: id(q), x: san(q.x, 200), d: isK(q.d) ? q.d : "2026-01-01" }),
  );
  const rdg = num(d.rdg, 1, 500, null),
    slg = num(d.slg, 4, 12, null);
  if (d.rdg != null && rdg != null) o.rdg = rdg;
  if (d.slg != null && slg != null) o.slg = slg;
  if (d.bk) o.bk = san(d.bk, 80);
  return o;
}
// „dentist marți la 16” → { name, d, s, e }; doar cu zi → { name, d } (termen); fără zi → null (notiță).
// Acceptă: azi, mâine, poimâine, zilele săptămânii, zz.ll; ora ca 16:00, „la 16”, „ora 16” sau interval 16-18.
function ziParse(raw, today) {
  const map = { ă: "a", â: "a", î: "i", ș: "s", ş: "s", ț: "t", ţ: "t" };
  let txt = raw.normalize("NFC").trim();
  // Aceeași lungime ca originalul, ca să putem tăia din textul cu diacritice.
  const low = () => txt.toLowerCase().replace(/[ăâîșşțţ]/g, (c) => map[c]),
    take = (re) => {
      const m = low().match(re);
      if (m) txt = txt.slice(0, m.index) + " " + txt.slice(m.index + m[0].length);
      return m;
    };
  let d = null,
    m = take(/\b(\d{1,2})[./](\d{1,2})(?![\d:])/);
  if (m) {
    const of = (y) => y + "-" + azP2(+m[2]) + "-" + azP2(+m[1]),
      ok = (k) => !isNaN(Date.parse(k + "T00:00:00Z")) && azAdd(k, 0) == k;
    let k = of(+today.slice(0, 4));
    if (ok(k) && k < today) k = of(+today.slice(0, 4) + 1);
    if (!ok(k)) return null;
    d = k;
  } else {
    m = take(/\b(poimaine|maine|azi|luni|marti|miercuri|joi|vineri|sambata|duminica)\b/);
    if (!m) return null;
    const near = ["azi", "maine", "poimaine"].indexOf(m[1]),
      wd = ["luni", "marti", "miercuri", "joi", "vineri", "sambata", "duminica"].indexOf(m[1]),
      now = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7;
    d = azAdd(today, near >= 0 ? near : (wd - now + 7) % 7 || 7);
  }
  let s = null,
    e = null;
  if ((m = take(/\b(?:(?:de )?la |ora )?(\d{1,2})(?::(\d\d))?\s*[-–]\s*(\d{1,2})(?::(\d\d))?\b/))) {
    s = +m[1] + (+m[2] || 0) / 60;
    e = +m[3] + (+m[4] || 0) / 60;
  } else if ((m = take(/\b(?:la |ora )*(\d{1,2}):(\d\d)\b/))) s = +m[1] + +m[2] / 60;
  else if ((m = take(/\b(?:la ora|la|ora) (\d{1,2})\b/))) s = +m[1] < 7 ? +m[1] + 12 : +m[1]; // „la 4” = 16:00
  const name = txt.replace(/\s+/g, " ").trim();
  if (!name) return null;
  if (s == null || s >= 24) return { name, d };
  if (e == null || e <= s || e > 24) e = Math.min(24, s + 1);
  return { name, d, s, e };
}
function ziCapture(raw) {
  raw = raw.trim();
  if (!raw) return;
  const k = ziToday(),
    id = Date.now(),
    p = ziParse(raw, k),
    i = p ? dayIndex(p.d) : -1,
    del = (o, f) => {
      o[f] = o[f].filter((q) => q.id != id);
      ziDone();
    };
  let msg, undo;
  const when = p && D[(new Date(p.d + "T00:00:00Z").getUTCDay() + 6) % 7] + " " + p.d.slice(8) + "." + p.d.slice(5, 7);
  if (p && p.s != null && i >= 0 && i < NW * 7) {
    S.one.push({
      id,
      wk: wkey(Math.floor(i / 7)),
      name: san(p.name, 80),
      kind: "personal",
      exam: 0,
      days: [i % 7],
      s: p.s,
      e: p.e,
      hue: null,
    });
    msg = "În orar: " + p.name + ", " + when + " la " + hm(p.s);
    undo = () => del(S, "one");
  } else if (p) {
    // În afara semestrului orarul nu are zile, deci păstrăm ora în numele termenului.
    DL().push({ id, name: san(p.name + (p.s != null ? " (" + hm(p.s) + ")" : ""), 60), d: p.d });
    msg = "Termen: " + p.name + ", " + when;
    undo = () => del(S, "dl");
  } else {
    ZD().note.push({ id, x: san(raw, 200), d: k });
    msg = "Salvat la notițe";
    undo = () => del(S.zi, "note");
  }
  ziDone();
  undoToast(msg, undo);
}
// Câte zile la rând ai bifat un obicei (azi nebifat încă nu rupe șirul).
function ziStreak(id, k) {
  let n = 0,
    d = (ziDay(k).hb || {})[id] ? k : azAdd(k, -1);
  while ((ziDay(d).hb || {})[id]) {
    n++;
    d = azAdd(d, -1);
  }
  return n;
}

// ===== Bucăți de interfață. `w` = "a" (cardul din Azi) sau "p" (tabul propriu), ca id-urile să nu se repete. =====
const ziBtn = (act, label, aria, extra = "", cls = "") =>
    '<button type="button" data-zi="' +
    act +
    '"' +
    (cls ? ' class="' + cls + '"' : "") +
    (aria ? ' aria-label="' + aria + '"' : "") +
    extra +
    ">" +
    label +
    "</button>",
  ziField = (id, f, v, ph, extra = "") =>
    '<input id="' +
    id +
    '" data-zf="' +
    f +
    '" value="' +
    azE(v) +
    '" placeholder="' +
    ph +
    '" aria-label="' +
    ph +
    '"' +
    extra +
    ">",
  ziForm = (w, f, ph, btn) =>
    '<form class="zi-form" data-zform="' +
    f +
    '"><input id="' +
    w +
    "-new-" +
    f +
    '" placeholder="' +
    ph +
    '" aria-label="' +
    ph +
    '" autocomplete="off" maxlength="200"><button type="submit">' +
    btn +
    "</button></form>",
  ziTick = (act, on, label, extra) =>
    '<button type="button" role="checkbox" class="zi-tick" aria-checked="' +
    !!on +
    '" aria-label="' +
    label +
    '" data-zi="' +
    act +
    '"' +
    extra +
    "></button>",
  ziStep = (act, v, goal, unit, what) =>
    '<div class="zi-num"><b class="az-big">' +
    (v == null ? "—" : ziN(v)) +
    '</b><span class="st">/ ' +
    ziN(goal) +
    " " +
    unit +
    '</span></div><div class="az-bar" aria-hidden="true"><i style="width:' +
    Math.min(100, Math.round(((v || 0) / goal) * 100)) +
    '%"></i></div><div class="zi-pm">' +
    ziBtn(act, "−", "Mai puțin: " + what, ' data-v="-1"') +
    ziBtn(act, "+", "Mai mult: " + what, ' data-v="1"') +
    "</div>",
  ziScale = (f, v, labels, what) =>
    '<div class="zi-sc" role="group" aria-label="' +
    what +
    '"><span class="st">' +
    what +
    "</span><div>" +
    labels
      .map((l, i) =>
        ziBtn(
          "scale",
          "<i></i>" + l,
          "",
          ' data-f="' +
            f +
            '" data-v="' +
            (i + 1) +
            '" aria-pressed="' +
            (v == i + 1) +
            '" style="--n:' +
            (i + 1) +
            '"',
        ),
      )
      .join("") +
    "</div></div>";
// Interiorul unui card; același conținut apare și sus, în tabul lui.
function ziCard(c, k, w) {
  const q = ziDay(k);
  if (c == "inbox") {
    const n = ziList("note").length;
    return (
      ziForm(w, "in", "ex. dentist marți la 16", "Adaugă") +
      azMsg(
        "Cu zi și oră merge în orar, doar cu zi la termene, altfel la notițe." +
          (n && w == "a" ? " Ai " + n + (n == 1 ? " notiță." : " notițe.") : ""),
      )
    );
  }
  if (c == "top")
    return [0, 1, 2]
      .map((i) => {
        const t = q["t" + i] || {};
        return (
          '<div class="zi-row' +
          (t.ok ? " ok" : "") +
          '">' +
          ziTick("top", t.ok, "Gata: prioritatea " + (i + 1), ' data-v="' + i + '"') +
          ziField(
            w + "-t" + i,
            "t" + i,
            t.x,
            ["Cel mai important lucru", "Apoi asta", "Și asta"][i],
            ' maxlength="80"',
          ) +
          "</div>"
        );
      })
      .join("");
  if (c == "sleep") return ziStep("sleep", q.sl, ziSleepGoal(), "h", "ore de somn");
  if (c == "water") return ziStep("water", ziWater(k), ziWaterGoal(), "pahare", "pahare de apă");
  if (c == "read")
    return (
      ziStep("read", q.rd || 0, ziReadGoal(), "pag.", "pagini citite") +
      (w == "a" && S.zi && S.zi.bk ? azMsg(azE(S.zi.bk)) : "")
    );
  if (c == "mood") return ziScale("md", q.md, ZI_MOOD, "Stare") + ziScale("en", q.en, ZI_EN, "Energie");
  if (c == "line")
    return (
      '<textarea id="' +
      w +
      '-ln" data-zf="ln" rows="3" maxlength="280" placeholder="Ce merită ținut minte din ziua asta?" aria-label="Rândul zilei">' +
      azE(q.ln) +
      "</textarea>"
    );
  if (c == "hab") {
    const a = ziList("hab");
    return (
      a
        .map((h) => {
          const on = (q.hb || {})[h.id],
            n = ziStreak(h.id, k);
          return (
            '<div class="zi-row' +
            (on ? " ok" : "") +
            '">' +
            ziTick("hab", on, h.n, ' data-v="' + h.id + '" data-d="' + k + '"') +
            "<span>" +
            h.n +
            "</span>" +
            (n > 1 ? '<span class="st">' + n + " zile</span>" : "") +
            (w == "p" ? ziBtn("del", "✕", "Șterge " + h.n, ' data-f="hab" data-v="' + h.id + '"', "zi-x") : "") +
            "</div>"
          );
        })
        .join("") + (a.length && w == "a" ? "" : ziForm(w, "hab", "Obicei nou (ex. 10 min de mers)", "Adaugă"))
    );
  }
  if (c == "goal") {
    const a = ziList("goal");
    return (
      '<div class="zi-goals">' +
      a
        .map(
          (g) =>
            '<div class="zi-goal"><b>' +
            g.n +
            '</b><div class="zi-row' +
            (g.ok ? " ok" : "") +
            '">' +
            ziTick("goal", g.ok, "Pas făcut: " + (g.next || g.n), ' data-v="' + g.id + '"') +
            ziField(w + "-g" + g.id, "g" + g.id, g.next, "Următorul pas", ' maxlength="80"') +
            (w == "p" ? ziBtn("del", "✕", "Șterge " + g.n, ' data-f="goal" data-v="' + g.id + '"', "zi-x") : "") +
            "</div></div>",
        )
        .join("") +
      "</div>" +
      (a.length && w == "a" ? "" : ziForm(w, "goal", "Obiectiv nou (ex. semimaraton în 2027)", "Adaugă"))
    );
  }
  return "";
}
// Ultimele 14 zile ca bare: val(zi) → număr sau null.
function ziHist(k, val, max) {
  const days = [...Array(14)].map((_, i) => azAdd(k, i - 13)),
    top = Math.max(max, ...days.map((d) => val(d) || 0));
  return (
    '<section class="az-card"><h2>Ultimele 14 zile</h2><div class="zi-hist">' +
    days
      .map((d) => {
        const v = val(d);
        return (
          "<div><span>" +
          (v ? ziN(v) : "·") +
          '</span><i style="height:' +
          Math.round(((v || 0) / top) * 90) +
          'px"></i><small>' +
          d.slice(8) +
          "</small></div>"
        );
      })
      .join("") +
    "</div></section>"
  );
}
const ziBox = (t, h) => '<section class="az-card"><h2>' + t + "</h2>" + h + "</section>",
  ziPast = (k, f) =>
    Object.keys((S.zi && S.zi.d) || {})
      .filter((d) => d < k && f(ziDay(d)))
      .sort()
      .reverse()
      .slice(0, 60),
  ziDm = (d) => d.slice(8) + "." + d.slice(5, 7);
// Ce apare în tab sub cardul de azi.
const ZI_PAGE = {
  inbox: () =>
    ziBox(
      "Notițe",
      ziList("note")
        .slice()
        .reverse()
        .map(
          (q) =>
            '<div class="zi-row"><span>' +
            q.x +
            '</span><span class="st">' +
            ziDm(q.d) +
            "</span>" +
            ziBtn("del", "✕", "Șterge notița", ' data-f="note" data-v="' + q.id + '"', "zi-x") +
            "</div>",
        )
        .join("") || azMsg("Nicio notiță încă."),
    ),
  top: (k) =>
    ziBox(
      "Zilele trecute",
      ziPast(k, (q) => q.t0 || q.t1 || q.t2)
        .map((d) => {
          const t = ["t0", "t1", "t2"].map((x) => ziDay(d)[x]).filter(Boolean);
          return (
            '<div class="zi-past"><b>' +
            ziDm(d) +
            "</b><span>" +
            t.map((x) => (x.ok ? "✓ " : "○ ") + x.x).join("<br>") +
            "</span></div>"
          );
        })
        .join("") || azMsg("Aici apar prioritățile din zilele trecute."),
    ),
  sleep: (k) =>
    ziHist(k, (d) => ziDay(d).sl, ziSleepGoal()) +
    ziBox(
      "Ținta",
      '<label class="zi-lb">Ore pe noapte ' +
        ziField("p-slg", "slg", ziSleepGoal(), "Ore pe noapte", ' type="number" min="4" max="12" step="0.5"') +
        "</label>",
    ),
  water: (k) => ziHist(k, ziWater, ziWaterGoal()) + ziBox("Ținta", azMsg("Se schimbă din Mâncare, la obiective.")),
  read: (k) =>
    ziHist(k, (d) => ziDay(d).rd, ziReadGoal()) +
    ziBox(
      "Cartea și ținta",
      '<label class="zi-lb">Cartea ' +
        ziField("p-bk", "bk", S.zi && S.zi.bk, "Ce citești acum", ' maxlength="80"') +
        '</label><label class="zi-lb">Pagini pe zi ' +
        ziField("p-rdg", "rdg", ziReadGoal(), "Pagini pe zi", ' type="number" min="1" max="500"') +
        "</label>",
    ),
  mood: (k) =>
    ziHist(k, (d) => ziDay(d).md, 5).replace("Ultimele 14 zile", "Stare, ultimele 14 zile") +
    ziHist(k, (d) => ziDay(d).en, 5).replace("Ultimele 14 zile", "Energie, ultimele 14 zile"),
  line: (k) =>
    ziBox(
      "Jurnal",
      ziPast(k, (q) => q.ln)
        .map((d) => '<div class="zi-past"><b>' + ziDm(d) + "</b><span>" + ziDay(d).ln + "</span></div>")
        .join("") || azMsg("Aici apar rândurile din zilele trecute."),
    ),
  hab: (k) => {
    const days = [...Array(7)].map((_, i) => azAdd(k, i - 6)),
      a = ziList("hab");
    if (!a.length) return "";
    return ziBox(
      "Ultimele 7 zile",
      '<div class="zi-week"><span></span>' +
        days.map((d) => "<small>" + ziDm(d) + "</small>").join("") +
        a
          .map(
            (h) =>
              "<span>" +
              h.n +
              "</span>" +
              days
                .map((d) =>
                  ziTick(
                    "hab",
                    (ziDay(d).hb || {})[h.id],
                    h.n + ", " + ziDm(d),
                    ' data-v="' + h.id + '" data-d="' + d + '"',
                  ),
                )
                .join(""),
          )
          .join("") +
        "</div>",
    );
  },
  goal: () => "",
  dl: (k) => {
    const own = DL()
        .filter((q) => q.d >= k)
        .sort((a, b) => a.d.localeCompare(b.d)),
      ex = azDeadlines(k, 250, 99).filter((q) => q.exam);
    return (
      ziBox(
        "Termen nou",
        '<form class="zi-form" data-zform="dl"><input id="p-new-dl" placeholder="ex. Proiect SO" aria-label="Termen" maxlength="60"><input id="p-dld" type="date" aria-label="Data"><button type="submit">Adaugă</button></form>',
      ) +
      ziBox(
        "Termene",
        own
          .map((q) =>
            azDlRow(
              { name: q.name, d: q.d, n: azDiff(k, q.d) },
              ziBtn("del", "✕", "Șterge " + q.name, ' data-f="dl" data-v="' + q.id + '"', "zi-x"),
            ),
          )
          .join("") || azMsg("Niciun termen."),
      ) +
      ziBox("Examene", ex.map((q) => azDlRow(q)).join("") || azMsg("Niciun examen trecut în orar."))
    );
  },
  bal: (k) => {
    const i = dayIndex(k),
      a = i >= 0 && i < NW * 7 ? balObs(Math.floor(i / 7)) : [];
    return ziBox(
      "Săptămâna aceasta",
      a.map((o) => azObsHtml({ sev: o.sev, msg: azE(o.msg), tip: o.tip ? azE(o.tip) : "" })).join("") ||
        azMsg("Nicio observație săptămâna aceasta."),
    );
  },
};
// ===== Taburile deschise din carduri =====
// Cheia din TABS e "p-" + card. Ce e deschis se ține minte doar pe dispozitiv (localStorage["orar-pg"]).
const ziIsPage = (t) => typeof t == "string" && t.startsWith("p-") && t.slice(2) in ZI_PAGE,
  ziKeep = () => {
    try {
      localStorage.setItem("orar-pg", JSON.stringify(Object.keys(TABS).filter(ziIsPage)));
    } catch (e) {}
  };
function ziAddTab(c) {
  const t = "p-" + c;
  if (TABS[t]) return;
  const b = document.createElement("span"),
    p = document.createElement("div"),
    title = AZ_DEF[c][0];
  b.className = "tab-x";
  b.setAttribute("role", "presentation");
  b.innerHTML =
    '<button id="t' +
    t +
    '" role="tab" aria-selected="false" tabindex="-1" aria-controls="' +
    t +
    '">' +
    title +
    '</button><button type="button" aria-label="Închide tabul ' +
    title +
    '">✕</button>';
  p.id = t;
  p.setAttribute("role", "tabpanel");
  p.setAttribute("aria-labelledby", "t" + t);
  p.style.display = "none";
  $("tabs").appendChild(b);
  $("pgs").appendChild(p);
  TABS[t] = ["t" + t, t];
  b.firstChild.onclick = () => setTab(t);
  b.lastChild.onclick = () => {
    const on = mtab == t;
    if (on) setTab("a");
    delete TABS[t];
    b.remove();
    p.remove();
    ziKeep();
    if (on) $("tA").focus();
  };
}
function ziOpen(c) {
  ziAddTab(c);
  ziKeep();
  setTab("p-" + c);
}
// La pornire: redeschide taburile de data trecută (înainte de setTab, ca tabul ales să existe).
function ziRestore() {
  let a = [];
  try {
    a = JSON.parse(localStorage.getItem("orar-pg")) || [];
  } catch (e) {}
  (Array.isArray(a) ? a : []).filter(ziIsPage).forEach((t) => ziAddTab(t.slice(2)));
}
// Pe telefon bara de taburi se derulează: aducem tabul ales în vedere.
function ziShowTab() {
  const b = $(TABS[mtab][0]),
    bar = $("tabs"),
    r = b.getBoundingClientRect(),
    q = bar.getBoundingClientRect();
  if (r.left < q.left || r.right > q.right) bar.scrollLeft += r.left - q.left - (q.width - r.width) / 2;
}
// Câmpurile pe care keepUI() nu trebuie să le readucă: cele salvate deja (altfel textul vechi ar acoperi
// ce ai schimbat în alt tab sau pe alt dispozitiv). Rămân doar câmpul în care scrii și cele „nou”.
const ziStale = (root) =>
  [...root.querySelectorAll("[data-zf]")].filter((e) => e !== document.activeElement).map((e) => "i:" + e.id);
function ziPageRender(c) {
  const el = $("p-" + c);
  if (!el) return;
  const k = ziToday(),
    top = ziCard(c, k, "p");
  keepUI(
    () =>
      (el.innerHTML =
        '<div class="az zi-page"><h1>' +
        AZ_DEF[c][0] +
        "</h1>" +
        (top ? ziBox("Azi", top) : "") +
        ZI_PAGE[c](k) +
        "</div>"),
    ziStale(el),
    [el.id],
  );
}
function ziRefresh() {
  if (mtab == "a") azRender();
  else if (ziIsPage(mtab)) ziPageRender(mtab.slice(2));
}
// Salvează și redesenează. Orarul și Mâncarea se redesenează oricum când revii pe ele.
function ziDone() {
  ttDirty = true;
  save();
  ziRefresh();
}
// ===== Acțiuni (aceleași în Azi și în taburi) =====
function ziClick(e) {
  const b = e.target.closest("[data-zi]");
  if (!b) return false;
  const a = b.dataset.zi,
    v = +b.dataset.v,
    k = ziToday(),
    q = ziDay(k),
    lim = (x, hi) => Math.max(0, Math.min(hi, x));
  if (a == "sleep") ziSet(k, "sl", q.sl == null ? ziSleepGoal() : lim(q.sl + v * 0.5, 16));
  else if (a == "read") ziSet(k, "rd", lim((q.rd || 0) + v * 5, 2000) || null);
  else if (a == "water") {
    const f = ND(),
      n = lim(ziWater(k) + v, 50);
    if (n) f.water[k] = n;
    else delete f.water[k];
  } else if (a == "scale") ziSet(k, b.dataset.f, q[b.dataset.f] == v ? null : v);
  else if (a == "top") {
    const t = q["t" + v];
    if (!t) {
      // Fără text nu e nimic de bifat: mergem în câmp.
      b.parentNode.querySelector("input").focus();
      return true;
    }
    ziSet(k, "t" + v, { x: t.x, ok: t.ok ? 0 : 1 });
  } else if (a == "hab") {
    const d = b.dataset.d,
      hb = Object.assign({}, ziDay(d).hb);
    if (hb[v]) delete hb[v];
    else hb[v] = 1;
    ziSet(d, "hb", Object.keys(hb).length ? hb : null);
  } else if (a == "goal") {
    const g = ZD().goal.find((x) => x.id == v);
    if (g) g.ok = g.ok ? 0 : 1;
  } else if (a == "del") {
    const f = b.dataset.f,
      o = f == "dl" ? S : ZD(),
      old = o[f].find((x) => x.id == v);
    o[f] = o[f].filter((x) => x.id != v);
    ziDone();
    undoToast("Șters", () => {
      const now = f == "dl" ? S : ZD();
      if (old) now[f] = [...(now[f] || []), old];
      ziDone();
    });
    return true;
  }
  ziDone();
  return true;
}
// Textele se salvează când ieși din câmp, fără redesenare: altfel apăsarea care a urmat ar nimeri un buton înlocuit.
function ziChange(e) {
  const f = e.target.dataset && e.target.dataset.zf;
  if (!f) return;
  const k = ziToday(),
    v = e.target.value.trim();
  if (/^t\d$/.test(f)) ziSet(k, f, v ? { x: san(v, 80), ok: (ziDay(k)[f] || {}).ok || 0 } : null);
  else if (f == "ln") ziSet(k, "ln", san(v, 280));
  else if (f == "bk") ZD().bk = san(v, 80);
  else if (f == "rdg") ZD().rdg = num(v || NaN, 1, 500, ziReadGoal());
  else if (f == "slg") ZD().slg = num(v || NaN, 4, 12, ziSleepGoal());
  else {
    const g = ZD().goal.find((x) => "g" + x.id == f);
    if (g) {
      g.next = san(v, 80);
      g.ok = 0;
    }
  }
  save();
}
function ziSubmit(e) {
  const f = e.target.dataset && e.target.dataset.zform;
  if (!f) return;
  e.preventDefault();
  const i = e.target.querySelector("input"),
    v = i.value.trim();
  if (!v) return i.focus();
  if (f == "dl") {
    const d = $("p-dld").value;
    if (!isK(d)) return $("p-dld").focus();
    DL().push({ id: Date.now(), name: san(v, 60), d });
  }
  i.value = "";
  if (f == "in") return ziCapture(v);
  if (f == "hab") ZD().hab.push({ id: Date.now(), n: san(v, 60) });
  if (f == "goal") ZD().goal.push({ id: Date.now(), n: san(v, 80), next: "", ok: 0 });
  ziDone();
}
$("pgs").onclick = ziClick;
[$("az"), $("pgs")].forEach((el) => {
  el.addEventListener("change", ziChange);
  el.addEventListener("submit", ziSubmit);
});
