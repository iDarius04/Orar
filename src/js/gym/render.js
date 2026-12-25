// Sală: pagina (cifrele săptămânii, ce urmează, progresul, istoricul, planul, programele) și antrenamentul în curs.
// Panourile sunt în gym/sheets.js.
// Starea de interfață. Ce ține de antrenamentul în curs (id … rest) se scrie și în marcajul lui de pe dispozitiv, ca după
// o reîncărcare să continui de unde ai rămas: draft = valorile încă nebifate, extra = seriile în plus, cur = exercițiul
// deschis, warm = setul următor e de încălzire, rest = pauza: { end: când se termină, len: cât ține, în secunde, over }.
const GY_UI = () => ({ id: 0, draft: {}, extra: {}, cur: 0, warm: 0, rest: null }),
  gyUI = Object.assign(GY_UI(), { range: 8, log: 6, more: false, at: {} });
const gyWhen = (d) => {
    const n = azDiff(mtoday(), d);
    return n > -2 ? azWhen(n) : n > -7 ? D[kDow(d)].toLowerCase() : kShort(d);
  },
  gyDur = (h) => azDur(h * 60),
  gyClk = (s) => Math.floor(s / 60) + ":" + azP2(Math.floor(s % 60)),
  // Un set: „8 × 60 kg”; la greutatea corpului „8 × corp + 5 kg”; la planșă „45 s”.
  gyLoad = (kg, x) => (x && (x.bw || x.sec) ? (kg ? "corp + " + gyKg(kg) + " kg" : "corp") : gyKg(kg) + " kg"),
  // Același text, în două bucăți: cifra mare și restul.
  gyTwo = (t, x) =>
    x && x.sec ? [t[0] + " s", t[1] ? " cu " + gyKg(t[1]) + " kg" : ""] : [t[0], " × " + gyLoad(t[1], x)],
  gySet = (t, x) => gyTwo(t, x).join(""),
  // Mai multe seturi cu aceeași greutate se scriu scurt: „60 kg: 8, 8, 7”.
  gySets = (st, x) =>
    !x.sec && st.every((t) => t[1] == st[0][1])
      ? gyLoad(st[0][1], x) + ": " + st.map((t) => t[0]).join(", ")
      : st.map((t) => gySet(t, x)).join(", "),
  gyReps = (r, x) => (r[0] == r[1] ? r[0] : r[0] + "–" + r[1]) + (x && x.sec ? " s" : ""),
  gyLastUsed = (pl) => {
    const s = gySesSorted().filter((x) => x.pl == pl);
    return s.length ? s[s.length - 1].d : null;
  },
  gyCount = (s) => s.ex.reduce((n, r) => n + gyWork(r.st).length, 0),
  gyName = (s) => (s.pl && gyDay(s.pl) ? gyDay(s.pl).n : "Antrenament liber"),
  // Toate zilele de antrenament: programele tale, apoi cele de pornire.
  gyDays = () => [...GD().pl.map((p) => ({ id: p.id, n: p.name, it: p.it })), ...GY_TPL.flatMap((p) => p.days)],
  // Zilele săptămânii (luni–duminică) în care e ziua d.
  gyWeek = (d) => [...Array(7)].map((_, i) => nshift(d, i - kDow(d))),
  // Sala dintr-o zi așa cum e în orar, cu mutările și anulările de acolo: [{ s, e, pl: ziua de program sau 0 }].
  gyOn = (k) =>
    azDay(k)
      .filter((x) => x.kind == "gym")
      .map((x) => {
        const q = GD().sch.find((y) => (x.x ? y.id == x.x.gy : y.dow == kDow(k) && Math.abs(y.s - x.s) < 0.01));
        return { s: x.s, e: x.e, pl: q && q.pl && gyDay(q.pl) ? q.pl : 0 };
      });
