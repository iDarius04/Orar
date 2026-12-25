// Facultate: cifrele din capul paginii, prezența (registrul), examenele și notele.
// Materiile și semestrul II sunt în faculty/subjects.js, temele în tasks/render.js.
const FA_TABS = { prez: "Prezență", teme: "Teme", ex: "Examene", note: "Note", mat: "Materii" };
let faTab = localStorage.getItem("orar-fac") || "prez",
  faSem = semOf(wk);
if (!FA_TABS[faTab]) faTab = "prez";
// Note presupuse, doar pentru calculul mediei; nu se salvează.
const faGuess = {};
// Unde suntem în anul universitar: săptămâna w, perioada ei din PER și cea de după. null = în afara calendarului.
function faWhen() {
  const i = tIdx(),
    w = i >= 0 && i < NW * 7 ? Math.floor(i / 7) : -1;
  if (w < 0) return null;
  const p = perOf(wkey(w));
  return { w, p, nx: PER[PER.indexOf(p) + 1] || null };
}
const faSub = (a) =>
    !a
      ? "În afara anului universitar"
      : a.p[2] == "did"
        ? `Semestrul ${semOf(a.w) == 1 ? "I" : "II"}${a.nx ? `, ${a.nx[3]} din ${kDay(a.nx[0])}` : ""}`
        : `${cap(a.p[3])}, până pe ${kDay(a.p[1])}`,
  // Numele scurt al unei materii, unde nu încape cel întreg: codul din orar; un nume de un cuvânt rămâne așa.
  faCode = (c) => (C[c] ? c : /\s/.test(fcName(c)) ? fcCode({ name: fcName(c) }) : fcName(c)),
  // Unitatea de lângă o cifră mare: „zi”, „zile”, „de zile”.
  faDays = (n) => plural(n, "zi", "zile").replace(/^-?\d+ /, ""),
  // Cifre puse una lângă alta într-un card: [eticheta, cifra, explicația, grafic].
  faFigs = (l) =>
    `<dl class="fafi">${l
      .filter(Boolean)
      .map(([t, v, s, viz]) => `<div><dt>${t}</dt><dd>${v}${viz || ""}${s ? `<small>${s}</small>` : ""}</dd></div>`)
      .join("")}</dl>`,
  // Un semestru fără nicio materie: al doilea, cât timp orarul lui nu e lipit, sau primul, dacă ai scos toate orele.
  faNone = () =>
    faSem == 1
      ? `<div class="paper sec"><div class="empty"><p>Nu mai ai nicio materie în orarul semestrului I. Le pui înapoi din Materii sau adaugi altele.</p>${faTab == "mat" ? btn("acNew", "Adaugă o oră", 'data-v="course"', "pri") : btn("faTab", "Vezi materiile", 'data-v="mat"', "pri")}</div></div>`
      : `<div class="paper sec"><div class="empty"><p>Orarul semestrului II nu e încă aici. Când îl publică facultatea, îl lipești din tabel, iar materiile, prezența și notele apar singure.</p>${btn("s2Open", "Adaugă orarul semestrului II", "", "pri")}</div></div>`;
// Cifrele din capul paginii; fiecare deschide partea ei. z = ce s-a calculat deja pentru pagină (faRender).
const FA_KPI = {
  // Săptămâna didactică. În vacanță și în sesiune: câte zile mai sunt până la cursuri.
  sapt: (z) => {
    const at = 'data-do="nav" data-p="t"',
      n = z.at ? TW[z.at.w] : 0;
    if (n)
      return {
        l: "Săptămâna",
        v: vzNum(n, "din 14"),
        s: parName(par(z.at.w)),
        viz: vzMeter(n / 14, { a: `Săptămâna ${n} din 14` }),
        at,
      };
    const nx = PER.find((p) => p[2] == "did" && p[0] > z.today),
      d = nx && azDiff(z.today, nx[0]);
    return nx && { l: "Cursurile încep peste", v: vzNum(d, faDays(d)), s: wlab(Math.floor(dayIndex(nx[0]) / 7)), at };
  },
  prez: (z) => {
    const l = z.st.filter((q) => q.allow != null),
      end = l.every((q) => prEnd(q, z.today)),
      over = l.filter((q) => q.left < 0).length,
      zero = end ? 0 : l.filter((q) => !q.left).length;
    if (!l.length) return { l: "Prezență", v: vzNum("–"), s: "nicio oră în orar încă" };
    return {
      l: end ? "Peste limita de absențe" : "Fără loc de absențe",
      v: vzNum(over + zero, "din " + l.length),
      s: over && !end ? `<span class="bad">${over} peste limită</span>` : "seminare și laboratoare",
      viz: vzSplit(
        [
          ["red", over, "Peste limită"],
          ["warn", zero, "Nu mai poți lipsi"],
          ["ok", l.length - over - zero, end ? "Prezențe făcute" : "Mai poți lipsi"],
        ],
        "Prezența",
      ),
    };
  },
  teme: (z) => {
    const l = tdOpen(),
      late = l.filter((q) => q.d && q.d < z.today).length,
      nx = l.find((q) => q.d && q.d >= z.today);
    return {
      l: "De făcut",
      v: vzNum(l.length),
      s:
        [
          late && `<span class="bad">${plural(late, "restantă", "restante")}</span>`,
          nx && "primul termen " + azWhen(azDiff(z.today, nx.d)),
        ]
          .filter(Boolean)
          .join(", ") || (l.length ? "fără termen" : "nimic în listă"),
      t: "task",
    };
  },
  ex: (z) => {
    const q = z.next[0],
      n = q && azDiff(z.today, q.d);
    return q
      ? {
          l: "Următorul examen",
          v: n ? vzNum(n, faDays(n)) : vzNum("azi"),
          s: `${exCode(q)}, ${n ? kMid(q.d) : "la " + hm(q.s)}`,
          t: "exam",
        }
      : { l: "Examene", v: vzNum("–"), s: "niciunul cu dată", t: "exam" };
  },
  note: (z) => {
    const a = fcAvg(z.gr);
    return {
      l: "Media",
      v: a ? vzNum(a.avg, "", 2) : vzNum("–"),
      s: a ? "din " + plural(a.n, "notă", "note") : "nicio notă încă",
    };
  },
};
// Ce cifre are fiecare parte. A ei lipsește: o arată pagina, mai pe larg.
const FA_SHOW = {
  prez: ["sapt", "teme", "ex", "note"],
  teme: ["sapt", "prez", "ex", "note"],
  ex: ["sapt", "prez", "teme", "note"],
  note: ["sapt", "prez", "teme", "ex"],
  mat: ["sapt", "prez", "ex", "note"],
};
const faKpis = (z) =>
  vzKpis(
    FA_SHOW[faTab].map((k) => {
      const q = FA_KPI[k](z);
      return q && Object.assign({ at: `data-do="faTab" data-v="${k}" data-k="k${k}"` }, q);
    }),
  );
