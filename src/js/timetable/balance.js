// Echilibrul săptămânii: observații despre încărcare, pauze, odihnă și termene (vezi docs/agents/spec-balance.md).
// Descrie programul, nu persoana. Nimic nu se adaugă și nimic nu se deschide automat.

// Pragurile implicite și limitele lor: [implicit, minim, maxim]. Orele sunt zecimale (22.5 = 22:30).
const balDef = {
  day: [10, 4, 20], // ore programate pe zi
  run: [4, 1, 12], // ore fără pauză
  gap: [30, 5, 120], // pauza minimă, în minute
  late: [22, 18, 24], // de la ce oră e „seara târziu”
  rest: [10, 4, 16], // odihna minimă între zile, în ore
  streak: [6, 2, 14], // zile la rând cu activități
  dlN: [3, 2, 10], // câte termene...
  dlD: [3, 1, 7], // ...în câte zile
  eve: [18, 12, 23], // începutul serii
  study: [90, 30, 240], // lungimea blocului de studiu, în minute
};
const balLabels = {
  day: "Ore pe zi",
  run: "Ore fără pauză",
  gap: "Pauză minimă (min)",
  late: "Seara târziu (ora)",
  rest: "Odihnă minimă (ore)",
  streak: "Zile la rând",
  dlN: "Termene",
  dlD: "în zile",
  eve: "Început seară (ora)",
  study: "Bloc studiu (min)",
};
const BAL_WEEKS = 20,
  BAL_PER_WEEK = 20,
  balKeyRe = /^[a-z-]{3,24}(@[0-6])?$/,
  balDateRe = /^\d{4}-\d\d-\d\d$/;

// Validează setările echilibrului (S.cfg.bal): { on, th: {prag: număr}, dis: {"YYYY-MM-DD": [chei]} }.
// Pragurile în afara limitelor se scot (se folosește implicitul); ascunderile se păstrează pentru ultimele 20 de săptămâni.
function balCleanCfg(d) {
  d = d && typeof d == "object" ? d : {};
  const th = {},
    dis = {},
    t = d.th && typeof d.th == "object" ? d.th : {};
  for (const k in balDef) {
    const v = typeof t[k] == "number" ? t[k] : NaN,
      [, lo, hi] = balDef[k];
    if (Number.isFinite(v) && v >= lo && v <= hi) th[k] = Math.round(v * 4) / 4;
  }
  const ds = d.dis && typeof d.dis == "object" && !Array.isArray(d.dis) ? d.dis : {};
  Object.keys(ds)
    .filter((k) => balDateRe.test(k) && Array.isArray(ds[k]))
    .sort()
    .slice(-BAL_WEEKS)
    .forEach((k) => {
      const a = [...new Set(ds[k].filter((x) => typeof x == "string" && balKeyRe.test(x)))].slice(0, BAL_PER_WEEK);
      if (a.length) dis[k] = a;
    });
  return { on: d.on !== false, th, dis };
}
const balCfg = () => (S.cfg && typeof S.cfg == "object" && S.cfg.bal) || {},
  balOn = () => balCfg().on !== false;
function balTh() {
  const t = balCfg().th || {},
    o = {};
  for (const k in balDef) o[k] = typeof t[k] == "number" ? t[k] : balDef[k][0];
  return o;
}

// Formatare: 9.5 → „9,5”, 8.25 → „08:15”, indice absolut de zi → „dd.mm”.
const balN = (n) => String(Math.round(n * 2) / 2).replace(".", ","),
  balHm = (t) => {
    const m = Math.round(t * 60);
    return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  },
  balFd = (i) => fd(new Date(B0 + i * DAY));