function gyRender() {
  const live = gyLive();
  if (live) gyKeep(live.id);
  paint($("gy"), live ? gyLivePage(live) : gyHome());
  gyTick();
}
// ===== Pagina obișnuită =====
function gyHome() {
  const g = GD(),
    today = mtoday(),
    plan = gyOn(today)[0];
  return `<header class="ph"><div class="tt"><h1>Sală</h1><p class="sub">${plan ? `Azi la ${hm(plan.s)}: ${plan.pl ? esc(gyDay(plan.pl).n) : "antrenament"}` : "Nimic planificat azi"}</p></div></header>${gyKpis(g, today)}<div class="cols"><div class="lane">${gyNextHtml(today)}${gyProgHtml()}${gyLogHtml()}</div><aside class="notes">${gyPlanHtml(g, today)}${gyVolHtml(today)}${gyPlsHtml(g)}<section><label class="ck"><input type="checkbox" data-ch="gyTm"${g.set.tm ? " checked" : ""}>Cronometru de pauză după fiecare set</label><details data-k="gysafe"><summary>Siguranță</summary><ul class="gysf">${GY_SAFE.map((t) => `<li>${t}</li>`).join("")}</ul></details></section></aside></div>`;
}
// Cifrele săptămânii. Fără niciun antrenament și fără plan nu e nimic de numărat.
function gyKpis(g, today) {
  const ses = gySesSorted(),
    last = ses[ses.length - 1];
  if (!last && !g.sch.length) return "";
  const of = (w) => ses.filter((s) => s.d >= w[0] && s.d <= w[6]),
    wk = gyWeek(today),
    plan = wk.map((d) => gyOn(d).length),
    all = plan.reduce((n, x) => n + x, 0),
    sets = [...Array(8)].map((_, i) => {
      const w = gyWeek(nshift(today, 7 * (i - 7))),
        v = of(w).reduce((n, s) => n + gyCount(s), 0);
      return { v, on: i == 7, tip: `${kShort(w[0])} – ${kShort(w[6])}: ${plural(v, "set", "seturi")}` };
    }),
    rec = gyRecord(ses, today);
  return vzKpis([
    {
      l: "Antrenamente",
      v: vzNum(of(wk).length, all ? " din " + all : ""),
      s: "săptămâna asta",
      viz: gyWeekHtml(wk, of(wk), today, plan),
    },
    {
      l: "Seturi",
      v: vzNum(sets[7].v),
      s: `săptămâna asta, ${sets[6].v} în cea trecută`,
      viz: ses.length ? vzBars(sets, { h: 30, a: "Seturi pe săptămână" }) : "",
    },
    last && {
      l: "Ultimul antrenament",
      v: vzNum(cap(gyWhen(last.d))),
      s: `${esc(gyName(last))}, ${plural(gyCount(last), "set", "seturi")}${gyLong(last)}`,
      at: `data-do="gySes" data-v="${last.id}"`,
    },
    rec && {
      l: "Record recent",
      v: vzNum(...rec.v),
      s: `${esc(gyExName(rec.e))}, ${gyWhen(rec.d)}`,
      at: `data-do="gyProg" data-v="${rec.e}"`,
    },
  ]);
}
const gyLong = (s) => (s.e != null && s.s != null ? ", " + gyDur(s.e - s.s) : "");
// Săptămâna, zi cu zi: plin = făcut, contur = pus în orar.
function gyWeekHtml(wk, ses, today, on) {
  const did = (d) => ses.some((s) => s.d == d),
    names = (l) => andList(l.map((d) => D[kDow(d)].toLowerCase())),
    done = wk.filter(did),
    plan = wk.filter((d, i) => !did(d) && on[i]);
  return `<span class="gywk" role="img" aria-label="${[done.length && "Făcute: " + names(done), plan.length && "În orar: " + names(plan)].filter(Boolean).join(". ") || "Nimic în săptămâna asta"}">${wk.map((d, i) => `<i class="${did(d) ? "ok" : plan.includes(d) ? "pl" : ""}${d == today ? " on" : ""}">${DS[i][0]}</i>`).join("")}</span>`;
}
// Cel mai nou record din ultimele patru săptămâni: { e, d, v: [cifra, unitatea] }.
function gyRecord(ses, today) {
  const from = nshift(today, -28);
  for (let i = ses.length - 1; i >= 0 && ses[i].d >= from; i--) {
    const p = gyPRs(ses[i])[0];
    if (!p) continue;
    const x = gyEx(p.e) || {},
      sets = (s) => gyWork(s.ex.filter((r) => r.e == p.e).flatMap((r) => r.st)),
      old = ses.slice(0, i).flatMap(sets),
      top = (l) => l.reduce((m, t) => (!m || t[0] > m[0] ? t : m), null),
      st = sets(ses[i]),
      // Setul care a făcut recordul: cel mai bun, cel mai greu sau cel cu mai multe repetări decât înainte la greutatea lui.
      b =
        p.t == "1RM"
          ? gyBest(st, x)
          : top(
              p.t == "kg"
                ? st.filter((t) => t[1] == p.v)
                : st.filter((t) => {
                    const was = old.filter((q) => q[1] == t[1]);
                    return was.length && was.every((q) => q[0] < t[0]);
                  }),
            ) || gyBest(st, x),
      [reps, kg] = b.reps == null ? b : [b.reps, b.kg];
    return { e: p.e, d: ses[i].d, v: x.sec ? [reps, "s"] : x.bw && !kg ? [reps, "rep."] : gyBig(reps, kg, x) };
  }
  return null;
}
const gyBig = (reps, kg, x) => [reps + " × " + (x.bw ? "+" : "") + gyKg(kg), "kg"];
// Ce urmează: antrenamentul din orar (azi, dacă nu i-a trecut ora, sau în cel mult o săptămână), altfel ziua care vine după ultima făcută.
function gyNext(today) {
  const ses = gySesSorted(),
    last = ses[ses.length - 1],
    turn = last && last.pl ? gyTurn(last.pl) : 0;
  for (let i = last && last.d == today ? 1 : 0; i < 8; i++) {
    const q = gyOn(nshift(today, i)).find((x) => i || x.e > gyHour());
    if (q) return { n: i, d: nshift(today, i), s: q.s, dur: Math.round((q.e - q.s) * 60), id: q.pl || turn };
  }
  return { id: turn, last };
}
// Ziua de după `pl` în același program (A, B, apoi din nou A); programele tale se urmează unul pe altul.
function gyTurn(pl) {
  const l = [...GY_TPL.map((p) => p.days.map((d) => d.id)), GD().pl.map((p) => p.id)].find((q) => q.includes(pl));
  return l ? l[(l.indexOf(pl) + 1) % l.length] : 0;
}
function gyNextHtml(today) {
  const n = gyNext(today),
    d = n.id && gyDay(n.id),
    when = n.d ? `${cap(n.n < 2 ? azWhen(n.n) : D[kDow(n.d)])}, ${hm(n.s)}, ${n.dur} min` : "";
  return `<section class="card gynx"><div class="gynt"><div class="g"><h2>${when || n.last ? "Următorul antrenament" : "Primul antrenament"}</h2><p class="gyb">${d ? esc(d.n) : when ? "La alegere" : "Alege o zi dintr-un program"}</p><p class="mut">${
    when ||
    (d
      ? `Vine după ${esc(gyName(n.last))}, făcut ${gyWhen(n.last.d)}`
      : "Aplicația ține minte greutățile și îți spune când să mai urci.")
  }</p></div><div class="gyna">${btn("gyStart", d ? "Începe " + esc(d.n) : "Alege antrenamentul", `data-v="${d ? d.id : 0}"`, "pri")}${d ? btn("gyStart", "Alt antrenament") : ""}${btn("gyFree", "Antrenament liber")}</div></div>${d && d.it.length ? `<ul class="gyex">${d.it.map(gyAim).join("")}</ul>` : ""}</section>`;
}
// Un exercițiu din antrenamentul care urmează, cu greutatea propusă și motivul ei.
function gyAim(r) {
  const x = gyEx(r.e) || {},
    sug = x.sec ? null : gySuggest(r.e, r.r[0], r.r[1], r.n, 0);
  return `<li class="li"><span class="g">${esc(gyExName(r.e))}<small>${r.n} × ${gyReps(r.r, x)}${sug ? ", " + sug.why : ""}</small></span>${
    sug
      ? `<b class="r d">${x.bw && !sug.kg ? plural(Math.max(...sug.reps), "repetare", "repetări") : gyLoad(sug.kg, x)}</b>`
      : ""
  }</li>`;
}
// Progresul la fiecare exercițiu: cel mai bun set și linia ultimelor antrenamente. Apăsat, deschide graficul mare.
function gyProgHtml() {
  const seen = new Map();
  gySesSorted().forEach((s) => s.ex.forEach((r) => gyWork(r.st).length && seen.set(r.e, s.d)));
  if (!seen.size) return "";
  const all = [...seen].sort((a, b) => b[1].localeCompare(a[1])),
    show = gyUI.more ? all : all.slice(0, 6);
  return `<section class="card"><h2>Progres</h2><ul class="gypr">${show
    .map(([e, d]) => {
      const x = gyEx(e) || {},
        b = gyTop(e),
        pts = gyChartData(e).pts.slice(-12);
      return `<li data-k="gx${e}"><button type="button" data-do="gyProg" data-v="${e}"><span class="n">${esc(gyExName(e))}</span><span class="v"><b class="d">${b ? gySet([b.reps, b.kg], x) : ""}</b><small>${gyWhen(d)}</small></span><span class="sp" aria-hidden="true">${pts.length > 1 ? vzLine(pts, { h: 34, zero: false, area: false }) : ""}</span></button></li>`;
    })
    .join(
      "",
    )}</ul>${all.length > 6 ? btn("gyProgAll", gyUI.more ? "Arată mai puține" : `Toate exercițiile (${all.length})`, "", "lk") : ""}</section>`;
}
// Cel mai bun set din tot istoricul unui exercițiu.
const gyTop = (e) => gyHist(e).reduce((m, y) => (!m || y.best.v > m.v ? y.best : m), null);
function gyLogHtml() {
  const all = gySesSorted().reverse();
  return `<section class="card"><h2>Antrenamente</h2>${
    all.length
      ? `<ul>${all
          .slice(0, gyUI.log)
          .map((s) => {
            const pr = gyPRs(s).length;
            return `<li data-k="gs${s.id}"><button type="button" class="li" data-do="gySes" data-v="${s.id}"><span class="g"><b>${esc(gyName(s))}</b><small>${cap(gyWhen(s.d))}, ${plural(gyCount(s), "set", "seturi")}${gyLong(s)}</small></span>${pr ? `<span class="r good">${plural(pr, "record", "recorduri")}</span>` : ""}</button></li>`;
          })
          .join("")}</ul>${all.length > gyUI.log ? btn("gyLogMore", `Arată mai multe (${all.length})`, "", "lk") : ""}`
      : `<p class="empty">Niciun antrenament încă. După primul vezi aici seturile, durata și recordurile.</p>`
  }</section>`;
}
// Zilele de sală puse în orar.
function gyPlanHtml(g, today) {
  const wk = gyWeek(today),
    did = (dow) => gySesSorted().some((s) => s.d == wk[dow]);
  return `<section><h2>Planul săptămânii</h2>${
    g.sch.length
      ? `<ul>${g.sch
          .slice()
          .sort((a, b) => a.dow - b.dow || a.s - b.s)
          .map((x) => {
            const d = x.pl && gyDay(x.pl);
            return `<li class="li" data-k="gp${x.id}"><i class="gyd${did(x.dow) ? " ok" : ""}">${did(x.dow) ? ic("ok") + '<span class="sr">Făcut săptămâna asta: </span>' : ""}</i><span class="g"><b>${D[x.dow]}, ${hm(x.s)}</b><small>${d ? esc(d.n) + ", " : ""}${x.dur} min</small></span>${icBtn("gyUnplan", "del", "Scoate din orar", `data-v="${x.id}"`)}</li>`;
          })
          .join("")}</ul>`
      : `<p class="mut">Pune zilele de sală în orar și le vezi lângă cursuri și ture.</p>`
  }<details data-k="gyplan"><summary>Adaugă o zi</summary><form data-form="gyPlan" class="stack"><div class="fr"><label class="fl">Ziua<select name="w">${D.map((d, i) => opt(i, d, 0)).join("")}</select></label><label class="fl">Ora<input type="time" name="t" value="18:00"></label></div><div class="fr"><label class="fl">Minute<input type="number" name="m" inputmode="numeric" min="15" max="240" step="5" value="75"></label><label class="fl">Antrenamentul<select name="p">${opt(0, "oricare", 0)}${gyDays()
    .map((d) => opt(d.id, esc(d.n), 0))
    .join(
      "",
    )}</select></label></div>${moErr("gyplanerr")}<button type="submit" class="btn pri">Pune în orar</button></form></details></section>`;
}
// Seturile pe grupe musculare; zona din spatele barelor = 10–20, cât se recomandă de obicei. La început de săptămână,
// când încă n-ai lucrat, arată săptămâna trecută.
function gyVolHtml(today) {
  const has = (v) => Object.keys(GY_GR).filter((k) => v[k]),
    now = gyWeekVol(today),
    v = has(now).length ? now : gyWeekVol(nshift(today, -7)),
    ks = has(v),
    W = Math.max(25, ...ks.map((k) => v[k]));
  if (!ks.length) return "";
  return `<section><div class="sh"><h2>Seturi pe grupe</h2><span class="st">săptămâna ${v === now ? "asta" : "trecută"}</span></div><ul class="gyv" style="--a:${(10 / W) * 100}%;--b:${(20 / W) * 100}%">${ks
    .map(
      (k) =>
        `<li><span>${GY_GR[k][0]}</span><span class="tr">${vzMeter(v[k] / W, { a: plural(v[k], "set", "seturi") })}</span><b class="d">${v[k]}</b></li>`,
    )
    .join(
      "",
    )}</ul><p class="st">Zona din spatele barelor arată 10–20 de seturi, cât se recomandă de obicei pe grupă.</p></section>`;
}
function gyPlsHtml(g) {
  return `<section class="gyps"><h2>Programe</h2>${
    g.pl.length
      ? `<h3>Ale tale</h3><ul>${g.pl.map((p) => gyDayRow({ id: p.id, n: p.name, it: p.it })).join("")}</ul>`
      : ""
  }${GY_TPL.map(
    (p) =>
      `<details data-k="gt${p.id}"><summary><span>${p.n}<small>${cap(p.lvl)}</small></span></summary><ul>${p.days.map(gyDayRow).join("")}</ul></details>`,
  ).join("")}<p>${btn("gyNewPl", ic("plus") + "Program nou")}</p></section>`;
}
function gyDayRow(d) {
  const last = gyLastUsed(d.id);
  return `<li class="li" data-k="gd${d.id}"><button type="button" class="g" data-do="gyDay" data-v="${d.id}"><b>${esc(d.n)}</b><small>${plural(d.it.length, "exercițiu", "exerciții")}${last ? ", făcut " + gyWhen(last) : ""}</small></button>${btn("gyStart", "Începe", `data-v="${d.id}" aria-label="Începe ${esc(d.n)}"`)}</li>`;
}

