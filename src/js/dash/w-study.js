// Widgeturile de facultate, muncă și bani. Întâi calculele, fără HTML (tests/unit/widgets-study.test.js), apoi desenarea:
// WGD.<fel>(z, o, b, w), vezi docs/DESIGN.md. Desenarea nu creează stare: la bani se verifică întâi dacă există S.money.

// ===== Calcule =====
const wbDay = (k) => DS[kDow(k)].toLowerCase() + " " + kShort(k), // „lu 18 ian”
  wbNear = (k, today) => (azDiff(today, k) < 2 ? azWhen(azDiff(today, k)) : wbDay(k)), // „azi”, „mâine”, „lu 18 ian”
  wbSpan = (a, b) => (a == b ? wbDay(a) : kShort(a) + " – " + kShort(b)),
  wbUnit = (n, one, many) => plural(n, one, many).replace(/^-?\d+ /, ""), // „zi”, „zile”, „de zile”
  wbSum = (l, f) => Math.round(l.reduce((s, q) => s + f(q), 0) * 100) / 100,
  wbEnd = (mk) => azAdd(mshift(mk, 1) + "-01", -1),
  // Codul scurt al unei materii, după identitatea ei: „FBD”.
  wbCode = (sid) => (C[sid] ? sid : fcCode({ nm: fcName(sid) }));
// Temele de arătat: restante, cele din următoarele n zile (0 = toate) și cele fără termen.
const wbTodo = (k, n) => tdOpen().filter((q) => !q.d || !n || q.d <= azAdd(k, n));
// Examenele care urmează; cel de azi rămâne până se termină.
const wbExams = (z) => exList(z.k).filter((q) => q.d > z.k || q.e > z.h);
// Câte ore libere ai până la fiecare examen: { data: ore }. Trece prin toate zilele, deci rezultatul e ținut minte până
// se schimbă datele sau trece un sfert de oră.
let wbFreeAt = "",
  wbFreeH = {};
function wbFree(l, z) {
  const key = [S.ts, z.k, Math.floor(z.h * 4), ...l.map((q) => q.d)].join("|");
  if (key == wbFreeAt) return wbFreeH;
  const T = Math.max(0, dayIndex(z.k));
  let j = T,
    h = 0;
  wbFreeAt = key;
  wbFreeH = {};
  l.forEach((q) => {
    for (; j < dayIndex(q.d); j++) h += exFree(j, 1, j == T ? z.h : null).reduce((s, [a, b]) => s + b - a, 0);
    wbFreeH[q.d] = Math.round(h);
  });
  return wbFreeH;
}
// Prezența obligatorie într-un semestru, cu situația cea mai strânsă prima; few = doar unde mai ai cel mult o absență.
const wbStand = (sem, few) =>
  fcStand(sem)
    .filter((q) => q.allow != null && (!few || q.left <= 1))
    .sort((a, b) => a.left - b.left || b.abs - a.abs);
