// Setări: contul, aspectul (settings/look.js), paginile din meniu, pagina Azi, munca, echilibrul, calendarul (.ics) și
// copiile de siguranță. Pe ecran mare, lista din stânga duce la fiecare parte; pe telefon e un șir sus, mereu la vedere.
// SE.file = fișierul ales pentru import: { p, at, money } (vezi bkRead); SE.at = partea la care ai ajuns;
// SE.y = unde s-a oprit pagina după un salt din listă.
const SE = { file: null, at: "cont", y: -1 };
const SE_PARTS = {
  cont: "Cont",
  aspect: "Aspect",
  pagini: "Pagini",
  azi: "Pagina Azi",
  munca: "Muncă",
  bal: "Echilibru",
  tel: "Telefon",
  cal: "Calendar",
  date: "Copie de siguranță",
  taste: "Taste",
};
function seRender() {
  paint(
    $("se"),
    `<header class="ph"><div class="tt"><h1>Setări</h1><p class="sub">Tot ce schimbi aici se salvează pe loc.</p></div></header><div class="sew"><nav class="sen" aria-label="Părțile din Setări"><ul>${Object.keys(
      SE_PARTS,
    )
      .map(
        (k) =>
          `<li class="se-${k}"><button type="button" data-do="seOpen" data-v="${k}"${k == SE.at ? ' aria-current="true"' : ""}>${SE_PARTS[k]}</button></li>`,
      )
      .join(
        "",
      )}</ul></nav><div class="ses">${seAccount()}${seLook()}${sePages()}${seToday()}${seWork()}${seBalance()}${seSec("tel", "Trimite din telefon", inSettings())}${seCalendar()}${seCopies()}${seKeys()}</div></div>`,
  );
}
const seSec = (id, title, body) =>
  `<section class="card seb" id="se-${id}" aria-labelledby="seh-${id}"><h2 id="seh-${id}" tabindex="-1">${title}</h2>${body}</section>`;
// ===== Contul =====
function seAccount() {
  const had = localStorage.getItem("orar-user"),
    st = esc($("sy").textContent || "");
  return seSec(
    "cont",
    "Cont",
    `<div class="serow">${
      UID
        ? `<p class="g"><b>${esc(umail)}</b><small>${st}</small></p><div class="rowb">${syncHold ? btn("seReload", "Reîncarcă aplicația", "", "pri") : btn("seSync", "Sincronizează acum")}${btn("seOut", "Ieși din cont", "", "dng")}</div>`
        : had
          ? `<p class="g">${st ? cap(st) + "." : "Se conectează…"}<small>Modificările se salvează pe dispozitivul acesta și ajung în cont când revine internetul.</small></p>`
          : `<p class="g">Folosești aplicația fără cont: datele sunt doar pe dispozitivul acesta. Cu un cont le ai și pe telefon, și pe laptop.</p>${btn("seIn", "Intră în cont sau creează unul", "", "pri")}`
    }</div>`,
  );
}
// ===== Ce e în S.ui: aspectul și paginile =====
// Pune la cheia k o valoare care conține doar ce diferă de la început; goală = lipsește. Nu creează widgeturile.
const sePut = (msg, k, v) =>
  act(msg, () => {
    const u = uiGet();
    if (Object.keys(v).length) u[k] = v;
    else delete u[k];
    if (Object.keys(u).length) S.ui = u;
    else delete S.ui;
  });