// ===== Antrenamentul în curs =====
// Pe ecran e un singur exercițiu mare, cu setul de acum; celelalte stau în listă. Cadranele și butoanele rămân pe loc de la
// un set la altul, ca să le nimerești fără să te uiți.
// Starea antrenamentului: o citește din marcaj la prima desenare, apoi o ține la zi acolo.
function gyKeep(id) {
  const m = gyLiveGet();
  if (!m) return;
  if (gyUI.id != id) Object.assign(gyUI, GY_UI(), m.ui, { id });
  const ui = {};
  for (const k in GY_UI()) ui[k] = gyUI[k];
  if (!eq(ui, m.ui)) gyLiveSet(Object.assign(m, { ui }));
}
// Valorile propuse pentru setul de lucru `i`: ce ai scris tu; altfel data trecută; dacă azi lucrezi cu altă greutate
// decât atunci (sau e prima dată), ultimul set de azi; altfel minimul din program. i = "w": setul de încălzire, care
// pornește de la jumătate din greutatea de lucru.
function gyPre(s, row, i) {
  const k = row.e + ":" + i,
    today = gyWork(gyDone(s, row));
  if (gyUI.draft[k]) return gyUI.draft[k];
  if (i == "w") {
    const x = gyEx(row.e) || { inc: 2.5 },
      v = gyPre(s, row, today.length);
    return [v[0], x.bw || x.sec ? 0 : Math.round(v[1] / 2 / x.inc) * x.inc];
  }
  const last = gyLast(row.e, s.id),
    was = (n) => last.st[Math.min(n, last.st.length - 1)],
    t = today[today.length - 1];
  if (last && (!t || t[1] == was(today.length - 1)[1])) return [was(i)[0], was(i)[1]];
  return t ? [t[0], t[1]] : [row.r[0], row.kg || 0];
}
const gyDone = (s, row) => {
    const r = s.ex.find((y) => y.e == row.e);
    return r ? r.st : [];
  },
  gyPend = (s, row) => Math.max(0, row.n + (gyUI.extra[row.e] || 0) - gyWork(gyDone(s, row)).length),
  // Exercițiul deschis: cel ales de tine, altfel primul la care mai ai seturi.
  gyCur = (s, rows) =>
    rows.find((r) => r.e == gyUI.cur) || rows.find((r) => gyPend(s, r)) || rows[rows.length - 1] || null,
  // Următorul exercițiu cu seturi rămase: după cel deschis, apoi de la început.
  gyThen = (s, rows, cur) => {
    const i = rows.indexOf(cur);
    return [...rows.slice(i + 1), ...rows.slice(0, i)].find((r) => gyPend(s, r)) || null;
  };