// Notele semestrului; dacă încă n-are niciuna, ale celuilalt: { sem, l: materiile, avg: fcAvg() sau null }.
function wbGrades(sem) {
  const of = (s) => {
      const l = fcSubjects(s).map((c) => Object.assign({ c }, fcGr(c)));
      return { sem: s, l, avg: fcAvg(l) };
    },
    a = of(sem),
    b = a.avg ? null : of(3 - sem);
  return b && b.avg ? b : a;
}
// Unde e ziua k în anul universitar: { sem, w, n: săptămâna 1–14 sau 0, p: perioada din PER, day, len, left: zile până
// se termină, next: ce urmează [{ d, e, n, t }] }. null = în afara anului.
function wbYear(k) {
  const i = dayIndex(k);
  if (i < 0 || i >= NW * 7) return null;
  const w = Math.floor(i / 7),
    p = perOf(k),
    at = PER.indexOf(p),
    back = PER.slice(at + 1).find((q) => q[2] == "did"),
    // Între două vacanțe, orele care reîncep se văd din capătul vacanței; le numim doar când acum nu sunt ore.
    did = p[2] == "did" ? null : back,
    s2 = wkey(SEM2W);
  return {
    sem: semOf(w),
    w,
    n: TW[w],
    p,
    day: azDiff(p[0], k),
    len: azDiff(p[0], p[1]) + 1,
    left: azDiff(k, p[1]) + 1,
    next: PER.slice(at + 1)
      .filter((q) => q[2] != "did" || q === did || q[0] == s2)
      .map((q) => ({
        d: q[0],
        e: q[1],
        t: q[2],
        n: q[2] != "did" ? cap(q[3]) : q[0] == s2 ? "Semestrul II" : "Cursuri",
      }))
      .concat(
        Object.keys(FREE)
          .filter((d) => d > k)
          .map((d) => ({ d, e: d, t: "free", n: FREE[d] })),
      )
      .sort((a, b) => a.d.localeCompare(b.d)),
  };
}
// Turele din săptămâna („s”) sau luna („m”) zilei k: toate, făcute, care urmează și totalul perioadei de dinainte.
function wbWork(k, h, per) {
  const mk = k.slice(0, 7),
    week = per == "s",
    a = week ? azAdd(k, -kDow(k)) : mk + "-01",
    b = week ? azAdd(a, 6) : wbEnd(mk),
    l = woList(a, b),
    done = (q) => q.d < k || (q.d == k && q.e <= h);
  return {
    a,
    b,
    l,
    all: woSum(l),
    done: woSum(l.filter(done)),
    rest: woSum(l.filter((q) => !done(q))),
    prev: woSum(woList(week ? azAdd(a, -7) : mshift(mk, -1) + "-01", azAdd(a, -1))),
  };
}
// Turele care vin (și cea în curs), cu orele de facultate peste care cad și la care n-ai marcat că lipsești.
function wbShifts(z) {
  const l = woList(z.k, MAX_DAY).filter((q) => q.d > z.k || q.e > z.h),
    id = (x) => x.od + "|" + x.key,
    hit = {};
  if (l.length)
    cxRange(z.k, l[Math.min(l.length, 20) - 1].d).forEach((c) => {
      if (c.x.k != "Personal" && !fcAt(id(c.x))) (hit[id(c.y)] = hit[id(c.y)] || []).push(c.x);
    });
  return l.map((q) => Object.assign(q, { hit: hit[id(q.x)] || [] }));
}
// Cheltuielile pe zile dintre două date, fără banii puși deoparte și fără plățile fixe, care n-au o zi: [{ d, a }].
function wbDays(a, b) {
  const by = {},
    r = [];
  MD().tx.forEach((t) => {
    if (t.d >= a && t.d <= b && !mcat(t.cat).sav) by[t.d] = (by[t.d] || 0) + t.amt;
  });
  for (let d = a; d <= b; d = azAdd(d, 1)) r.push({ d, a: Math.round((by[d] || 0) * 100) / 100 });
  return r;
}
// Perioada unui grafic de cheltuieli: „l” = luna zilei k, altfel ultimele `per` zile. was = perioada de dinainte,
// same = cât cheltuiseși atunci până în aceeași zi.
function wbSpend(k, per) {
  const mk = k.slice(0, 7),
    month = per == "l",
    a = month ? mk + "-01" : azAdd(k, 1 - per),
    l = wbDays(a, month ? wbEnd(mk) : k),
    n = azDiff(a, k) + 1,
    was = wbDays(month ? mshift(mk, -1) + "-01" : azAdd(a, -per), azAdd(a, -1)),
    past = wbSum(l.slice(0, n), (q) => q.a);
  return { l, n, was, sum: wbSum(l, (q) => q.a), avg: past / n, past, same: wbSum(was.slice(0, n), (q) => q.a) };
}
// Fiecare zi cu tot ce s-a adunat până la ea.
const wbAdd = (l) => {
  let s = 0;
  return l.map((q) => Math.round((s += q.a) * 100) / 100);
};
// Cheltuielile lunii pe categorii (cu tot cu plățile fixe), cele mai mari întâi: [{ name, color, lim, a }].
function wbCats(mk) {
  const by = {};
  mitems(mk).forEach((x) => (by[mcat(x.c).id] = (by[mcat(x.c).id] || 0) + x.a));
  return Object.keys(by)
    .map((id) => ({ ...mcat(id), a: Math.round(by[id] * 100) / 100 }))
    .filter((c) => !c.sav)
    .sort((a, b) => b.a - a.a);
}

// ===== Bucăți comune =====
// Cadranul și ce stă lângă el sau sub el, unde e loc: info = o listă sau cifre (wbKv), more = un grafic pe toată lățimea,
// tip = explicația de la cursor. Aranjarea după mărimea cardului e în w-study.css; pe jumătate de telefon rămâne cadranul.
const wbDial = (b, g, info, { cls = "", tip = "", more = "" } = {}) =>
    `<div class="wbd ${b.half ? "solo" : cls}"><div class="wbg"${tip ? ` data-tip="${vzA(tip)}"` : ""}>${g}</div>${b.half || !info ? "" : `<div class="wbi">${info}</div>`}${b.half || !more ? "" : `<div class="wbch">${more}</div>`}</div>`,
  // Cifre cu etichetă: [[eticheta, valoarea, clasa]].
  wbKv = (l) =>
    `<ul class="wbk">${l
      .filter(Boolean)
      .map(([n, v, c = ""]) => `<li><span>${n}</span><b class="${c}">${v}</b></li>`)
      .join("")}</ul>`,
  // Zile până la ceva, ca număr mare: „46 de zile”, „azi”.
  wbIn = (n) => (n ? `${n}<small>${wbUnit(n, "zi", "zile")}</small>` : "azi"),
  // „Încă 3”: restul listei, pe pagina ei.
  wbMore = (n, act, at) => (n > 0 ? `<li class="wbm">${btn(act, "Încă " + n, at, "lk")}</li>` : "");
// Loc pentru un grafic sub cadran: la patru rânduri înălțime sau pe un card lat.
const wbBig = (b) => b.h > 3 || (b.w > 5 && b.h > 2);