function faRender() {
  const today = azIso(new Date()),
    at = faWhen(),
    // Se poate alege semestrul când al doilea are orar sau a început deja.
    two = s2Get().length > 0 || (!!at && semOf(at.w) == 2);
  if (!two) faSem = 1;
  const l = exList(MIN_DAY),
    next = l.filter((q) => q.d > today || (q.d == today && q.e > nowH())),
    z = {
      today,
      at,
      st: fcStand(faSem),
      gr: fcSubjects(faSem).map((c) => Object.assign({ c }, fcGr(c))),
      next,
      past: l.filter((q) => !next.includes(q)).reverse(),
    },
    body = { prez: prPage, teme: (y) => tkPage(y.today), ex: exPage, note: grPage, mat: sbPage }[faTab](z);
  paint(
    $("fa"),
    `<header class="ph"><div class="tt"><h1>Facultate</h1><p class="sub">${faSub(at)}</p></div>${
      two && (faTab == "prez" || faTab == "note" || faTab == "mat")
        ? `<div class="tools">${seg(
            "faSem",
            [
              [1, "Semestrul I"],
              [2, "Semestrul II"],
            ],
            faSem,
            "Semestrul",
          )}</div>`
        : ""
    }</header><div class="subs" role="group" aria-label="Părțile paginii">${Object.keys(FA_TABS)
      .map(
        (k) =>
          `<button type="button" data-do="faTab" data-v="${k}"${k == faTab ? ' aria-current="page"' : ""}>${FA_TABS[k]}</button>`,
      )
      .join("")}</div>${faKpis(z)}<div data-k="fa-${faTab}">${body}</div>`,
  );
}
const faGo = (k) => {
  faTab = FA_TABS[k] ? k : "prez";
  try {
    localStorage.setItem("orar-fac", faTab);
  } catch (e) {}
};
Object.assign(DO, {
  faTab: (el) => {
    faGo(el.dataset.v);
    render();
    window.scrollTo(0, 0);
    // Cifra apăsată dispare de pe partea pe care a deschis-o: focusul trece pe numele părții.
    if (!el.isConnected) $("fa").querySelector(".subs [aria-current]").focus({ preventScroll: true });
  },
  // Din alte pagini: deschide direct o parte din Facultate.
  faOpen: (el) => {
    sheetClose();
    faGo(el.dataset.v);
    if (mtab == "f") render();
    else setTab("f");
    window.scrollTo(0, 0);
  },
  faSem: (el) => {
    faSem = +el.dataset.v;
    render();
  },
  // Prezența și notele unei materii, din fișa unei ore.
  faSubject: (el) => gdOpen(el.dataset.v),
});

// ===== Prezența: registrul, cu câte o căsuță pentru fiecare întâlnire =====
const PR_ST = { p: "prezent", a: "absent", r: "recuperat", f: "zi liberă", x: "nu s-a ținut", v: "urmează" };
function prSq(m, today) {
  const a = fcAt(m.k);
  // O oră de azi care n-a început încă urmează, nu e prezență.
  return m.xc
    ? "x"
    : m.free
      ? "f"
      : a
        ? a.st == 1
          ? "a"
          : "r"
        : m.d > today || (m.d == today && m.s > nowH())
          ? "v"
          : "p";
}
// Coloana unei întâlniri = săptămâna didactică (1–14); o recuperare din vacanță sau sesiune stă în ultima săptămână dinainte.
const prCol = (w) => {
  while (w > 0 && !TW[w]) w--;
  return TW[w] || 1;
};
const prSqs = (q, today) =>
  `<span class="sqs wk" aria-hidden="true">${q.sq.map((m) => `<i class="q-${prSq(m, today)}${m.d == today ? " td" : ""}" style="--c:${prCol(m.w)}"></i>`).join("")}</span>`;
// „laboratoarele de BLFP, SD și STAT”.
const prNames = (a) =>
  andList(
    FC_KINDS.map((t) => [t, a.filter((q) => q.t == t)])
      .filter(([, l]) => l.length)
      .map(([t, l]) => TT_THE[t][l.length > 1 ? 1 : 0] + " de " + andList(l.map((q) => (C[q.c] ? q.c : fcName(q.c))))),
  );
// O liniuță pentru fiecare absență permisă, aprinsă cât timp n-ai folosit-o; cele peste limită sunt roșii.
function prUse(q) {
  const n = q.allow == null ? 0 : Math.max(q.allow, q.abs);
  return n && n < 9
    ? `<span class="pru" aria-hidden="true">${[...Array(n)].map((_, i) => `<i${i < q.left ? ' class="on"' : i >= q.allow ? ' class="no"' : ""}></i>`).join("")}</span>`
    : "";
}
// S-au ținut toate orele din semestru: nu mai contează cât poți lipsi, doar dacă ai prezențele făcute.
const prEnd = (q, today) => q.sq.every((m) => m.xc || m.d < today);
const prLeft = (q, today) =>
  `<span class="lf${q.left < 0 ? " bad" : q.left == 0 && q.allow != null ? " zero" : ""}">${q.allow != null && q.left >= 0 && prEnd(q, today) ? "Prezențe făcute" : cap(fcLeft(q))}${prUse(q)}</span>`;