function gyLivePage(s) {
  const m = gyLiveGet() || {},
    rows = gyLiveRows(s),
    cur = gyCur(s, rows),
    q = rows.map((row) => ({ d: gyWork(gyDone(s, row)).length, p: gyPend(s, row) })),
    left = q.reduce((n, x) => n + x.p, 0),
    done = q.reduce((n, x) => n + x.d, 0);
  return `<header class="ph gylh"><div class="tt"><h1>${esc(gyName(s))}</h1><p class="sub"><span class="d" id="gyclk" data-t0="${m.t0 || Date.now()}">0:00</span>, ${left ? "mai ai " + plural(left, "set", "seturi") : rows.length ? "toate seturile sunt făcute" : "adaugă primul exercițiu"}</p></div><div class="tools">${btn("gyFinish", "Termină antrenamentul", "", rows.length && !left ? "pri" : "")}</div>${rows.length ? `<div class="gypb" role="img" aria-label="${done} din ${plural(done + left, "set", "seturi")}">${q.map((x, i) => `<i${rows[i] === cur ? ' class="on"' : ""} style="--n:${x.d + x.p};--p:${vzR((x.d / (x.d + x.p || 1)) * 100)}%"></i>`).join("")}</div>` : ""}</header><div class="cols gylive"><div class="lane">${cur ? gyExHtml(s, cur, rows) : `<section class="card"><p class="empty">Alege primul exercițiu. Seturile se salvează pe rând, imediat ce le bifezi.</p>${btn("gyPick", ic("plus") + "Adaugă un exercițiu", "", "pri")}</section>`}</div><aside class="notes">${gyRestHtml(s, rows, cur)}${rows.length ? gyLineup(s, rows, cur) : ""}</aside></div>`;
}
function gyExHtml(s, row, rows) {
  const x = gyEx(row.e) || { name: "Exercițiu șters", inc: 2.5 },
    st = gyDone(s, row),
    work = gyWork(st).length,
    pend = gyPend(s, row),
    last = gyLast(row.e, s.id),
    box = (t, at, cls, pre) => {
      const [a, b] = gyTwo(t, x);
      return `<li class="${cls}" ${at}>${pre[0]}<b>${a}</b><small>${b}${t[2] ? " încălzire" : ""}</small>${pre[1]}</li>`;
    };
  let wi = 0;
  const done = st.map((t, j) =>
      box(t, `data-k="d${j}"`, "ok" + (t[2] ? " wu" : ""), [
        `<button type="button" data-do="gyEset" data-v="${row.e}" data-i="${j}" aria-label="${t[2] ? "Încălzire" : "Setul " + ++wi}: ${gySet(t, x)}, corectează">`,
        ic("ok") + "</button>",
      ]),
    ),
    // „w” = setul de încălzire, pus înaintea celor de lucru cât timp e ales.
    todo = [...(gyUI.warm && pend ? ["w"] : []), ...[...Array(pend)].map((_, p) => work + p)].map((i, j) =>
      box(gyPre(s, row, i).concat(i == "w" ? 1 : []), `data-k="p${i}"`, j ? "" : "gyc", [
        `<span class="sr">${j ? "Urmează" : "Acum"}: </span>`,
        "",
      ]),
    );
  return `<section class="card gyx" data-k="ge${row.e}" style="--tn:var(--pen)"><p class="gyk"><span>Exercițiul ${rows.indexOf(row) + 1} din ${rows.length}</span><b class="d">${row.n} × ${gyReps(row.r, x)}</b></p><h2 id="gycur" tabindex="-1">${esc(x.name)}</h2>${gyHint(s, row, x, last, work, pend)}<ol class="gysets">${done.concat(todo).join("")}</ol>${pend ? gyNow(s, row, x, work, work + pend) : gyDoneBox(s, row, rows, work)}<p class="rowb">${st.length ? btn("gyAgain", "Repetă ultimul set", `data-v="${row.e}"`) : ""}${btn("gyMore", "Încă o serie", `data-v="${row.e}"`)}</p></section>`;
}
// Data trecută și propunerea de azi, cu motivul ei.
function gyHint(s, row, x, last, work, pend) {
  const sug = x.sec ? null : gySuggest(row.e, row.r[0], row.r[1], row.n, s.id),
    on =
      sug &&
      [...Array(pend)].every((_, p) => {
        const v = gyPre(s, row, work + p);
        return v[1] == sug.kg && v[0] == (sug.reps[work + p] || sug.reps[0]);
      });
  if (!last) return `<p class="gyh1">Prima dată: alege o greutate ușoară și ai grijă la tehnică.</p>`;
  return `<div class="gyh"><p><span>Data trecută</span>${gySets(last.st, x)}</p>${
    sug
      ? `<p><span>Propunere</span><b>${gySets(
          sug.reps.map((r) => [r, sug.kg]),
          x,
        )}</b><small>${gyWhy(sug.why)}</small></p>${pend && !on ? btn("gySug", "Pune", `data-v="${row.e}" aria-label="Pune propunerea în seturile rămase"`) : ""}`
      : ""
  }</div>`;
}
const gyWhy = (w) =>
  w[0] == "+"
    ? `Ai atins maximul la toate seturile: ${w}.`
    : w[0] == "−"
      ? "Sub minim de două ori la rând: −10%, apoi urci din nou."
      : cap(w) + ".";