const balIsExam = (x) => !!x.xm || (x.k != "Personal" && !!(S.exam || {})[x.od + "|" + x.key]);
// Ce contează ca angajament real: fără laboratoare-fantomă și fără originalele anulate/mutate. Orele din zilele
// libere/vacanță nu se țin (ca în render), în afară de examene și mutări. Activitățile personale (și sala) contează.
function balReal(w, x) {
  if (x.g || x.xc) return false;
  return x.k == "Personal" || !off(w, x.d) || balIsExam(x) || !!x.mv;
}
// Intervalele [s, e] pe fiecare zi a săptămânii w (7 liste, sortate). În afara semestrului: zile goale.
function balDays(w) {
  const r = [...Array(7)].map(() => []);
  if (w < 0 || w >= NW) return r;
  items(w).forEach((x) => {
    if (balReal(w, x)) r[x.d].push([x.s, x.e]);
  });
  r.forEach((a) => a.sort((p, q) => p[0] - q[0]));
  return r;
}
// Unește intervalele; două blocuri se lipesc dacă pauza dintre ele e mai mică decât `gap` (ore).
// Cu gap = 0 se lipesc doar cele care se ating sau se suprapun (reuniunea).
function balMerge(iv, gap) {
  const o = [];
  iv.slice()
    .sort((p, q) => p[0] - q[0])
    .forEach(([s, e]) => {
      const l = o[o.length - 1];
      if (l && (gap > 0 ? s - l[1] < gap : s <= l[1])) l[1] = Math.max(l[1], e);
      else o.push([s, e]);
    });
  return o;
}
const balLoad = (iv) => balMerge(iv, 0).reduce((n, [s, e]) => n + e - s, 0);

// Termenele (S.dl) și examenele din săptămânile w0..w1, ca indici absoluți de zi: [{ i, name }].
function balDue(w0, w1) {
  const r = [];
  (S.dl || []).forEach((q) => {
    const i = q && typeof q.d == "string" ? dayIndex(q.d) : -1;
    if (i >= 0) r.push({ i, name: q.name });
  });
  for (let w = Math.max(0, w0); w <= Math.min(NW - 1, w1); w++)
    items(w).forEach((x) => {
      if (!x.g && !x.xc && balIsExam(x)) r.push({ i: w * 7 + x.d, name: nm(x) });
    });
  return r;
}

// k = cheia de ascundere (regula + ziua), ca „✕” să ascundă doar rândul respectiv.
const balObj = (id, sev, d, msg, tip) => ({ id, sev, d, msg, tip: tip || "", k: id + (d == null ? "" : "@" + d) });

