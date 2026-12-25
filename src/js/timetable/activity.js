// Formularul pentru ture, activități personale, examene și ore de la facultate: adăugare și editare.
// AC.src = ce se editează (null la adăugare), AC.v = valorile din câmpuri.
const AC = { src: null, v: {}, err: "" };
const AC_TYPES = [
    ["work", "Tură"],
    ["own", "Personal"],
    ["exam", "Examen"],
    ["course", "Oră la facultate"],
  ],
  AC_REP = [
    ["", "O singură dată"],
    ["0", "În fiecare săptămână"],
    ["1", "În săptămânile impare"],
    ["2", "În săptămânile pare"],
  ];
// Ultimul tip adăugat devine cel propus data viitoare.
let acLast = "work";
// Ora de final propusă: tura obișnuită (sau cea mai apropiată de ora apăsată), două ore la examene și cursuri, o oră la rest.
function acTimes(v) {
  if (v.set) return;
  if (v.type == "work") {
    const t = v.any ? woUsual() : [...woTpl()].sort((a, b) => Math.abs(a.s - v.s0) - Math.abs(b.s - v.s0))[0];
    if (v.any || Math.abs(t.s - v.s0) <= 1) return Object.assign(v, { s: t.s, e: t.e });
  }
  v.s = v.s0;
  v.e = Math.min(24, v.s0 + (v.type == "work" ? 8 : v.type == "own" ? 1 : 2));
}
// Deschide formularul gol: d = ziua, s = ora apăsată în grilă (cu e = intervalul ales cu mouse-ul), type = tipul.
function acNew(o = {}) {
  const today = azIso(new Date()),
    d = o.d || (today >= MIN_DAY && today <= MAX_DAY ? today : MIN_DAY),
    v = {
      type: o.type || acLast,
      name: "",
      subj: o.subj || "",
      kind: "Curs",
      d,
      days: [kDow(d)],
      rep: "",
      par: 0,
      s0: o.s != null ? o.s : 10,
      any: o.s == null,
      hue: null,
      r: "",
      t: "",
    };
  if (o.e != null) Object.assign(v, { s: o.s, e: o.e, set: true });
  acTimes(v);
  Object.assign(AC, { src: null, v, err: "" });
  sheet(acDraw);
}
// Editarea unei activități personale (x din orar, în săptămâna w).
function acEdit(x, w) {
  const one = S.one.find((q) => q.id == x.pid),
    q = one || S.ser.find((y) => y.id == x.pid);
  if (!q) return;
  Object.assign(AC, {
    src: { t: one ? "one" : "ser", id: q.id, x, w },
    err: "",
    v: {
      type: q.exam ? "exam" : kindOf(q) == "work" ? "work" : "own",
      name: ttUnesc(nm(x)),
      subj: q.exam ? qkSubject(ttUnesc(nm(x)), semOf(w)) || "*" : "",
      d: dkey(w, x.d),
      days: [...((!one && (q.ex[wkey(w)] || q)) || q).days],
      rep: one ? "" : String(q.par || 0),
      s: x.s,
      e: x.e,
      s0: x.s,
      set: true,
      hue: x.hue == null ? null : x.hue,
    },
  });
  sheet(acDraw);
}
// Editarea unei ore de la facultate, pentru toate săptămânile.
function acEditCourse(x, w) {
  Object.assign(AC, {
    src: { t: "course", x, w, sem: semOf(w) },
    err: "",
    v: {
      type: "course",
      subj: x.c && C[x.c] ? x.c : "*",
      name: ttUnesc(nm(x)),
      kind: x.k,
      days: [x.d],
      d: dkey(w, x.d),
      s: x.s,
      e: x.e,
      s0: x.s,
      set: true,
      par: x.par || 0,
      r: ttUnesc(x.r || ""),
      t: ttUnesc(x.t || ""),
    },
  });
  sheet(acDraw);
}
const acSem = () => (AC.src && AC.src.sem) || semOf(Math.max(0, Math.floor(dayIndex(AC.v.d) / 7)));
// Ce se suprapune cu activitatea din formular în ziua ei (doar la cele fără repetare).
function acHits() {
  const v = AC.v,
    i = dayIndex(v.d),
    own = AC.src && AC.src.x;
  if (v.rep !== "" || v.type == "course" || i < 0 || i >= NW * 7 || !(v.e > v.s)) return [];
  const w = Math.floor(i / 7),
    me = { d: i % 7, s: v.s, e: v.e, k: "Personal" };
  return ttVis(w).filter((y) => !y.xc && !(own && y.key == own.key && y.od == own.od) && clash(me, y));
}
function acDraw() {
  const v = AC.v,
    src = AC.src,
    crs = v.type == "course",
    exm = v.type == "exam",
    sem = acSem(),
    subs = fcSubjects(sem),
    rep = v.rep !== "",
    hits = acHits(),
    inp = (f, at) => `<input data-in="ac" data-f="${f}" ${at}>`;
  const subj =
    crs || exm
      ? `<label class="fl">Materia<select data-ch="ac" data-f="subj">${v.subj ? "" : opt("", "Alege materia", "")}${subs.map((c) => opt(c, fcName(c), v.subj)).join("")}${opt("*", "Alta, o scriu eu", v.subj)}</select></label>`
      : "";
  const name =
    v.type == "work"
      ? ""
      : (crs || exm) && v.subj != "*"
        ? ""
        : `<label class="fl">${crs ? "Numele materiei" : exm ? "Ce examen" : "Ce faci"}${inp("name", `value="${esc(v.name)}" maxlength="80" autocomplete="off" ${src ? "" : "data-first"} placeholder="${crs ? "de exemplu Analiză numerică" : exm ? "de exemplu Examen auto" : "de exemplu Dentist"}"`)}</label>`;
  const days = `<div class="fl" data-k="acdays" role="group" aria-label="Zilele"><span>${crs ? "Ziua" : "Zilele"}</span><div class="chips acw">${DS.map(
      (n, i) =>
        `<button type="button" class="chip" data-do="acDay" data-v="${i}" aria-pressed="${v.days.includes(i)}" aria-label="${D[i]}">${n}</button>`,
    ).join("")}</div></div>`,
    fixed = crs || rep,
    len = v.e - v.s,
    paid = v.type == "work" ? woPaid(len) : len,
    when = `${fixed ? days : '<div data-k="acdays" hidden></div>'}<div class="fr" data-k="actime">${
      fixed
        ? ""
        : `<label class="fl acd">Data<input type="date" data-ch="ac" data-f="d" min="${MIN_DAY}" max="${MAX_DAY}" value="${v.d}"></label>`
    }<label class="fl">De la<input type="time" data-ch="ac" data-f="s" value="${tv(v.s)}" required></label><label class="fl">Până la<input type="time" data-ch="ac" data-f="e" value="${tv(v.e == 24 ? 0 : v.e)}" required></label></div>${
      len > 0
        ? `<p class="st acl">Durata: ${azDur(len * 60)}${paid != len ? ", din care " + nr(paid, 2) + " h plătite" : ""}</p>`
        : ""
    }`,
    tpl =
      v.type == "work"
        ? `<div class="chips" role="group" aria-label="Ture obișnuite">${woTpl()
            .map(
              (t) =>
                `<button type="button" class="chip" data-do="acTpl" data-s="${t.s}" data-e="${t.e}" aria-pressed="${t.s == v.s && t.e == v.e}">${t.n ? esc(t.n) + " " : ""}${ttTime(t)}</button>`,
            )
            .join("")}</div>`
        : "",
    kind = crs
      ? seg(
          "acKind",
          TT_KINDS.map((k) => [k, k]),
          v.kind,
          "Tipul orei",
          "full",
        )
      : "",
    place = crs
      ? `<div class="fr"><label class="fl">Săptămâni<select data-ch="ac" data-f="par">${opt(0, "toate", v.par)}${opt(1, "impare", v.par)}${opt(2, "pare", v.par)}</select></label><label class="fl">Sala${inp("r", `value="${esc(v.r)}" maxlength="40" autocomplete="off"`)}</label><label class="fl">Profesor${inp("t", `value="${esc(v.t)}" maxlength="60" autocomplete="off"`)}</label></div>`
      : "",
    again =
      !crs && !exm && !(src && src.t == "one")
        ? `<label class="fl" data-k="acrep">Se repetă<select data-ch="ac" data-f="rep">${AC_REP.filter(
            ([q]) => !src || q !== "",
          )
            .map(([q, t]) => opt(q, t, v.rep))
            .join("")}</select></label>`
        : "",
    color =
      v.type == "own" || (v.type == "work" && v.hue != null)
        ? `<div class="fl" role="group" aria-label="Culoarea"><span>Culoarea</span><div class="chips"><button type="button" class="swt hl ${v.type == "work" ? "hl-work" : "hl-own"}" data-do="acHue" data-v="" aria-pressed="${v.hue == null}" aria-label="Culoarea obișnuită"></button>${HUES.map(
            (q, i) =>
              `<button type="button" class="swt hl hl-hue" style="--h:${q}" data-do="acHue" data-v="${q}" aria-pressed="${v.hue == q}" aria-label="Culoarea ${i + 1}"></button>`,
          ).join("")}</div></div>`
        : "",
    // O oră de la facultate nu se poate transforma în altceva; o activitate repetată rămâne tură sau personală.
    types = !src ? AC_TYPES : crs ? [] : src.t == "ser" ? AC_TYPES.slice(0, 2) : AC_TYPES.slice(0, 3);
  return `${shHead(src ? (crs ? "Schimbă ora" : "Editează") : "Adaugă în orar", crs ? "Se aplică în fiecare săptămână din semestrul " + (sem == 1 ? "I" : "II") + "." : "")}<form data-form="ac" class="stack">${
    types.length ? seg("acType", types, v.type, "Ce fel de activitate", "full act4") : ""
  }${tpl}${subj}${name}${kind}${when}${place}${again}${color}${ttHits(hits)}<p class="err" role="alert">${AC.err}</p><div class="sha">${
    src && src.t == "ser"
      ? `<button type="submit" class="btn pri" data-scope="all">Salvează în toate săptămânile</button><button type="submit" class="btn" data-scope="wk">Salvează doar în săptămâna ${kShort(wkey(src.w))}</button>`
      : `<button type="submit" class="btn pri">${src ? "Salvează" : v.type == "work" ? "Adaugă tura" : exm ? "Adaugă examenul" : crs ? "Adaugă ora" : "Adaugă activitatea"}</button>`
  }</div></form>`;
}
function acSet(el) {
  const v = AC.v,
    f = el.dataset.f;
  if (f == "s" || f == "e") {
    const h = tn(el.value);
    if (h == null) return;
    // Mutând începutul, durata rămâne aceeași.
    const len = v.e - v.s;
    v[f] = f == "e" && h == 0 ? 24 : h;
    if (f == "s" && len > 0) v.e = Math.min(24, h + len);
    v.set = true;
  } else if (f == "par") v.par = +el.value;
  else if (f == "d") {
    if (!isK(el.value)) return;
    v.d = el.value;
    v.days = [kDow(v.d)];
  } else v[f] = el.value;
  AC.err = "";
  // La scris în câmpurile de text nu e nimic de redesenat.
  if (el.dataset.ch) sheetDraw();
}
DOI.ac = acSet;
DOC.ac = acSet;
Object.assign(DO, {
  acNew: (el) => acNew({ d: el.dataset.d || undefined, type: el.dataset.v || undefined }),
  acEdit: (el) => {
    const x = elX(el);
    if (x) acEdit(x, +el.dataset.w);
  },
  acEditCourse: (el) => {
    const x = elX(el);
    if (x) acEditCourse(x, +el.dataset.w);
  },
  acType: (el) => {
    AC.v.type = el.dataset.v;
    if (AC.v.type == "exam" || AC.v.type == "course") AC.v.rep = "";
    // O oră de la facultate are o singură zi, chiar dacă înainte alesesei mai multe.
    if (AC.v.type == "course") AC.v.days = [AC.v.days[0] ?? kDow(AC.v.d)];
    if (AC.v.type == "exam" && AC.src && !AC.v.subj) AC.v.subj = qkSubject(AC.v.name, acSem()) || "*";
    acTimes(AC.v);
    AC.err = "";
    sheetDraw();
  },
  acTpl: (el) => {
    Object.assign(AC.v, { s: +el.dataset.s, e: +el.dataset.e, set: true });
    sheetDraw();
  },
  acKind: (el) => {
    AC.v.kind = el.dataset.v;
    sheetDraw();
  },
  acDay: (el) => {
    const v = AC.v,
      d = +el.dataset.v;
    // O oră de la facultate are o singură zi; o activitate repetată poate avea mai multe.
    if (v.type == "course") v.days = [d];
    else v.days = v.days.includes(d) ? v.days.filter((q) => q != d) : v.days.concat(d).sort();
    sheetDraw();
  },
  acHue: (el) => {
    AC.v.hue = el.dataset.v === "" ? null : +el.dataset.v;
    sheetDraw();
  },
});
DOF.ac = (f, e) => {
  const v = AC.v,
    src = AC.src,
    scope = e.submitter && e.submitter.dataset.scope,
    crs = v.type == "course",
    exm = v.type == "exam",
    rep = v.rep !== "",
    name =
      v.type == "work"
        ? src && isWorkShift(src.x)
          ? v.name || "Muncă"
          : "Muncă"
        : (crs || exm) && v.subj != "*"
          ? v.subj && (exm ? "Examen " : "") + ttUnesc(fcName(v.subj))
          : v.name.trim();
  AC.err = !name
    ? (crs || exm) && !v.subj
      ? "Alege materia."
      : "Scrie un nume."
    : !(v.e > v.s)
      ? "Ora de final trebuie să fie după ora de început."
      : (crs || rep) && !v.days.length
        ? "Alege cel puțin o zi."
        : !crs && !rep && (v.d < MIN_DAY || v.d > MAX_DAY)
          ? "Alege o dată între " + kDay(MIN_DAY) + " și " + kDay(MAX_DAY) + "."
          : "";
  if (AC.err) return sheetDraw();
  acLast = v.type;
  const o = {
      name: san(name, 80),
      kind: v.type == "work" ? "work" : "personal",
      exam: exm ? 1 : 0,
      s: v.s,
      e: v.e,
      hue: v.type == "exam" ? null : v.hue,
    },
    i = dayIndex(v.d),
    msg = crs
      ? (src ? "Oră schimbată: " : "Adăugat în orar: ") + ttCut(name, 40)
      : (src ? "Salvat: " : "Adăugat: ") + ttCut(name, 40) + (rep ? "" : ", " + kMid(v.d));
  sheetClose();
  if (!rep && !crs) toDay(v.d);
  act(msg, () => {
    if (crs) {
      const sem = acSem(),
        q = { k: v.kind, d: v.days[0], s: v.s, e: v.e, par: v.par, r: v.r, t: v.t },
        x = src && src.x;
      if (sem == 1)
        return !!ttUpsert(
          x ? { key: x.key, uid: x.uid, c: v.subj == "*" ? "" : v.subj } : null,
          Object.assign(q, v.subj == "*" ? { name, c: "" } : { c: v.subj, name: "" }),
        );
      return !!s2Upsert(x && x.uid != null ? { uid: x.uid } : null, Object.assign(q, { name }));
    }
    if (src && src.t == "ser") {
      const q = S.ser.find((y) => y.id == src.id);
      if (!q) return false;
      o.days = v.days;
      if (scope == "wk") q.ex[wkey(src.w)] = o;
      else Object.assign(q, o, { par: +v.rep, ex: {} });
      return true;
    }
    if (rep) S.ser.push(Object.assign({ id: newId(), par: +v.rep, ex: {}, days: v.days }, o, { exam: 0 }));
    else {
      Object.assign(o, { wk: wkey(Math.floor(i / 7)), days: [i % 7] });
      const old = src && S.one.find((y) => y.id == src.id);
      // Dintr-o activitate veche cu mai multe zile se desprinde doar ziua editată.
      if (old && old.days.length == 1) {
        delete S.dx[src.x.od + "|" + src.x.key];
        Object.assign(old, o);
      } else {
        if (old) blOneDrop(src.x);
        S.one.push(Object.assign({ id: newId() }, o));
      }
    }
    return true;
  });
};