// at = ce deschide rândul; name = altceva decât tipul orei (la cursuri, materia).
function prRow(q, today, at = `data-do="prOpen" data-v="${q.id}"`, name = q.t) {
  return `<button type="button" class="rg" ${at} data-k="rg${q.id}"><span class="g">${name}${q.rec ? `<small>${plural(q.rec, "recuperată", "recuperate")}</small>` : ""}</span>${prSqs(q, today)}${prLeft(q, today)}</button>`;
}
function prPage({ today, at, st }) {
  if (!st.length) return faNone();
  const must = st.filter((q) => q.allow != null),
    free = st.filter((q) => q.allow == null),
    over = must.filter((q) => q.left < 0),
    // Fără nicio absență permisă de la început (puține întâlniri) sau cu toate folosite.
    none = must.filter((q) => q.allow == 0 && !q.abs),
    used = must.filter((q) => q.left == 0 && !none.includes(q)),
    // Materiile la care ai trecut de limită stau primele.
    subs = [...new Set(over.concat(must).map((q) => q.c))],
    now = at && semOf(at.w) == faSem ? TW[at.w] : 0,
    end = must.every((q) => prEnd(q, today)),
    week = prWeek(must, today, at),
    key = `<ul>${[
      ["p", "ai fost"],
      ["a", "absență"],
      ["r", "recuperată sau motivată"],
      ["f", "zi liberă, contează ca prezență"],
      ["v", "urmează"],
    ]
      .map(([k, t]) => `<li><span class="sqs"><i class="q-${k}"></i></span>${t}</li>`)
      .join(
        "",
      )}</ul><p>Regula facultății cere cel puțin 75% din seminare și 90% din laboratoare. Dacă un profesor a cerut altceva, apasă pe rând și schimbă limita.</p>`;
  return `<div class="cols"><div class="paper prg${now ? " prn" : ""}" style="--now:${now || 1}"><div class="sec"><p class="lead">${
    [
      over.length &&
        `<b class="bad">Ești peste limită la ${prNames(over)}.</b> Marchează recuperările imediat ce le faci.`,
      !end && used.length && `Nu mai poți lipsi la <b>${prNames(used)}</b>.`,
      !end && none.length && `La ${prNames(none)} nu ai voie nicio absență.`,
    ]
      .filter(Boolean)
      .join(" ") ||
    (!must.length
      ? "Nicio oră cu prezență obligatorie."
      : end
        ? "Ai prezențele făcute la toate materiile."
        : "Ai loc de absențe la toate materiile.")
  }</p><div class="rg rgw" aria-hidden="true"><span class="g">Săptămâna</span><span class="sqs wk">${[...Array(14)].map((_, n) => `<b${n + 1 == now ? ' class="td"' : ""} style="--c:${n + 1}">${n + 1}</b>`).join("")}</span></div></div>${subs
    .map(
      (c) =>
        `<section class="sec rgs" data-k="rs${c}"><h2><button type="button" class="hbtn" data-do="faSubject" data-v="${c}">${fcName(c)}</button></h2><div>${must
          .filter((q) => q.c == c)
          .map((q) => prRow(q, today))
          .join("")}</div></section>`,
    )
    .join("")}${
    free.length
      ? `<details class="sec" data-k="rgfree"><summary>Cursuri, unde prezența nu e obligatorie</summary>${free
          .map((q) => prRow(q, today, undefined, fcName(q.c)))
          .join("")}</details>`
      : ""
  }${week ? `<div class="sec rgk">${key}</div>` : ""}</div>${week || `<aside class="notes"><section class="rgk"><h2>Cum citești registrul</h2>${key}</section></aside>`}</div>`;
}
// Seminarele și laboratoarele din săptămâna asta (sau din următoarea cu ore), ca să marchezi o absență dintr-o apăsare.
function prWeek(must, today, at) {
  if (!at) return "";
  const all = must.flatMap((q) => q.sq.filter((m) => !m.xc && !m.free && m.w >= at.w).map((m) => ({ q, m }))),
    w = Math.min(...all.map((x) => x.m.w)),
    l = all.filter((x) => x.m.w == w).sort((a, b) => a.m.d.localeCompare(b.m.d) || a.m.s - b.m.s);
  if (!l.length) return "";
  return `<aside class="notes"><section><div class="sh"><h2>${w == at.w ? "Săptămâna asta" : cap(wlab(w))}</h2></div><ul class="pw">${l
    .map(({ q, m }, i) => {
      const cur = (fcAt(m.k) || {}).st || 0,
        fut = m.d > today || (m.d == today && m.s > nowH()),
        kind = ", " + q.t.toLowerCase();
      return `<li class="li${i && l[i - 1].m.d == m.d ? " same" : ""}" data-k="pw${m.k}"><span class="pwd"><b class="d">${hm(m.s)}</b><small>${m.d == today ? "azi" : w == at.w ? DS[kDow(m.d)].toLowerCase() : kShort(m.d)}</small></span><span class="g"><b>${faCode(q.c) + kind}</b><small${q.left < 0 ? ' class="bad"' : ""}>${fcLeft(q)}</small></span>${btn("prSkip", cur == 2 ? "Recuperat" : cur ? (fut ? "Lipsesc" : "Absent") : fut ? "Voi lipsi" : "Am lipsit", `data-v="${q.id}" data-m="${m.k}" aria-pressed="${cur > 0}" aria-label="${cur == 2 ? "Recuperat" : cur ? "Absent" : "Marchează absența"}: ${fcName(q.c) + kind}, ${kMid(m.d)}"`, "sm")}</li>`;
    })
    .join("")}</ul></section></aside>`;
}
// O absență din lista săptămânii: marcată sau ștearsă.
DO.prSkip = (el) => {
  const q = fcStand(faSem).find((y) => y.id == el.dataset.v),
    m = q && q.sq.find((y) => y.k == el.dataset.m),
    st = m && fcAt(m.k) ? 0 : 1;
  if (m)
    act((st ? "Absență marcată: " : "Absența e ștearsă: ") + ttUnesc(faCode(m.c)) + ", " + kMid(m.d), () =>
      fcMark(m, st),
    );
};
let prId = "";
DO.prOpen = (el) => {
  prId = el.dataset.v;
  sheet(prDraw, true);
};
function prDraw() {
  const q = fcStand(faSem).find((y) => y.id == prId),
    today = azIso(new Date());
  if (!q) return null;
  const rule = fcAllow(q.t, q.n),
    row = (m) => {
      const s = prSq(m, today),
        fut = m.d > today || (m.d == today && m.s > nowH());
      return `<li class="li" data-k="mt${m.k}"><span class="g"><b>${m.d == today ? "Azi" : cap(kMid(m.d))}</b><small>${[hm(m.s), m.r, s == "x" || s == "f" ? PR_ST[s] : ""].filter(Boolean).join(", ")}</small></span>${
        s == "x" || s == "f"
          ? ""
          : seg(
              "prMark",
              [
                [0, fut ? "Merg" : "Prezent"],
                [1, fut ? "Lipsesc" : "Absent"],
                [2, "Recuperat"],
              ],
              (fcAt(m.k) || {}).st || 0,
              "Prezența din " + kMid(m.d),
              "sm",
              `data-m="${m.k}"`,
            )
      }</li>`;
    },
    // Ultima întâlnire e prima din listă: pe ea o cauți de obicei.
    past = q.sq.filter((m) => m.d <= today).reverse(),
    next = q.sq.filter((m) => m.d > today);
  return `${shHead(
    fcName(q.c),
    [
      q.t,
      plural(q.n, "întâlnire", "întâlniri"),
      q.abs ? plural(q.abs, "absență", "absențe") : "nicio absență",
      q.allow != null && q.allow + (q.allow == 1 ? " permisă" : " permise"),
      q.rec && plural(q.rec, "recuperată", "recuperate"),
    ]
      .filter(Boolean)
      .join(", "),
  )}<div class="stack"><div class="prs">${prLeft(q, today)}${prSqs(q, today)}</div>${past.length ? `<div class="mts"><h3>Până acum</h3><ul>${past.map(row).join("")}</ul></div>` : ""}${next.length ? `<div class="mts"><h3>Urmează</h3><ul>${next.map(row).join("")}</ul></div>` : ""}<div class="stack"><h3>Limita și absențele fără dată</h3><label class="fl">Câte absențe ai voie<input type="number" inputmode="numeric" min="0" max="30" data-ch="prLim" value="${q.own ? q.allow : ""}" placeholder="${rule == null ? "fără limită" : rule}"><small>${rule == null ? "La cursuri nu există o limită; scrie una dacă profesorul a cerut prezența." : `După regula facultății: ${rule} din ${q.n} întâlniri. Lasă gol ca să rămână așa.`}</small></label><div class="fr"><label class="fl">Câte absențe<input type="number" inputmode="numeric" min="0" max="30" data-ch="prIni" data-f="a" value="${q.ini.a || ""}" placeholder="0"></label><label class="fl">Din ele, recuperate<input type="number" inputmode="numeric" min="0" max="30" data-ch="prIni" data-f="r" value="${q.ini.r || ""}" placeholder="0"></label></div><p class="st">Pentru absențele pe care le știi, dar nu mai știi din ce zi sunt.</p></div></div>`;
}
DO.prMark = (el) => {
  const q = fcStand(faSem).find((y) => y.id == prId),
    m = q && q.sq.find((y) => y.k == el.dataset.m),
    st = +el.dataset.v;
  if (m) act(["Prezent", "Absență marcată", "Marcat ca recuperat"][st] + ": " + kMid(m.d), () => fcMark(m, st));
};
DOC.prIni = (el) =>
  act("", () => {
    const f = FA(),
      o = Object.assign({ a: 0, r: 0 }, f.ini[prId]);
    o[el.dataset.f] = Math.max(0, Math.min(30, Math.floor(+el.value || 0)));
    o.r = Math.min(o.a, o.r);
    if (o.a) f.ini[prId] = o;
    else delete f.ini[prId];
  });