// Toate observațiile pentru săptămâna w, fără filtrul de ascundere. `from` = prima zi pentru observațiile pozitive.
function balAll(w, from) {
  const t = balTh(),
    W = balDays(w),
    nx = w < NW - 1 ? balDays(w + 1) : null,
    o = [];
  from = from || 0;
  // zi-plina
  W.forEach((iv, d) => {
    const n = balLoad(iv);
    if (n > t.day)
      o.push(
        balObj(
          "zi-plina",
          "atentie",
          d,
          D[d] + ": aproximativ " + balN(n) + " ore programate.",
          "Dacă se poate, mută ceva mai ușor pe altă zi și păstrează pauzele scurte.",
        ),
      );
  });
  // fara-pauza: cel mai lung bloc continuu al zilei (pauzele mai mici decât pragul nu despart blocurile)
  W.forEach((iv, d) => {
    const r = balMerge(iv, t.gap / 60).sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0];
    if (r && r[1] - r[0] > t.run)
      o.push(
        balObj(
          "fara-pauza",
          "atentie",
          d,
          D[d] + ", " + balHm(r[0]) + "–" + balHm(r[1]) + ": " + balN(r[1] - r[0]) + " ore fără o pauză mai lungă.",
          "Ia apă și o gustare; și 10 minute de mers între activități ajută.",
        ),
      );
  });
  // odihna-scurta (duminică → luni se uită în săptămâna următoare; nu și după ultima săptămână)
  let late = false,
    shortRest = false;
  W.forEach((iv, d) => {
    if (!iv.length) return;
    const end = Math.max(...iv.map((x) => x[1]));
    if (end < t.late) return;
    late = true;
    const next = d < 6 ? W[d + 1] : nx ? nx[0] : null;
    if (!next || !next.length) return;
    const s = Math.min(...next.map((x) => x[0])),
      rest = 24 - end + s;
    if (rest < t.rest) {
      shortRest = true;
      o.push(
        balObj(
          "odihna-scurta",
          "atentie",
          d,
          "Între " +
            D[d] +
            " seara (" +
            balHm(end) +
            ") și " +
            D[(d + 1) % 7] +
            " (" +
            balHm(s) +
            ") rămân doar " +
            balN(rest) +
            " ore.",
          "Pregătește lucrurile de dimineață din timp și culcă-te cât mai repede după.",
        ),
      );
    }
  });
  // termene-aglomerate: cea mai plină fereastră de dlD zile care începe în săptămâna aceasta
  const due = balDue(w, w + 1);
  let best = null;
  for (let d = 0; d < 7; d++) {
    const a = w * 7 + d,
      b = a + t.dlD - 1,
      n = due.filter((q) => q.i >= a && q.i <= b).length;
    if (n >= t.dlN && (!best || n > best.n)) best = { d, n, a, b };
  }
  if (best)
    o.push(
      balObj(
        "termene-aglomerate",
        "atentie",
        best.d,
        best.n + " termene între " + balFd(best.a) + " și " + balFd(best.b) + ".",
        "Începe cu cel mai apropiat; vezi blocurile de studiu propuse.",
      ),
    );
  // fara-zi-libera: șiruri de zile cu activități (săptămâna trecută + aceasta + următoarea) care ating săptămâna asta
  const occ = [w - 1, w, w + 1].flatMap((v) =>
    (v == w ? W : v == w + 1 && nx ? nx : balDays(v)).map((x) => x.length > 0),
  );
  let longest = 0;
  for (let i = 0; i < occ.length;) {
    if (!occ[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < occ.length && occ[j]) j++;
    if (i <= 13 && j - 1 >= 7) longest = Math.max(longest, j - i);
    i = j;
  }
  if (longest >= t.streak)
    o.push(
      balObj(
        "fara-zi-libera",
        "info",
        null,
        "Ai activități " + longest + " zile la rând.",
        "Încearcă să păstrezi măcar o jumătate de zi fără obligații.",
      ),
    );
  o.push(...balGym(w));
  // seri libere: nimic programat după ora `eve`
  const freeEve = W.map((iv) => !iv.some((x) => x[1] > t.eve));
  if (!freeEve.some(Boolean))
    o.push(
      balObj(
        "fara-seara-libera",
        "info",
        null,
        "Săptămâna aceasta nu ai nicio seară liberă.",
        "Poți păstra o seară pentru odihnă, chiar și scurtă.",
      ),
    );
  // pozitive
  if (late && !shortRest) o.push(balObj("somn-ok", "bine", null, "După turele de seară ai destul timp de odihnă."));
  const fe = freeEve.findIndex((f, d) => f && d >= from);
  if (fe >= 0)
    o.push(balObj("seara-libera", "bine", fe, "Ai o seară liberă " + D[fe].toLowerCase() + " — bună pentru odihnă."));
  const fz = W.findIndex((iv, d) => !iv.length && d >= from);
  if (fz >= 0) o.push(balObj("zi-libera", "bine", fz, D[fz] + " e complet liberă."));
  return o;
}
// Avertismentele pentru sală (docs/agents/spec-sala.md §4): blocurile cu kind "gym" din items(w).
// Suprapunere cu un curs/o tură; începe la mai puțin de 3 h după o tură care se termină la 21:00 sau mai târziu;
// mai puțin de 8 h între finalul antrenamentului și primul curs din ziua următoare. Câte unul pe zi și regulă.
const BAL_GY_LATE = 21,
  BAL_GY_AFTER = 3,
  BAL_GY_SLEEP = 8;