// Toate paginile, în ordinea ta, cu cele ascunse la locul lor.
const sePgAll = () => [...new Set(((uiGet().nav || {}).o || []).concat(UI_NAV))].filter((k) => UI_NAV.includes(k));
function sePgPut(msg, d) {
  const n = Object.assign({ o: sePgAll(), h: uiNav().off, st: uiNav().st }, d),
    v = {};
  if (n.o.join() != UI_NAV.join()) v.o = n.o;
  if (n.h.length) v.h = n.h;
  if (n.st && !n.h.includes(n.st)) v.st = n.st;
  sePut(msg, "nav", v);
}
// Mută pagina k pe locul `to` dintre cele vizibile; cele ascunse își păstrează locul.
function sePgMove(k, to) {
  const { on, off } = uiNav(),
    l = on.filter((q) => q != k);
  l.splice(to, 0, k);
  sePgPut(PAGES[k].name + " e pe locul " + (to + 1), { o: sePgAll().map((q) => (off.includes(q) ? q : l.shift())) });
}
function sePages() {
  const { on, off, st } = uiNav(),
    row = (k, i) => {
      const n = PAGES[k].name,
        mv = (d, t, end) =>
          icBtn(
            "sePgMv",
            "jos",
            `Mută ${n} ${t}`,
            `data-p="${k}" data-n="${d}"${end ? " disabled" : ""}`,
            d < 0 ? "up" : "",
          );
      return `<li data-k="pg-${k}" data-p="${k}"${i < 0 ? ' class="off"' : ""}><label class="ck"><input type="checkbox" data-ch="sePgOn" data-p="${k}"${i < 0 ? "" : " checked"}${k == "a" ? " disabled" : ""}>${ic(PAGES[k].ic)}<span>${n}</span></label>${
        i < 0
          ? ""
          : mv(-1, "mai sus", !i) +
            mv(1, "mai jos", i == on.length - 1) +
            `<span class="grip" aria-hidden="true" title="Trage ca să muți">${ic("meniu")}</span>`
      }</li>`;
    },
    rows = on.map(row);
  if (on.length > 5) rows.splice(5, 0, `<li class="sepd" data-k="pg-5">Pe telefon, sub „Mai mult”</li>`);
  return seSec(
    "pagini",
    "Pagini",
    `<p class="st">Bifează paginile de care ai nevoie și pune-le în ordinea ta. Primele cinci stau în bara de jos a telefonului.</p><div class="sec2"><ul class="sepg">${rows.join("")}${off.map((k) => row(k, -1)).join("")}</ul><div class="stack"><label class="fl">Aplicația pornește cu<select data-ch="seStart">${opt("", "ultima pagină deschisă", st)}${on.map((k) => opt(k, PAGES[k].name, st)).join("")}</select></label><p class="st">Azi nu se poate ascunde, iar Setări rămâne mereu la sfârșit.</p><p>${btn("sePgDef", "Paginile de la început", uiGet().nav ? "" : "disabled")}</p></div></div>`,
  );
}
// Trasul unei pagini de mâner, cu mouse-ul sau cu degetul: rândurile se feresc, iar ordinea se salvează când dai drumul.
document.addEventListener("pointerdown", (e) => {
  const grip = e.target.closest && e.target.closest(".sepg .grip");
  if (!grip || e.button) return;
  const li = grip.closest("li"),
    rows = [...li.parentNode.querySelectorAll("li[data-p]:not(.off)")],
    from = rows.indexOf(li),
    mid = rows.map((r) => r.getBoundingClientRect()).map((b) => b.top + b.height / 2);
  let to = from;
  const move = (m) => {
      const y = m.clientY - e.clientY,
        at = mid[from] + y;
      to = mid.filter((q, i) => i != from && (i < from ? q < at : q <= at)).length;
      rows.forEach((r, i) => {
        const d = i == from ? y : i > from && i <= to ? -li.offsetHeight : i < from && i >= to ? li.offsetHeight : 0;
        r.style.transform = d ? `translateY(${d}px)` : "";
      });
    },
    end = (u) => {
      grip.removeEventListener("pointermove", move);
      ["pointerup", "pointercancel"].forEach((ev) => grip.removeEventListener(ev, end));
      rows.forEach((r) => (r.style.transform = ""));
      li.classList.remove("drag");
      if (u.type == "pointerup" && to != from) sePgMove(li.dataset.p, to);
    };
  e.preventDefault();
  grip.setPointerCapture(e.pointerId);
  li.classList.add("drag");
  grip.addEventListener("pointermove", move);
  ["pointerup", "pointercancel"].forEach((ev) => grip.addEventListener(ev, end));
});
// ===== Azi =====
// Un panou desenat mic, cu widgeturile la locul lor (wgLay), ca să știi pe care îl deschizi.
function seMini(q) {
  const l = wgList(q.id).filter((w) => WG[w.t]),
    map = wgLay(l, WG_COLS).map((p) => `<i style="grid-area:${p.y + 1}/${p.x + 1}/span ${p.h}/span ${p.w}"></i>`);
  return `<button type="button" data-k="bd${q.id}" data-do="seBoard" data-id="${q.id}"><span class="sebm" aria-hidden="true">${map.join("")}</span><span class="g">${esc(q.n)}<small>${plural(l.length, "widget", "widgeturi")}</small></span></button>`;
}
const seToday = () =>
  seSec(
    "azi",
    "Pagina Azi",
    `<div class="sec2"><div class="stack"><p class="st">Azi e un tablou de widgeturi: le muți, le mărești, le scoți și pui altele, pe unul sau mai multe panouri.</p><p>${btn("dshEdit", "Personalizează pagina Azi", "", "pri")}</p></div><div class="sebd">${bdList().map(seMini).join("")}</div></div>`,
  );