// Limita de absențe, din fișa prezenței sau din Materii (data-v); goală = regula facultății.
DOC.prLim = (el) =>
  act("", () => {
    const f = FA(),
      id = el.dataset.v || prId;
    if (el.value.trim() === "" || !(+el.value >= 0)) delete f.lim[id];
    else f.lim[id] = Math.min(30, Math.floor(+el.value));
  });

// ===== Examene =====
const exShort = (q) => cap(ttUnesc(q.name).replace(/^examen(ul)?\s*(la\s+)?/i, "")) || "Examen",
  // Materia examenului; "" când nu e una din orar.
  exSid = (q) => (q.x.xm ? qkSubject(ttUnesc(q.name), semOf(q.w)) : fcSid(q.x)),
  // Codul scurt („FBD”) sau, la un examen cu alt nume, numele lui.
  exCode = (q) => {
    const c = exSid(q);
    return c ? faCode(c) : esc(exShort(q));
  },
  exHead = (q) => `<button type="button" class="hbtn" data-do="ttOpen" ${blAt(q.x, q.w)}>${esc(exShort(q))}</button>`,
  exAt = (q) => {
    const b = q.r ? fcBld(ttUnesc(q.r)) : null;
    return `${cap(kLong(q.d))}, ${hm(q.s)}–${hm(q.e)}${q.r ? ", " + q.r + (b ? ", " + b.name : "") : ""}`;
  };
// Studiul pus în orar pentru un examen: orele în total, cele făcute deja și sesiunile care urmează.
function exHours(q, today) {
  const l = exStudy(q.name, MIN_DAY, q.d),
    left = l.filter((x) => x.d > today || (x.d == today && x.e > nowH())),
    sum = (a) => a.reduce((s, x) => s + x.e - x.s, 0);
  return { h: sum(l), done: sum(l) - sum(left), left };
}
const exSess = (l) =>
    l.length
      ? `<ul class="chips stl">${l.map((x) => `<li><button type="button" class="mark hl hl-study" data-do="ttOpen" ${blAt(x.x, Math.floor(dayIndex(x.d) / 7))}>${kMid(x.d)}, ${hm(x.s)}–${hm(x.e)}</button></li>`).join("")}</ul>`
      : "",
  exClash = (q) => {
    const l = ttOver(q.x, q.w);
    return l.length ? `<p class="bad">${ttOverText(l)}</p>` : "";
  };
