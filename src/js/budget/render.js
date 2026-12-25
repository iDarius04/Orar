// Bani, partea „Luna”: cât poți cheltui azi, ce a rămas din buget, cheltuielile pe zile, categoriile și lista.
// Celelalte părți sunt în budget/parts.js, calculele în budget/model.js.
const MO_TABS = {
  luna: "Luna",
  fix: "Plăți fixe",
  bon: "Bonuri de masă",
  cont: "Contoare",
  plan: "Planuri",
  cat: "Categorii",
};
let moTab = localStorage.getItem("orar-bani") || "luna",
  moAt = "";
if (!MO_TABS[moTab]) moTab = "luna";
// Ce e deschis pe pagină: ed = schimbi bugetul, cat = filtrul, all = toată lista, id = elementul din panou,
// err = mesajul formularului, gr = graficul ales („zi” pe zile, „sum” adunat).
const MO = {
  ed: false,
  cat: "",
  all: false,
  id: 0,
  err: "",
  gr: localStorage.getItem("orar-bani-gr") == "sum" ? "sum" : "zi",
};
const moMonth = (k) => MONTHS[+k.slice(5) - 1],
  // Ziua în care intră ce adaugi în luna afișată: azi sau, în altă lună, mijlocul ei.
  moDay = () => (ymk(mtoday()) == mkey ? mtoday() : mkey + "-15"),
  moDot = (c) => `<i class="dot moc" style="--cc:${c.color}"></i>`,
  moTot = (l) => l.reduce((s, x) => s + x.a, 0),
  // „+80 lei”, „−121,50 lei”.
  moSgn = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + lei(Math.abs(x)),
  moCatOpts = (cur) =>
    [0, 1]
      .map((g) => {
        const l = MD().cats.filter((c) => c.sav == g);
        return l.length
          ? `<optgroup label="${g ? "Pus deoparte" : "Cheltuieli"}">${l.map((c) => opt(c.id, esc(c.name), cur)).join("")}</optgroup>`
          : "";
      })
      .join(""),
  moCatChips = (cur) =>
    `<fieldset class="chips"><legend>Categoria</legend>${MD()
      .cats.map(
        (c) =>
          `<label class="chip"><input type="radio" name="c" value="${c.id}"${c.id == cur ? " checked" : ""}>${moDot(c)}${esc(c.name)}</label>`,
      )
      .join("")}</fieldset>`,
  // Cu sumele ascunse, câmpul unei sume salvate e gol; lăsat așa, suma rămâne cea de dinainte (moNum).
  moAmt = (v = "", label = "Suma (lei)", at = "") =>
    `<label class="fl">${label}<input name="a" inputmode="decimal" autocomplete="off" ${mhide && v ? 'value="" placeholder="••••"' : `value="${mval(v)}" ${at}`}></label>`,
  moNum = (el, old) => (mhide && old && !el.value.trim() ? old : mnum(el.value));