// ===== Munca =====
function seWork() {
  const n = (i, f, v, max) =>
    `<input type="number" inputmode="decimal" min="0" max="${max}" step="any" data-ch="seBrk" data-i="${i}" data-f="${f}" value="${v}" aria-label="${f ? "Minute neplătite" : "De la câte ore"}">`;
  return seSec(
    "munca",
    "Muncă",
    `<div class="sec2"><div><h3>Ture obișnuite</h3><p class="st">Le alegi dintr-o apăsare pe pagina Muncă și la adăugarea unei ture.</p><ul class="setl">${woTpl()
      .map(
        (t) =>
          `<li data-k="wt${t.id}"><span class="g"><b class="mark hl hl-work d">${ttTime(t)}</b><small>${t.n ? esc(t.n) + ", " : ""}${nr(woPaid(t.e - t.s), 2)} h plătite</small></span>${icBtn("seTplDel", "del", "Scoate tura " + ttTime(t), `data-v="${t.id}"`)}</li>`,
      )
      .join(
        "",
      )}</ul><form data-form="seTpl" class="setp"><label class="fl">De la<input type="time" name="s" required></label><label class="fl">Până la<input type="time" name="e" required></label><label class="fl">Nume, dacă vrei<input name="n" maxlength="30" autocomplete="off" placeholder="scurtă"></label><button type="submit" class="btn">Adaugă tura</button>${moErr("setplerr")}</form></div><div class="stack"><div><h3>Pauza neplătită</h3><p class="st">O tură pierde pauza de la cel mai mare prag pe care îl atinge.</p><ul class="sebk">${woBrk()
      .map(
        (b, i) =>
          `<li data-k="wb${i}"><span>De la</span>${n(i, 0, b[0], 24)}<span>ore,</span>${n(i, 1, b[1], 240)}<span>minute</span>${icBtn("seBrkDel", "del", "Scoate pauza", `data-i="${i}"`)}</li>`,
      )
      .join(
        "",
      )}</ul>${woBrk().length < 6 ? btn("seBrkAdd", ic("plus") + "Încă un prag") : ""}</div><label class="fl serate">Plata pe oră (lei), ca să vezi cât iese pe lună<input inputmode="decimal" autocomplete="off" data-ch="seRate" value="${mval(woRate())}" placeholder="de exemplu 25"></label></div></div>`,
  );
}
// ===== Echilibrul =====
const SE_BAL = {
  day: "Ore programate într-o zi, cel mult",
  run: "Ore la rând fără pauză, cel mult",
  gap: "O pauză adevărată are cel puțin (minute)",
  late: "Seara e târzie de la ora",
  rest: "Odihnă între două zile, cel puțin (ore)",
  streak: "Zile la rând cu program, cel mult",
  dlN: "Termene apropiate: câte sunt prea multe",
  dlD: "Termene apropiate: în câte zile",
  eve: "Seara începe la ora",
  study: "Cât ține un bloc de studiu (minute)",
};
function seBalance() {
  const t = balTh();
  return seSec(
    "bal",
    "Echilibrul săptămânii",
    `<div><label class="ck"><input type="checkbox" data-ch="seBalOn"${balOn() ? " checked" : ""}>Spune-mi când o zi e prea plină sau odihna prea scurtă</label>${
      balOn()
        ? `<details data-k="sebal"><summary>Ce înseamnă „prea”</summary><ul class="seth">${Object.keys(SE_BAL)
            .map((k) => {
              const [def, lo, hi] = balDef[k];
              return `<li><label>${SE_BAL[k]}<input type="number" inputmode="decimal" min="${lo}" max="${hi}" step="any" data-ch="seBal" data-f="${k}" value="${t[k]}" placeholder="${def}"></label></li>`;
            })
            .join("")}</ul><p>${btn("seBalDef", "Înapoi la valorile de început")}</p></details>`
        : ""
    }${TT_HELP}</div>`,
  );
}
// ===== Calendarul =====
const SE_AL = [
    [0, "fără"],
    [10, "cu 10 minute înainte"],
    [30, "cu 30 de minute înainte"],
    [60, "cu o oră înainte"],
    [120, "cu 2 ore înainte"],
    [720, "cu 12 ore înainte"],
    [1440, "cu o zi înainte"],
    [2880, "cu 2 zile înainte"],
    [10080, "cu o săptămână înainte"],
  ],
  SE_ICS = { c: "Ore la facultate", w: "Ture", x: "Examene", t: "Teme", p: "Personal și sală" };