// Setul de acum: repetările și greutatea, mari, și un singur buton lat.
function gyNow(s, row, x, i, n) {
  const w = gyUI.warm,
    k = w ? "w" : i,
    v = gyPre(s, row, k),
    at = `data-v="${row.e}" data-i="${k}"`;
  return `<div class="gynow" role="group" aria-label="${w ? "Set de încălzire" : `Setul ${i + 1} din ${n}`}"><div class="gynh"><h3>${w ? "Set de încălzire" : `Setul ${i + 1} din ${n}`}</h3><button type="button" class="chip" data-do="gyWarmUp" aria-pressed="${!!w}">Încălzire</button></div><div class="gynv">${gyStep(at, "r", v[0], x.sec ? "secunde" : "repetări", x.sec ? "s" : "rep.")}${gyStep(at, "k", v[1], "kilograme", x.bw || x.sec ? "+ kg" : "kg")}</div>${btn("gyLog", ic("ok") + (w ? "Gata încălzirea" : `Gata setul ${i + 1}`), `${at} aria-label="Gata ${w ? "încălzirea" : "setul " + (i + 1)}: ${gySet(v, x)}"`, "pri gygo")}</div>`;
}
// Exercițiul e gata: același loc pe ecran, cu pasul următor.
function gyDoneBox(s, row, rows, work) {
  const then = gyThen(s, rows, row);
  return `<div class="gynow end"><h3>${plural(work, "set făcut", "seturi făcute")}</h3>${then ? btn("gyGo", "Următorul: " + esc(gyExName(then.e)), `data-v="${then.e}"`, "pri gygo") : btn("gyFinish", "Termină antrenamentul", "", "pri gygo")}</div>`;
}
// Toate exercițiile, cu cât ai făcut din fiecare.
function gyLineup(s, rows, cur) {
  return `<section class="gyln"><h2>Exerciții</h2><ul>${rows
    .map((row) => {
      const x = gyEx(row.e) || {},
        d = gyWork(gyDone(s, row)).length,
        n = d + gyPend(s, row);
      return `<li data-k="gl${row.e}"><button type="button" class="li" data-do="gyGo" data-v="${row.e}"${row === cur ? ' aria-current="true"' : ""}><span aria-hidden="true">${vzRing(n ? d / n : 0, { v: d && d >= n ? ic("ok") : "" })}</span><span class="g"><b>${esc(gyExName(row.e))}</b><small>${row.n} × ${gyReps(row.r, x)}</small></span><span class="r mut">${d} din ${n}</span></button></li>`;
    })
    .join("")}</ul>${btn("gyPick", ic("plus") + "Adaugă un exercițiu", "", "wide")}</section>`;
}
// Pauza dintre seturi: inelul se golește. La sfârșit rămâne plin până notezi setul următor, ca să-l vezi și de la distanță.
function gyRestHtml(s, rows, cur) {
  const r = gyUI.rest,
    left = r ? Math.max(0, (r.end - Date.now()) / 1000) : 0,
    then = cur && gyPend(s, cur) ? null : cur && gyThen(s, rows, cur),
    next = then ? esc(gyExName(then.e)) : cur && gyPend(s, cur) ? "setul " + (gyWork(gyDone(s, cur)).length + 1) : "";
  return `<section class="gyrest${r && r.over ? " over" : ""}" role="timer"${r ? "" : " hidden"}><div class="gyrr" aria-hidden="true">${vzRing(r ? (r.over ? 1 : left / r.len) : 0)}</div><b class="vn" id="gyrest">${gyClk(Math.ceil(left))}</b><p aria-live="polite"><b>${r && r.over ? "Pauza e gata" : "Pauză"}</b>${next ? `<small>${r && r.over ? "urmează" : "apoi"} ${next}</small>` : ""}</p><div class="gyrb">${btn("gyRest", "+30 s", 'data-v="30" aria-label="Încă 30 de secunde de pauză"')}${r && r.over ? btn("gyRest", "Închide", 'data-v="0" aria-label="Închide cronometrul"') : btn("gyRest", "Sari", 'data-v="0" aria-label="Sari peste pauză"')}</div></section>`;
}
const gyStep = (at, f, v, name, unit) =>
  stepper(
    "gyInc",
    "gyVal",
    `${at} data-f="${f}"`,
    f == "k" ? gyKg(v) : v,
    cap(name),
    unit,
    f == "r" ? "numeric" : "decimal",
  );

