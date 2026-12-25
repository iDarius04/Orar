// Sală: panourile (o zi de program, un antrenament trecut, progresul la un exercițiu, corectarea unui set, alegerea
// exercițiilor). GS = ce e deschis: { t: tipul, id, e: exercițiul, i: setul, v: [repetări, kg, încălzire], q: căutarea,
// fresh: marcajul antrenamentului abia terminat, ca să te poți întoarce la el }.
let GS = {};
function gyOpen(s) {
  GS = s;
  sheet(gySheet);
}
function gySheet() {
  const f = {
    day: gyDaySheet,
    ses: gySesSheet,
    prog: gyProgSheet,
    eset: gyEsetSheet,
    pick: gyPickSheet,
    safe: gySafeSheet,
    start: gyStartSheet,
  }[GS.t];
  return f ? f() : null;
}
// ===== O zi de program =====
function gyDaySheet() {
  const d = gyDay(GS.id);
  if (!d) return null;
  const own = GD().pl.find((p) => p.id == GS.id),
    last = (e, x) => {
      const l = gyLast(e);
      return l ? ", data trecută " + gySets(l.st, x) : "";
    };
  return `${shHead(esc(d.n), own ? "" : esc(d.prog) + ". Pauză de 2–3 minute la exercițiile grele, un minut la celelalte. Oprește-te cu 1–3 repetări înainte să nu mai poți.")}${own ? `<label class="fl">Numele<input data-ch="gyPlName" maxlength="40" value="${esc(own.name)}"></label>` : ""}<ul class="gyit">${d.it
    .map((r) => {
      const x = gyEx(r.e) || {};
      return `<li class="li" data-k="it${r.id}"><span class="g"><b>${esc(gyExName(r.e))}</b><small>${r.n} × ${gyReps(r.r, x)}${last(r.e, x)}</small></span>${own ? btn("gyPlN", "−", `data-v="${r.id}" data-n="-1" aria-label="O serie mai puțin"`, "sq") + btn("gyPlN", "+", `data-v="${r.id}" data-n="1" aria-label="O serie în plus"`, "sq") + icBtn("gyPlDel", "del", "Scoate exercițiul", `data-v="${r.id}"`) : ""}</li>`;
    })
    .join(
      "",
    )}</ul>${own && !d.it.length ? `<p class="empty">Adaugă primul exercițiu.</p>` : ""}<div class="sha">${d.it.length ? btn("gyStart", "Începe", `data-v="${d.id}"`, "pri") : ""}${own ? btn("gyPlAdd", "Adaugă un exercițiu") + btn("gyPlDrop", "Șterge programul", "", "dng") : btn("gyPlCopy", "Fă o copie pe care o poți schimba")}</div>`;
}
// Programul nou sau copia unuia: se deschide direct, ca să-l schimbi.
function gyCopy(src) {
  if (GD().pl.length >= 30) return toast("Ai deja 30 de programe. Șterge unul întâi.");
  const p = {
    id: nid(),
    name: src ? (src.n + " (copie)").slice(0, 40) : "Program nou",
    it: src ? src.it.map((r) => Object.assign({}, r, { id: nid() })) : [],
  };
  act("", () => GD().pl.push(p));
  gyOpen({ t: "day", id: p.id });
}
const gyOwn = () => GD().pl.find((p) => p.id == GS.id);
// ===== Un antrenament terminat =====
function gySesSheet() {
  const s = GD().ses.find((x) => x.id == GS.id);
  if (!s) return null;
  const prs = gyPRs(s),
    long = s.s != null && s.e != null,
    sets = gyCount(s);
  return `${shHead(GS.fresh ? "Antrenament salvat" : esc(gyName(s)), `${cap(kLong(s.d))}${long ? `, ${hm(s.s)}–${hm(s.e)}` : ""}. ${cap(plural(sets, "set", "seturi"))}${prs.length ? ", " + plural(prs.length, "record nou", "recorduri noi") : ""}.`)}<dl class="figs">${[
    long && ["Durata", vzNum(Math.round((s.e - s.s) * 60), "min")],
    ["Seturi", vzNum(sets)],
    prs.length && ["Recorduri", vzNum(prs.length)],
  ]
    .filter(Boolean)
    .map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`)
    .join("")}</dl><ul>${s.ex
    .map((r) => {
      const x = gyEx(r.e) || {},
        p = prs.find((q) => q.e == r.e);
      return `<li class="li"><span class="g"><b>${esc(gyExName(r.e))}</b><small>${r.st.map((q) => (q[2] ? "încălzire " : "") + gySet(q, x)).join(", ")}</small></span>${p ? `<span class="r good">${{ "1RM": "record la 1RM", kg: "record la greutate", rep: "record la repetări" }[p.t]}</span>` : ""}</li>`;
    })
    .join(
      "",
    )}</ul><div class="sha">${GS.fresh ? btn("shClose", "Gata", "", "pri") + btn("gyResume", "Nu terminasem, continuă") : btn("gySesDel", "Șterge antrenamentul", "", "dng")}</div>`;
}
// ===== Progresul la un exercițiu =====
function gyProgSheet() {
  const x = gyEx(GS.e) || {},
    h = gyHist(GS.e),
    best = gyTop(GS.e),
    sets = (p) =>
      gyWork(
        GD()
          .ses.find((s) => s.id == p.id)
          .ex.filter((r) => r.e == GS.e)
          .flatMap((r) => r.st),
      );
  return `${shHead(esc(gyExName(GS.e)), best ? `Cel mai bun set: ${gySet([best.reps, best.kg], x)}${best.e1 ? `. Maximul estimat pentru o repetare: ${gyKg(Math.round(best.e1 * 2) / 2)} kg` : ""}.` : "")}${seg(
    "gyRange",
    [
      [8, "8 săptămâni"],
      [26, "6 luni"],
      [52, "Un an"],
    ],
    gyUI.range,
    "Perioada",
    "full",
  )}${gyChart(GS.e)}<h3>Ultimele antrenamente</h3><ul>${h
    .slice(-8)
    .reverse()
    .map(
      (p) =>
        `<li class="li"><span class="g">${cap(gyWhen(p.d))}<small>${gySets(sets(p), x)}</small></span><span class="r d">${gySet([p.best.reps, p.best.kg], x)}</span></li>`,
    )
    .join(
      "",
    )}</ul>${best && best.e1 ? `<p class="st">Maximul pentru o repetare e doar estimat (formula Epley), din seturile de cel mult 10 repetări.</p>` : ""}`;
}
// O singură măsură pe toată linia; linia întreruptă e cel mai bun rezultat din perioada aleasă.
function gyChart(e) {
  const x = gyEx(e) || {},
    { m, pts } = gyChartData(e, nshift(mtoday(), -7 * gyUI.range));
  if (pts.length < 2) return `<p class="empty">Graficul apare după cel puțin două antrenamente în perioada aleasă.</p>`;
  const vs = pts.map((p) => p.v),
    hi = Math.max(...vs),
    // Cel mult cinci date pe axă; ultima se vede mereu.
    k = Math.ceil(pts.length / 5),
    unit = m == "rep" ? (x.sec ? " s" : " rep.") : " kg",
    what =
      m == "rep"
        ? x.sec
          ? "Cele mai multe secunde"
          : "Cele mai multe repetări"
        : m == "kg"
          ? "Greutatea maximă"
          : "Maximul estimat pentru o repetare",
    t = (v) => gyKg(Math.round(v * 2) / 2) + unit;
  return `<figure class="gych"><figcaption>${what}, pe fiecare antrenament${m == "kg" ? ". Ai seturi de peste 10 repetări, unde maximul estimat nu e precis" : ""}</figcaption>${vzLine(
    pts.map((p, i) => ({
      v: p.v,
      l: (pts.length - 1 - i) % k ? "" : kShort(p.d),
      tip: `${kShort(p.d)}: ${t(p.v)}`,
    })),
    {
      t: "gym",
      h: 150,
      zero: false,
      max: hi + (hi - Math.min(...vs)) * 0.2,
      goal: hi,
      gl: "cel mai mult, " + t(hi),
      a: what,
    },
  )}</figure>`;
}
// ===== Corectarea unui set =====
function gyEsetSheet() {
  const live = gyLive(),
    r = live && live.ex.find((y) => y.e == GS.e),
    t = r && r.st[GS.i],
    x = gyEx(GS.e) || {};
  if (!t) return null;
  GS.v = GS.v || [t[0], t[1], t[2] ? 1 : 0];
  const at = `data-v="${GS.e}" data-i="-1"`;
  return `${shHead(esc(gyExName(GS.e)))}<div class="gynv">${gyStep(at, "r", GS.v[0], x.sec ? "secunde" : "repetări", x.sec ? "s" : "rep.")}${gyStep(at, "k", GS.v[1], "kilograme", x.bw || x.sec ? "+ kg" : "kg")}</div><label class="ck"><input type="checkbox" data-ch="gyWarm"${GS.v[2] ? " checked" : ""}>Set de încălzire, nu intră la progres</label><div class="sha">${btn("gyEsave", "Salvează", "", "pri")}${btn("gyEdel", "Șterge setul", "", "dng")}</div>`;
}
// ===== Alegerea unui exercițiu (pentru antrenamentul în curs sau pentru un program: GS.tpl) =====
function gyPickSheet() {
  const q = fcAscii(GS.q || "").trim(),
    all = GD()
      .ex.filter((x) => !x.del)
      .map((x) => gyEx(x.id))
      .filter((x) => !q || fcAscii(x.name).includes(q)),
    row = (x) => {
      const l = gyLast(x.id);
      return `<li data-k="pk${x.id}"><button type="button" class="li" data-do="gyAdd" data-v="${x.id}"><span class="g">${esc(x.name)}</span>${l ? `<span class="r mut">${gyWhen(l.d)}</span>` : ""}</button></li>`;
    },
    gr = Object.keys(GY_GR)
      .map((k) => [GY_GR[k][0], all.filter((x) => x.g == k)])
      .concat([["Altele", all.filter((x) => !GY_GR[x.g])]])
      .filter((g) => g[1].length);
  return `${shHead("Adaugă un exercițiu")}<label class="sr" for="gyq">Caută un exercițiu</label><input id="gyq" type="search" data-in="gyFind" data-first placeholder="Caută: genuflexiuni, tracțiuni" autocomplete="off" class="wide" value="${esc(GS.q || "")}">${
    gr.map(([n, l]) => `<h3 class="lgr">${n}</h3><ul>${l.map(row).join("")}</ul>`).join("") ||
    `<p class="empty">Niciun exercițiu cu numele acesta. Adaugă-l mai jos.</p>`
  }<details data-k="gynew${gr.length ? "" : "0"}"${gr.length ? "" : " open"}><summary>Exercițiu nou</summary><form data-form="gyNewEx" class="stack"><label class="fl">Numele<input name="n" maxlength="40" autocomplete="off" value="${gr.length ? "" : esc((GS.q || "").trim().slice(0, 40))}"></label><label class="fl">Grupa musculară<select name="g">${Object.keys(
    GY_GR,
  )
    .map((k) => opt(k, GY_GR[k][0], "pi"))
    .join(
      "",
    )}</select></label><label class="ck"><input type="checkbox" name="b">Cu greutatea corpului</label><button type="submit" class="btn pri">Adaugă exercițiul</button></form></details>`;
}
const gySafeSheet = () =>
    `${shHead("Înainte de primul antrenament")}<ul class="gysf">${GY_SAFE.map((t) => `<li>${t}</li>`).join("")}</ul><div class="sha">${btn("gySafeOk", "Am înțeles, începe", "data-first", "pri")}</div>`,
  gyStartSheet = () => {
    const next = gyNext(mtoday()).id;
    return `${shHead("Ce antrenament faci?")}${[
      ["Programele tale", GD().pl.map((p) => ({ id: p.id, n: p.name, it: p.it }))],
      ...GY_TPL.map((p) => [p.n, p.days]),
    ]
      .filter((g) => g[1].length)
      .map(
        ([n, l]) =>
          `<h3 class="lgr">${n}</h3><ul>${l
            .map(
              (d) =>
                `<li><button type="button" class="li" data-do="gyStart" data-v="${d.id}"><span class="g"><b>${esc(d.n)}</b><small>${gyLastUsed(d.id) ? "făcut " + gyWhen(gyLastUsed(d.id)) : plural(d.it.length, "exercițiu", "exerciții")}</small></span>${d.id == next ? '<span class="r good">la rând</span>' : ""}</button></li>`,
            )
            .join("")}</ul>`,
      )
      .join("")}`;
  };
// Exercițiul ales ajunge în program sau în antrenamentul în curs.
function gyAddEx(e) {
  if (GS.tpl) {
    const x = gyEx(e) || {},
      id = GS.tpl;
    act("", () => {
      const p = GD().pl.find((q) => q.id == id);
      if (p && p.it.length < 20) p.it.push({ id: nid(), e, n: 3, r: x.sec ? [30, 60] : [8, 12] });
      else toast("Un program are cel mult 20 de exerciții");
    });
    return gyOpen({ t: "day", id });
  }
  const m = gyLiveGet(),
    live = gyLive();
  if (m && live) {
    const cur = gyCur(live, gyLiveRows(live));
    m.add = (m.add || []).filter((q) => q != e).concat(e);
    gyLiveSet(m);
    // Îl deschidem doar dacă nu ești în mijlocul altuia; altfel așteaptă în listă.
    if (!cur || !gyPend(live, cur)) gyUI.cur = e;
  }
  sheetClose();
  save();
  render();
}
Object.assign(DO, {
  gyDay: (el) => gyOpen({ t: "day", id: +el.dataset.v }),
  gySes: (el) => gyOpen({ t: "ses", id: +el.dataset.v }),
  gyProg: (el) => gyOpen({ t: "prog", e: +el.dataset.v }),
  gyEset: (el) => gyOpen({ t: "eset", e: +el.dataset.v, i: +el.dataset.i }),
  gyPick: () => gyOpen({ t: "pick" }),
  gyPlAdd: () => gyOpen({ t: "pick", tpl: GS.id }),
  gyAdd: (el) => gyAddEx(+el.dataset.v),
  gyRange: (el) => {
    gyUI.range = +el.dataset.v;
    sheetDraw();
  },
  gySesDel: () => {
    const id = GS.id;
    sheetClose();
    act("Antrenament șters", () => (GD().ses = GD().ses.filter((x) => x.id != id)));
  },
  // Terminat din greșeală: antrenamentul e din nou în curs, cu ceasul pornit de unde era.
  gyResume: () => {
    const s = GD().ses.find((x) => x.id == GS.id);
    if (!s || !GS.fresh || gyLive()) return;
    delete s.e;
    gyLiveSet(GS.fresh);
    save();
    sheetClose();
    render();
  },
  gyPlCopy: () => gyCopy(gyDay(GS.id)),
  gyPlN: (el) =>
    act("", () => {
      const r = gyOwn() && gyOwn().it.find((x) => x.id == el.dataset.v);
      if (r) r.n = Math.max(1, Math.min(10, r.n + +el.dataset.n));
    }),
  gyPlDel: (el) =>
    act("Exercițiu scos din program", () => {
      const p = gyOwn();
      if (p) p.it = p.it.filter((x) => x.id != el.dataset.v);
    }),
  gyPlDrop: () => {
    const p = gyOwn();
    sheetClose();
    if (p) act("Program șters: " + p.name, () => (GD().pl = GD().pl.filter((x) => x !== p)));
  },
  gyEsave: () => gyEsetDone((r) => (r.st[GS.i] = GS.v[2] ? [GS.v[0], GS.v[1], 1] : [GS.v[0], GS.v[1]])),
  gyEdel: () => gyEsetDone((r) => r.st.splice(GS.i, 1)),
});
// Valorile scrise pentru seturile următoare merg cu ele: dacă numărul celor făcute se schimbă, se mută și cheia lor.
function gyDraftShift(e, was, now) {
  const d = {};
  for (const k in gyUI.draft) {
    const [x, i] = k.split(":").map(Number);
    if (x != e || i < was) d[k] = gyUI.draft[k];
    else d[e + ":" + (i + now - was)] = gyUI.draft[k];
  }
  gyUI.draft = d;
}
function gyEsetDone(fn) {
  const live = gyLive(),
    r = live && live.ex.find((y) => y.e == GS.e);
  if (r && r.st[GS.i]) {
    const was = gyWork(r.st).length;
    fn(r);
    gyDraftShift(GS.e, was, gyWork(r.st).length);
    if (!r.st.length) live.ex = live.ex.filter((y) => y !== r);
    save();
  }
  sheetClose();
  render();
}
DOC.gyPlName = (el) => act("", () => void (gyOwn() && (gyOwn().name = el.value.trim().slice(0, 40) || gyOwn().name)));
DOC.gyWarm = (el) => (GS.v[2] = el.checked ? 1 : 0);
DOI.gyFind = (el) => {
  GS.q = el.value;
  sheetDraw();
};
DOF.gyNewEx = (f) => {
  const n = f.elements.n.value.trim().slice(0, 40),
    g = f.elements.g.value,
    e = nid();
  if (!n) return f.elements.n.focus();
  GD().ex.push(Object.assign({ id: e, name: n, mg: GY_GR[g][1], g }, f.elements.b.checked ? { bw: 1 } : {}));
  gyAddEx(e);
};