function seCalendar() {
  const o = icsOpts();
  return seSec(
    "cal",
    "Mementouri în calendarul telefonului",
    `<p class="st">Descarcă programul ca fișier de calendar și deschide-l pe telefon sau importă-l în Google Calendar: primești alarmele alese mai jos.</p><div class="seal">${Object.keys(
      SE_ICS,
    )
      .map(
        (k) =>
          `<label class="fl">${SE_ICS[k]}<select data-ch="seIcs" data-f="${k}">${SE_AL.map(([v, t]) => opt(v, t, o[k])).join("")}</select></label>`,
      )
      .join(
        "",
      )}</div><p class="rowb">${btn("seIcsGet", "Descarcă de azi înainte", 'data-v="now"', "pri")}${btn("seIcsGet", "Descarcă tot anul", 'data-v="all"')}</p><p class="st">După ce schimbi ceva în orar, descarcă fișierul din nou: evenimentele se actualizează, nu se dublează. Ce ai șters de aici rămâne în calendar până îl ștergi și acolo.</p>`,
  );
}
// ===== Copiile de siguranță =====
const SE_OLD = { "orar-before-import": "Înainte de ultimul import", "orar-backup-guest": "Datele de dinainte de cont" };
function seCopies() {
  const own = Object.keys(SE_OLD).filter((k) => localStorage.getItem(k)),
    auto = bkList(),
    row = (key, name) => {
      const p = seLoad(key);
      return p
        ? `<li class="li" data-k="${key}"><span class="g"><b>${name}</b><small>${bkWhat(p)}</small></span>${btn("seBack", "Pune la loc", `data-v="${key}"`)}</li>`
        : "";
    };
  return seSec(
    "date",
    "Copie de siguranță",
    `<div class="serow"><p class="g st">Un fișier cu tot ce ai în aplicație, pe care îl poți pune la loc oricând.</p><div class="rowb">${btn("seOutFile", "Descarcă o copie", "", "pri")}<label class="btn sefile">Pune la loc dintr-un fișier<input type="file" accept=".json,application/json" data-ch="seFile"></label></div></div>${moErr("sefileerr")}${
      own.length || auto.length
        ? `<details data-k="seauto"><summary>Copiile automate de pe dispozitiv</summary><ul>${own.map((k) => row(k, SE_OLD[k])).join("")}${auto.map((d) => row("orar-auto:" + d, cap(kLong(d)))).join("")}</ul><p class="st">Se face una pe zi și se păstrează ultimele șapte, doar pe dispozitivul acesta.</p></details>`
        : ""
    }`,
  );
}
// O copie din localStorage, trecută prin aceeași validare ca un import. null = lipsește sau e stricată.
function seLoad(key) {
  try {
    return clean(JSON.parse(localStorage.getItem(key)));
  } catch (e) {
    return null;
  }
}
const seKeys = () =>
  seSec(
    "taste",
    "Taste",
    `<dl class="sekb">${[
      ["n", "adaugă ceva"],
      ["/", "caută"],
      ["t", "orarul, la ziua de azi"],
      ["← →", "săptămâna sau luna de lângă"],
    ]
      .map(([k, t]) => `<div><dt><kbd>${k}</kbd></dt><dd>${t}</dd></div>`)
      .join("")}</dl>`,
  );