// ===== Cronometrele: se mișcă fără să redesenăm pagina =====
const GY_OVER = 90;
let gyTimer = 0;
function gyTick() {
  clearInterval(gyTimer);
  if (!gyLiveGet()) return;
  const step = () => {
    const c = $("gyclk"),
      r = gyUI.rest;
    if (mtab != "g" || !c) return;
    c.textContent = gyClk((Date.now() - +c.dataset.t0) / 1000);
    if (!r) return;
    const left = (r.end - Date.now()) / 1000;
    if (left > 0) {
      const v = document.querySelector("#gy .gyrr .vr-v");
      $("gyrest").textContent = gyClk(Math.ceil(left));
      if (v) v.setAttribute("stroke-dasharray", `${vzR((left / r.len) * 100)} 200`);
      return;
    }
    if (r.over && left > -GY_OVER) return;
    // Pauza abia s-a terminat; dacă a trecut mult de atunci (aplicația a fost închisă), nu mai e nimic de anunțat.
    gyUI.rest = left > -GY_OVER ? Object.assign(r, { over: 1 }) : null;
    // Browserul permite vibrația doar după ce ai atins pagina.
    if (gyUI.rest && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive)
      navigator.vibrate([200, 100, 200]);
    gyRender();
  };
  step();
  gyTimer = setInterval(step, 1000);
}
// ===== Acțiuni =====
// Un rând din antrenamentul în curs, după id-ul exercițiului.
const gyRowOf = (live, e) => gyLiveRows(live).find((r) => r.e == e),
  // Ține minte ce ai scris într-un rând încă nebifat (sau în panoul de corectare, i = -1).
  gyDraft = (el) => {
    const live = gyLive(),
      { v: e, i } = el.dataset,
      row = live && gyRowOf(live, e);
    if (i == -1) return GS.v;
    return row && (gyUI.draft[e + ":" + i] = gyPre(live, row, i).slice());
  },
  gyLim = (v, f, x) =>
    f == "r"
      ? Math.max(0, Math.min(x.sec ? 600 : 100, Math.round(v)))
      : Math.max(0, Math.min(1000, Math.round(v * 4) / 4));