// Categoria aleasă în panou. Dacă cea veche a fost ștearsă și n-ai ales alta, rămâne cum era.
const moCatOf = (e, old) => (e.c && e.c.value) || old.cat;
function moMonths() {
  const m = MD(),
    now = ymk(mtoday()),
    all = [now, mkey, ...Object.keys(m.b), ...m.tx.map((t) => ymk(t.d)), ...m.rec.map((r) => r.from)].sort(),
    last = [mshift(now, 3), mkey].sort()[1],
    r = [];
  let k = all[0] > mshift(now, -60) ? all[0] : mshift(now, -60);
  for (; k <= last; k = mshift(k, 1)) r.push(k);
  return r.reverse();
}
function moStep(n) {
  mkey = mshift(mkey, n);
  Object.assign(MO, { ed: false, cat: "", all: false });
  render();
}
// O propoziție despre lună, sub titlu. În „Luna” cifrele sunt deja pe carduri, deci spune ce urmează din ele.
function moSay(z) {
  const left = z.days > 1 ? "cam " + lei(Math.floor(z.left / z.days)) + " pe zi" : "pentru ultima zi",
    soon = z.days && !z.cur;
  if (z.bud == null)
    return soon
      ? "Luna încă n-a început."
      : z.spent
        ? "Ai cheltuit " + lei(z.spent) + "."
        : "Nimic notat încă în luna asta.";
  if (moTab == "luna") {
    const p = moPace(z);
    if (!z.cur) return soon ? "Luna încă n-a început." : "Luna s-a încheiat.";
    if (z.left < 0) return "Ce mai cheltui luna asta trece peste buget.";
    if (p && p.left < 0) {
      const end = azAdd(mtoday(), Math.floor(z.left / p.rate));
      return `În ritmul de până acum, banii ajung până pe ${kDay(end)}.`;
    }
    return z.days == 1 ? "Azi e ultima zi din lună." : p ? "Ești în grafic." : `Ziua ${z.day} din ${z.dim}.`;
  }
  if (z.left < 0) return "Ai depășit bugetul cu " + lei(-z.left) + ".";
  if (!z.days) return "Ai rămas cu " + lei(z.left) + " din " + lei(z.bud) + ".";
  return `Mai ai ${lei(z.left)}, ${left}.`;
}
function mrender() {
  const z = moSum(mkey),
    part = { luna: moLuna, fix: moFix, bon: moBon, cont: moCont, plan: moPlan, cat: moCats }[moTab];
  // O dată imposibilă dintr-un fișier importat („2026-12-99”) trece în ultima zi a lunii.
  z.it.forEach((x) => x.d && kDate(x.d).toString() == "Invalid Date" && (x.d = z.k + "-" + z.dim));
  ttPaint(
    $("mn"),
    `<header class="ph"><div class="tt"><h1><label class="jump">Bani, ${mlabel(mkey)}${ic("jos")}<select data-ch="moJump" aria-label="Alege luna">${moMonths()
      .map((k) => opt(k, cap(mlabel(k)), mkey))
      .join(
        "",
      )}</select></label></h1><p class="sub">${moSay(z)}</p></div><div class="tools">${icBtn("moPrev", "st", "Luna dinainte")}${btn("moNow", "Luna asta", "", z.cur ? "here" : "")}${icBtn("moNext", "dr", "Luna următoare")}${icBtn("moHide", mhide ? "ochin" : "ochi", mhide ? "Arată sumele" : "Ascunde sumele")}</div></header><div class="subs" role="group" aria-label="Părțile paginii">${Object.keys(
      MO_TABS,
    )
      .map(
        (k) =>
          `<button type="button" data-do="moTab" data-v="${k}"${k == moTab ? ' aria-current="page"' : ""}>${MO_TABS[k]}</button>`,
      )
      .join("")}</div><div data-k="mo-${moTab}">${part(z)}</div>`,
  );
  // Pe telefon părțile nu încap toate pe rând: cea deschisă e adusă la vedere.
  if (moAt != moTab) {
    const s = $("mn").querySelector(".subs"),
      b = s.querySelector("[aria-current]");
    s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2;
    moAt = moTab;
  }
}
// ===== Luna =====
const MO_HOW = `<section><h2>Cum începi</h2><ol class="steps mohow"><li>Pui bugetul lunii: suma din care se scade tot.</li><li>Scrii ce cheltui, aici sau de pe orice pagină, la Adaugă: „35 lei Lidl”.</li><li>Chiria și abonamentele le pui o singură dată, la ${btn("moTab", "Plăți fixe", 'data-v="fix"', "lk")}, și se scad singure.</li></ol></section>`;
const moLuna = (z) =>
  `<div class="motop">${z.bud == null ? moBudNew(z) : moToday(z) + moLeft(z)}${moFacts(z)}</div><div class="cols"><div class="mocol">${moSoon(z)}${moGraph(z)}<div class="card" data-k="list">${moAddForm(z)}${moList(z)}</div></div><aside class="notes">${moByCat(z) + moCounters() + moVouchers() + moSix(z) || MO_HOW}</aside></div>`;
