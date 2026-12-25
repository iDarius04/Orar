// Azi: calculele zilei, ale săptămânii și ale lunii pentru widgeturile de program, fără desenare.
// Fișierul doar citește starea.
// Secțiunile paginii vechi. Cele ascunse atunci (S.cfg.azi.hide) lipsesc și din tabloul de la început (wgDefault).
const AZ_PARTS = {
  tl: "Programul zilei",
  next: "Mâine",
  dl: "De făcut",
  exam: "Examene",
  money: "Bani",
  bal: "Echilibrul săptămânii",
  top: "Prioritățile zilei",
  food: "Mâncare",
};
// Escapare care nu dublează entitățile deja escapate (numele din orar sunt salvate escapate).
const azE = (s) =>
    String(s == null ? "" : s)
      .replace(/&(?!(amp|lt|gt|quot|#\d+);)/g, "&amp;")
      .replace(/[<>"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]),
  azP2 = (n) => String(n).padStart(2, "0"),
  azIso = (n) => n.getFullYear() + "-" + azP2(n.getMonth() + 1) + "-" + azP2(n.getDate()),
  azAdd = (k, n) => new Date(Date.parse(k + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10),
  azDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY),
  azNum = (v) => (typeof v == "number" && isFinite(v) ? v : null);
// „25 min”, „2 h”, „1 h 05 min”.
function azDur(min) {
  min = Math.max(0, Math.round(min));
  if (min < 60) return min + " min";
  const h = Math.floor(min / 60),
    m = min % 60;
  return h + " h" + (m ? " " + azP2(m) + " min" : "");
}
// „azi”, „mâine”, „peste 5 zile”, „acum 2 zile”.
const azWhen = (n) =>
  n == 0
    ? "azi"
    : n == 1
      ? "mâine"
      : n == -1
        ? "ieri"
        : n > 0
          ? "peste " + plural(n, "zi", "zile")
          : "acum " + plural(-n, "zi", "zile");
// Ce e programat într-o zi ("AAAA-LL-ZZ"), în ordinea orei. kind: "class" | "work" | "gym" | "study" | "own".
// list = items(săptămâna ei), dacă e deja calculată.
function azDay(k, list = null) {
  const out = [],
    i = dayIndex(k),
    sem = i >= 0 && i < NW * 7,
    gyIt = sem && typeof gyItems == "function",
    gym = (s, e, name, hue, x) => ({ s, e, name, type: "Sală", kind: "gym", room: "", prof: "", hue, exam: false, x });
  if (sem) {
    const w = Math.floor(i / 7),
      d = i % 7,
      o = off(w, d);
    (list || items(w)).forEach((x) => {
      if (x.d != d || x.g || x.xc) return;
      // Sala vine deja în items() (gyItems), cu excepțiile (anulat/mutat) aplicate.
      if (x.kind == "gym" || x.gy != null) {
        out.push(gym(x.s, x.e, nm(x) || "Sală", x.hue == null ? null : x.hue, x));
        return;
      }
      const pr = x.k == "Personal",
        exam = cxExam(x);
      // Ca în orar: în zilele libere, vacanță sau sesiune rămân doar examenele, mutările și activitățile personale.
      if (!pr && !exam && !x.mv && o) return;
      if (!pr && !exam && x.k == "Curs" && !S.showC) return;
      const work = pr && isWorkShift(x),
        study = pr && exIsStudy(x);
      out.push({
        s: x.s,
        e: x.e,
        name: nm(x) || "",
        type: exam ? "Examen" : pr ? (work ? "Tură" : study ? "Studiu" : "Personal") : x.k,
        kind: pr ? (work ? "work" : study ? "study" : "own") : "class",
        room: x.r || "",
        prof: x.t || "",
        hue: pr ? (x.hue == null ? null : x.hue) : S.col && S.col[x.c] != null ? S.col[x.c] : null,
        exam,
        key: x.od + "|" + x.key,
        x,
      });
    });
  }
  // În afara calendarului (sau fără gyItems) luăm sala direct din gyPlanned.
  let g = [];
  try {
    g = !gyIt && typeof gyPlanned == "function" ? gyPlanned(k) : [];
  } catch (e) {}
  (Array.isArray(g) ? g : []).forEach((x) => {
    const s = azNum(x && x.s),
      e = azNum(x && x.e);
    if (s != null && e != null && e > s) out.push(gym(s, e, azE((x && x.name) || "Sală"), null));
  });
  return out.sort((a, b) => a.s - b.s || a.e - b.e);
}
// Cât mai poți cheltui azi și luna aceasta. null = Bani nefolosit; { bud: null } = fără buget pe lună.
function azMoney(k) {
  const m = S.money;
  if (!m || !m.b) return null;
  const mk = ymk(k);
  if (m.b[mk] == null) return { bud: null };
  const bud = m.b[mk] + ((m.carry || {})[mk] || 0),
    it = mitems(mk),
    sv = (x) => mcat(x.c).sav,
    sum = (f) => it.filter(f).reduce((s, x) => s + x.a, 0),
    spent = sum((x) => !sv(x)),
    put = sum(sv),
    left = bud - spent - put,
    todaySp = sum((x) => !sv(x) && x.d == k),
    dim = new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate(),
    days = dim - +k.slice(8) + 1;
  // Bugetul zilei = ce rămăsese la începutul zilei împărțit la zilele rămase, minus ce ai cheltuit azi.
  const today = (left + todaySp) / days - todaySp;
  return { bud, left, today: Math.round(today * 100) / 100, spentToday: todaySp, days };
}
// „curs la Statistică matematică”, „laborator la …”, „examen la …”, „tură”, „sală”.
function azWhat(x) {
  if (x.exam)
    return "examen" + (/^examen/i.test(x.name) ? x.name.replace(/^examen\s*(la\s+)?/i, " la ") : " la " + x.name);
  if (x.kind == "class") return x.type.toLowerCase() + " la " + x.name;
  if (x.kind == "work") return "tură";
  if (x.kind == "gym") return "sală";
  return x.name;
}
// Unde: „în 6/II, Clădirea Centrală”.
const azWhere = (x) => {
  const b = fcBld(ttUnesc(x.room));
  return x.room ? ", în " + x.room + (b ? ", " + b.name : "") : "";
};
// La un curs prezența e la alegere, deci unul care se suprapune cu altceva nu schimbă ziua.
const azMust = (x) => x.exam || x.kind != "class" || x.type != "Curs";
// { cur: ce e acum, cu ce e obligatoriu primul; nx: ce urmează azi }.
function azNow(z) {
  const now = z.tl.filter((x) => x.now);
  return {
    cur: now.filter(azMust).concat(now.filter((x) => !azMust(x))),
    nx: z.tl.filter((x) => !x.past && !x.now),
  };
}
// Una-două propoziții despre zi: ce urmează acum și ce mai e după. Text escapat (numele sunt deja escapate).
function azSay(z) {
  const { cur, nx } = azNow(z),
    out = [];
  if (!z.tl.length) {
    out.push(z.free ? cap(z.free) + "." : "Azi n-ai nimic în program.");
    if (z.free && !z.tomorrow.length) out.push("Nimic în program.");
  } else if (!cur.length && !nx.length) out.push("Ai terminat pe azi.");
  if (cur.length) {
    const x = cur[0],
      hit = nx.find((y) => y.s < x.e && azMust(y)),
      next = nx.find((y) => y.s >= x.e);
    out.push("Acum ai " + azWhat(x) + " până la " + hm(x.e) + azWhere(x) + ".");
    if (cur[1] && azMust(cur[1])) out.push("În același timp: " + azWhat(cur[1]) + ".");
    else if (hit) out.push("Se suprapune cu " + azWhat(hit) + ", de la " + hm(hit.s) + ".");
    else if (next) out.push("Apoi " + azWhat(next) + " de la " + hm(next.s) + ".");
  } else if (nx.length) {
    const x = nx[0];
    out.push("La " + hm(x.s) + " ai " + azWhat(x) + azWhere(x) + ".");
    // Tura e cel mai important reper al restului zilei; altfel, ora la care termini.
    const w = nx.slice(1).find((y) => y.kind == "work"),
      last = Math.max(...nx.map((y) => y.e));
    if (w) out.push("De la " + hm(w.s) + " ești la muncă, până la " + hm(w.e) + ".");
    else if (nx.length > 1) out.push("Termini la " + hm(last) + ".");
  }
  if (!cur.length && !nx.length && z.tomorrow.length) {
    const t = z.tomorrow[0];
    out.push("Mâine începi la " + hm(t.s) + " cu " + azWhat(t) + ".");
  }
  return out.slice(0, 2).join(" ");
}
function azSummary(now) {
  now = now instanceof Date ? now : new Date();
  const k = azIso(now),
    h = now.getHours() + now.getMinutes() / 60,
    i = dayIndex(k),
    w = i >= 0 && i < NW * 7 ? Math.floor(i / 7) : -1,
    d = (now.getDay() + 6) % 7,
    tl = azDay(k).map((x) => Object.assign(x, { past: x.e <= h, now: x.s <= h && h < x.e })),
    stand = w >= 0 && tl.some((x) => x.kind == "class") ? fcStand(semOf(w)) : [];
  let bld = null;
  tl.forEach((x) => {
    // Cât mai poți lipsi la seminarul sau laboratorul acesta și dacă ai marcat deja absența.
    if (x.kind == "class" && !x.exam) {
      const st = stand.find((q) => q.id == fcSid(x.x) + "|" + x.x.k);
      if (st && st.allow != null) {
        x.stand = st;
        x.mark = (fcAt(x.key) || {}).st || 0;
      }
    }
    x.note = ((S.fac && S.fac.note) || {})[x.key] || "";
    // Altă clădire decât la ora de dinainte: se vede pe rândul orei.
    const b = x.room ? fcBld(ttUnesc(x.room)) : null;
    if (b) {
      if (bld && bld.name != b.name) x.move = b;
      bld = b;
    }
    x.bld = b;
  });
  const z = {
    k,
    h,
    w,
    d,
    date: D[d] + ", " + now.getDate() + " " + MONTHS[now.getMonth()],
    wl: w >= 0 ? wlab(w) : "",
    free: w >= 0 ? off(w, d) : "",
    tl,
    clash: w >= 0 ? cxList(w).filter((c) => c.d == d && c.e > h) : [],
    tomorrow: azDay(azAdd(k, 1)),
    todo: tdOpen().filter((q) => !q.d || q.d <= azAdd(k, 14)),
    exams: exList(k, azAdd(k, 60)).filter((q) => q.d > k || q.e > h),
    money: azMoney(k),
  };
  z.say = azSay(z);
  return z;
}
// Prima zi de după azi în care ai ceva: { k, n: peste câte zile, l: programul, due: termenele }, sau null.
// due = true: contează și o zi în care ai doar termene.
function azNextDay(z, due = false) {
  const td = tdOpen();
  for (let n = 1; n <= 14; n++) {
    const k = azAdd(z.k, n),
      l = n == 1 ? z.tomorrow : azDay(k),
      t = td.filter((q) => q.d == k);
    if (l.length || (due && t.length)) return { k, n, l, due: t };
  }
  return null;
}
// Orele unei săptămâni pe zile și categorii, pentru grafice: [{ k, d, load: ore ocupate, p: [[categoria, ore], …] }].
// Două lucruri în același timp se văd fiecare la categoria lui, dar în load ora aceea contează o dată.
const AZ_CAT = { class: "Facultate", work: "Ture", study: "Studiu", gym: "Sală", own: "Personal", exam: "Examene" };
function azWeek(w) {
  const list = items(w),
    sum = (l) => balLoad(l.map((x) => [x.s, x.e]));
  return D.map((_, d) => {
    const k = dkey(w, d),
      l = azDay(k, list);
    return {
      k,
      d,
      load: sum(l),
      p: Object.keys(AZ_CAT)
        .map((c) => [c, sum(l.filter((x) => (x.exam ? "exam" : x.kind) == c))])
        .filter((q) => q[1] > 0),
    };
  });
}
// Zilele unei luni („AAAA-LL”), pe săptămâni întregi: [{ k, out: din altă lună, cal: în calendar, free: de ce e liberă,
// work: turele, exam: examenele, due: termenele }].
function azMonth(mk) {
  const a = azAdd(mk + "-01", -kDow(mk + "-01")),
    td = tdOpen(),
    out = [];
  let list = [];
  for (let n = 0, k = a; n % 7 || k.slice(0, 7) <= mk; k = azAdd(a, ++n)) {
    const i = dayIndex(k),
      cal = i >= 0 && i < NW * 7,
      w = Math.floor(i / 7);
    if (n % 7 == 0) list = cal ? items(w) : [];
    const l = cal ? azDay(k, list) : [];
    out.push({
      k,
      out: k.slice(0, 7) != mk,
      cal,
      free: HOL[k] || (cal && S.struct && wtype(w) == "vac" ? off(w, i % 7) : ""),
      work: l.filter((x) => x.kind == "work"),
      exam: l.filter((x) => x.exam),
      due: td.filter((q) => q.d == k),
    });
  }
  return out;
}
// Validează setările paginii Azi (S.cfg.azi): { hide: [secțiunile ascunse] }.
function azCleanCfg(d) {
  const h = d && Array.isArray(d.hide) ? d.hide : [];
  return { hide: Object.keys(AZ_PARTS).filter((c) => h.includes(c)) };
}