function exPage(z) {
  const { today, at, next } = z,
    ses = PER.find((p) => p[2] == "ses" && p[1] >= today),
    sem = at ? semOf(at.w) : faSem,
    // Sesiunea semestrului acesta a trecut: următoarea e a celuilalt.
    y = Object.assign({ sem, over: !ses || semOf(Math.floor(dayIndex(ses[0]) / 7)) != sem }, z),
    main = next.length
      ? exHero(next[0], next[1], today) +
        (next.length > 1
          ? `<ol class="paper sec ext">${next
              .slice(1)
              .map((q, i) => exNext(q, next[i], today))
              .join("")}</ol>`
          : "")
      : (ses
          ? `<div class="fahw"><div class="paper sec fah"><div class="fahg">${ses[0] > today ? exGauge(ses[0], today, "până la sesiune") : exSesGauge(ses, today)}</div><div class="fahb"><h2>Niciun examen cu dată</h2><p class="mut">${
              ses[0] > today
                ? `Sesiunea începe ${kLong(ses[0])} și ține până pe ${kDay(ses[1])}. Când afli o dată, pune-o la materia ei și vezi câte ore libere ai până atunci.`
                : `Sesiunea ține până pe ${kDay(ses[1])}. Pune data la materiile care mai au examen.`
            }</p><p>${btn("exAdd", "Adaugă un examen", 'data-v=""', "pri")}</p></div></div></div>`
          : `<div class="paper sec"><p class="empty">Sesiunile din anul acesta s-au încheiat.</p></div>`) +
        exMiss(y, "paper sec");
  return `<div class="cols"><div class="fav">${main}</div><aside class="notes">${exCal(y, ses)}${next.length ? exMiss(y) : ""}${exPast(y)}</aside></div>`;
}
// Cadranul numărătorii: se umple din prima zi a semestrului până în ziua k.
// till = ora la care se termină examenul, dacă e chiar acum.
function exGauge(k, today, l, till = null) {
  const n = Math.max(0, azDiff(today, k)),
    from = wkey(semWeeks(semOf(Math.floor(dayIndex(k) / 7)))[0]);
  if (till != null)
    return vzGauge(1, { v: vzNum("acum"), l: "până la " + hm(till), t: "exam", a: "Examen acum, până la " + hm(till) });
  return vzGauge(azDiff(from, today) / Math.max(1, azDiff(from, k)), {
    v: n ? vzNum(n) : vzNum("azi"),
    l: n ? faDays(n) : "",
    t: "exam",
    a: n ? `${plural(n, "zi", "zile")} ${l}` : "Examenul e azi",
  });
}
// În sesiune, fără niciun examen cu dată: cât mai ține.
const exSesGauge = (ses, today) => {
  const n = azDiff(today, ses[1]) + 1;
  return vzGauge(azDiff(ses[0], today) / (azDiff(ses[0], ses[1]) + 1), {
    v: vzNum(n),
    l: faDays(n) + " de sesiune",
    t: "exam",
    a: "Sesiunea mai ține " + plural(n, "zi", "zile"),
  });
};
// Următorul examen: numărătoarea, cât timp liber ai până atunci și ce studiu e deja în orar.
function exHero(q, nx, today) {
  const n = azDiff(today, q.d),
    free = n ? exFreeHours(dayIndex(q.d), tIdx(), nowH()) : 0,
    s = exHours(q, today),
    gap = nx && azDiff(q.d, nx.d),
    on = !n && q.s <= nowH();
  return `<div class="fahw" data-k="ex${q.key}"><section class="paper sec fah"><div class="fahg">${exGauge(q.d, today, "până la examen", on ? q.e : null)}</div><div class="fahb"><div><p class="mut">${n ? "Următorul examen" : on ? "Examenul de acum" : "Examenul de azi"}</p><h2>${exHead(q)}</h2><p>${exAt(q)}</p>${exClash(q)}</div>${faFigs(
    [
      n && [
        "Ore libere până atunci",
        vzNum(free, "h"),
        free ? `cam ${nr(free / n, free < n ? 1 : 0)} pe zi` : "nu mai ai niciuna",
      ],
      (n || s.h > 0) && [
        "Puse la studiu",
        vzNum(s.h, "h"),
        s.h ? (s.done ? `${nr(s.done)} h făcute deja` : plural(s.left.length, "sesiune", "sesiuni")) : "nimic încă",
      ],
      nx && ["Până la următorul", gap ? vzNum(gap, faDays(gap)) : vzNum("0", "zile"), `${exCode(nx)}, ${kMid(nx.d)}`],
    ],
  )}${exSess(s.left)}${n ? `<p>${btn("epOpen", s.h ? "Mai adaugă ore de studiu" : "Fă un plan de studiu", `data-v="${q.key}"`, s.h ? "" : "pri")}</p>` : `<p class="lead">Baftă!</p>`}</div></section></div>`;
}
// Un examen de după primul: ziua lui și cât timp ai de la cel dinainte.
function exNext(q, pv, today) {
  const gap = azDiff(pv.d, q.d),
    free = gap ? exFreeHours(dayIndex(q.d), dayIndex(pv.d), pv.e) : 0,
    s = exHours(q, today);
  return `<li data-k="ex${q.key}"><p class="exg${gap < 3 ? " bad" : ""}">${gap ? cap(plural(gap, "zi", "zile")) : "În aceeași zi"} ${gap ? "după" : "cu"} ${exCode(pv)}${gap ? (free ? `, cam ${plural(free, "oră liberă", "ore libere")}` : ", nicio oră liberă") : ""}</p><div class="exd"><b>${+q.d.slice(8)}</b><small>${MONTHS[+q.d.slice(5, 7) - 1].slice(0, 3)}</small></div><div class="g"><h3>${exHead(q)}</h3><p class="mut">${cap(D[kDow(q.d)].toLowerCase())}, ${hm(q.s)}–${hm(q.e)}${q.r ? ", " + q.r : ""}, ${azWhen(azDiff(today, q.d))}${s.h ? `, ${nr(s.h)} h puse la studiu` : ""}</p>${exClash(q)}${exSess(s.left)}</div>${btn("epOpen", s.h ? "Mai adaugă ore" : "Plan de studiu", `data-v="${q.key}" aria-label="${s.h ? "Mai adaugă ore de studiu" : "Plan de studiu"} pentru ${vzA(esc(exShort(q)))}"`)}</li>`;
}
// Calendarul sesiunii: săptămânile ei și cele în care ai examene, cu studiul și turele din fiecare zi.
function exCal({ next, past, today }, ses) {
  const wo = (k) => Math.floor(dayIndex(k) / 7),
    all = next.concat(past),
    seen = {},
    far = azAdd(today, 150),
    ws = new Set(next.filter((q) => q.d <= far).map((q) => q.w));
  if (ses && ses[0] <= far) for (let w = Math.max(wo(ses[0]), wo(today)); w <= wo(ses[1]); w++) ws.add(w);
  if (!ws.size) return "";
  const cell = (k, i) => {
    const l = azDay(k),
      ex = all.filter((q) => q.d == k),
      sum = (f) => l.filter((x) => x.kind == f).reduce((s, x) => s + x.e - x.s, 0),
      st = sum("study"),
      wk1 = sum("work"),
      tip = [
        cap(kMid(k)),
        ...ex.map((q) => `examen ${esc(exShort(q))} la ${hm(q.s)}`),
        st && `${nr(st)} h de studiu`,
        wk1 && `${nr(wk1)} h de muncă`,
      ]
        .filter(Boolean)
        .join(", "),
      b = `<span>${!i || k.slice(8) == "01" ? kShort(k) : +k.slice(8)}</span>${ex.map((q) => `<b>${exSid(q) ? esc(ttCut(ttUnesc(exCode(q)), 4)) : "ex."}</b>`).join("")}${st || wk1 ? `<i>${st ? '<u class="s"></u>' : ""}${wk1 ? '<u class="w"></u>' : ""}</i>` : ""}`,
      cls = `${ex.length ? " ex" : ""}${k == today ? " td" : ""}${k < today ? " past" : ""}`;
    if (st) seen.study = 1;
    if (wk1) seen.work = 1;
    return ex.length || st || wk1
      ? `<button type="button" class="ecd${cls}" data-do="ttGo" data-v="${k}" data-tip="${vzA(tip)}" aria-label="${vzA(tip)}">${b}</button>`
      : `<span class="ecd${cls}">${b}</span>`;
  };
  return `<section><h2>${ses && ses[0] <= today ? "Sesiunea" : "Calendarul examenelor"}</h2><div class="ecal"><div class="ech" aria-hidden="true">${DS.map((d) => `<span>${d}</span>`).join("")}</div>${[
    ...ws,
  ]
    .sort((a, b) => a - b)
    .map(
      (w, j, a) =>
        `<div class="ecw${j && w - a[j - 1] > 1 ? " cut" : ""}" data-k="ew${w}">${DS.map((_, i) => cell(dkey(w, i), i)).join("")}</div>`,
    )
    .join("")}</div>${vzKey(
    [
      ["exam", 1, "examen"],
      ["study", seen.study, "studiu"],
      ["work", seen.work, "tură"],
    ].filter((q) => q[1]),
    false,
  )}</section>`;
}
// Materiile semestrului fără dată de examen și fără notă. După sesiune (over) le mai lipsește doar nota.
function exMiss({ sem, over, next, past }, cls = "") {
  if (sem == 2 && !s2Get().length)
    return `<section class="${cls}"><h2>Semestrul II</h2><p class="mut">Adaugă orarul lui, ca să apară materiile cu examen.</p>${btn("s2Open", "Adaugă orarul semestrului II")}</section>`;
  const all = next.concat(past),
    l = fcSubjects(sem)
      .map((c) => ({ c, g: fcGr(c), q: all.find((q) => exSid(q) == c) }))
      .filter((y) => y.g.g == null && (over || !y.q));
  return `<section class="${cls}"><h2>${over ? "Așteaptă nota" : "Fără dată"}</h2>${
    l.length
      ? `<ul>${l.map(({ c, g, q }) => `<li class="li"><span class="g">${fcName(c)}<small>${g.ev == "C" ? "colocviu" : "examen"}${q ? ", " + kMid(q.d) : ""}</small></span>${over ? btn("faSubject", "Trece nota", `data-v="${c}"`) : btn("exAdd", "Pune data", `data-v="${c}"`)}</li>`).join("")}</ul>`
      : `<p class="mut">Toate materiile semestrului au ${over ? "notă" : "dată sau notă"}.</p>`
  }</section>`;
}
// Examenele date: cele fără notă rămân la vedere (dacă nu sunt deja în lista de mai sus), celelalte stau pliate.
function exPast({ sem, over, past }) {
  const row = (q) => {
      const c = exSid(q),
        g = c && fcGr(c).g;
      return `<li class="li"><span class="g">${esc(exShort(q))}<small>${kMid(q.d)}, ${hm(q.s)}</small></span>${c ? btn("faSubject", g != null ? "Nota " + nr(g, 2) : "Trece nota", `data-v="${c}"`) : ""}</li>`;
    },
    open = (q) => exSid(q) && fcGr(exSid(q)).g == null,
    wait = past.filter((q) => open(q) && !(over && semOf(q.w) == sem)),
    rest = past.filter((q) => !open(q));
  return (
    (wait.length ? `<section><h2>Așteaptă nota</h2><ul>${wait.map(row).join("")}</ul></section>` : "") +
    (rest.length
      ? `<details data-k="expast"><summary>Trecute (${rest.length})</summary><ul>${rest.map(row).join("")}</ul></details>`
      : "")
  );
}
DO.exAdd = (el) => {
  const c = el.dataset.v,
    today = azIso(new Date()),
    ses = PER.find((p) => p[2] == "ses" && p[1] >= today);
  acNew({ type: "exam", subj: c, d: ses && ses[0] > today ? ses[0] : today, s: 9 });
};
// ===== Planul de studiu: sesiuni propuse din orele libere =====
const EP = { key: "", n: 6, len: 2, no: new Set() };
DO.epOpen = (el) => {
  Object.assign(EP, { key: el.dataset.v, no: new Set() });
  sheet(epDraw);
};
const epExam = () => exList(azIso(new Date())).find((q) => q.key == EP.key),
  epRows = (q) => exPlan(dayIndex(q.d), tIdx(), nowH(), EP.n, EP.len),
  epK = (r) => r.j + "-" + r.s;
