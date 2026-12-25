// Jurnal: o zi (somn, citit, apă, priorități, stare, rândul zilei), obiceiurile, obiectivele, notițele și zilele trecute.
// Datele și validarea lor sunt în journal/model.js. Textele din S.zi sunt salvate escapate, deci se pun direct în pagină.
// JR = { k: ziua deschisă ("" = azi), days: câte zile trecute se văd, notes: toate notițele }.
const JR = { k: "", days: 7, notes: false };
const jrK = () => JR.k || ziToday(),
  JR_T = ["t0", "t1", "t2"],
  // Numele unei zile într-un grafic și capătul din dreapta al axei.
  jrName = (d) => (d == ziToday() ? "Azi" : cap(kMid(d))),
  jrEnd = (k) => (k == ziToday() ? "azi" : kShort(k));
// Numerele zilei: [nume, pasul, maximul, unitatea]. „wt” (apa) stă în S.food.water, comună cu Mâncare.
const JR_NUM = {
  sl: ["Somn", 0.5, 16, "ore"],
  rd: ["Citit", 5, 2000, "pagini"],
  wt: ["Apă", 1, 50, "pahare"],
};
const jrGet = (k, f) => (f == "wt" ? ziWater(k) : ziDay(k)[f]) || 0,
  jrGoalOf = (f) => (f == "sl" ? ziSleepGoal() : f == "rd" ? ziReadGoal() : ziWaterGoal());