// Înlocuirea datelor: întâi vezi ce pui și ce pierzi; starea de dinainte rămâne și ca o copie pe dispozitiv.
function seFileDraw() {
  const f = SE.file;
  if (!f) return null;
  return `${shHead(f.money ? "Pun la loc doar banii?" : "Pun la loc datele acestea?", f.at && isK(f.at) ? "Copie din " + kDay(f.at) + " " + f.at.slice(0, 4) + "." : "")}<dl class="kv big2"><div><dt>În copie</dt><dd>${bkWhat(f.p)}</dd></div><div><dt>Ai acum</dt><dd>${bkWhat(pack())}</dd></div></dl><p>${f.money ? "Cheltuielile, bugetele și categoriile de acum sunt înlocuite. Restul rămâne la fel." : "Tot ce ai acum în aplicație e înlocuit" + (UID ? ", și pe celelalte dispozitive din cont." : ".")} O copie a datelor de acum rămâne pe dispozitiv.</p><div class="sha">${btn("seReplace", "Înlocuiește datele de acum", "", "dng")}${btn("shClose", "Renunță")}</div>`;
}
// ===== Lista părților: saltul și partea la care ai ajuns =====
const seGo = (id) =>
  requestAnimationFrame(() => {
    const e = $("se-" + id);
    if (!e) return;
    e.scrollIntoView({ block: "start" });
    e.querySelector("h2").focus({ preventScroll: true });
    SE.y = window.scrollY;
    seMark(id);
  });
function seMark(id) {
  if (id == SE.at) return;
  SE.at = id;
  const nav = document.querySelector(".sen");
  nav.querySelectorAll("button").forEach((b) => {
    b.toggleAttribute("aria-current", b.dataset.v == id);
    if (b.dataset.v != id) return;
    b.setAttribute("aria-current", "true");
    nav.scrollLeft = b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2;
  });
}
document.addEventListener(
  "scroll",
  () => {
    // Ultimele părți nu ajung până sus: după un salt, cea aleasă rămâne marcată până derulezi.
    if (mtab != "s" || Math.abs(window.scrollY - SE.y) < 2) return;
    SE.y = -1;
    const l = Object.keys(SE_PARTS).filter((k) => $("se-" + k) && $("se-" + k).offsetParent),
      end = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    if (l.length)
      seMark(end ? l[l.length - 1] : l.filter((k) => $("se-" + k).getBoundingClientRect().top < 130).pop() || l[0]);
  },
  { passive: true },
);
// Schimbă pauzele din S.work trecând prin validarea zonei.
const seBrkSet = (fn) =>
  act("", () => {
    const w = WD(),
      b = woBrk().map((q) => [...q]);
    fn(b);
    w.brk = b;
    S.work = cleanWork(w);
  });