// ===== Facultate =====
Object.assign(WGD, {
  teme(z, o, b, w) {
    const l = wbTodo(z.k, +o.z),
      all = tdOpen().length,
      late = l.filter((q) => q.d && q.d < z.k).length,
      top = l.slice(0, b.ph ? 6 : 24),
      id = "wbt" + w.id;
    return {
      s: all ? `${all} de făcut${late ? `, <b class="bad">${plural(late, "restantă", "restante")}</b>` : ""}` : "",
      b: `<form class="add1" data-form="tkAdd" data-c=""><label class="sr" for="${id}">Temă nouă</label><input id="${id}" name="n" maxlength="160" autocomplete="off" enterkeyhint="done" placeholder="Tema 4 FBD, vineri"><button type="submit" class="btn pri" aria-label="Adaugă">${ic("plus")}<span>Adaugă</span></button></form>${
        top.length
          ? `<ul class="wbtl">${top.map((q) => tkRow(q, z.k)).join("")}</ul>`
          : `<p class="wbz">${all ? `Nimic de predat în următoarele ${o.z} zile.` : "Nimic de făcut. Scrie mai sus ce ai de predat; ziua și materia se recunosc din text."}</p>`
      }${all > top.length ? `<ul>${wbMore(all - top.length, "faOpen", 'data-v="teme"')}</ul>` : ""}`,
    };
  },
  exam(z, o, b) {
    const l = wbExams(z),
      q = l[0];
    if (!q) return wgEmpty("Niciun examen cu dată.", btn("faOpen", "Pune o dată", 'data-v="ex"'));
    const n = azDiff(z.k, q.d),
      on = !n && q.s <= z.h,
      // Cadranul se umple de la începutul semestrului până în ziua examenului.
      from = dkey(semWeeks(semOf(q.w))[0], 0),
      then = b.half ? [] : l.slice(1, b.ph ? 4 : 8),
      free = b.half ? {} : wbFree([q, ...then], z),
      st = n && !b.half ? wbSum(exStudy(q.name, z.k, q.d), (x) => x.e - x.s) : 0,
      name = esc(exShort(q));
    return {
      s: `<b>${ttExShort(q.x)}</b>, ${n ? wbDay(q.d) + ", " + hm(q.s) : "azi la " + hm(q.s)}`,
      b: wbDial(
        b,
        vzGauge(n ? azDiff(from, z.k) / azDiff(from, q.d) : 1, {
          v: vzNum(n || (on ? "acum" : "azi")),
          l: n ? wbUnit(n, "zi", "zile") : on ? "până la " + hm(q.e) : "la " + hm(q.s),
          a: `Examen la ${name}, ${n ? azWhen(n) + ", " + kLong(q.d) + " la " + hm(q.s) : on ? "acum, până la " + hm(q.e) : "azi la " + hm(q.s)}`,
        }),
        `<p class="wbq">${
          n
            ? `<span>${free[q.d] ? `<b>${free[q.d]} h</b> libere` : "Nicio oră liberă"}${st ? `, <b>${nr(st)} h</b> de studiu` : ""}</span>${btn("epOpen", "Plan de studiu", `data-v="${q.key}"`, "lk")}`
            : `<span>${name}${q.r ? ", în " + q.r : ""}. Baftă!</span>`
        }</p>${
          then.length
            ? `<ul class="wbl">${then
                .map(
                  (x) =>
                    `<li data-k="wbx${x.key}"><button type="button" class="wbr" data-do="ttOpen" ${blAt(x.x, x.w)}><span class="wbn">${wbIn(azDiff(z.k, x.d))}</span><span class="g"><b><span class="wbfull">${esc(exShort(x))}</span><span class="wbcod">${ttExShort(x.x)}</span></b><small>${wbDay(x.d)}, ${hm(x.s)}${x.r ? ", " + x.r : ""}</small></span><small class="wbf">${free[x.d]} h libere</small></button></li>`,
                )
                .join("")}</ul>`
            : ""
        }`,
        { cls: "duo", tip: `${name}: ${kLong(q.d)}, ${hm(q.s)}–${hm(q.e)}` },
      ),
    };
  },
  prez(z, o, b) {
    const sem = z.w < 0 ? 1 : semOf(z.w),
      all = wgMemo(z, "wbStand", () => wbStand(sem)),
      done = (q) => q.left >= 0 && prEnd(q, z.k),
      l = o.r == "r" ? all.filter((q) => q.left <= 1 && !done(q)) : all;
    if (!all.length)
      return sem == 2
        ? wgEmpty("Orarul semestrului II nu e încă aici.", btn("s2Open", "Adaugă orarul"))
        : wgEmpty("Nicio oră cu prezență obligatorie.", btn("faOpen", "Vezi materiile", 'data-v="mat"'));
    const over = all.filter((q) => q.left < 0),
      used = all.filter((q) => !q.left && q.abs),
      abs = wbSum(all, (q) => q.abs),
      // S-au ținut toate orele: nu mai contează cât poți lipsi, doar dacă ai prezențele făcute.
      end = all.every((q) => prEnd(q, z.k)),
      top = b.ph ? l.slice(0, 6) : l,
      // Pe un card mare se vede și în ce săptămână a fost fiecare absență.
      wks = !b.ph && b.w > 4 && b.h > 3;
    return {
      s: over.length
        ? `<b class="bad">Peste limită la ${andList([...new Set(over.map((q) => wbCode(q.c)))])}</b>`
        : end
          ? "Ai prezențele făcute"
          : used.length
            ? `Nu mai poți lipsi la ${used.length} din ${all.length}`
            : `${abs ? cap(plural(abs, "absență", "absențe")) : "Nicio absență"} până acum`,
      b: l.length
        ? `<ul class="wbp${wks ? " wks" : ""}">${
            wks
              ? `<li class="wbh" aria-hidden="true"><span class="wbt">Săptămâna</span><span class="wbsq">${[...Array(14)].map((_, i) => `<b${TW[z.w] == i + 1 ? ' class="on"' : ""} style="--c:${i + 1}">${i + 1}</b>`).join("")}</span></li>`
              : ""
          }${top
            .map(
              (q) =>
                `<li data-k="wbp${q.id}"><button type="button" class="${q.left < 0 ? "over" : q.left || done(q) ? "" : "zero"}" data-do="prOpen2" data-s="${sem}" data-v="${q.id}" aria-label="${q.t} la ${vzA(fcName(q.c))}: ${done(q) ? "prezențe făcute" : fcLeft(q)}"><b class="d">${wbCode(q.c)}</b><span class="wbt">${wks ? q.t.slice(0, 3).toLowerCase() + "." : q.t.toLowerCase()}</span>${wks ? wbMeet(q, z.k) : wbDots(q)}<em>${done(q) ? "făcute" : wbLeft(q)}</em></button></li>`,
            )
            .join("")}${wbMore(l.length - top.length, "faOpen", 'data-v="prez"')}</ul>`
        : `<p class="wbz">${end ? "Nicio materie peste limită." : "Nicio materie la limită: peste tot mai poți lipsi de cel puțin două ori."}</p>`,
    };
  },
  medie(z, o, b) {
    const g = wbGrades(z.w < 0 ? 1 : semOf(z.w)),
      a = g.avg;
    if (!a) return wgEmpty("Nicio notă încă.", btn("faOpen", "Trece o notă", 'data-v="note"'));
    const got = g.l.filter((q) => q.g != null).length,
      cr = wbSum(
        g.l.filter((q) => !q.x),
        (q) => q.cr,
      ),
      low = (q) => q.g != null && q.g < 5;
    return {
      n: s2Get().length ? "Medie, semestrul " + (g.sem == 1 ? "I" : "II") : "",
      s: `<b>${got}</b> din ${plural(g.l.length, "notă", "note")}`,
      b: wbDial(
        b,
        vzGauge(a.avg / 10, {
          v: vzNum(a.avg, "", 2),
          l: `${plural(a.cr, "credit", "credite")} din ${cr}`,
          a: `Media ponderată ${nr(a.avg, 2)} din 10, din ${plural(a.n, "notă", "note")}, ${a.cr} din ${plural(cr, "credit", "credite")}`,
        }),
        // Întâi materiile cu notă, apoi cele cu puncte strânse pe parcurs.
        `<ul class="wbgr">${g.l
          .map((q) => [q, q.g == null && q.comp.some((c) => c.v != null) ? fcNeed(q.comp, 5).got : 0])
          .sort(([p, x], [q, y]) => (q.g || 0) - (p.g || 0) || y - x)
          .map(
            ([q, part]) =>
              `<li><button type="button" data-do="faSubject" data-v="${q.c}" title="${vzA(fcName(q.c))}"><span class="d">${wbCode(q.c)}</span>${vzMeter((q.g || part) / 10, { t: low(q) ? "red" : part ? "ink-3" : "", a: fcName(q.c) })}<b class="d${low(q) ? " bad" : ""}">${q.g != null ? nr(q.g, 2) : part ? `<small>${nr(part)} strâns</small>` : "–"}</b></button></li>`,
          )
          .join("")}</ul>`,
      ),
    };
  },
  sem(z, o, b) {
    const y = wbYear(z.k);
    if (!y) {
      const n = azDiff(z.k, MIN_DAY);
      if (n < 0) return wgEmpty("Anul universitar s-a încheiat.");
      return {
        s: "Începe " + wbDay(MIN_DAY),
        b: wbDial(
          b,
          vzGauge(0, { v: vzNum(n), l: wbUnit(n, "zi", "zile"), a: "Anul universitar începe " + azWhen(n) }),
          "",
        ),
      };
    }
    const did = y.p[2] == "did",
      // Prima schimbare mare: vacanță, sesiune sau întoarcerea la ore. Zilele libere apar doar în listă.
      nx = y.next.find((q) => q.t != "free");
    return {
      n: did ? "Semestrul " + (y.sem == 1 ? "I" : "II") : cap(y.p[3]),
      s: did
        ? `Săptămână <b>${parName(par(y.w))}</b>`
        : nx && nx.t == "did"
          ? `${nx.n == "Cursuri" ? "Cursurile încep" : nx.n + " începe"} <b>${wbDay(nx.d)}</b>`
          : `Până <b>${wbDay(y.p[1])}</b>`,
      b: wbDial(
        b,
        did
          ? vzGauge(y.n / 14, {
              v: vzNum(y.n),
              l: "din 14 săptămâni",
              a: `Săptămâna ${y.n} din 14, ${parName(par(y.w))}`,
            })
          : vzGauge(y.day / y.len, {
              v: vzNum(y.left),
              l: wbUnit(y.left, "zi rămasă", "zile rămase"),
              a: `${cap(y.p[3])}, ${plural(y.left, "zi rămasă", "zile rămase")}`,
            }),
        `${wbWeeks(y)}<ul class="wbe">${y.next
          .slice(0, 6)
          .map(
            (q) =>
              `<li><b>${q.n}</b><small>${wbSpan(q.d, q.t == "did" ? q.d : q.e)}</small><span>${azWhen(azDiff(z.k, q.d))}</span></li>`,
          )
          .join("")}</ul>`,
        { tip: nx ? `${nx.n}: ${azWhen(azDiff(z.k, nx.d))}` : "" },
      ),
    };
  },
});
// Absențele folosite din cele permise: câte un punct, plin = folosit; peste limită apar și cele în plus.
const wbDots = (q) =>
    `<span class="wbo">${[...Array(Math.min(10, Math.max(q.allow, q.abs)))].map((_, i) => `<i${i < q.abs ? ' class="on"' : ""}></i>`).join("")}</span>`,
  wbLeft = (q) =>
    q.left < 0 ? "peste cu " + -q.left : q.left ? "mai ai " + q.left : q.abs ? "nu mai ai" : "nu ai voie",
  // Fiecare întâlnire în coloana săptămânii ei; stările și numele lor sunt cele din registru (faculty/render.js).
  wbMeet = (q, k) =>
    `<span class="wbsq">${q.sq
      .map((m) => {
        const s = prSq(m, k);
        return `<i class="${s}${m.d == k ? " td" : ""}" style="--c:${prCol(m.w)}" data-tip="${wbDay(m.d)}: ${PR_ST[s]}"></i>`;
      })
      .join("")}</span>`;