function jrPut(k, f, v) {
  v = Math.max(0, Math.min(JR_NUM[f][2], f == "sl" ? Math.round(v * 4) / 4 : Math.round(v)));
  if (f != "wt") return ziSet(k, f, v || null);
  const w = ND().water;
  if (v) w[k] = v;
  else delete w[k];
}
// „Jurnal, azi”, „Mâncare, ieri”, „Jurnal, 3 decembrie”.
const dayTitle = (page, k) => {
  const n = azDiff(ziToday(), k);
  return page + ", " + (Math.abs(n) < 2 ? azWhen(n) : kDay(k));
};
function jrRender() {
  const k = jrK(),
    today = ziToday(),
    q = ziDay(k);
  paint(
    $("jr"),
    `<header class="ph"><div class="tt"><h1><label class="jump">${dayTitle("Jurnal", k)}${ic("jos")}<input type="date" data-ch="jrDay" aria-label="Alege ziua" max="${today}" value="${k}"></label></h1><p class="sub">${cap(kLong(k))}</p></div><div class="tools">${icBtn("jrStepDay", "st", "Ziua dinainte", 'data-n="-1"')}${k != today ? btn("jrGo", "Azi", `data-v="${today}"`) : ""}${icBtn("jrStepDay", "dr", "Ziua următoare", `data-n="1"${k >= today ? " disabled" : ""}`)}</div></header><div class="jrn">${["sl", "rd", "wt"].map((f) => jrNumCard(f, k)).join("")}</div><div class="cols"><div class="lane">${jrTop(k, q)}${jrMood(k, q)}${jrHabits(k, q)}${jrPast(today)}</div><aside class="notes">${jrGoals()}${jrNotes()}${jrSets()}</aside></div>`,
  );
}
// ===== Ziua =====
// O măsură: cifra zilei, care se poate scrie, și ultimele 14 zile față de țintă. O zi nenotată rămâne un gol, nu un zero.
function jrNumCard(f, k) {
  const [name, , , unit] = JR_NUM[f],
    v = jrGet(k, f),
    goal = jrGoalOf(f),
    days = [...Array(14)].map((_, i) => azAdd(k, i - 13)),
    l = days.map((d) => ({ d, v: jrGet(d, f) })),
    on = l.filter((x) => x.v),
    say = (x) =>
      f == "sl" ? nr(x, 2) + " ore" : f == "rd" ? plural(x, "pagină", "pagini") : plural(x, "pahar", "pahare");
  return `<section class="card jrc jrc-${f}" data-k="jn${f}"><div class="jrc-h"><h2>${name}</h2><small>din ${nr(goal)} ${unit}</small></div>${stepper("jrInc", "jrNum", `data-f="${f}" data-d="${k}"`, v ? nr(v, 2) : "", name + " (" + unit + ")", "", f == "sl" ? "decimal" : "numeric")}${
    on.length
      ? `${vzBars(
          l.map((x) => ({ v: x.v, on: x.d == k, tip: `${jrName(x.d)}: ${x.v ? say(x.v) : "nenotat"}` })),
          { goal, h: 44, a: name + " în 14 zile" },
        )}<p class="jrx"><span>${kShort(days[0])}</span><span>în medie ${nr(on.reduce((s, x) => s + x.v, 0) / on.length, f == "rd" ? 0 : 1)}, în ${plural(on.length, "zi", "zile")}</span><span>${jrEnd(k)}</span></p>`
      : `<p class="st">Zilele notate se adună aici, lângă ținta ta.</p>`
  }</section>`;
}
// Prioritățile neterminate din ziua dinainte, pe care nu le-ai scris deja în ziua k.
function jrLeft(k) {
  const q = ziDay(k),
    y = ziDay(azAdd(k, -1)),
    now = JR_T.map((t) => (q[t] || {}).x);
  return JR_T.map((t) => y[t]).filter((t) => t && !t.ok && !now.includes(t.x));
}
function jrTop(k, q) {
  const left = jrLeft(k),
    set = JR_T.map((t) => q[t]).filter(Boolean),
    from = k == ziToday() ? "de ieri" : "din ziua dinainte";
  return `<section class="card"><div class="sh"><h2>Prioritățile zilei</h2>${set.length ? `<span class="st">${set.filter((t) => t.ok).length} din ${set.length} gata</span>` : ""}</div><ul>${[
    "Cel mai important lucru",
    "Al doilea",
    "Al treilea",
  ]
    .map((ph, i) => {
      const t = q["t" + i] || {},
        at = `data-v="t${i}" data-d="${k}"`;
      return `<li class="jrt"><input type="checkbox" class="tkc" data-ch="jrTop" ${at}${t.ok ? " checked" : ""}${t.x ? "" : " disabled"} aria-label="Gata: prioritatea ${i + 1}"><input type="text" data-ch="jrText" ${at} maxlength="80" autocomplete="off" aria-label="Prioritatea ${i + 1}" placeholder="${ph}" value="${t.x || ""}"${t.ok ? ' class="dn"' : ""}></li>`;
    })
    .join(
      "",
    )}</ul>${left.length && set.length < 3 ? `<p class="jrl">${btn("jrCarry", left.length == 1 ? `Adu ${from}: ${left[0].x}` : `Adu ${from} ce n-ai terminat (${left.length})`, `data-d="${k}"`)}</p>` : ""}</section>`;
}
// Starea, energia și rândul zilei; dedesubt, ultimele 14 zile, cu goluri unde n-ai notat.
function jrMood(k, q) {
  const l = wcMoods(k);
  return `<section class="card jrm"><h2>Cum a fost ziua</h2><div class="stack"><div class="jrm-s">${[
    ["md", "Starea", ZI_MOOD],
    ["en", "Energia", ZI_EN],
  ]
    .map(
      ([f, name, w]) =>
        `<div class="fl"><span>${name}</span>${seg(
          "jrScale",
          w.map((t, i) => [i + 1, t]),
          q[f],
          name,
          "full sm",
          `data-f="${f}" data-d="${k}"`,
        )}</div>`,
    )
    .join(
      "",
    )}</div><label class="fl">Rândul zilei<textarea data-ch="jrText" data-v="ln" data-d="${k}" rows="2" maxlength="280" placeholder="Ce merită ținut minte din ziua asta?">${q.ln || ""}</textarea></label>${l.some((x) => x.md || x.en) ? wcMood(k, l) : ""}</div></section>`;
}
// Obiceiurile: bifa zilei și ultimele 14 zile.
function jrHabits(k, q) {
  const l = ziList("hab"),
    days = [...Array(14)].map((_, i) => azAdd(k, i - 13)),
    has = (d, id) => !!(ziDay(d).hb || {})[id],
    done = l.filter((h) => has(k, h.id)).length;
  return `<section class="card"><div class="sh"><h2>Obiceiuri</h2>${l.length ? `<span class="st">${done} din ${l.length} bifate</span>` : ""}</div>${
    l.length
      ? `<ul>${l
          .map((h) => {
            const n = ziStreak(h.id, k);
            return `<li class="jrh" data-k="hb${h.id}"><label class="ck"><input type="checkbox" class="tkc" data-ch="jrHab" data-v="${h.id}" data-d="${k}"${(q.hb || {})[h.id] ? " checked" : ""}><span>${h.n}${n > 1 ? `<small>${plural(n, "zi", "zile")} la rând</small>` : ""}</span></label><span class="jrh-d" role="img" aria-label="Făcut în ${days.filter((d) => has(d, h.id)).length} din ultimele 14 zile">${days.map((d) => `<i class="${has(d, h.id) ? "on" : ""}${d == k ? " td" : ""}" data-tip="${jrName(d)}: ${has(d, h.id) ? "făcut" : "nebifat"}"></i>`).join("")}</span>${icBtn("jrDel", "del", "Șterge obiceiul " + h.n, `data-f="hab" data-v="${h.id}"`)}</li>`;
          })
          .join("")}</ul>`
      : `<p class="mut">Un lucru mic, făcut în fiecare zi. Aici vezi și câte zile la rând ai reușit.</p>`
  }${jrAdd("hab", l.length ? "Încă un obicei" : "De exemplu: 10 minute de mers", "Obicei nou", 60)}</section>`;
}
const jrAdd = (f, ph, label, n) =>
  `<form class="add1" data-form="jrAdd" data-f="${f}"><label class="sr" for="jr${f}">${label}</label><input id="jr${f}" name="n" maxlength="${n}" autocomplete="off" enterkeyhint="done" placeholder="${ph}"><button type="submit" class="btn">Adaugă</button></form>`;
