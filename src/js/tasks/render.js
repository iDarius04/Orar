// De făcut: lista de teme și lucruri mărunte (în Facultate și în widgetul de pe Azi) și fișa unei teme.
const TK = { id: 0, v: null, err: "" };
// Când e termenul: „azi la 12:00”, „vi, 11 dec, peste 4 zile”.
function tkWhen(q, today) {
  if (!q.d) return "";
  const n = azDiff(today, q.d),
    h = q.h != null ? " la " + hm(q.h) : "";
  return Math.abs(n) <= 1 ? azWhen(n) + h : kMid(q.d) + h + ", " + azWhen(n);
}
const tkSubj = (c) => (c ? (C[c] ? c : fcName(c)) : "");
// Un rând: bifa și numele (apasă pentru detalii), apoi materia și termenul. Pe rânduri late termenul trece în dreapta.
function tkRow(q, today) {
  const late = q.d && !q.ok && q.d < today,
    sub = tkSubj(q.c),
    hue = q.c ? S.col[q.c] : null,
    when = q.ok ? "făcut " + azWhen(azDiff(today, q.ok)) : tkWhen(q, today),
    meta = [
      sub && `<span class="tks">${hue != null ? `<i class="dot hl hl-hue" style="--h:${hue}"></i>` : ""}${sub}</span>`,
      when && `<span class="tkw${late ? " bad" : ""}">${when}</span>`,
    ]
      .filter(Boolean)
      .join('<span class="tkj">, </span>');
  return `<li class="li" data-k="tk${q.id}"><input type="checkbox" class="tkc" data-ch="tkDone" data-v="${q.id}"${q.ok ? " checked" : ""} aria-label="Făcut: ${esc(q.n)}"><button type="button" class="g" data-do="tkOpen" data-v="${q.id}"><b${q.ok ? ' class="dn"' : ""}>${esc(q.n)}</b>${meta ? `<small>${meta}</small>` : ""}</button></li>`;
}
// Grupele listei, după când e termenul. Săptămâna se termină duminica.
function tkGroups(today) {
  const sun = azAdd(today, 6 - kDow(today)),
    a = tdOpen(),
    by = (f) => a.filter((q) => q.d && f(q.d));
  return [
    ["Restante", by((d) => d < today)],
    ["Azi", by((d) => d == today)],
    ["Săptămâna asta", by((d) => d > today && d <= sun)],
    ["Săptămâna viitoare", by((d) => d > sun && d <= azAdd(sun, 7))],
    ["Mai târziu", by((d) => d > azAdd(sun, 7))],
    ["Fără termen", a.filter((q) => !q.d)],
  ].filter((g) => g[1].length);
}
// Formularul de un rând: „tema 4 FBD vineri la 12”.
const tkAdd = (id, c = "") =>
  `<form class="add1" data-form="tkAdd" data-c="${c}"><label class="sr" for="${id}">Temă nouă</label><input id="${id}" name="n" maxlength="160" autocomplete="off" enterkeyhint="done" placeholder="Tema 4 FBD, vineri la 12"><button type="submit" class="btn pri">Adaugă</button></form>`;