function balGym(w) {
  if (w < 0 || w >= NW) return [];
  const real = (v) => (v >= 0 && v < NW ? items(v).filter((x) => balReal(v, x)) : []),
    A = real(w),
    nx = real(w + 1),
    gym = (x) => x.k == "Personal" && x.kind == "gym",
    shift = (x) => x.k == "Personal" && x.kind != "gym" && isWorkShift(x),
    cls = (x) => x.k != "Personal",
    o = [],
    seen = new Set(),
    add = (id, d, msg, tip) => {
      if (seen.has(id + d)) return;
      seen.add(id + d);
      o.push(balObj(id, "atentie", d, msg, tip));
    };
  A.filter(gym)
    .sort((a, b) => a.d - b.d || a.s - b.s)
    .forEach((g) => {
      const d = g.d,
        when = D[d] + ", " + balHm(g.s) + "–" + balHm(g.e);
      const hit = A.find((y) => y.d == d && (cls(y) || shift(y)) && g.s < y.e && y.s < g.e);
      if (hit)
        add(
          "sala-suprapunere",
          d,
          when + ": sala se suprapune cu " + nm(hit) + ".",
          "Dacă se poate, mută antrenamentul într-un interval liber.",
        );
      // tura din aceeași zi sau din seara precedentă (ora de final raportată la ziua sălii)
      const prevDay = d > 0 ? A.filter((y) => y.d == d - 1) : real(w - 1).filter((y) => y.d == 6),
        ends = A.filter((y) => y.d == d && shift(y))
          .map((y) => y.e)
          .concat(prevDay.filter(shift).map((y) => y.e - 24)),
        late = ends.find((e) => e + (e < 0 ? 24 : 0) >= BAL_GY_LATE && g.s >= e && g.s - e < BAL_GY_AFTER);
      if (late != null)
        add(
          "sala-dupa-tura",
          d,
          when +
            ", după tura până la " +
            balHm(late < 0 ? late + 24 : late) +
            ": după o tură târzie recuperarea e mai grea.",
          "Poți alege un antrenament mai ușor sau altă zi.",
        );
      const next = (d < 6 ? A.filter((y) => y.d == d + 1) : nx.filter((y) => y.d == 0)).filter(cls);
      if (next.length) {
        const s = Math.min(...next.map((y) => y.s)),
          gap = 24 - g.e + s;
        if (gap < BAL_GY_SLEEP)
          add(
            "sala-curs-devreme",
            d,
            "Între sala de " +
              D[d] +
              " (" +
              balHm(g.e) +
              ") și cursul de " +
              D[(d + 1) % 7] +
              " (" +
              balHm(s) +
              ") rămân " +
              balN(gap) +
              " ore — mai puțin de 8 h până la curs.",
            "Dacă se poate, mută antrenamentul mai devreme.",
          );
      }
    });
  return o;
}
const balRank = { atentie: 0, info: 1, bine: 2 };
// Contract: observațiile pentru săptămâna w → [{ id, sev: "bine"|"info"|"atentie", d: indexul zilei sau null, msg, tip }].
// Întoarce toate observațiile neascunse, ordonate (atenție pe zile, apoi info, apoi pozitive); cardul arată balPick().
// Fiecare are și `k` (cheia de ascundere). Verificarea dezactivată → [].
function balObs(w) {
  if (!balOn() || !(w >= 0 && w < NW)) return [];
  const ti = typeof tIdx == "function" ? tIdx() : -1,
    from = Math.floor(ti / 7) == w ? ti % 7 : 0,
    hid = (balCfg().dis || {})[wkey(w)] || [];
  return balAll(w, from)
    .filter((x) => !hid.includes(x.k))
    .map((x, i) => [x, i])
    .sort(([a, i], [b, j]) => balRank[a.sev] - balRank[b.sev] || (a.d ?? 7) - (b.d ?? 7) || i - j)
    .map(([x]) => x);
}
// Maximum 3: întâi atenție (pe zile) și info, apoi cel mult o observație pozitivă dacă mai e loc.
function balPick(obs) {
  const r = obs.filter((x) => x.sev != "bine").slice(0, 3),
    g = obs.find((x) => x.sev == "bine");
  if (r.length < 3 && g) r.push(g);
  return r;
}