// Săptămânile semestrului, câte o liniuță: ore, vacanță, sesiune. Vara nu mai intră.
function wbWeeks(y) {
  const [a, b] = semWeeks(y.sem),
    last = PER[PER.length - 1][0];
  let h = "";
  for (let w = a; w <= b && wkey(w) < last; w++)
    h += `<i class="${wtype(w)}${w < y.w ? " past" : w == y.w ? " on" : ""}" data-tip="${cap(wlab(w))}, ${wbSpan(dkey(w, 0), dkey(w, 6))}"></i>`;
  return `<div class="wbw" aria-hidden="true">${h}</div>`;
}

// ===== Muncă =====
Object.assign(WGD, {
  munca(z, o, b) {
    const q = wbWork(z.k, z.h, o.per),
      week = o.per == "s",
      s = q.all,
      was = q.prev.paid,
      when = week ? "săptămâna asta" : "luna asta",
      before = (week ? "săptămâna" : "luna") + " trecută";
    if (!s.n && !was) return wgEmpty(`Nicio tură ${when}.`, btn("nav", "Pune ture", 'data-p="w"'));
    const top = o.tg || Math.max(s.paid, was),
      pay = woRate() ? "cam " + lei(Math.round(s.pay)) : "";
    return {
      n: "Muncă, " + when,
      s: `<b>${plural(s.n, "tură", "ture")}</b>${pay ? ", " + pay : ""}`,
      b: wbDial(
        b,
        vzGauge(s.paid / top, {
          v: vzH(s.paid),
          l: o.tg ? "din " + nr(o.tg) + " h" : was ? `${week ? "săpt. trecută" : before} ${nr(was)} h` : "plătite",
          // Fără țintă, gradația a doua e perioada de dinainte.
          goal: !o.tg && was && was < s.paid ? was / top : null,
          a: `${nr(s.paid)} ore plătite ${when}, ${o.tg ? "din ținta de " + nr(o.tg) : before + " " + nr(was)}`,
        }),
        wbKv([
          ["Făcute", q.done.n ? nr(q.done.paid) + " h" : "niciuna"],
          ["Urmează", q.rest.n ? nr(q.rest.paid) + " h" : "nimic"],
          o.tg && s.paid < o.tg
            ? ["Până la țintă", nr(o.tg - s.paid) + " h"]
            : pay
              ? ["Plata", pay]
              : [cap(before), nr(was) + " h"],
        ]),
        {
          cls: "cif",
          tip: `${nr(s.paid)} h plătite din ${nr(s.h)} h lucrate. Făcute ${nr(q.done.paid)} h, urmează ${nr(q.rest.paid)} h.`,
          more: wbBig(b) ? wbWorkBars(q, z.k, week) : "",
        },
      ),
    };
  },
  ture(z, o, b) {
    const l = wbShifts(z);
    if (!l.length) return wgEmpty("Nicio tură de acum înainte.", btn("nav", "Pune ture", 'data-p="w"'));
    const top = l.slice(0, b.ph ? 4 : (b.h * 2 - 2) * (b.w > 7 ? 2 : 1)),
      s = woSum(top),
      // Aceeași axă a zilei la toate turele: 8–22 sau cât cer ele.
      a = Math.min(8, ...top.map((q) => Math.floor(q.s))),
      e = Math.max(22, ...top.map((q) => Math.ceil(q.e))),
      pos = (from, to) => `left:${vzR(((from - a) / (e - a)) * 100)}%;width:${vzR(((to - from) / (e - a)) * 100)}%`;
    return {
      s: `<b>${nr(s.paid)} h plătite</b> în ${top.length == 1 ? "următoarea tură" : "următoarele " + plural(top.length, "tură", "ture")}${woRate() ? ", cam " + lei(Math.round(s.pay)) : ""}`,
      b: `<ul class="wbl two">${top
        .map((q) => {
          const hit = q.hit.map((x) => ttWhat(x) + " " + fcCode(x)).join(", ");
          return `<li data-k="wbs${q.x.od}|${q.x.key}"><button type="button" class="wbr" data-do="ttOpen" ${blAt(q.x, q.w)}><span class="wbd1">${q.d == z.k && q.s <= z.h ? "acum" : wbNear(q.d, z.k)}</span><span class="g"><b class="d">${ttTime(q)}</b>${hit ? `<small class="bad">peste ${hit}</small>` : ""}</span><span class="wbax" aria-hidden="true"><i style="${pos(q.s, q.e)}"></i>${q.hit.map((x) => `<i class="hit" style="${pos(Math.max(x.s, q.s), Math.min(x.e, q.e))}"></i>`).join("")}</span><b class="d r">${nr(q.paid)} h</b></button></li>`;
        })
        .join("")}${b.h > 3 || b.ph ? wbMore(l.length - top.length, "nav", 'data-p="w"') : ""}</ul>`,
    };
  },
});
// Etichetele unei axe cu multe zile: din cinci în cinci și azi. on = ziua de azi, dacă are ceva de arătat.
const wbAxis = (d, i, k, dense) =>
    dense || d == k || (i % 5 == 0 && Math.abs(azDiff(d, k)) > 1) ? String(+d.slice(8)) : "",
  // Orele plătite pe zile: săptămâna sau luna.
  wbWorkBars = (q, k, week) => {
    const l = [];
    for (let d = q.a; d <= q.b; d = azAdd(d, 1)) {
      const t = q.l.filter((x) => x.d == d);
      l.push({
        v: wbSum(t, (x) => x.paid),
        l: week ? DS[kDow(d)] : wbAxis(d, l.length, k),
        on: d == k && t.length > 0,
        tip: t.length ? `${wbDay(d)}: ${t.map(ttTime).join(", ")}` : "",
      });
    }
    return vzBars(l, { a: "Ore plătite pe zile", thin: !week, h: 44 });
  };

