// Fișa unei activități din orar: ce e, unde, prezența, notița și ce poți schimba, doar de data asta sau mereu.
const BL = { key: "", w: 0, move: false, err: "" };
// move = cu formularul de mutare deja deschis.
function blOpen(key, w, move = false) {
  Object.assign(BL, { key, w, move, err: "" });
  sheet(blDraw);
}
const blX = () => ttFind(BL.key, BL.w);
// Datele de atribute pentru un buton care deschide fișa (din orice pagină).
const blAt = (x, w) => `data-key="${x.od + "|" + x.key}" data-w="${w}"`;
// Întâlnirea ca element pentru fcMark: { k, c, t }.
const blMeet = (x) => ({ k: x.od + "|" + x.key, c: fcSid(x), t: x.k });
// Prezența la o întâlnire: trei stări, cu cuvinte potrivite pentru trecut și viitor.
function blPresence(x, w, st) {
  const key = x.od + "|" + x.key,
    cur = (fcAt(key) || {}).st || 0,
    k = dkey(w, x.d),
    today = azIso(new Date()),
    fut = k > today || (k == today && x.s > nowH());
  return (
    seg(
      "blMark",
      [
        [0, fut ? "Merg" : "Prezent"],
        [1, fut ? "Voi lipsi" : "Absent"],
        [2, "Recuperat"],
      ],
      cur,
      "Prezența",
      "full",
      `data-key="${key}" data-w="${w}"`,
    ) +
    (st
      ? `<p class="${st.left < 0 ? "bad" : "mut"}">${cap(fcLeft(st))} la ${x.k.toLowerCase()} în semestrul acesta${st.abs ? ` (${plural(st.abs, "absență", "absențe")} până acum)` : ""}.</p>`
      : "")
  );
}
// Un rând din lista de acțiuni a fișei: pictograma și textul.
const blAct = (act, icon, label, at, cls = "") =>
  `<button type="button" class="bla ${cls}" data-do="${act}" ${at}>${ic(icon)}<span>${label}</span></button>`;
// Mutarea o singură dată: ziua și orele.
const blMoveForm = (x, k, at) =>
  `<form data-form="blMove" class="stack blf" ${at}><div class="fr"><label class="fl">Pe data de<input type="date" name="d" min="${MIN_DAY}" max="${MAX_DAY}" value="${k}" required></label><label class="fl">De la<input type="time" name="s" value="${tv(x.s)}" required></label><label class="fl">Până la<input type="time" name="e" value="${tv(x.e % 24)}" required></label></div><p class="err" role="alert">${BL.err}</p><button type="submit" class="btn pri">Mută doar de data asta</button></form>`;
// Culoarea materiei, pe marginea tuturor orelor ei.
const blColor = (x) =>
  `<details data-k="blcol"><summary>Culoarea materiei în orar</summary><div class="chips" role="group" aria-label="Culoarea materiei"><button type="button" class="swt blno" data-do="blCol" data-c="${x.c}" data-v="" aria-pressed="${S.col[x.c] == null}" aria-label="Fără culoare"></button>${HUES.map(
    (h, i) =>
      `<button type="button" class="swt hl hl-hue" style="--h:${h}" data-do="blCol" data-c="${x.c}" data-v="${h}" aria-pressed="${S.col[x.c] == h}" aria-label="Culoarea ${i + 1}"></button>`,
  ).join("")}</div></details>`;