// Cifra cea mare: cât poți cheltui azi. În altă lună: cum s-a încheiat sau cât ar ajunge pe zi.
function moToday(z) {
  const over = z.left < 0,
    q = z.cur ? azMoney(mtoday()) : null;
  let l,
    v,
    s,
    viz = "",
    bad = over;
  if (over) {
    l = "Ai depășit bugetul cu";
    v = -z.left;
    s = `Ai cheltuit ${lei(z.spent)}${z.put ? ` și ai pus deoparte ${lei(z.put)}` : ""}, din ${lei(z.bud)}.${
      z.cur ? (z.days > 1 ? ` Mai sunt ${plural(z.days, "zi", "zile")} din lună.` : " Azi e ultima zi din lună.") : ""
    }`;
  } else if (q) {
    const day = q.today + q.spentToday;
    bad = q.today < 0;
    l = bad ? "Azi ai depășit cu" : "Azi mai poți cheltui";
    v = bad ? Math.max(1, Math.round(-q.today)) : Math.floor(q.today + 1e-6);
    s = bad
      ? `Aveai ${lei(Math.floor(day))} pe azi și ai cheltuit ${lei(q.spentToday)}.${z.days > 1 ? ` De mâine, cam ${lei(Math.floor(z.left / (z.days - 1)))} pe zi.` : ""}`
      : q.spentToday
        ? `Ai cheltuit azi ${lei(q.spentToday)} din ${lei(Math.floor(day))}.`
        : z.days > 1
          ? "Cu atât pe zi, banii ajung până la sfârșitul lunii."
          : "Azi e ultima zi din lună.";
    viz = vzMeter(day > 0 ? q.spentToday / day : 1, {
      tk: true,
      t: bad ? "red" : "",
      a: `Cheltuit azi ${lei(q.spentToday)} din ${lei(Math.floor(day))}`,
    });
  } else {
    l = z.days ? "Pe zi ți-ar ajunge" : "Ai rămas cu";
    v = z.days ? Math.floor(z.left / z.dim) : z.left;
    s = z.days
      ? `Din ${lei(z.bud)}${z.fix + z.put ? `, după plățile fixe de ${lei(z.fix + z.put)}` : ""}.`
      : `Ai cheltuit ${lei(z.spent)} din ${lei(z.bud)}, cam ${lei(Math.round(z.spent / z.dim))} pe zi.`;
  }
  return `<section class="card mobig${bad ? " bad" : ""}${mhide || lei(v).length > 9 ? " long" : ""}"><h2>${l}</h2>${vzLei(v)}<p>${s}</p>${viz}</section>`;
}
// Ce a rămas din bugetul lunii: cadranul e plin la început și scade; semnul arată cât a mai rămas din lună.
function moLeft(z) {
  const over = z.left < 0,
    p = moPace(z),
    pc = (x) => vzNum(Math.round((x / z.bud) * 100), "%");
  if (MO.ed) return moBudNew(z);
  return `<section class="card molef"><div class="sh"><h2>Bugetul lunii</h2>${icBtn("moBudEd", "ed", "Schimbă bugetul")}</div>${vzGauge(
    over ? 1 : z.left / z.bud,
    {
      cls: lei(z.left).length > 10 ? "long" : "",
      t: over ? "red" : p && p.left < 0 ? "warn" : "",
      v: over || !z.days ? pc(Math.abs(z.left)) : vzLei(z.left),
      l: over ? "peste buget" : z.days ? `au rămas din ${lei(z.bud)}` : "din buget au rămas",
      goal: z.cur && !over ? z.days / z.dim : null,
      a: over
        ? `Ai depășit bugetul de ${lei(z.bud)} cu ${lei(-z.left)}`
        : `${z.days ? "Mai ai" : "Au rămas"} ${lei(z.left)} din ${lei(z.bud)}${z.cur ? `; din lună au mai rămas ${plural(z.days, "zi", "zile")} din ${z.dim}` : ""}`,
    },
  )}<p class="st">${
    z.cur && !over
      ? `<i class="mogk"></i>mai sunt ${plural(z.days, "zi", "zile")} din lună`
      : over
        ? `${lei(z.spent + z.put)} din ${lei(z.bud)}`
        : z.days
          ? plural(z.dim, "zi", "zile")
          : `${lei(z.left)} din ${lei(z.bud)}`
  }</p></section>`;
}
// Bugetul se pune și se schimbă pe loc, în cardul lui.
function moBudNew(z) {
  const m = MD(),
    has = m.b[z.k] != null,
    carry = m.carry[z.k] || 0,
    prev = Object.keys(m.b)
      .filter((k) => k < z.k)
      .sort()
      .pop();
  return `<section class="card mobud${has ? "" : " new"}"><div><h2>${has ? `Bugetul pentru ${mlabel(z.k)}` : `Cât poți cheltui în ${moMonth(z.k)}?`}</h2><p class="st">${
    has
      ? "Din el se scad cheltuielile, plățile fixe și ce pui deoparte."
      : "Cu un buget vezi cât îți rămâne pe zi și unde ajungi la sfârșitul lunii."
  }${carry ? ` La el se adaugă ${lei(carry)}, aduși din ${moMonth(mshift(z.k, -1))}.` : ""}</p></div><form data-form="moBud">${moAmt(m.b[z.k] || "", "Bugetul lunii (lei)", has ? "" : 'placeholder="1800"')}<p class="err" role="alert">${MO.err}</p><p class="rowb"><button type="submit" class="btn pri">Pune bugetul</button>${
    has
      ? btn("moBudEd", "Renunță")
      : prev
        ? btn("moBudPrev", `Ca în ${moMonth(prev)}: ${lei(m.b[prev])}`, `data-v="${m.b[prev]}"`)
        : ""
  }</p></form></section>`;
}
// Luna pe scurt: cheltuit, unde ajungi, față de luna trecută, pus deoparte.
function moFacts(z) {
  const m = MD(),
    pk = mshift(z.k, -1),
    p = moPace(z),
    soon = z.days && !z.cur,
    // Luna în curs se compară până în aceeași zi, cea încheiată cu toată luna de dinainte.
    same = z.cur ? moSame(z) : z.days ? null : moSum(pk).spent || null,
    dif = same == null ? 0 : Math.round((z.spent - same) * 100) / 100,
    carry = m.carry[z.k] || 0,
    sav = m.cats
      .filter((c) => c.sav && z.it.some((x) => x.c == c.id))
      .map((c) => esc(c.name))
      .join(", "),
    rows = [
      (z.spent || z.bud != null) &&
        (soon
          ? ["Deja socotit", z.fix ? `din care plăți fixe ${lei(z.fix)}` : "", lei(z.spent)]
          : ["Cheltuit", z.fix ? `din care plăți fixe ${lei(z.fix)}` : "", lei(z.spent)]),
      p && [
        "La sfârșitul lunii",
        (p.left < 0 ? "peste buget, " : "rămân, ") + `în ritmul de ${lei(Math.round(p.rate))} pe zi`,
        p.left < 0 ? `<span class="bad">${moSgn(p.left)}</span>` : lei(p.left),
      ],
      same != null && [
        `Față de ${moMonth(pk)}`,
        (dif > 0 ? "mai mult" : dif < 0 ? "mai puțin" : "la fel") + (z.cur ? ", până în ziua asta" : ""),
        moSgn(dif),
      ],
      z.put && ["Pus deoparte", sav, lei(z.put)],
      carry && z.bud != null && [`Adus din ${moMonth(pk)}`, "e deja în buget", lei(carry)],
    ].filter(Boolean);
  if (!rows.length) return "";
  return `<section class="card mofac"><h2>Luna pe scurt</h2><dl>${rows
    .map(([a, b, c]) => `<div><dt>${a}${b ? `<small>${b}</small>` : ""}</dt><dd class="d">${c}</dd></div>`)
    .join("")}</dl></section>`;
}
// Ce cere o decizie acum: plățile din următoarele zile și restul de la sfârșitul lunii.
function moSoon(z) {
  const due = moDue(z.k).filter((x) => !x.pd && x.dd != null && x.dd <= 5),
    r = MD().roll[z.k],
    nx = moMonth(mshift(z.k, 1)),
    ask = !r && z.bud != null && z.left > 0 && z.days <= 3 && z.k <= ymk(mtoday());
  if (!due.length && !r && !ask) return "";
  return `<section class="card sec mosoon" data-k="soon"><ul>${due
    .map(
      (x) =>
        `<li class="li" data-k="du${x.id}"><span class="g"><b>${esc(x.n)}, ${lei(x.a)}</b><small${x.dd < 0 ? ' class="bad"' : ""}>${moDueText(x)}</small></span>${btn("moPaid", "Am plătit", `data-v="${x.id}"`)}</li>`,
    )
    .join("")}${
    r
      ? `<li class="li" data-k="roll"><span class="g">${lei(r.a)} ${r.t == "b" ? "au trecut în bugetul din " + nx : "au mers la economii"}.</span>${btn("moUnroll", "Anulează", "", "lk")}</li>`
      : ask
        ? `<li class="li moroll" data-k="roll"><span class="g"><b>Ce faci cu restul de ${lei(z.left)}?</b></span><span class="rowb">${btn("moRoll", "Trece-l în " + nx, 'data-v="b"')}${btn("moRoll", "Pune-l la economii", 'data-v="s"')}</span></li>`
        : ""
  }</ul></section>`;
}
// ===== Graficul: cheltuielile pe zile sau adunate, față de luna trecută =====
// Cheltuielile fiecărei zile, fără plățile fixe și fără ce ai pus deoparte.
function moByDay(z) {
  const r = [...Array(z.dim)].map(() => []);
  z.it.forEach((x) => !x.rec && !mcat(x.c).sav && r[Math.min(z.dim, +x.d.slice(8) || 1) - 1].push(x));
  return r;
}
function moGraph(z) {
  const days = moByDay(z);
  if (!days.some((l) => l.length) || (z.days && !z.cur)) return "";
  const n = z.cur ? z.day : z.dim,
    pk = mshift(z.k, -1),
    free = z.bud == null ? 0 : (z.bud - z.fix - z.put) / z.dim,
    lim = z.bud == null ? 0 : z.bud - z.put,
    dk = (i) => z.k + "-" + String(i + 1).padStart(2, "0"),
    say = (l) =>
      l
        .slice(0, 3)
        .map((x) => esc(x.n || mcat(x.c).name))
        .join(", ") + (l.length > 3 ? ` și încă ${l.length - 3}` : "");
  let g, key;
  if (MO.gr == "sum") {
    const p = moSum(pk),
      // Suma adunată până în fiecare zi, pornind de la plățile fixe.
      run = (q, l) => {
        let s = q.fix;
        return l.map((a) => (s += moTot(a)));
      },
      was = p.spent ? run(p, moByDay(p)) : null,
      now = run(z, days);
    g = vzLine(
      days.map((l, i) =>
        i < n
          ? {
              v: now[i],
              tip: `${kDay(dk(i))}: ${lei(now[i])}${was && was[i] != null ? `, în ${moMonth(pk)} ${lei(was[i])}` : ""}`,
            }
          : { v: null },
      ),
      {
        h: 168,
        every: 5,
        ghost: was,
        xs: [...Array(Math.max(z.dim, was ? was.length : 0))].map((_, i) => String(i + 1)),
        goal: lim > 0 ? lim : null,
        gl: (z.put ? "poți cheltui " : "buget ") + lei(lim),
        a: `Cheltuieli adunate, ${mlabel(z.k)}`,
      },
    );
    key =
      (was
        ? vzKey(
            [
              ["pen", 1, moMonth(z.k)],
              ["ink-3", 1, moMonth(pk)],
            ],
            false,
          )
        : "") + (z.fix ? '<p class="st">Plățile fixe sunt socotite din prima zi.</p>' : "");
  } else {
    g = vzBars(
      days.map((l, i) => ({
        v: moTot(l),
        l: String(i + 1),
        on: z.cur && i == n - 1,
        tip: l.length ? `${cap(kLong(dk(i)))}: ${lei(moTot(l))}, ${say(l)}` : "",
      })),
      {
        thin: true,
        h: 168,
        every: 5,
        goal: free > 0 ? free : null,
        gl: lei(Math.round(free)) + " pe zi",
        a: `Cheltuieli pe zile, ${mlabel(z.k)}`,
      },
    );
    key = `<p class="st">${[free > 0 && "Linia: cât ți-ar ajunge pe zi din buget.", z.fix && "Plățile fixe nu sunt aici."].filter(Boolean).join(" ")}</p>`;
  }
  return `<section class="card sec mogr" data-k="gr"><div class="sh"><h2>${MO.gr == "sum" ? "Cheltuieli adunate" : "Cheltuieli pe zile"}</h2>${seg(
    "moGr",
    [
      ["zi", "Pe zile"],
      ["sum", "Adunat"],
    ],
    MO.gr,
    "Graficul",
  )}</div>${g}<div class="mogx">${key}</div></section>`;
}
// ===== Adăugarea și lista =====
// Ce cumperi des (ultimele două luni): numele se pune singur, cu categoria lui.
function moOften() {
  const from = azAdd(mtoday(), -60),
    n = new Map();
  MD().tx.forEach((t) => t.note && t.d >= from && !mcat(t.cat).sav && n.set(t.note, (n.get(t.note) || 0) + 1));
  return [...n]
    .filter((q) => q[1] > 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map((q) => q[0]);
}
function moAddForm(z) {
  const often = moOften();
  return `<section class="sec"><h2>Adaugă o cheltuială</h2><form data-form="moAdd"><div class="moadd">${moAmt("", "Suma (lei)", 'placeholder="35"')}<label class="fl">Pe ce<input name="n" maxlength="60" autocomplete="off" data-in="moName" placeholder="Lidl"></label><label class="fl">Categoria<select name="c">${moCatOpts("groc")}</select></label><label class="fl">Data<input type="date" name="d" value="${z.cur ? mtoday() : z.k + "-01"}"></label><button type="submit" class="btn pri">Adaugă</button></div>${
    often.length
      ? `<p class="moft"><span>Din nou</span>${often.map((t) => `<button type="button" class="chip" data-do="moFill" data-v="${esc(t)}">${esc(t)}</button>`).join("")}</p>`
      : ""
  }</form><p class="err" role="alert" id="moerr"></p></section>`;
}
function moList(z) {
  const cat = MO.cat && mcat(MO.cat),
    f = (x) => !MO.cat || x.c == MO.cat,
    l = z.it.filter((x) => !x.rec && f(x)).sort((a, b) => b.d.localeCompare(a.d) || b.id - a.id),
    rec = z.it.filter((x) => x.rec && f(x)),
    days = [...new Set(l.map((x) => x.d))],
    show = MO.all || MO.cat ? days : days.slice(0, 6),
    today = mtoday();
  return `<section class="sec" id="mol"><div class="sh"><h2>${cat ? moDot(cat) + esc(cat.name) : "Cheltuieli"}</h2>${cat ? btn("moCat", "Arată toate", 'data-v=""', "lk") : ""}</div>${
    l.length
      ? show
          .map((d) => {
            const a = l.filter((x) => x.d == d);
            return `<h3 class="moday" data-k="h${d}"><span>${Math.abs(azDiff(today, d)) < 2 ? cap(azWhen(azDiff(today, d))) : cap(kLong(d))}</span>${a.length > 1 ? `<span class="d">${lei(moTot(a))}</span>` : ""}</h3><ul data-k="u${d}">${a.map(moRow).join("")}</ul>`;
          })
          .join("")
      : `<p class="empty">${cat ? "Nicio cheltuială în categoria asta." : "Nicio cheltuială notată. Scrie prima mai sus sau apasă pe + de pe orice pagină și scrie, de exemplu, „35 lei Lidl”."}</p>`
  }${
    show.length < days.length || rec.length
      ? `<p class="rowb mofoot">${show.length < days.length ? btn("moAll", "Arată toată luna") : ""}${rec.length ? btn("moTab", `${plural(rec.length, "plată fixă", "plăți fixe")}, ${lei(moTot(rec))}`, 'data-v="fix"', "lk") : ""}</p>`
      : ""
  }</section>`;
}
function moRow(x) {
  const c = mcat(x.c);
  return `<li data-k="mt${x.id}"><button type="button" class="li" data-do="moTx" data-v="${x.id}">${moDot(c)}<span class="g"><b>${esc(x.n || c.name)}</b>${x.n ? `<small>${esc(c.name)}</small>` : ""}</span><span class="r d">${lei(x.a)}</span></button></li>`;
}
// ===== Marginea =====
// Pe categorii: bara arată partea din plafon (dacă ai pus unul) sau din tot ce ai cheltuit.
function moByCat(z) {
  const of = (id) => moTot(z.it.filter((x) => x.c == id)),
    all = MD()
      .cats.map((c) => [c, of(c.id)])
      .filter((q) => q[1] > 0 || q[0].lim)
      .sort((a, b) => b[1] - a[1]),
    lost = moTot(z.it.filter((x) => !MD().cats.some((c) => c.id == x.c))),
    out = all.filter((q) => !q[0].sav).concat(lost ? [[mcat("-"), lost]] : []),
    put = all.filter((q) => q[0].sav);
  if (!all.length && !lost) return "";
  const row = ([c, a]) => {
    const p = c.lim ? a / c.lim : z.spent ? a / z.spent : 0,
      say = c.lim
        ? a > c.lim
          ? `<span class="bad">peste plafonul de ${lei(c.lim)} cu ${lei(a - c.lim)}</span>`
          : `din ${lei(c.lim)}, mai ai ${lei(c.lim - a)}`
        : c.sav
          ? ""
          : (p < 0.005 ? "sub 1" : Math.round(p * 100)) + "% din cheltuieli";
    return `<li data-k="mc${c.id}"><button type="button" data-do="moCat" data-v="${c.id}" aria-pressed="${MO.cat == c.id}">${moDot(c)}<b>${esc(c.name)}</b><span class="d">${lei(a)}</span>${
      say ? `<small>${say}</small>` : ""
    }${c.sav && !c.lim ? "" : vzMeter(p, { tk: true, t: !c.lim ? "ink-2" : p > 1 ? "red" : p > 0.85 ? "warn" : "", a: c.lim ? "din plafon" : "din cheltuieli" })}</button></li>`;
  };
  return `<section data-k="cat"><h2>Pe categorii</h2>${
    out.length > 1
      ? `<div class="mosp">${vzSplit(
          out.map(([c, a]) => [c.color, a, esc(c.name), lei(a)]),
          "Cheltuielile lunii",
        )}</div>`
      : ""
  }<ul class="mocs" data-k="out">${out.map(row).join("")}</ul>${put.length ? `<h3>Pus deoparte</h3><ul class="mocs" data-k="put">${put.map(row).join("")}</ul>` : ""}</section>`;
}
// Contoarele, cu +1 la îndemână.
function moCounters() {
  const m = MD();
  if (!m.cn.length) return "";
  return `<section data-k="cont"><div class="sh"><h2>Contoare</h2>${btn("moTab", "Vezi", 'data-v="cont"', "lk")}</div><ul>${m.cn
    .slice(0, 5)
    .map((c) => {
      const n = moCount(c, mkey).length;
      return `<li class="li" data-k="mn${c.id}"><span class="g"><b>${esc(c.name)}</b><small>${n ? n + " luna asta" : "niciunul luna asta"}</small></span>${btn("moPlus", ic("plus"), `data-v="${c.id}" aria-label="Încă un ${esc(c.name)}"`, "sq")}</li>`;
    })
    .join("")}</ul></section>`;
}
function moVouchers() {
  const b = mvBal(MD(), mkey),
    all = b.ci + b.cr;
  if (!b.cr && !b.ci && !b.sp) return "";
  return `<section class="movc" data-k="bon"><div class="sh"><h2>Bonuri de masă</h2>${btn("moTab", "Vezi", 'data-v="bon"', "lk")}</div>${vzLei(Math.abs(b.left))}<p class="st">${b.left < 0 ? '<span class="bad">mai mult decât ai primit</span>' : `au rămas din ${lei(all)}`}</p>${all > 0 ? vzMeter(b.left / all, { tk: true, a: `Au rămas ${lei(b.left)} din ${lei(all)}` }) : ""}</section>`;
}
// Ultimele șase luni; liniuța e bugetul lunii. Apeși pe o lună ca s-o deschizi.
function moSix(z) {
  const l = [5, 4, 3, 2, 1, 0].map((i) => moSum(mshift(z.k, -i))),
    top = Math.max(1, ...l.map((q) => Math.max(q.spent, q.bud || 0)));
  if (l.filter((q) => q.spent).length < 2) return "";
  return `<section data-k="six"><h2>Ultimele șase luni</h2><ul class="mosix">${l
    .map((q) => {
      const over = q.bud != null && q.spent > q.bud,
        say = `${cap(mlabel(q.k))}: ${lei(q.spent, 0)}${q.bud ? ` din ${lei(q.bud, 0)}${over ? ", peste buget" : ""}` : ", fără buget"}`;
      return `<li><button type="button" data-do="moGo" data-v="${q.k}"${q.k == z.k ? ' aria-current="true"' : ""} aria-label="${say}" data-tip="${say}"><span>${q.spent ? `<i${over ? ' class="over"' : ""} style="height:${vzR((q.spent / top) * 100)}%"></i>` : ""}${q.bud ? `<u style="bottom:${vzR((q.bud / top) * 100)}%"></u>` : ""}</span>${moMonth(q.k).slice(0, 3)}</button></li>`;
    })
    .join("")}</ul><p class="st"><i class="mogk h"></i>bugetul lunii</p></section>`;
}
// ===== Panoul unei cheltuieli =====
function moTxDraw() {
  const t = MD().tx.find((q) => q.id == MO.id);
  if (!t) return null;
  return `${shHead("Cheltuială")}<form data-form="moTx" class="stack"><div class="fr">${moAmt(t.amt)}<label class="fl">Data<input type="date" name="d" value="${t.d}"></label></div><label class="fl">Pe ce<input name="n" maxlength="60" autocomplete="off" value="${esc(t.note)}"></label>${moCatChips(t.cat)}<p class="err" role="alert">${MO.err}</p><div class="sha"><button type="submit" class="btn pri">Salvează</button>${btn("moTxDel", "Șterge", "", "dng")}</div></form>`;
}
Object.assign(DO, {
  moPrev: () => moStep(-1),
  moNext: () => moStep(1),
  moNow: () => {
    mkey = ymk(mtoday());
    moStep(0);
  },
  moGo: (el) => {
    mkey = el.dataset.v;
    moStep(0);
  },
  moHide: () => {
    mhide = !mhide;
    try {
      localStorage.setItem("orar-hide", mhide ? 1 : 0);
    } catch (e) {}
    render();
  },
  moTab: (el) => {
    moTab = MO_TABS[el.dataset.v] ? el.dataset.v : "luna";
    try {
      localStorage.setItem("orar-bani", moTab);
    } catch (e) {}
    MO.err = "";
    render();
    window.scrollTo(0, 0);
  },
  moCat: (el) => {
    MO.cat = MO.cat == el.dataset.v ? "" : el.dataset.v;
    render();
    ttFocus("#mol button.li");
    if (MO.cat && $("mol").getBoundingClientRect().top < 0) $("mol").scrollIntoView();
  },
  moAll: () => {
    const n = $("mol").querySelectorAll(".moday").length;
    MO.all = true;
    render();
    // Focusul merge la prima zi abia apărută.
    const el = $("mol").querySelectorAll(".moday + ul")[n];
    if (el) el.querySelector("button").focus();
  },
  moBudEd: () => {
    MO.ed = !MO.ed;
    MO.err = "";
    render();
    const f = $("mn").querySelector(MO.ed ? '[data-form="moBud"] input' : '[data-do="moBudEd"]');
    if (f) f.focus();
    if (f && MO.ed) f.select();
  },
  moGr: (el) => {
    MO.gr = el.dataset.v;
    try {
      localStorage.setItem("orar-bani-gr", MO.gr);
    } catch (e) {}
    render();
  },
  moFill: (el) => {
    const e = el.closest("form").elements;
    e.n.value = el.dataset.v;
    e.c.value = qkCat(el.dataset.v);
    e.a.focus();
  },
  moBudPrev: (el) =>
    act("Bugetul pentru " + moMonth(mkey) + ": " + lei(+el.dataset.v), () => (MD().b[mkey] = +el.dataset.v)) &&
    ttFocus('[data-do="moBudEd"]'),
  moPaid: (el) => {
    moPaidSet(+el.dataset.v, true);
    ttFocus('.mosoon [data-do="moPaid"]', ".subs [aria-current]");
  },
  moRoll: (el) =>
    act(
      "Restul lunii e " + (el.dataset.v == "b" ? "în bugetul din " + moMonth(mshift(mkey, 1)) : "la economii"),
      () => {
        const m = MD(),
          z = moSum(mkey),
          nx = mshift(mkey, 1),
          id = newId();
        if (!(z.left > 0)) return false;
        if (el.dataset.v == "b") m.carry[nx] = Math.round(((m.carry[nx] || 0) + z.left) * 100) / 100;
        else
          m.tx.push({
            id,
            d: mkey + "-" + String(z.dim).padStart(2, "0"),
            amt: z.left,
            cat: (m.cats.find((c) => c.sav) || { id: "sav" }).id,
            note: "Restul lunii",
          });
        m.roll[mkey] = { t: el.dataset.v, a: z.left, id };
      },
    ) && ttFocus('[data-do="moUnroll"]'),
  moUnroll: () =>
    act("Restul lunii e la loc", () => {
      const m = MD(),
        r = m.roll[mkey],
        nx = mshift(mkey, 1);
      if (!r) return false;
      if (r.t == "b") {
        m.carry[nx] = Math.max(0, Math.round(((m.carry[nx] || 0) - r.a) * 100) / 100);
        if (!m.carry[nx]) delete m.carry[nx];
      } else m.tx = m.tx.filter((t) => t.id != r.id);
      delete m.roll[mkey];
    }) && ttFocus('[data-do="moRoll"]', ".subs [aria-current]"),
  moTx: (el) => {
    MO.id = +el.dataset.v;
    MO.err = "";
    sheet(moTxDraw);
  },
  moTxDel: () => {
    const t = MD().tx.find((q) => q.id == MO.id);
    sheetClose();
    if (t) act("Cheltuială ștearsă: " + lei(t.amt), () => (MD().tx = MD().tx.filter((q) => q.id != t.id)));
  },
});
function moPaidSet(id, on) {
  const r = MD().rec.find((q) => q.id == id);
  if (!r) return;
  act((on ? "Plătită: " : "Neplătită: ") + r.name, () => {
    r.paid = (r.paid || []).filter((k) => k != mkey).concat(on ? [mkey] : []);
  });
}
DOC.moJump = (el) => {
  mkey = el.value;
  moStep(0);
};
// Escape renunță la schimbarea bugetului.
$("mn").addEventListener("keydown", (e) => {
  if (e.key == "Escape" && MO.ed) DO.moBudEd();
});
// Categoria se ghicește din nume, până o alegi tu.
DOI.moName = (el) => {
  const s = el.form.elements.c;
  if (el.value.trim().length > 2 && !s.dataset.own) s.value = qkCat(el.value);
};
document.addEventListener("change", (e) => {
  if (e.target.name == "c" && e.target.closest('form[data-form="moAdd"]')) e.target.dataset.own = 1;
});
DOF.moBud = (f) => {
  const x = moNum(f.elements.a, MD().b[mkey]);
  MO.err = x == null ? "Scrie o sumă mai mare ca zero." : "";
  if (x == null) {
    render();
    return f.elements.a.focus();
  }
  MO.ed = false;
  act("Bugetul pentru " + moMonth(mkey) + ": " + lei(x), () => (MD().b[mkey] = x));
  ttFocus('[data-do="moBudEd"]');
};
DOF.moAdd = (f) => {
  const e = f.elements,
    x = mnum(e.a.value),
    d = e.d.value;
  $("moerr").textContent = x == null ? "Scrie suma, de exemplu 35 sau 12,50." : !isK(d) ? "Alege ziua." : "";
  if (x == null) return e.a.focus();
  if (!isK(d)) return e.d.focus();
  const o = { id: newId(), d, amt: x, cat: e.c.value, note: e.n.value.trim() };
  e.a.value = e.n.value = "";
  delete e.c.dataset.own;
  MO.cat = "";
  mkey = ymk(d);
  act("Adăugat: " + lei(x) + (o.note ? ", " + o.note : ""), () => MD().tx.push(o));
  // La tastatură scrii de obicei mai multe la rând; pe telefon n-o redeschidem.
  if (matchMedia("(pointer: fine)").matches) e.a.focus();
};
DOF.moTx = (f) => {
  const e = f.elements,
    old = MD().tx.find((q) => q.id == MO.id),
    x = moNum(e.a, old && old.amt),
    d = e.d.value;
  MO.err = x == null ? "Scrie o sumă mai mare ca zero." : !isK(d) ? "Alege ziua." : "";
  if (MO.err) return sheetDraw();
  sheetClose();
  mkey = ymk(d);
  act("Cheltuială salvată", () => {
    const t = MD().tx.find((q) => q.id == MO.id);
    if (!t) return false;
    Object.assign(t, { amt: x, d, cat: moCatOf(e, t), note: e.n.value.trim() });
  });
};