Object.assign(DO, {
  // Din alte pagini sau din listă: deschide Setările la partea dată.
  seOpen: (el) => {
    sheetClose();
    if (mtab != "s") setTab("s");
    seGo(el.dataset.v);
  },
  // Deschide un panou din Azi, gata de aranjat.
  seBoard: (el) => {
    dshGo(el.dataset.id);
    DO.dshEdit();
  },
  sePgMv: (el) => {
    const k = el.dataset.p,
      to = uiNav().on.indexOf(k) + +el.dataset.n;
    sePgMove(k, to);
    // Rândul s-a mutat în pagină, deci focusul trebuie pus la loc; la capătul listei, pe celălalt buton.
    const b = [...document.querySelectorAll(`#se-pagini [data-do="sePgMv"][data-p="${k}"]`)];
    (b.find((q) => q.dataset.n == el.dataset.n && !q.disabled) || b.find((q) => !q.disabled)).focus();
  },
  sePgDef: () => sePut("Paginile sunt cele de la început", "nav", {}),
  seIn: () => showLogin(),
  seOut: () => logout(),
  seSync: () => pull(),
  seReload: () => location.reload(),
  seTplDel: (el) => {
    if (woTpl().length < 2)
      return toast("Lista are nevoie de cel puțin o tură. Adaugă alta, apoi scoate-o pe aceasta.");
    act("Tură scoasă din listă", () => {
      const w = WD();
      w.tpl = w.tpl.filter((t) => t.id != el.dataset.v);
    });
  },
  seBrkDel: (el) => seBrkSet((b) => b.splice(+el.dataset.i, 1)),
  seBrkAdd: () =>
    seBrkSet((b) =>
      b.push([Math.min(24, (b.length ? b[b.length - 1][0] : 4) + 2), b.length ? b[b.length - 1][1] : 30]),
    ),
  seBalDef: () => act("Praguri puse la loc", () => balSet((b) => (b.th = {}))),
  seIcsGet: (el) => {
    const all = el.dataset.v == "all",
      ev = ttIcsEvents(all ? "" : azIso(new Date()), icsOpts());
    if (!ev.length) return toast("Nu e nimic de pus în calendar în perioada asta.");
    saveFile("orar.ics", buildIcs(ev, new Date()), "text/calendar");
    toast(cap(plural(ev.length, "eveniment descărcat", "evenimente descărcate")) + " în orar.ics");
  },
  seOutFile: () => {
    saveFile("orar-" + azIso(new Date()) + ".json", bkJson(), "application/json");
    toast("Copia e descărcată");
  },
  seBack: (el) => {
    const p = seLoad(el.dataset.v),
      k = el.dataset.v.replace("orar-auto:", "");
    if (!p) return toast("Copia aceasta nu se mai poate citi.");
    SE.file = { p, at: isK(k) ? k : "", money: false };
    sheet(seFileDraw);
  },
  seReplace: () => {
    const f = SE.file;
    SE.file = null;
    sheetClose();
    if (!f) return;
    try {
      localStorage.setItem("orar-before-import", JSON.stringify(pack()));
    } catch (e) {}
    act(f.money ? "Banii sunt puși la loc" : "Datele sunt puse la loc", () => bkApply(f.p, f.money));
  },
});
Object.assign(DOC, {
  sePgOn: (el) => {
    const k = el.dataset.p,
      n = PAGES[k].name,
      h = uiNav().off;
    if (el.checked) sePgPut(n + " apare din nou în meniu", { h: h.filter((q) => q != k) });
    else sePgPut(n + " nu mai apare în meniu", { h: h.concat(k) });
  },
  seStart: (el) =>
    sePgPut("Aplicația pornește cu " + (el.value ? PAGES[el.value].name : "ultima pagină deschisă"), { st: el.value }),
  seBrk: (el) =>
    seBrkSet((b) => {
      const v = parseFloat(el.value.replace(",", "."));
      if (isFinite(v)) b[+el.dataset.i][+el.dataset.f] = v;
    }),
  seRate: (el) =>
    act("", () => {
      const v = mnum(el.value);
      if (v) WD().rate = v;
      else delete WD().rate;
      S.work = cleanWork(S.work);
    }),
  seBalOn: (el) => act("", () => balSet((b) => (b.on = el.checked))),
  seBal: (el) => act("", () => balSet((b) => (b.th[el.dataset.f] = parseFloat(el.value)))),
  seIcs: (el) => {
    const o = icsOpts();
    o[el.dataset.f] = +el.value;
    try {
      localStorage.setItem("orar-ics", JSON.stringify(o));
    } catch (e) {}
    render();
  },
  seFile: async (el) => {
    const file = el.files[0],
      err = $("sefileerr");
    err.textContent = "";
    if (!file) return;
    try {
      SE.file = bkRead(await file.text());
      sheet(seFileDraw);
    } catch (e) {
      err.textContent = e.newer
        ? "Copia e făcută cu o versiune mai nouă a aplicației. Reîncarcă aplicația și mai încearcă. Datele tale au rămas neschimbate."
        : "Fișierul nu e o copie făcută de aplicație, sau e stricat. Datele tale au rămas neschimbate.";
    }
    el.value = "";
  },
});
DOF.seTpl = (f) => {
  const e = f.elements,
    s = tn(e.s.value),
    z = tn(e.e.value) || 24;
  if (
    moBad(
      f,
      s == null || !(z > s)
        ? "Ora de final trebuie să fie după ora de început."
        : woTpl().length >= 20
          ? "Ai deja 20 de ture în listă."
          : "",
    )
  )
    return;
  const n = e.n.value;
  f.reset();
  act("Tură adăugată în listă: " + ttTime({ s, e: z }), () => {
    const w = WD();
    w.tpl.push({ id: newId(), s, e: z, n });
    S.work = cleanWork(w);
  });
};
// Textul despre sincronizare se schimbă singur, iar bara laterală se strânge și din butonul ei: cât timp Setările sunt
// deschise, pagina le arată pe amândouă.
const seLive = new MutationObserver(() => mtab == "s" && render());
seLive.observe($("sy"), { childList: true });
seLive.observe(document.documentElement, { attributeFilter: ["data-mini"] });