// ===== Marginea =====
function jrGoals() {
  const l = ziList("goal");
  return `<section><h2>Obiective</h2>${
    l.length
      ? `<ul>${l
          .map(
            (g) =>
              `<li class="jrg" data-k="go${g.id}"><b>${g.n}</b>${icBtn("jrDel", "del", "Șterge obiectivul " + g.n, `data-f="goal" data-v="${g.id}"`)}<span class="jrt"><input type="checkbox" class="tkc" data-ch="jrStepOk" data-v="${g.id}"${g.ok ? " checked" : ""}${g.next ? "" : " disabled"} aria-label="Pasul următor pentru ${g.n} e făcut"><input type="text" data-ch="jrStep" data-v="${g.id}" maxlength="80" autocomplete="off" aria-label="Pasul următor pentru ${g.n}" placeholder="Pasul următor" value="${g.next || ""}"${g.ok ? ' class="dn"' : ""}></span></li>`,
          )
          .join("")}</ul>`
      : `<p class="mut">Ceva pe termen lung, cu un singur pas următor la vedere.</p>`
  }${jrAdd("goal", "Obiectiv nou", "Obiectiv nou", 80)}</section>`;
}
function jrNotes() {
  const l = ziList("note").slice().reverse(),
    show = JR.notes ? l : l.slice(0, 5);
  return `<section><h2>Notițe</h2>${jrAdd("note", "Scrie ceva de ținut minte", "Notiță nouă", 200)}${
    l.length
      ? `<ul>${show
          .map(
            (q) =>
              `<li class="li" data-k="no${q.id}"><span class="g">${q.x}<small>${kShort(q.d)}</small></span>${icBtn("jrTask", "ok", "Mută la De făcut", `data-v="${q.id}"`)}${icBtn("jrDel", "del", "Șterge notița", `data-f="note" data-v="${q.id}"`)}</li>`,
          )
          .join("")}</ul>${l.length > show.length ? btn("jrAllNotes", `Toate notițele (${l.length})`, "", "lk") : ""}`
      : ""
  }</section>`;
}
// Cartea și țintele se schimbă rar. Ținta de apă e în Mâncare, la obiective.
const jrSets = () =>
  `<section><h2>Cartea și țintele</h2><div class="stack"><label class="fl">Cartea pe care o citești<input data-ch="jrSet" data-f="bk" maxlength="80" autocomplete="off" value="${(S.zi && S.zi.bk) || ""}"></label><div class="fr"><label class="fl">Ore pe noapte<input type="number" inputmode="decimal" min="4" max="12" step="0.5" data-ch="jrSet" data-f="slg" value="${ziSleepGoal()}"></label><label class="fl">Pagini pe zi<input type="number" inputmode="numeric" min="1" max="500" data-ch="jrSet" data-f="rdg" value="${ziReadGoal()}"></label></div></div></section>`;