// Blocuri de studiu: pentru fiecare termen/examen din următoarele 7 zile, intervale libere de cel puțin `study`
// minute între 08:00 și 21:00 (cu 15 minute de rezervă în jurul activităților), de azi (T) până în ziua dinainte.
// Cel mult 2 pe termen; zilele mai ușoare au prioritate; niciodată într-o zi plină sau dimineața (înainte de 12:00)
// după o odihnă scurtă. Blocurile deja adăugate („Studiu · nume”) apar cu added: true.
// → [{ name, di (ziua termenului), j (ziua blocului), s, e, added }], indici absoluți de zi.
function balStudy(T, nowH) {
  if (!balOn() || !(T >= 0 && T < NW * 7)) return [];
  const t = balTh(),
    len = t.study / 60,
    cache = new Map(),
    week = (w) => (cache.has(w) ? cache.get(w) : cache.set(w, balDays(w)).get(w)),
    dayIv = (j) => (j < 0 || j >= NW * 7 ? [] : week(Math.floor(j / 7))[j % 7]),
    q4 = (x) => Math.ceil(x * 4 - 1e-9) / 4,
    taken = {},
    seen = new Set(),
    out = [];
  balDue(Math.floor(T / 7), Math.floor((T + 7) / 7))
    .filter((q) => q.i >= T && q.i <= T + 7)
    .filter((q) => !seen.has(q.i + "|" + q.name) && seen.add(q.i + "|" + q.name))
    .sort((a, b) => a.i - b.i)
    .forEach((q) => {
      const sn = balStudyName(q.name),
        have = (S.one || [])
          .filter((o) => o.name == sn && Array.isArray(o.days) && o.days.length)
          .map((o) => ({ o, j: dayIndex(o.wk) + o.days[0] }))
          .filter((x) => x.j >= T && x.j < q.i)
          .slice(0, 2);
      have.forEach(({ o, j }) => out.push({ name: q.name, di: q.i, j, s: o.s, e: o.e, added: true }));
      const cand = [];
      for (let j = T; j < q.i && j < NW * 7; j++) {
        const iv = dayIv(j).concat(taken[j] || []),
          load = balLoad(iv);
        if (load > t.day) continue;
        let lo = 8;
        if (j == T && nowH != null) lo = Math.max(lo, q4(nowH));
        const prev = dayIv(j - 1);
        if (iv.length && prev.length) {
          const pe = Math.max(...prev.map((x) => x[1]));
          if (pe >= t.late && 24 - pe + Math.min(...iv.map((x) => x[0])) < t.rest) lo = Math.max(lo, 12);
        }
        let cur = lo;
        for (const [a, b] of balMerge(
          iv.map(([s, e]) => [s - 0.25, e + 0.25]),
          0,
        )) {
          if (Math.min(a, 21) - cur >= len) break;
          cur = Math.max(cur, q4(b));
        }
        if (cur + len <= 21) cand.push({ j, s: cur, e: cur + len, load });
      }
      cand
        .sort((a, b) => a.load - b.load || a.j - b.j)
        .slice(0, Math.max(0, 2 - have.length))
        .sort((a, b) => a.j - b.j)
        .forEach((c) => {
          (taken[c.j] = taken[c.j] || []).push([c.s, c.e]);
          out.push({ name: q.name, di: q.i, j: c.j, s: c.s, e: c.e, added: false });
        });
    });
  return out;
}
const balStudyName = (n) => ttCut("Studiu · " + n, 80);
// Adaugă blocul propus ca activitate personală doar în săptămâna lui (S.one, ca adăugarea rapidă), apoi salvează.
function balAddStudy(x) {
  S.one.push({
    id: Date.now(),
    wk: wkey(Math.floor(x.j / 7)),
    name: balStudyName(x.name),
    kind: "personal",
    exam: 0,
    days: [x.j % 7],
    s: x.s,
    e: x.e,
    hue: null,
  });
  save();
  render();
}