function tkPage(today) {
  const gr = tkGroups(today),
    done = tdAll()
      .filter((q) => q.ok)
      .sort((a, b) => b.ok.localeCompare(a.ok))
      .slice(0, 40);
  return `<div class="cols"><div class="paper tkl"><div class="sec">${tkAdd("tkn")}</div>${
    gr.length
      ? gr
          .map(
            ([n, l]) =>
              `<section class="sec" data-k="tg${n}"><div class="sh"><h2${n == "Restante" ? ' class="bad"' : ""}>${n}</h2><span class="mut">${l.length}</span></div><ul>${l.map((q) => tkRow(q, today)).join("")}</ul></section>`,
          )
          .join("")
      : `<div class="sec"><p class="empty">Nicio temă de făcut. Scrie una mai sus: ziua, ora și materia se recunosc din text.</p></div>`
  }${done.length ? `<details class="sec" data-k="tkdone"><summary>Făcute (${done.length})</summary><ul>${done.map((q) => tkRow(q, today)).join("")}</ul></details>` : ""}</div><aside class="notes"><section><h2>Următoarele 14 zile</h2>${tkLoad(today)}</section></aside></div>`;
}
// Orele unei zile pe categorii. Ce se suprapune se numără o singură dată: întâi tura, apoi orele de la facultate.
function tkHours(day) {
  const n = {};
  for (let t = 0; t < 24; t += 0.25) {
    const on = day.filter((x) => x.s <= t && t < x.e).map((x) => (x.exam ? "class" : x.kind)),
      k = ["work", "class", "study", "gym", "own"].find((c) => on.includes(c));
    if (k) n[k] = (n[k] || 0) + 0.25;
  }
  return VZ_K.filter((k) => n[k]).map((k) => [k, n[k]]);
}
// Cum arată următoarele 14 zile: un rând de puncte = o oră de program; sub zi, un semn pentru fiecare termen.
function tkLoad(today) {
  const open = tdOpen(),
    l = [...Array(14)].map((_, i) => {
      const k = azAdd(today, i),
        day = azDay(k),
        p = tkHours(day),
        h = p.reduce((s, q) => s + q[1], 0),
        ex = day.filter((x) => x.exam).length,
        n = open.filter((q) => q.d == k).length;
      return {
        k,
        p,
        ex,
        n,
        what: [ex && plural(ex, "examen", "examene"), n && plural(n, "termen", "termene")].filter(Boolean).join(", "),
        h: h ? nr(h) + " h" : "liber",
        on: !i,
        l: `${DS[kDow(k)]}<br>${+k.slice(8)}<span class="tkd">${'<i class="x"></i>'.repeat(ex)}${"<i></i>".repeat(Math.min(3, n))}</span>`,
      };
    }),
    kinds = VZ_K.filter((k) => l.some((q) => q.p.some((c) => c[0] == k))),
    names = { class: "facultate", work: "ture", study: "studiu", gym: "sală", own: "personal" },
    busy = l.filter((q) => q.what);
  return `<div>${vzDots(
    l.map((q) => Object.assign({ tip: `${cap(kMid(q.k))}: ${[q.h, q.what].filter(Boolean).join(", ")}` }, q)),
    { rows: 12, u: 9, a: "Orele de program din următoarele 14 zile" },
  )}${vzKey(
    kinds
      .map((k) => [k, 1, names[k]])
      .concat(l.some((q) => q.ex) ? [["exam", 1, "examen"]] : [], l.some((q) => q.n) ? [["task", 1, "termen"]] : []),
    false,
  )}</div><div>${
    busy.length
      ? `<ul class="tkb">${busy
          .map(
            (q) =>
              `<li><button type="button" class="li" data-do="ttGo" data-v="${q.k}"><span class="g">${q.on ? "Azi" : cap(kMid(q.k))}<small>${q.what}</small></span><span class="r d">${q.h}</span></button></li>`,
          )
          .join("")}</ul><p class="st">Orele arată cât program ai deja în ziua aceea.</p>`
      : `<p class="st">Niciun termen și niciun examen în următoarele două săptămâni.</p>`
  }</div>`;
}
// ===== Fișa unei teme =====
function tkOpen(id, o = {}) {
  const q = id && tdAll().find((y) => y.id == id);
  Object.assign(TK, {
    id: q ? q.id : 0,
    err: "",
    v: q ? { n: q.n, c: q.c || "", d: q.d || "", h: q.h } : { n: "", c: o.c || "", d: o.d || "", h: null },
  });
  sheet(tkDraw);
}
// Următoarele două ore ale materiei: de obicei atunci e termenul. Întâi seminarele și laboratoarele.
function tkNext(c, today) {
  if (!c) return [];
  const l = fcMeet(fcSubjects(1).includes(c) ? 1 : 2).filter((m) => m.c == c && m.d > today && !m.xc && !m.free),
    a = l.filter((m) => m.t != "Curs");
  return (a.length ? a : l).slice(0, 2);
}
function tkDraw() {
  const v = TK.v,
    i = v.d ? dayIndex(v.d) : -1,
    sem = i >= 0 && i < NW * 7 ? semOf(Math.floor(i / 7)) : semOf(wk),
    subs = fcSubjects(sem),
    next = tkNext(v.c, azIso(new Date()));
  if (v.c && !subs.includes(v.c)) subs.push(v.c);
  return `${shHead(TK.id ? "Temă" : "Temă nouă")}<form data-form="tk" class="stack"><label class="fl">Ce ai de făcut<input name="n" value="${esc(v.n)}" maxlength="120" autocomplete="off" data-first></label><label class="fl">Materia<select name="c" data-ch="tkF">${opt("", "fără materie", v.c)}${subs.map((c) => opt(c, fcName(c), v.c)).join("")}</select></label><div class="fr"><label class="fl">Până pe<input type="date" name="d" data-ch="tkF" value="${v.d}"></label><label class="fl">La ora<input type="time" name="h" data-ch="tkF" value="${tv(v.h)}"></label></div>${
    next.length
      ? `<div class="chips" role="group" aria-label="Termen la ora materiei">${next.map((m) => btn("tkAt", `${cap(m.t)}, ${kMid(m.d)}, ${hm(m.s)}`, `data-d="${m.d}" data-h="${m.s}" aria-pressed="${v.d == m.d && v.h == m.s}"`, "chip")).join("")}</div>`
      : ""
  }<p class="err" role="alert">${TK.err}</p><div class="sha"><button type="submit" class="btn pri">${TK.id ? "Salvează" : "Adaugă tema"}</button>${TK.id ? btn("tkDel", "Șterge", `data-v="${TK.id}"`, "dng") : ""}</div></form>`;
}
// Ce e scris acum în formular.
const tkRead = (f) => {
  const e = f.elements;
  TK.v = { n: e.n.value, c: e.c.value, d: e.d.value, h: tn(e.h.value) };
};
Object.assign(DO, {
  tkOpen: (el) => tkOpen(+el.dataset.v || 0),
  tkAt: (el) => {
    tkRead(el.form);
    Object.assign(TK.v, { d: el.dataset.d, h: +el.dataset.h });
    sheetDraw();
  },
  tkDel: (el) => {
    const id = +el.dataset.v,
      q = tdAll().find((y) => y.id == id);
    sheetClose();
    if (q) act("Șters: " + ttCut(q.n, 40), () => tdRemove(id));
  },
});
DOC.tkF = (el) => {
  tkRead(el.form);
  sheetDraw();
};
DOC.tkDone = (el) => {
  const id = +el.dataset.v,
    on = el.checked;
  act(on ? "Bifat ca făcut" : "Pus înapoi în listă", () => {
    const q = tdTake(id);
    if (!q) return false;
    if (on) q.ok = azIso(new Date());
    else delete q.ok;
  });
};
DOF.tk = (f) => {
  tkRead(f);
  const v = TK.v,
    n = v.n.trim(),
    id = TK.id;
  TK.err = !n ? "Scrie ce ai de făcut." : v.h != null && !v.d ? "Alege și ziua, nu doar ora." : "";
  if (TK.err) return sheetDraw();
  sheetClose();
  act((id ? "Salvat: " : "Adăugat: ") + ttCut(n, 40), () => {
    const o = cleanTodo([{ id: id || newId(), n, d: v.d, h: v.h, c: v.c || undefined }])[0],
      q = id && tdTake(id);
    if (q) {
      const ok = q.ok;
      ["d", "h", "c"].forEach((k) => delete q[k]);
      Object.assign(q, o, ok ? { ok } : {});
    } else TD().push(o);
  });
};
DOF.tkAdd = (f) => {
  const t = f.elements.n.value.trim();
  if (!t) return f.elements.n.focus();
  // Aici totul e o temă. „De dat 50 de lei lui Ana” sau „munca la proiect vineri 10-12” ar fi altfel cheltuială, respectiv
  // tură, și și-ar pierde textul: din ele luăm doar ziua și ora.
  const today = azIso(new Date()),
    q = quickParse(t, today, nowH()),
    p = q.type == "cash" || q.type == "work" ? ziParse(t, today) || { name: t } : q,
    o = { name: cap(p.name), d: p.d, h: q.type == "todo" ? q.h : (p.s ?? null), c: q.c };
  f.elements.n.value = "";
  act("Adăugat" + (o.d ? ", până " + kMid(o.d) : "") + ": " + ttCut(o.name, 40), () =>
    quickSave({ type: "todo", name: o.name, d: o.d, h: o.h, c: o.c || f.dataset.c }),
  );
};