function blDraw() {
  const x = blX();
  if (!x) return null;
  const w = BL.w,
    k = dkey(w, x.d),
    key = BL.key,
    e = S.dx[key],
    cls = x.k != "Personal",
    ex = cxExam(x),
    at = `data-key="${key}" data-w="${w}"`,
    one = !cls && !x.rec,
    len = x.e - x.s,
    paid = woPaid(len),
    b = cls && x.r ? fcBld(ttUnesc(x.r)) : null,
    st = cls && !ex ? fcFor(x, w) : null,
    hits = x.xc ? [] : ttOver(x, w),
    note = ((S.fac && S.fac.note) || {})[key] || "",
    alts = cls && !x.xc && !x.mv && !ex ? cxAlt(x, w, azIso(new Date())) : [],
    work = !cls && isWorkShift(x) && !isGym(x),
    hue = cls ? S.col[x.c] : isGym(x) ? null : x.hue;
  let h = shHead(
    nm(x),
    `<i class="dot ${cls || ex ? (hue != null ? "hl-hue" : "") : hlOf(x)}" style="${hue != null ? "--h:" + hue : cls || ex ? `--c2:var(--k-${ex ? "exam" : "class"})` : ""}"></i>${cap(ttWhat(x))}, ${kLong(k)}, ${ttTime(x)}${work ? ` (${azDur(len * 60)}${paid != len ? ", din care " + nr(paid, 2) + " h plătite" : ""})` : ""}`,
  );
  h += `<div class="stack">`;
  if (cls && (x.r || x.t))
    h += `<dl class="kv">${x.r ? `<div><dt>Sala</dt><dd><b>${x.r}</b>${b ? `, ${b.name}${b.addr ? " (" + b.addr + ")" : ""}` : ""}</dd></div>` : ""}${x.t ? `<div><dt>Profesor</dt><dd>${x.t}</dd></div>` : ""}</dl>`;
  if (e)
    h += `<div class="note"><p>${
      e.del
        ? "Anulat doar pe " + kLong(key.slice(0, 10)) + "."
        : "Mutat doar o dată: din " +
          kLong(key.slice(0, 10)) +
          " pe " +
          kLong(e.d) +
          ", " +
          hm(e.s) +
          "–" +
          hm(e.e) +
          "."
    }</p>${btn("blRevert", "Pune înapoi la ora obișnuită", at)}</div>`;
  h += ttHits(hits);
  if (alts.length)
    h += `<div><h3>Cealaltă semigrupă</h3>${alts
      .map(
        (a, i) =>
          `<div class="li"><span class="g">${cap(kLong(a.k))}, ${hm(a.s)}–${hm(a.e)}<small>${[a.r, a.t].filter(Boolean).join(", ")}${a.busy ? `${a.r || a.t ? "; " : ""}<span class="bad">se suprapune cu ${a.busy}</span>` : ""}</small></span>${btn("blTake", "Merg atunci", at + ` data-i="${i}"`)}</div>`,
      )
      .join(
        "",
      )}${x.lab ? btn("blGroup", "Trec la semigrupa " + (x.i ? 2 : 1) + " în fiecare săptămână", at, "lk") : ""}</div>`;
  if (cls && !x.xc && !ex) h += `<div class="blp"><h3>Prezența</h3>${blPresence(x, w, st)}</div>`;
  if (cls)
    h += `<label class="fl">Notiță pentru ora asta<textarea rows="2" maxlength="280" data-ch="blNote" ${at} placeholder="Ce ai de adus, ce s-a anunțat, ce ai rămas să întrebi">${note}</textarea></label>`;
  const move = x.xc ? "" : BL.move ? blMoveForm(x, k, at) : blAct("blMoveOn", "muta", "Mută doar de data asta", at);
  h += "</div>";
  if (cls) {
    h += `<div class="bls">${blAct("blTodo", "plus", "Adaugă o temă la materia asta", at)}${blAct("faSubject", "fac", "Prezența și notele la materia asta", `data-v="${fcSid(x)}"`)}</div>`;
    if (!x.xc)
      h += `<div class="bls"><details data-k="blmore"${BL.move ? " open" : ""}><summary>Mută, anulează sau schimbă ora</summary>${move}${e ? "" : blAct("blCancel", "x", "Nu se ține de data asta", at)}${blAct("blExam", "nota", (S.exam || {})[key] ? "Nu mai e examen" : "E examen la ora asta", at)}${
        x.mv
          ? ""
          : blAct("acEditCourse", "ed", "Schimbă ora în fiecare săptămână", at) +
            blAct("blDrop", "del", "Scoate din orar în fiecare săptămână", at, "bad")
      }</details>${C[x.c] ? blColor(x) : ""}</div>`;
    return h;
  }
  if (isGym(x)) return h + `<div class="sha">${btn("blGym", "Deschide antrenamentul", at, "pri")}</div>`;
  // Cu mutarea deschisă, butonul ei e cel principal.
  if (ex || !x.xc)
    h += `<div class="sha">${ex ? btn("faOpen", "Planul pentru examen", 'data-v="ex"', "pri") : ""}${x.xc ? "" : btn("acEdit", one ? "Editează" : "Editează sau mută", at, ex || BL.move ? "" : "pri")}</div>`;
  const more = one
    ? blAct("blDel", "del", "Șterge", at, "bad")
    : x.xc || e
      ? ""
      : move +
        blAct("blCancel", "x", "Anulează doar de data asta", at) +
        blAct("blDel", "del", "Șterge din toate săptămânile", at, "bad");
  return h + (more ? `<div class="bls">${more}</div>` : "");
}
// Elementul pe care s-a apăsat → activitatea lui din orar.
const elX = (el) => ttFind(el.dataset.key, +el.dataset.w);
Object.assign(DO, {
  // Pe telefon, un bloc prea îngust pentru deget (două lucruri deodată) deschide întâi ziua, unde are loc.
  ttOpen: (el) => {
    if (el.matches(".grid:not(.one) .bl") && el.offsetWidth < 36 && matchMedia("(pointer: coarse)").matches) {
      const k = el.dataset.k;
      dy = +el.closest(".dc").dataset.d;
      ttSetView("z");
      const b = $("tt").querySelector(`.bl[data-k="${CSS.escape(k)}"]`);
      if (b) {
        b.scrollIntoView({ block: "center" });
        b.focus({ preventScroll: true });
      }
      return;
    }
    blOpen(el.dataset.key, +el.dataset.w);
  },
  blMark: (el) => {
    const x = elX(el),
      st = +el.dataset.v;
    if (!x) return;
    act(
      ["Absența e ștearsă", "Absență marcată", "Marcat ca recuperat"][st] + ": " + fcCode(x) + ", " + kMid(x.od),
      () => fcMark(blMeet(x), st),
    );
  },
  blMoveOn: () => {
    BL.move = true;
    sheetDraw();
    const f = $("sheetb").querySelector('[name="d"]');
    if (f) f.focus();
  },
  // Din lista de suprapuneri: fișa, cu mutarea deja deschisă.
  blShift: (el) => blOpen(el.dataset.key, +el.dataset.w, true),
  blCol: (el) =>
    act("", () => {
      if (el.dataset.v === "") delete S.col[el.dataset.c];
      else S.col[el.dataset.c] = +el.dataset.v;
    }),
  blTake: (el) => {
    const x = elX(el),
      a = x && cxAlt(x, +el.dataset.w, azIso(new Date()))[+el.dataset.i];
    if (!a) return;
    sheetClose();
    act("Mergi " + kMid(a.k) + ", la " + hm(a.s), () => cxTake(x, a));
  },
  blGroup: (el) => {
    const x = elX(el);
    if (!x) return;
    sheetClose();
    act("Semigrupa schimbată la " + fcCode(x), () => setPick(x.c, 1 - x.i, true));
  },
  blRevert: (el) => {
    const key = el.dataset.key;
    sheetClose();
    act("Înapoi la ora obișnuită", () => {
      delete S.dx[key];
    });
  },
  blCancel: (el) => {
    const x = elX(el);
    sheetClose();
    if (x)
      act("Anulat: " + ttUnesc(nm(x)) + ", " + kMid(x.od), () => (S.dx[el.dataset.key] = { del: 1, u: Date.now() }));
  },
  blExam: (el) => {
    const k = el.dataset.key,
      on = !(S.exam || {})[k];
    act(on ? "Marcat ca examen" : "Nu mai e examen", () => {
      if (on) S.exam[k] = { u: Date.now() };
      else delete S.exam[k];
    });
  },
  blTodo: (el) => {
    const x = elX(el);
    if (x) tkOpen(null, { c: fcSid(x) });
  },
  blDrop: (el) => {
    const x = elX(el);
    if (!x) return;
    sheetClose();
    act("Scos din orar: " + ttUnesc(nm(x)) + ", " + x.k.toLowerCase(), () => {
      if (semOf(+el.dataset.w) == 1) ttDrop(x);
      else FA().s2 = FA().s2.filter((q) => q.id != x.uid);
    });
  },
  blDel: (el) => {
    const x = elX(el);
    if (!x) return;
    sheetClose();
    act("Șters: " + ttUnesc(nm(x)) + (x.rec ? "" : ", " + kMid(dkey(+el.dataset.w, x.d))), () => {
      if (x.rec) S.ser = S.ser.filter((q) => q.id != x.pid);
      else blOneDrop(x);
    });
  },
  blGym: (el) => {
    const x = elX(el),
      p = x && GD().sch.find((y) => y.id == x.gy);
    sheetClose();
    setTab("g");
    if (!gyLive()) gyOpen(p && p.pl && gyDay(p.pl) ? { t: "day", id: p.pl } : { t: "start" });
  },
});
// Scoate o zi dintr-o activitate fără repetare (poate avea mai multe zile din aceeași săptămână).
function blOneDrop(x) {
  const o = S.one.find((q) => q.id == x.pid),
    d = kDow(x.od);
  delete S.dx[x.od + "|" + x.key];
  if (!o) return;
  if (o.days.length > 1) o.days = o.days.filter((y) => y != d);
  else S.one = S.one.filter((y) => y !== o);
}
DOC.blNote = (el) =>
  act("", () => {
    const n = FA().note,
      v = san(el.value.trim(), 280);
    if (v) n[el.dataset.key] = v;
    else delete n[el.dataset.key];
  });