// Cardul „Echilibru” (HTML pentru #bal). render() îl pune în pagină și păstrează ce <details> erau deschise.
let balSlots = [];
function balCard(w, obs) {
  const on = balOn(),
    th = balTh();
  let h = "";
  balSlots = [];
  if (on) {
    const pick = balPick(obs);
    h +=
      '<h2>Echilibru</h2><div class="bl-card">' +
      (pick.length
        ? pick
            .map(
              (x) =>
                '<div class="bl-obs ' +
                (x.sev == "atentie" ? "bl-warn" : x.sev == "bine" ? "bl-good" : "bl-info") +
                '"><span class="bl-ic" aria-hidden="true"></span><div class="bl-tx"><p>' +
                x.msg +
                "</p>" +
                (x.tip ? "<small>" + x.tip + "</small>" : "") +
                '</div><button type="button" class="bl-x" data-dis="' +
                x.k +
                '" title="Ascunde pentru săptămâna aceasta" aria-label="Ascunde pentru săptămâna aceasta">✕</button></div>',
            )
            .join("")
        : '<div class="bl-obs bl-none"><div class="bl-tx"><p>Săptămână echilibrată. Nimic de semnalat.</p></div></div>');
    const T = typeof tIdx == "function" ? tIdx() : -1;
    if (Math.floor(T / 7) == w) {
      const n = new Date();
      balSlots = balStudy(T, n.getHours() + n.getMinutes() / 60);
      h += balSlots
        .map(
          (x, i) =>
            '<div class="bl-study"><span>Pentru ' +
            x.name +
            " (" +
            balFd(x.di) +
            "): " +
            D[x.j % 7] +
            " " +
            balHm(x.s) +
            "–" +
            balHm(x.e) +
            (x.added ? "" : " liber") +
            ".</span>" +
            (x.added
              ? '<button type="button" disabled>Adăugat ✓</button>'
              : '<button type="button" data-add="' + i + '">Adaugă bloc de studiu</button>') +
            "</div>",
        )
        .join("");
    }
    h +=
      '<details class="bl-help" data-bl="help"><summary>Ajutor</summary><p>Dacă te simți copleșit, nu trebuie să te ' +
      "descurci singur. Vorbește cu cineva de încredere sau cu cabinetul de consiliere al universității. Linia " +
      'gratuită de sprijin emoțional ARPS: <a href="tel:0800801200"><b>0800 801 200</b></a>. În caz de urgență: ' +
      '<a href="tel:112"><b>112</b></a>.</p></details></div>';
  }
  h +=
    '<details class="bl-set" data-bl="set"><summary>Setări echilibru</summary>' +
    '<label class="bl-on"><input type="checkbox" id="balOn"' +
    (on ? " checked" : "") +
    " /> Verificare echilibru săptămânal</label>" +
    (on
      ? '<div class="bl-th"><b>Praguri</b>' +
        Object.keys(balDef)
          .map(
            (k) =>
              "<label>" +
              balLabels[k] +
              ' <input type="number" inputmode="decimal" data-th="' +
              k +
              '" min="' +
              balDef[k][1] +
              '" max="' +
              balDef[k][2] +
              '" step="' +
              (k == "gap" || k == "study" ? 5 : k == "streak" || k == "dlN" || k == "dlD" ? 1 : 0.5) +
              '" value="' +
              th[k] +
              '" /></label>',
          )
          .join("") +
        '<button type="button" id="balReset">Resetează la implicit</button></div>'
      : "") +
    "</details>";
  return h;
}
// Zilele cu observații „atenție” → { zi: mesaj }, pentru punctul de pe grilă.
function balDots(obs) {
  const r = {};
  obs.forEach((x) => {
    if (x.sev == "atentie" && x.d != null) r[x.d] = r[x.d] ? r[x.d] + " " + x.msg : x.msg;
  });
  return r;
}

// Scrie setările trecând prin balCleanCfg, apoi salvează și redesenează.
function balSet(f) {
  const c = CD(),
    b = balCleanCfg(c.bal);
  f(b);
  c.bal = balCleanCfg(b);
  save();
  render();
}
const balBox = $("bal");
if (balBox) {
  balBox.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.dis) {
      const k = b.dataset.dis;
      balSet((c) => (c.dis[wkey(wk)] = (c.dis[wkey(wk)] || []).concat(k)));
    } else if (b.dataset.add != null) {
      const x = balSlots[+b.dataset.add];
      if (x && !x.added) balAddStudy(x);
    } else if (b.id == "balReset") balSet((c) => (c.th = {}));
  });
  balBox.addEventListener("change", (e) => {
    const i = e.target;
    if (i.id == "balOn") balSet((c) => (c.on = i.checked));
    else if (i.dataset && i.dataset.th) balSet((c) => (c.th[i.dataset.th] = parseFloat(i.value)));
  });
}