// Butonul rămâne sub deget: o apăsare dublă nu notează două seturi.
const gyTwice = (k) => {
  const now = Date.now(),
    was = gyUI.at[k] || 0;
  if (now - was < 300) return true;
  gyUI.at[k] = now;
  return false;
};
const GY_SAFE_KEY = "orar-gy-safe";
function gyBegin(pl) {
  if (!gyLive()) {
    gyStart(pl && gyDay(pl) ? pl : 0);
    save();
  }
  sheetClose();
  if (mtab == "g") render();
  else setTab("g");
  window.scrollTo(0, 0);
}
// Prima dată arătăm regulile de siguranță; fără o zi aleasă, lista de antrenamente.
function gyTry(id, free) {
  let seen = null;
  try {
    seen = localStorage.getItem(GY_SAFE_KEY);
  } catch (e) {}
  if (gyLive()) return gyBegin(0);
  if (!seen) return gyOpen({ t: "safe", id, free });
  if (!id && !free) return gyOpen({ t: "start" });
  gyBegin(id);
}
Object.assign(DO, {
  gyStart: (el) => gyTry(+el.dataset.v || 0, false),
  gyFree: () => gyTry(0, true),
  gySafeOk: () => {
    try {
      localStorage.setItem(GY_SAFE_KEY, "1");
    } catch (e) {}
    gyTry(GS.id || 0, !!GS.free);
  },
  gyUnplan: (el) => act("Scos din orar", () => (GD().sch = GD().sch.filter((x) => x.id != el.dataset.v))),
  gyNewPl: () => gyCopy(null),
  gyProgAll: () => ((gyUI.more = !gyUI.more), render()),
  gyLogMore: () => ((gyUI.log += 24), render()),
  // Trece la alt exercițiu; ecranul urcă la el, ca numele și setul de acum să fie primele.
  gyGo: (el) => {
    gyUI.cur = +el.dataset.v;
    gyUI.warm = 0;
    render();
    window.scrollTo(0, 0);
    const h = $("gycur");
    if (h) h.focus({ preventScroll: true });
  },
  gyMore: (el) => {
    const e = +el.dataset.v;
    gyUI.extra[e] = Math.min(10, (gyUI.extra[e] || 0) + 1);
    render();
  },
  gyWarmUp: () => ((gyUI.warm = gyUI.warm ? 0 : 1), render()),
  gyRest: (el) => {
    const r = gyUI.rest,
      now = Date.now();
    if (+el.dataset.v && r) {
      const end = Math.max(now, r.end) + 30000;
      gyUI.rest = { end, len: Math.max(r.over ? 0 : r.len, (end - now) / 1000) };
    } else gyUI.rest = null;
    render();
  },
  gyInc: (el) => {
    const v = gyDraft(el),
      x = gyEx(+el.dataset.v) || { inc: 2.5 },
      f = el.dataset.f;
    if (!v) return;
    const k = f == "r" ? 0 : 1;
    v[k] = gyLim(v[k] + +el.dataset.n * (f == "r" ? (x.sec ? 5 : 1) : x.inc), f, x);
    render();
  },
  gySug: (el) => {
    const live = gyLive(),
      e = +el.dataset.v,
      row = live && gyRowOf(live, e),
      sug = row && gySuggest(e, row.r[0], row.r[1], row.n, live.id);
    if (!sug) return;
    const work = gyWork(gyDone(live, row)).length;
    for (let k = work; k < work + gyPend(live, row); k++)
      gyUI.draft[e + ":" + k] = [sug.reps[k] || sug.reps[0], sug.kg];
    render();
  },
  gyLog: (el) => {
    const live = gyLive(),
      row = live && gyRowOf(live, +el.dataset.v);
    if (!row || gyTwice("log")) return;
    gyLogDone(live, row, gyPre(live, row, el.dataset.i), gyUI.warm);
  },
  gyAgain: (el) => {
    const live = gyLive(),
      row = live && gyRowOf(live, +el.dataset.v),
      st = row && gyDone(live, row),
      v = st && (gyWork(st).slice(-1)[0] || st[st.length - 1]);
    if (!v || gyTwice("again")) return;
    if (!gyPend(live, row) && st.length < 15) gyUI.extra[row.e] = (gyUI.extra[row.e] || 0) + 1;
    gyLogDone(live, row, v, v[2]);
  },
  gyFinish: () => {
    const live = gyLive();
    if (!live) return;
    const m = gyLiveGet(),
      s = gyFinish(live);
    save();
    render();
    if (s) gyOpen({ t: "ses", id: s.id, fresh: m });
    else toast("Antrenamentul era gol, nu l-am salvat");
  },
});
// Notează un set. Cel de încălzire nu se numără: setul de lucru rămâne la rând, cu ce ai scris în el.
function gyLogDone(live, row, v, warm) {
  const i = gyWork(gyDone(live, row)).length;
  if (!gyLog(live, row.e, v[0], v[1], warm)) return toast("Un exercițiu are cel mult 15 seturi");
  if (!warm) delete gyUI.draft[row.e + ":" + i];
  gyUI.cur = row.e;
  gyUI.warm = 0;
  if (GD().set.tm) gyUI.rest = { end: Date.now() + (row.rs || 90) * 1000, len: row.rs || 90 };
  save();
  render();
}
DOC.gyVal = (el) => {
  const v = gyDraft(el),
    f = el.dataset.f,
    n = parseFloat(el.value.replace(",", "."));
  if (v && isFinite(n)) v[f == "r" ? 0 : 1] = gyLim(n, f, gyEx(+el.dataset.v) || {});
  render();
};
DOC.gyTm = (el) => {
  if (!el.checked) gyUI.rest = null;
  act("", () => (GD().set.tm = el.checked ? 1 : 0));
};
DOF.gyPlan = (f) => {
  const e = f.elements,
    s = tn(e.t.value),
    dur = Math.round(+e.m.value),
    pl = +e.p.value;
  if (
    moBad(
      f,
      s == null
        ? "Alege ora."
        : !(dur >= 15 && dur <= 240)
          ? "Durata trebuie să fie între 15 și 240 de minute."
          : GD().sch.length >= 21
            ? "Poți pune în orar cel mult 21 de antrenamente pe săptămână."
            : "",
    )
  )
    return;
  act("Pus în orar: " + D[+e.w.value].toLowerCase() + " la " + hm(s), () =>
    GD().sch.push(Object.assign({ id: nid(), dow: +e.w.value, s, dur }, pl && gyDay(pl) ? { pl } : {})),
  );
};