// ===== Bani =====
// Cheltuielile pe zile, cu linia sumei pe zi (part) dacă ai buget.
const wbSpendBars = (l, k, { part = 0, gl = "", a = "", dense = false, h = 44 } = {}) =>
  vzBars(
    l.map((q, i) => ({
      v: q.a,
      l: wbAxis(q.d, i, k, dense),
      on: q.d == k && (dense || q.a > 0),
      tip: q.a ? `${wbDay(q.d)}: ${lei(q.a)}` : "",
    })),
    { a, goal: part || null, gl, thin: l.length > 16, h },
  );
Object.assign(WGD, {
  bani(z, o, b) {
    const m = z.money;
    if (!m || m.bud == null)
      return wgEmpty(
        m ? "Luna asta nu are încă buget." : "Cu un buget pe lună vezi cât poți cheltui azi.",
        btn("wbMoney", "Pune bugetul", 'data-v="luna"'),
      );
    const day = +z.k.slice(8),
      dim = day + m.days - 1,
      over = m.left < 0,
      late = !over && m.today < 0,
      x = over ? -m.left : late ? -m.today : Math.floor(m.today),
      mo = moSum(ymk(z.k), z.k),
      pace = over ? null : moPace(mo),
      due = wbSum(
        moDue(ymk(z.k), z.k).filter((q) => !q.pd),
        (q) => q.a,
      );
    return {
      s: over
        ? `<b class="bad">Peste bugetul de ${lei(m.bud)}</b>`
        : `Rămân <b>${lei(m.left)}</b><span class="wbx"> din ${lei(m.bud)}</span>`,
      b: `<p class="sr">${
        over
          ? `Ai depășit bugetul lunii cu ${lei(x)}.`
          : late
            ? `Azi ai cheltuit cu ${lei(x)} mai mult decât partea zilei.`
            : `Azi mai poți cheltui ${lei(x)}.`
      }</p>${wbDial(
        b,
        vzGauge((m.bud - m.left) / m.bud, {
          v: vzLei(x),
          l: over ? "peste buget" : late ? "peste partea de azi" : "mai poți azi",
          t: over ? "red" : late ? "warn" : "",
          goal: day / dim,
          a: `Bugetul lunii, folosit ${Math.round(((m.bud - m.left) / m.bud) * 100)}%; ziua ${day} din ${dim}`,
        }),
        wbKv([
          ["Cheltuit azi", lei(m.spentToday)],
          due ? ["Plăți fixe rămase", lei(due)] : ["Zile rămase", m.days],
          pace && [
            "Ritm actual",
            (pace.left < 0 ? "peste cu " : "îți rămân ") + lei(Math.abs(pace.left)),
            pace.left < 0 ? "bad" : "",
          ],
        ]),
        {
          cls: "cif",
          tip: `Cheltuit ${lei(mo.spent)}${mo.put ? `, pus deoparte ${lei(mo.put)}` : ""}, din ${lei(m.bud)}. Gradația mică: ziua ${day} din ${dim}.`,
          more: wbBig(b) ? wbSpendBars(wbSpend(z.k, "l").l, z.k, { a: "Cheltuieli pe zile, luna asta" }) : "",
        },
      )}`,
    };
  },
  chelt(z, o, b) {
    const add = btn("quick", "Adaugă o cheltuială"),
      month = o.per == "l",
      q = S.money ? wbSpend(z.k, o.per) : null;
    if (!q || (!q.sum && !q.same))
      return wgEmpty(
        `Nicio cheltuială notată ${month ? "luna asta" : "în ultimele " + plural(+o.per, "zi", "zile")}.`,
        add,
      );
    const m = z.money,
      // Partea unei zile din ce a rămas, ca în „Bani azi”.
      part = m && m.bud != null && m.left > 0 ? Math.floor((m.left + m.spentToday) / m.days) : 0,
      when = month ? "luna asta" : "în " + plural(+o.per, "zi", "zile"),
      low = b.h < 3 && !b.ph,
      h = b.ph ? 96 : 44;
    if (o.f != "l")
      return {
        s: `<b>${lei(q.sum)}</b> ${when}, cam ${lei(Math.round(q.avg))} pe zi`,
        b: `${wbSpendBars(q.l, z.k, {
          part,
          gl: part && low ? lei(part) + " pe zi" : "",
          a: "Cheltuieli pe zile, " + when,
          dense: q.l.length < 16 && b.w > 3,
          h,
        })}${part && !low ? `<p class="wbln">Mai ai ${lei(part)} pe zi până la ${kShort(wbEnd(ymk(z.k)))}</p>` : ""}`,
      };
    const diff = Math.round(q.past - q.same),
      // Luna trecută poate fi mai scurtă: linia ei se oprește mai devreme.
      was = wbAdd(q.was).slice(0, q.l.length);
    while (was.length < q.l.length) was.push(null);
    return {
      s: `<b>${lei(q.past)}</b> ${when}${q.same ? (diff ? `, cu ${lei(Math.abs(diff))} mai ${diff > 0 ? "mult" : "puțin"} decât ${month ? "luna trecută până azi" : "înainte"}` : `, la fel ca ${month ? "luna trecută până azi" : "înainte"}`) : ""}`,
      b:
        vzLine(
          wbAdd(q.l.slice(0, q.n)).map((v, i) => ({ v, tip: `${wbDay(q.l[i].d)}: ${lei(v)} în total` })),
          {
            a: "Cheltuieli adunate, " + when,
            ghost: was,
            xs: q.l.map((x, i) => wbAxis(x.d, i, z.k, q.l.length < 16 && b.w > 4)),
            h,
          },
        ) +
        vzKey(
          [
            ["", 1, cap(when)],
            ["ink-3", 1, month ? "Luna trecută" : `Cele ${plural(+o.per, "zi", "zile")} dinainte`],
          ],
          false,
        ),
    };
  },
  categ(z, o, b) {
    const l = S.money ? wbCats(ymk(z.k)) : [],
      n = b.ph ? 5 : (b.h * 2 - 2) * (b.w > 5 ? 2 : 1);
    if (!l.length) return wgEmpty("Nicio cheltuială luna asta.", btn("quick", "Adaugă o cheltuială"));
    const top = l.length > n ? l.slice(0, n - 1) : l,
      rest = l.slice(top.length),
      // Aceeași scară la toate; gradația arată plafonul.
      max = Math.max(
        ...top.map((c) => Math.max(c.a, c.lim || 0)),
        wbSum(rest, (c) => c.a),
      ),
      row = (c) => {
        const over = c.lim && c.a > c.lim;
        return `<li><p><i class="dot" style="background:${c.color}"></i><span>${esc(c.name)}</span><b class="d">${lei(c.a, 0)}</b>${c.lim ? `<small${over ? ' class="bad"' : ""}>${over ? "peste cu " + lei(c.a - c.lim, 0) : "din " + lei(c.lim, 0)}</small>` : ""}</p>${vzMeter(c.a / max, { t: over ? "red" : "", tk: true, goal: c.lim ? c.lim / max : null, a: `${esc(c.name)}: ${lei(c.a, 0)}${c.lim ? ", plafon " + lei(c.lim, 0) : ""}` })}</li>`;
      };
    return {
      s: `<b>${lei(wbSum(l, (c) => c.a))}</b> cheltuiți luna asta`,
      b: `<ul class="wbc">${top.map(row).join("")}${rest.length ? row({ name: `Încă ${plural(rest.length, "categorie", "categorii")}`, color: "var(--ink-3)", a: wbSum(rest, (c) => c.a) }) : ""}</ul>`,
    };
  },
  plati(z, o, b) {
    const all = S.money ? moDue(ymk(z.k), z.k) : [],
      l = all.filter((x) => !x.pd),
      sum = wbSum(all, (x) => x.a),
      left = wbSum(l, (x) => x.a);
    if (!all.length)
      return wgEmpty(
        "Chirie, abonamente, rate: le scrii o dată și apar aici în fiecare lună.",
        btn("wbMoney", "Adaugă o plată fixă", 'data-v="fix"'),
      );
    const big = b.h > 2,
      n = b.ph ? 5 : (b.h * 2 - (big ? 3 : 2)) * (b.w > 7 ? 2 : 1),
      // Întâi ce mai e de plătit; ce ai plătit deja, doar dacă rămâne loc.
      top = (big ? all : l).slice(0, n);
    return {
      s: l.length ? `Mai ai de plătit <b>${lei(left)}</b>` : `<b class="good">Toate sunt plătite</b>, ${lei(sum)}`,
      b: `${big ? vzMeter((sum - left) / sum, { tk: true, a: `Plătit ${lei(sum - left)} din ${lei(sum)}` }) : ""}${
        top.length
          ? `<ul class="wbl two">${top
              .map(
                (x) =>
                  `<li data-k="wbf${x.id}"><label class="wbr"><input type="checkbox" class="tkc" data-ch="wbPaid" data-v="${x.id}"${x.pd ? " checked" : ""} aria-label="Plătită: ${esc(x.n)}"><span class="g"><b${x.pd ? ' class="dn"' : ""}>${esc(x.n)}</b><small${!x.pd && x.dd != null && x.dd < 0 ? ' class="bad"' : ""}>${x.pd ? "plătită" : moDueText(x)}</small></span><b class="d r">${lei(x.a)}</b></label></li>`,
              )
              .join("")}${wbMore(l.length - top.filter((x) => !x.pd).length, "wbMoney", 'data-v="fix"')}</ul>`
          : `<p class="wbz">Următoarele se plătesc luna viitoare.</p>`
      }`,
    };
  },
  bonuri(z, o, b) {
    const mk = ymk(z.k),
      v = S.money ? mvBal(MD(), mk) : null,
      all = v ? v.ci + v.cr : 0;
    if (!v || (!all && !v.sp))
      return wgEmpty(
        `Câte bonuri ai primit în ${MONTHS[+mk.slice(5) - 1]}?`,
        btn("wbMoney", "Scrie suma", 'data-v="bon"'),
      );
    const over = v.left < 0,
      days = azDiff(z.k, wbEnd(mk)) + 1,
      last = MD()
        .mv.tx.filter((t) => ymk(t.d) == mk)
        .sort((p, q) => q.d.localeCompare(p.d) || q.id - p.id);
    return {
      s: `Cheltuit <b>${lei(v.sp)}</b>`,
      b: wbDial(
        b,
        vzGauge(over ? 1 : v.left / all, {
          v: vzLei(Math.abs(v.left)),
          l: over ? "peste cât ai primit" : "din " + lei(all),
          t: over ? "red" : "",
          a: over
            ? `Cu ${lei(-v.left)} peste bonurile primite`
            : `Au rămas ${lei(v.left)} din ${lei(all)} în bonuri de masă`,
        }),
        wbKv([
          v.cr && ["Primite", lei(v.cr)],
          v.ci && ["Din luna trecută", lei(v.ci)],
          !over && ["Pe zi, până la sfârșit", "cam " + lei(Math.floor(v.left / days))],
        ]),
        {
          cls: "cif",
          more:
            wbBig(b) && last.length
              ? `<ul class="wbl">${last
                  .slice(0, Math.max(1, b.h * 2 - 6))
                  .map(
                    (t) =>
                      `<li class="wbr"><span class="g"><b>${esc(t.note || "Bonuri de masă")}</b><small>${wbDay(t.d)}</small></span><b class="d r">${lei(t.amt)}</b></li>`,
                  )
                  .join("")}</ul>`
              : "",
        },
      ),
    };
  },
});
// Deschide o parte din Bani, la luna de acum. Fără buget, câmpul lui e gata de scris.
DO.wbMoney = (el) => {
  mkey = ymk(mtoday());
  DO.moTab(el);
  setTab("m");
  const f = document.querySelector('#mn form[data-form="moBud"] input');
  if (f) f.focus();
};
// Plata se bifează în luna de acum, chiar dacă pagina Bani a rămas la altă lună.
DOC.wbPaid = (el) => {
  const r = MD().rec.find((q) => q.id == el.dataset.v),
    k = ymk(mtoday()),
    on = el.checked;
  if (r)
    act((on ? "Plătită: " : "Neplătită: ") + r.name, () => {
      r.paid = (r.paid || []).filter((q) => q != k).concat(on ? [k] : []);
    });
};