function epDraw() {
  const q = epExam();
  if (!q) return null;
  const rows = epRows(q),
    on = rows.filter((r) => !EP.no.has(epK(r))),
    pick = (f, name, l) =>
      `<div class="fl"><span>${name}</span>${seg("epSet", l, EP[f], name, "full sm", `data-f="${f}"`)}</div>`;
  return `${shHead("Plan pentru " + esc(exShort(q)), "Examenul e " + kLong(q.d) + ". Propunerile sunt în ore libere, întâi în zilele mai ușoare.")}<form data-form="ep" class="stack">${pick(
    "n",
    "Câte sesiuni",
    [2, 3, 4, 5, 6, 8, 10, 12].map((n) => [n, n]),
  )}${pick(
    "len",
    "Cât ține una",
    [1, 1.5, 2, 3].map((n) => [n, azDur(n * 60)]),
  )}${
    rows.length
      ? `<div>${rows
          .map((r) => {
            const k = azAdd(MIN_DAY, r.j);
            return `<label class="li"><input type="checkbox" class="tkc" data-ch="epRow" data-v="${epK(r)}"${EP.no.has(epK(r)) ? "" : " checked"}><span class="g">${cap(kLong(k))}</span><b class="d">${hm(r.s)}–${hm(r.e)}</b></label>`;
          })
          .join(
            "",
          )}</div>${rows.length < EP.n ? `<p class="mut">Atâtea intră în orele libere. Alege sesiuni mai scurte ca să încapă mai multe.</p>` : ""}<div class="sha"><button type="submit" class="btn pri"${on.length ? "" : " disabled"}>Pune în orar (${on.length} × ${azDur(EP.len * 60)})</button></div>`
      : `<p>Nu există nicio pauză liberă de ${azDur(EP.len * 60)} până la examen. Încearcă sesiuni mai scurte.</p>`
  }</form>`;
}
DO.epSet = (el) => {
  EP[el.dataset.f] = +el.dataset.v;
  EP.no.clear();
  sheetDraw();
};
DOC.epRow = (el) => {
  if (el.checked) EP.no.delete(el.dataset.v);
  else EP.no.add(el.dataset.v);
  sheetDraw();
};
DOF.ep = () => {
  const q = epExam(),
    rows = q ? epRows(q).filter((r) => !EP.no.has(epK(r))) : [];
  if (!rows.length) return;
  sheetClose();
  act(plural(rows.length, "sesiune de studiu pusă", "sesiuni de studiu puse") + " în orar", () =>
    rows.forEach((r) => balAddStudy({ name: q.name, j: r.j, s: r.s, e: r.e })),
  );
};