// Mută o singură dată activitatea x în ziua k, între s și e. Sala și profesorul luate de la cealaltă semigrupă rămân.
// Pusă la locul ei obișnuit, excepția dispare și întoarce false.
function blDx(x, k, s, e) {
  const key = x.od + "|" + x.key,
    was = baseItems(Math.floor(dayIndex(x.od) / 7)).find((q) => q.key == x.key && q.od == x.od && !q.g);
  if (was && was.od == k && was.s == s && was.e == e) {
    delete S.dx[key];
    return false;
  }
  S.dx[key] = Object.assign({ d: k, s, e, u: Date.now() }, dxPlace(S.dx[key] || {}));
  return true;
}
DOF.blMove = (f) => {
  const d = f.elements.d.value,
    s = tn(f.elements.s.value),
    e = tn(f.elements.e.value) || 24,
    x = elX(f);
  BL.err =
    !isK(d) || d < MIN_DAY || d > MAX_DAY
      ? "Alege o dată între " + kDay(MIN_DAY) + " și " + kDay(MAX_DAY) + "."
      : s == null || !(e > s)
        ? "Ora de final trebuie să fie după ora de început."
        : "";
  if (BL.err) return sheetDraw();
  sheetClose();
  if (!x) return;
  toDay(d);
  let on = false;
  act(
    () => (on ? "Mutat pe " : "Înapoi la ora obișnuită: ") + kMid(d) + ", la " + hm(s),
    () => void (on = blDx(x, d, s, e)),
  );
};