function jrPast(today) {
  const all = Object.keys((S.zi && S.zi.d) || {})
      .filter((d) => d < today)
      .sort()
      .reverse(),
    show = all.slice(0, JR.days);
  if (!all.length) return "";
  return `<section class="card"><h2>Zilele trecute</h2><ul>${show
    .map((d) => {
      const q = ziDay(d),
        t = JR_T.map((x) => q[x]).filter(Boolean),
        hb = ziList("hab").filter((h) => (q.hb || {})[h.id]).length,
        w = ziWater(d),
        facts = [
          q.sl && nr(q.sl, 2) + " ore de somn",
          q.rd && plural(q.rd, "pagină", "pagini"),
          w && plural(w, "pahar", "pahare") + " de apă",
          q.md && "stare: " + ZI_MOOD[q.md - 1].toLowerCase(),
          q.en && "energie: " + ZI_EN[q.en - 1].toLowerCase(),
          t.length && t.filter((x) => x.ok).length + " din " + plural(t.length, "prioritate", "priorități"),
          hb && plural(hb, "obicei", "obiceiuri"),
        ].filter(Boolean);
      return `<li data-k="jp${d}"><button type="button" class="li" data-do="jrGo" data-v="${d}"><span class="g"><b>${cap(kLong(d))}</b>${q.ln ? `<span class="ln1">${q.ln}</span>` : ""}${facts.length ? `<small>${facts.join(", ")}</small>` : ""}</span></button></li>`;
    })
    .join(
      "",
    )}</ul>${all.length > show.length ? btn("jrMoreDays", `Arată mai multe (${all.length})`, "", "lk") : ""}</section>`;
}
// ===== Acțiuni =====
const jrOpen = (k) => {
  const t = ziToday();
  JR.k = !isK(k) || k >= t ? "" : k;
  if (mtab == "j") render();
  else setTab("j");
};
Object.assign(DO, {
  jrStepDay: (el) => jrOpen(azAdd(jrK(), +el.dataset.n)),
  jrGo: (el) => {
    sheetClose();
    jrOpen(el.dataset.v);
    window.scrollTo(0, 0);
  },
  // Și din widgetul de pe Azi, deci ziua vine din buton.
  jrCarry: (el) =>
    act("Prioritățile neterminate sunt aduse", () => {
      const k = el.dataset.d,
        left = jrLeft(k);
      JR_T.forEach((t) => {
        if (!ziDay(k)[t] && left.length) ziSet(k, t, { x: left.shift().x, ok: 0 });
      });
    }),
  jrInc: (el) => {
    const { f, d, n } = el.dataset,
      v = jrGet(d, f);
    // Prima apăsare pe „+” la somn pornește de la ținta ta, nu de la zero.
    act("", () => jrPut(d, f, f == "sl" && !v && +n > 0 ? ziSleepGoal() : v + +n * JR_NUM[f][1]));
  },
  // A doua apăsare pe aceeași variantă o șterge.
  jrScale: (el) =>
    act("", () => {
      const { f, d, v } = el.dataset;
      ziSet(d, f, ziDay(d)[f] == v ? null : +v);
    }),
  jrDel: (el) => {
    const { f, v } = el.dataset;
    act({ hab: "Obicei șters", goal: "Obiectiv șters", note: "Notiță ștearsă" }[f], () => {
      ZD()[f] = ZD()[f].filter((q) => q.id != v);
    });
  },
  // O temă are un nume mai scurt decât o notiță: dacă textul nu încape întreg, notița rămâne, ca să nu se piardă nimic.
  jrTask: (el) => {
    const q = ziList("note").find((x) => x.id == el.dataset.v);
    if (!q) return;
    const n = ttUnesc(q.x).trim(),
      t = cleanTodo([{ id: newId(), n }]),
      all = t[0] && t[0].n == n;
    act(all ? "Mutat la De făcut" : "Pus la De făcut, prescurtat. Notița întreagă rămâne aici", () => {
      if (all) ZD().note = ZD().note.filter((x) => x.id != q.id);
      TD().push(...t);
    });
  },
  jrAllNotes: () => ((JR.notes = true), render()),
  jrMoreDays: () => ((JR.days += 30), render()),
});
Object.assign(DOC, {
  jrDay: (el) => jrOpen(el.value),
  jrTop: (el) =>
    act("", () => {
      const k = el.dataset.d || ziToday(),
        t = ziDay(k)[el.dataset.v];
      if (t) ziSet(k, el.dataset.v, { x: t.x, ok: el.checked ? 1 : 0 });
    }),
  jrText: (el) =>
    act("", () => {
      const { v, d } = el.dataset,
        x = san(el.value.trim(), v == "ln" ? 280 : 80),
        old = ziDay(d)[v];
      ziSet(d, v, !x ? null : v == "ln" ? x : { x, ok: (old && old.ok) || 0 });
    }),
  jrNum: (el) => {
    const { f, d } = el.dataset,
      x = el.value.trim(),
      hm = f == "sl" && x.match(/^(\d{1,2}):([0-5]\d)$/),
      n = !x ? 0 : hm ? +hm[1] + hm[2] / 60 : parseFloat(x.replace(",", "."));
    // Ceva ce nu e număr nu șterge ce era notat. Somnul se poate scrie și ca „7:30”.
    if (!isFinite(n)) return render();
    act("", () => jrPut(d, f, n));
  },
  jrHab: (el) =>
    act("", () => {
      const { v, d } = el.dataset,
        hb = Object.assign({}, ziDay(d).hb);
      if (el.checked) hb[v] = 1;
      else delete hb[v];
      ziSet(d, "hb", Object.keys(hb).length ? hb : null);
    }),
  jrSet: (el) =>
    act("", () => {
      const f = el.dataset.f,
        v = f == "bk" ? san(el.value.trim(), 80) : num(el.value, f == "slg" ? 4 : 1, f == "slg" ? 12 : 500, null);
      if (v) ZD()[f] = v;
      else if (f == "bk") delete ZD().bk;
    }),
  jrStep: (el) =>
    act("", () => {
      const g = ZD().goal.find((q) => q.id == el.dataset.v);
      if (g) Object.assign(g, { next: san(el.value.trim(), 80), ok: 0 });
    }),
  jrStepOk: (el) =>
    act("", () => {
      const g = ZD().goal.find((q) => q.id == el.dataset.v);
      if (g) g.ok = el.checked ? 1 : 0;
    }),
});
DOF.jrAdd = (f) => {
  const t = f.elements.n.value.trim(),
    k = f.dataset.f;
  if (!t) return f.elements.n.focus();
  f.elements.n.value = "";
  act("", () =>
    ZD()[k].push(
      k == "note"
        ? { id: newId(), x: san(t, 200), d: ziToday() }
        : k == "goal"
          ? { id: newId(), n: san(t, 80), next: "", ok: 0 }
          : { id: newId(), n: san(t, 60) },
    ),
  );
};