// ===== Note =====
// GR.sid = materia din fișa deschisă; GR.target = nota pe care o vrei, pentru „cât îmi trebuie” (nu se salvează).
const GR = { sid: "", target: 9 };
// Din ce se face nota: câte un segment pentru fiecare parte, lat cât ponderea ei și umplut cât nota primită.
const grBar = (comp) =>
  `<div class="grb" role="img" aria-label="${vzSay(
    "Din ce se face nota",
    comp.map((q) => ({ tip: grPart(q) })),
  )}">${comp.map((q) => `<span${q.v == null ? ' class="no"' : ""} style="flex-grow:${q.p || 1}" data-tip="${vzA(grPart(q))}">${q.v != null ? `<i style="width:${q.v * 10}%"></i>` : ""}</span>`).join("")}</div>`;
const grPart = (q) => `${q.n} ${nr(q.p)}%${q.v != null ? ", nota " + nr(q.v, 2) : ""}`;
// „Pentru 9 îți trebuie 9,65 la examen (70%).” Când mai lipsesc mai multe note: „la restul de 70%”.
function grNeed(comp, t) {
  const q = fcNeed(comp, t),
    left = comp.filter((c) => c.v == null),
    at =
      left.length == 1
        ? `${left[0].n[0].toLowerCase() + left[0].n.slice(1)} (${nr(q.rest)}%)`
        : `restul de ${nr(q.rest)}%`;
  return q.need == null
    ? `Toate părțile au notă, în total ${nr(q.got, 2)}.`
    : q.need > 10
      ? `Nota ${t} nu se mai poate: ar trebui ${nr(q.need, 2)} la ${at}.`
      : q.need <= 1
        ? `Ai deja destul pentru nota ${t}.`
        : `Pentru ${t} îți trebuie <b class="d">${nr(q.need, 2)}</b> la ${at}.`;
}
const grWant = (label) =>
  `<div class="fl"><span>${label}</span>${seg(
    "grT",
    [5, 6, 7, 8, 9, 10].map((n) => [n, n]),
    GR.target,
    label,
    "full sm",
  )}</div>`;
