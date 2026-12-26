// Panoul „Adaugă”: scrii un rând, vezi ce s-a înțeles din el și corectezi înainte să salvezi.
// Recunoașterea textului și salvarea sunt în core/quick.js (quickParse, quickSave).
// QK.q = ce se salvează; QK.own = câmpurile corectate de mână, pe care textul nu le mai schimbă.
// QK.from = elementul din Inbox de la care vine textul: e preluat (inClaim) chiar înainte de salvare.
const QK = { text: "", q: null, own: {}, err: "", from: null, busy: false };
const QK_EX = [
    "tură mâine 15:30-22",
    "examen statistică 20.01 la 9",
    "tema 5 FBD vineri la 12",
    "dentist marți la 16",
    "35 lei Lidl",
  ],
  // Pictograma fiecărui fel; culoarea lui e în parts.css (.qkt).
  QK_IC = { todo: "ok", own: "orar", work: "munca", exam: "fac", cash: "bani" };
// Deschide panoul. Cu un text gata scris (ex. dintr-un widget) arată direct ce s-a înțeles din el, cu focusul pe salvare.
function qkOpen(text = "", from = null) {
  Object.assign(QK, { text: String(text).trim().slice(0, 160), q: null, own: {}, err: "", from, busy: false });
  qkRead();
  sheet(qkDraw);
}
// Pentru alte tipuri decât cel recunoscut e nevoie de alte câmpuri: le completăm cu ce știm.
function qkFill(q) {
  const today = azIso(new Date()),
    timed = q.type == "own" || q.type == "work" || q.type == "exam",
    sem = semOf(Math.max(0, Math.floor(dayIndex(q.d || today) / 7)));
  if (!q.d && q.type != "todo") q.d = today;
  if (timed && q.s == null) {
    const t = woUsual();
    q.s = q.h != null ? q.h : q.type == "work" ? t.s : 10;
    q.e = q.type == "work" && q.h == null ? t.e : Math.min(24, q.s + (q.type == "own" ? 1 : q.type == "work" ? 8 : 2));
  }
  if (q.type == "todo" && q.h == null && q.s != null && q.d) q.h = q.s;
  if (q.type == "cash") {
    if (!q.cat) q.cat = qkCat(q.name);
    if (q.d > today) q.d = today;
  }
  if ((q.type == "todo" || q.type == "exam") && q.c == null) q.c = qkSubject(QK.text, sem);
  return q;
}
function qkRead() {
  const q = quickParse(QK.text, azIso(new Date()), nowH());
  QK.q = q && qkFill(Object.assign(q, QK.own));
}
function qkDraw() {
  const q = QK.q,
    ex = (t) =>
      `<button type="button" class="chip" data-do="qkEx" data-v="${t}">${ic(QK_IC[quickParse(t, azIso(new Date())).type])}${t}</button>`;
  const wait = inAll().length;
  return `${shHead("Adaugă", QK.from && QK.from.note ? esc(QK.from.note) : "")}<form data-form="qk" class="stack"><label class="fl qkl">Scrie pe scurt ce și când<input name="t" data-in="qkText" ${q ? "" : "data-first"} maxlength="160" autocomplete="off" enterkeyhint="done" placeholder="dentist marți la 16" value="${esc(QK.text)}"></label>${
    q
      ? qkFields(q)
      : `<div class="qkex"><p class="st">De exemplu</p><div class="chips">${QK_EX.map(ex).join("")}</div></div><div class="qkm">${btn("acNew", ic("orar") + "Formularul complet pentru orar")}${btn("woPaste", ic("copie") + "Lipește mai multe ture")}${inPick()}${wait ? btn("inList", ic("tava") + `De verificat (${wait})`) : ""}</div>`
  }</form>`;
}
// Sub dată: ziua săptămânii, cât mai e până atunci și cât durează, ca o greșeală să sară în ochi.
function qkSay(q, timed) {
  if (!q.d) return q.type == "todo" ? "Fără termen." : "";
  const h = q.e - q.s,
    paid = woPaid(h);
  return `${D[kDow(q.d)]}, ${azWhen(azDiff(azIso(new Date()), q.d))}.${
    !timed || !(h > 0)
      ? ""
      : q.type == "work"
        ? ` Tura are ${azDur(h * 60)}, ${paid < h ? "din care " + azDur(paid * 60) : "toate"} plătite.`
        : ` Durează ${azDur(h * 60)}.`
  }`;
}
function qkFields(q) {
  const inp = (f, at) => `<input data-ch="qk" data-f="${f}" ${at}>`,
    timed = q.type == "own" || q.type == "work" || q.type == "exam",
    sem = semOf(Math.max(0, Math.floor(dayIndex(q.d || azIso(new Date())) / 7))),
    subs = fcSubjects(sem),
    hits = timed && q.d && q.e > q.s ? qkHits(q) : [];
  if (q.c && !subs.includes(q.c)) subs.push(q.c);
  return `<div class="qkt" role="group" aria-label="Ce adaugi">${Object.entries(QK_TYPES)
    .map(
      ([v, t]) =>
        `<button type="button" data-do="qkType" data-v="${v}" aria-pressed="${v == q.type}">${ic(QK_IC[v])}<span>${t}</span></button>`,
    )
    .join("")}</div>${
    q.type == "work"
      ? ""
      : `<label class="fl">${q.type == "cash" ? "Pe ce" : "Numele"}${inp("name", `maxlength="120" autocomplete="off" value="${esc(q.name || "")}"`)}</label>`
  }<div class="fr">${q.type == "cash" ? `<label class="fl">Suma (lei)${inp("amt", `inputmode="decimal" autocomplete="off" value="${mval(q.amt)}"`)}</label>` : ""}<label class="fl${timed ? " qkd" : ""}">${q.type == "todo" ? "Până pe" : "Ziua"}${inp("d", `type="date" value="${q.d || ""}"${timed ? ` min="${MIN_DAY}" max="${MAX_DAY}"` : ""}`)}</label>${
    timed
      ? `<label class="fl">De la${inp("s", `type="time" value="${tv(q.s)}"`)}</label><label class="fl">Până la${inp("e", `type="time" value="${tv(q.e == 24 ? 0 : q.e)}"`)}</label>`
      : q.type == "todo"
        ? `<label class="fl">La ora${inp("h", `type="time" value="${tv(q.h)}"`)}</label>`
        : ""
  }</div><p class="st qkw">${qkSay(q, timed)}</p>${
    q.type == "cash"
      ? `<label class="fl">Categoria<select data-ch="qk" data-f="cat">${moCatOpts(q.cat)}</select></label>`
      : q.type == "todo" || q.type == "exam"
        ? `<label class="fl">Materia<select data-ch="qk" data-f="c">${opt("", "fără materie", q.c || "")}${subs.map((c) => opt(c, fcName(c), q.c)).join("")}</select></label>`
        : ""
  }${ttHits(hits)}<p class="err" role="alert">${QK.err}</p><div class="sha"><button type="submit" class="btn pri" data-first>${{ todo: "Adaugă la De făcut", own: "Adaugă în orar", work: "Adaugă tura", exam: "Adaugă examenul", cash: "Adaugă cheltuiala" }[q.type]}</button></div>`;
}
// Ce e deja în program la ora aceea.
function qkHits(q) {
  const i = dayIndex(q.d);
  if (i < 0 || i >= NW * 7) return [];
  const me = { d: i % 7, s: q.s, e: q.e, k: "Personal" };
  return ttVis(Math.floor(i / 7)).filter((y) => !y.xc && clash(me, y));
}
Object.assign(DO, {
  quick: () => qkOpen(),
  qkEx: (el) => {
    QK.text = el.dataset.v;
    qkRead();
    sheetDraw();
    const f = $("sheetb").querySelector('[name="t"]');
    f.value = QK.text;
    f.focus();
  },
  qkType: (el) => {
    QK.own.type = el.dataset.v;
    QK.err = "";
    qkRead();
    sheetDraw();
  },
});
DOI.qkText = (el) => {
  QK.text = el.value;
  QK.err = "";
  // Un text șters de tot înseamnă că începi din nou.
  if (!el.value.trim()) QK.own = {};
  qkRead();
  sheetDraw();
};
DOC.qk = (el) => {
  const f = el.dataset.f,
    o = QK.own,
    q = QK.q;
  if (!q) return;
  if (f == "amt") o.amt = mnum(el.value);
  else if (f == "s" || f == "e" || f == "h") {
    const h = tn(el.value);
    if (h == null && f != "h") return sheetDraw();
    // Mutând începutul, durata rămâne aceeași.
    if (f == "s") o.e = Math.min(24, h + Math.max(0.5, q.e - q.s));
    o[f] = f == "e" && h == 0 ? 24 : h;
  } else if (f == "d") o.d = isK(el.value) ? el.value : null;
  else o[f] = el.value;
  QK.err = "";
  qkRead();
  sheetDraw();
};
DOF.qk = async () => {
  const q = QK.q,
    from = QK.from;
  if (!q || QK.busy) return;
  const timed = q.type == "own" || q.type == "work" || q.type == "exam",
    i = q.d ? dayIndex(q.d) : -1;
  QK.err =
    q.type == "cash" && !q.amt
      ? "Scrie suma."
      : q.type != "work" && q.type != "cash" && !String(q.name || "").trim()
        ? "Scrie un nume."
        : timed && (i < 0 || i >= NW * 7)
          ? "Alege o zi între " + kDay(MIN_DAY) + " și " + kDay(MAX_DAY) + "."
          : timed && !(q.e > q.s)
            ? "Ora de final trebuie să fie după ora de început."
            : "";
  if (QK.err) return sheetDraw();
  if (from) {
    QK.busy = true;
    const err = await inClaim(from);
    if (QK.from === from) QK.busy = false;
    if (err) {
      QK.err = err;
      return sheetDraw();
    }
  }
  let msg = "";
  inNext(from);
  if (q.type == "exam" && q.c && !/^examen/i.test(q.name)) q.name = "Examen " + q.name;
  act(
    () => msg,
    () => {
      msg = quickSave(q);
      return msg != null;
    },
  );
};