function grPage({ gr }) {
  if (!gr.length) return faNone();
  const avg = fcAvg(gr),
    guess = gr.map((q) => Object.assign({}, q, { g: q.g != null ? q.g : faGuess[q.c] || null })),
    avg2 = guess.some((q, i) => q.g != gr[i].g) ? fcAvg(guess) : null,
    cr = gr.filter((q) => !q.x).reduce((s, q) => s + q.cr, 0),
    fail = gr.filter((q) => q.g != null && q.g < 5),
    parts = gr.some((q) => q.comp.length && q.g == null);
  return `<div class="cols rev"><div class="fahw"><div class="paper sec fah"><div class="fahg">${vzGauge(
    avg ? avg.avg / 10 : 0,
    {
      v: avg ? vzNum(avg.avg, "", 2) : vzNum("–"),
      l: "media ponderată",
      goal: avg2 ? avg2.avg / 10 : null,
      a: avg ? "Media ponderată " + nr(avg.avg, 2) : "Nicio notă încă",
    },
  )}</div><div class="fahb">${
    avg
      ? fail.length
        ? `<p class="bad">Sub 5 la ${andList(fail.map((q) => fcName(q.c)))}.</p>`
        : ""
      : `<p>Trece prima notă și media ponderată cu creditele apare aici. Până atunci, alege note presupuse ca să vezi unde ajungi.</p>`
  }${faFigs([
    [
      "Credite cu notă",
      vzNum(avg ? avg.cr : 0, `din ${cr}`),
      avg ? "din " + plural(avg.n, "materie", "materii") : "nicio materie încă",
      vzMeter((avg ? avg.cr : 0) / (cr || 1), { a: "Credite cu notă", tk: true }),
    ],
    [
      "Cu notele presupuse",
      avg2 ? vzNum(avg2.avg, "", 2) : vzNum("–"),
      avg2 ? `din ${plural(avg2.n, "materie", "materii")}` : "alege una din listă",
    ],
  ])}${
    parts
      ? grWant("Ce notă vrei")
      : `<p class="st">Ca să afli cât îți trebuie la examen, apasă pe o materie și adaugă părțile notei.</p>`
  }</div></div></div><div class="paper sec"><ul class="grl">${gr
    .map(
      (q) =>
        `<li data-k="gr${q.c}"><div class="g"><button type="button" class="hbtn" data-do="faSubject" data-v="${q.c}">${fcName(q.c)}</button><small>${q.cr ? plural(q.cr, "credit", "credite") : "fără credite"}, ${q.ev == "C" ? "colocviu" : "examen"}${q.x || !q.cr ? ", nu intră în medie" : ""}</small></div><div class="grm">${
          q.comp.length
            ? `${grBar(q.comp)}<small>${q.g == null ? grNeed(q.comp, GR.target) : q.comp.map(grPart).join("; ")}</small>`
            : ""
        }</div><div class="grv">${
          q.g != null
            ? `<span class="${q.g < 5 ? "bad" : ""}">${vzNum(q.g, "", 2)}</span>`
            : `<select data-ch="grGuess" data-v="${q.c}" aria-label="Notă presupusă la ${fcName(q.c)}">${opt("", "presupun", faGuess[q.c] || "")}${[10, 9, 8, 7, 6, 5, 4].map((n) => opt(n, n, faGuess[q.c])).join("")}</select>`
        }</div></li>`,
    )
    .join(
      "",
    )}</ul><p class="st">Creditele vin din planul de învățământ 2025–2028. Apasă pe o materie ca să treci notele din timpul semestrului și să schimbi creditele.</p></div></div>`;
}
DOC.grGuess = (el) => {
  if (el.value) faGuess[el.dataset.v] = +el.value;
  else delete faGuess[el.dataset.v];
  render();
};
// Fișa materiei: prezența pe scurt, din ce se face nota, nota finală și temele ei. Calculul stă sub câmpuri: își schimbă
// înălțimea când scrii o notă, iar deasupra lor ar muta butonul de sub deget și apăsarea s-ar pierde.
function gdOpen(sid) {
  GR.sid = sid;
  sheet(gdDraw, true);
}
function gdDraw() {
  const c = GR.sid,
    g = fcGr(c),
    sem = fcSubjects(1).includes(c) ? 1 : 2,
    st = fcStand(sem).filter((q) => q.c == c),
    today = azIso(new Date()),
    got = g.comp.length ? fcNeed(g.comp, GR.target) : null,
    todo = tdOpen().filter((q) => q.c == c),
    ex = exList(today).find((q) => exSid(q) == c),
    // Numele câmpurilor se văd doar deasupra primei părți.
    lab = (t, i) => `<span${i ? ' class="sr"' : ""}>${t}</span>`;
  return `${shHead(fcName(c), `${plural(g.cr, "credit", "credite")}, ${g.ev == "C" ? "colocviu" : "examen"}${ex ? " " + kLong(ex.d) + ", " + azWhen(azDiff(today, ex.d)) : ""}`)}<div class="stack">${
    st.length
      ? `<div><h3>Prezența</h3>${st.map((q) => prRow(q, today, `data-do="prOpen2" data-s="${sem}" data-v="${q.id}"`)).join("")}</div>`
      : ""
  }<div><h3>Din ce se face nota</h3>${
    got
      ? `<div class="cmp">${g.comp
          .map(
            (q, i) =>
              `<div class="fr" data-k="cp${q.id}"><label class="fl">${lab("Partea", i)}<input data-ch="grC" data-i="${i}" data-f="n" value="${q.n}" maxlength="40"></label><label class="fl">${lab("Pondere %", i)}<input type="number" inputmode="numeric" min="0" max="100" data-ch="grC" data-i="${i}" data-f="p" value="${q.p}"></label><label class="fl">${lab("Nota", i)}<input type="number" inputmode="decimal" min="1" max="10" step="0.01" data-ch="grC" data-i="${i}" data-f="v" value="${q.v != null ? q.v : ""}"></label>${icBtn("grDel", "del", "Scoate " + q.n, `data-i="${i}"`)}</div>`,
          )
          .join("")}</div>`
      : `<p class="mut">Adaugă părțile cu ponderea lor (laborator 40%, examen 60%) și afli ce notă îți trebuie la rest.</p>`
  }${btn("grAdd", ic("plus") + "Adaugă o parte")}${
    got
      ? `<div class="grs">${grBar(g.comp)}<p>Ai strâns <b class="d">${nr(got.got, 2)}</b>${got.all != 100 ? ` (ponderile fac ${nr(got.all)}%, nu 100%)` : ""}. ${
          got.need == null || got.need <= 1 || got.need > 10
            ? grNeed(g.comp, GR.target)
            : `Ca să ajungi la ${GR.target} îți trebuie cel puțin <b class="d">${nr(got.need, 2)}</b> la restul de ${nr(got.rest)}%.`
        }</p>${got.need == null ? "" : grWant("Vreau nota")}</div>`
      : ""
  }</div><label class="fl">Nota finală<input type="number" inputmode="decimal" min="1" max="10" step="0.01" data-ch="gr" data-f="g" value="${g.g != null ? g.g : ""}" placeholder="încă fără notă"></label><div><h3>De făcut la materia asta</h3>${todo.length ? `<ul>${todo.map((q) => tkRow(q, today)).join("")}</ul>` : `<p class="mut">Nimic acum.</p>`}${tkAdd("tkg", c)}</div><details data-k="grplan"><summary>Credite și felul evaluării</summary><div class="stack"><div class="fr"><label class="fl">Credite<input type="number" inputmode="numeric" min="0" max="30" data-ch="gr" data-f="cr" value="${g.cr}"></label><label class="fl">Evaluare<select data-ch="gr" data-f="ev">${opt("E", "examen", g.ev)}${opt("C", "colocviu", g.ev)}</select></label></div><label class="ck"><input type="checkbox" data-ch="gr" data-f="x"${g.x ? "" : " checked"}> Intră în medie</label></div></details></div>`;
}
DO.prOpen2 = (el) => {
  faSem = +el.dataset.s;
  prId = el.dataset.v;
  sheet(prDraw, true);
};
// Fișa S.fac.gr a materiei, creată la prima modificare; una goală se șterge.
const grSet = (f) =>
  act("", () => {
    const m = FA().gr,
      o = (m[GR.sid] = Object.assign({}, m[GR.sid]));
    f(o);
    const r = cleanFac({ gr: { [GR.sid]: o } }).gr[GR.sid];
    if (r) m[GR.sid] = r;
    else delete m[GR.sid];
  });
DOC.gr = (el) =>
  grSet((o) => {
    const f = el.dataset.f;
    if (f == "x") o.x = el.checked ? 0 : 1;
    else if (el.value === "") delete o[f];
    else o[f] = f == "ev" ? el.value : +String(el.value).replace(",", ".");
  });
DOC.grC = (el) =>
  grSet((o) => {
    o.comp = (o.comp || []).map((q) => Object.assign({}, q));
    const q = o.comp[+el.dataset.i],
      f = el.dataset.f;
    if (q) q[f] = f == "n" ? el.value : el.value === "" ? null : +String(el.value).replace(",", ".");
  });
DO.grT = (el) => {
  GR.target = +el.dataset.v;
  render();
};
DO.grAdd = () =>
  grSet((o) => {
    const a = o.comp || [],
      left = 100 - a.reduce((s, q) => s + q.p, 0);
    o.comp = a.concat({
      id: newId(),
      n: a.length ? "Examen" : "Laborator",
      p: Math.max(0, a.length ? left : 40),
      v: null,
    });
  });
DO.grDel = (el) => {
  act("Parte scoasă din notă", () => {
    const o = FA().gr[GR.sid];
    if (o && o.comp) o.comp = o.comp.filter((q, i) => i != +el.dataset.i);
  });
};
