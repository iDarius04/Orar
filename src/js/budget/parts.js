// Bani, celelalte părți: plăți fixe, bonuri de masă, contoare, planuri, categorii.
const moDayOf = (v) => {
    const q = Math.floor(+v);
    return q >= 1 && q <= 31 ? q : 0;
  },
  moErr = (id = "moerr") => `<p class="err" role="alert" id="${id}"></p>`,
  // Mesajul de eroare al unui formular din pagină. Întoarce true dacă e ceva de corectat.
  moBad = (f, msg, el) => {
    f.querySelector(".err").textContent = msg;
    if (msg && el) el.focus();
    return !!msg;
  };
// Capul unei părți: una sau două cifre, fiecare cu numele și explicația ei; sub ele, o bară sau legenda.
const moHead = (list, more = "") =>
  `<section class="card sec mohd" data-k="hd"><div>${list
    .filter(Boolean)
    .map(([l, v, s, bad]) => `<div${bad ? ' class="bad"' : ""}><h2>${l}</h2>${v}<p class="st">${s}</p></div>`)
    .join("")}</div>${more}</section>`;
// ===== Plăți fixe: luna ca un fir, cu o bifă la fiecare plată și cu locul zilei de azi =====
function moFix(z) {
  const off = mitems(z.k, 1).filter((x) => x.rec && x.off),
    on = (x) => (x.day ? Math.min(x.day, z.dim) : 99),
    l = moDue(z.k).sort((a, b) => on(a) - on(b) || a.id - b.id),
    tot = moTot(l),
    paid = moTot(l.filter((x) => x.pd)),
    open = l.filter((x) => !x.pd),
    next = open.find((x) => x.day),
    // „azi” stă înaintea primei plăți de azi încolo sau, dacă au trecut toate, la sfârșit.
    at = z.cur && l.length ? (l.findIndex((x) => on(x) >= z.day) + 1 || l.length + 1) - 1 : -1,
    row = (x) =>
      `<li class="mofx${x.pd ? " pd" : ""}${!x.pd && x.dd < 0 ? " late" : ""}" data-k="fx${x.id}"><span class="mofd">${x.day ? on(x) : ""}</span><label><input type="checkbox" class="tkc" data-ch="moPaid" data-v="${x.id}"${x.pd ? " checked" : ""}${x.off ? " disabled" : ""} aria-label="Plătită: ${esc(x.n)}"></label><button type="button" data-do="moRec" data-v="${x.id}"><b${x.off ? ' class="dn"' : ""}>${esc(x.n)}</b><small>${
        x.off
          ? "sărită luna asta"
          : x.pd
            ? "plătită"
            : `<span${x.dd < 0 ? ' class="bad"' : ""}>${x.dd == null && x.day ? "de plătit" : moDueText(x)}</span>`
      }, ${esc(mcat(x.c).name)}</small></button><span class="d">${lei(x.a)}</span></li>`,
    rows = l.map(row);
  if (at >= 0) rows.splice(at, 0, `<li class="mofn" data-k="azi"><span class="mofd">${z.day}</span><i></i>azi</li>`);
  return `<div class="cols"><div class="mocol">${
    l.length
      ? moHead(
          [
            [
              `În ${moMonth(z.k)}`,
              vzLei(tot),
              plural(l.length, "plată", "plăți") + (z.bud ? `, ${Math.round((tot / z.bud) * 100)}% din buget` : ""),
            ],
            [
              "Mai ai de plătit",
              vzLei(tot - paid),
              open.length
                ? next
                  ? `urmează ${esc(next.n)}, ${moDueText(next)}`
                  : "fără zi anume"
                : "toate sunt plătite",
            ],
          ],
          vzMeter(paid / tot, { tk: true, a: `Plătite ${lei(paid)} din ${lei(tot)}` }),
        )
      : ""
  }<section class="card sec">${
    l.length || off.length
      ? `<h2>Plățile lunii</h2><ol class="mofl">${rows.join("")}${off.map(row).join("")}</ol>`
      : '<p class="lead">Chirie, abonamente, rate: le scrii o dată și se scad singure din fiecare lună.</p>'
  }</section></div><aside class="notes"><section><h2>Plată fixă nouă</h2><form data-form="moRecAdd" class="stack mofo"><label class="fl">Numele<input name="n" maxlength="60" autocomplete="off" placeholder="Chirie"></label><div class="fr">${moAmt()}<label class="fl">Ziua din lună<input name="q" inputmode="numeric" autocomplete="off" placeholder="5"></label></div><label class="fl">Categoria<select name="c">${moCatOpts("bills")}</select></label>${moErr()}<button type="submit" class="btn pri">Adaugă din ${moMonth(z.k)}</button></form></section></aside></div>`;
}
function moRecDraw() {
  const r = MD().rec.find((q) => q.id == MO.id);
  if (!r) return null;
  const off = (r.off || []).includes(mkey);
  return `${shHead("Plată fixă", r.from < mkey ? `Ce schimbi se aplică din ${moMonth(mkey)}; lunile dinainte rămân cum au fost.` : "")}<form data-form="moRec" class="stack"><label class="fl">Numele<input name="n" maxlength="60" autocomplete="off" value="${esc(r.name)}"></label><div class="fr">${moAmt(r.amt)}<label class="fl">Ziua din lună<input name="q" inputmode="numeric" autocomplete="off" value="${r.day || ""}"></label></div>${moCatChips(r.cat)}<p class="err" role="alert">${MO.err}</p><div class="sha"><button type="submit" class="btn pri">Salvează</button>${btn("moRecSkip", off ? "Pune-o la loc în " + moMonth(mkey) : "Sari peste " + moMonth(mkey))}${btn("moRecDel", r.from < mkey ? "Oprește plata din " + moMonth(mkey) : "Șterge", "", "dng")}</div></form>`;
}
Object.assign(DO, {
  moRec: (el) => {
    MO.id = +el.dataset.v;
    MO.err = "";
    sheet(moRecDraw);
  },
  moRecSkip: () => {
    const r = MD().rec.find((q) => q.id == MO.id);
    sheetClose();
    if (!r) return;
    const off = (r.off || []).includes(mkey);
    act(off ? "Pusă la loc: " + r.name : "Sărită în " + moMonth(mkey) + ": " + r.name, () => {
      r.off = (r.off || []).filter((k) => k != mkey).concat(off ? [] : [mkey]);
    });
  },
  moRecDel: () => {
    const m = MD(),
      r = m.rec.find((q) => q.id == MO.id);
    sheetClose();
    if (!r) return;
    act((r.from >= mkey ? "Plată fixă ștearsă: " : "Plată fixă oprită: ") + r.name, () => {
      if (r.from >= mkey) m.rec = m.rec.filter((q) => q !== r);
      else r.to = mshift(mkey, -1);
    });
  },
});
DOC.moPaid = (el) => moPaidSet(+el.dataset.v, el.checked);
DOF.moRecAdd = (f) => {
  const e = f.elements,
    x = mnum(e.a.value),
    n = e.n.value.trim();
  if (moBad(f, !n ? "Scrie numele plății." : x == null ? "Scrie suma." : "", n ? e.a : e.n)) return;
  const o = {
    id: newId(),
    name: n,
    amt: x,
    cat: e.c.value,
    from: mkey,
    to: null,
    off: [],
    paid: [],
    day: moDayOf(e.q.value),
  };
  e.n.value = e.a.value = e.q.value = "";
  act("Plată fixă adăugată: " + n, () => MD().rec.push(o));
};
DOF.moRec = (f) => {
  const m = MD(),
    e = f.elements,
    r = m.rec.find((q) => q.id == MO.id),
    x = moNum(e.a, r && r.amt),
    n = e.n.value.trim();
  MO.err = !n ? "Scrie numele plății." : x == null ? "Scrie o sumă mai mare ca zero." : "";
  if (MO.err || !r) return sheetDraw();
  const o = { name: n, amt: x, cat: moCatOf(e, r), day: moDayOf(e.q.value) };
  sheetClose();
  act("Salvat: " + n, () => {
    if (r.from >= mkey) return void Object.assign(r, o);
    // Istoricul rămâne: plata veche se încheie luna trecută și începe una nouă.
    m.rec.push({
      ...r,
      ...o,
      id: newId(),
      from: mkey,
      to: r.to,
      off: (r.off || []).filter((k) => k >= mkey),
      paid: (r.paid || []).filter((k) => k >= mkey),
    });
    r.to = mshift(mkey, -1);
  });
};
// ===== Bonuri de masă =====
function moBon(z) {
  const m = MD(),
    b = mvBal(m, z.k),
    all = b.ci + b.cr,
    over = b.left < 0,
    nx = moMonth(mshift(z.k, 1)),
    tx = m.mv.tx.filter((t) => ymk(t.d) == z.k).sort((p, q) => q.d.localeCompare(p.d) || q.id - p.id),
    rows = [
      b.cr && [`Primite în ${moMonth(z.k)}`, lei(b.cr)],
      b.ci && [`Aduse din ${moMonth(mshift(z.k, -1))}`, lei(b.ci)],
      ["Cheltuite", lei(b.sp)],
      z.cur && b.left > 0 && z.days > 1 && ["Pe zi, până la sfârșitul lunii", lei(Math.floor(b.left / z.days))],
    ].filter(Boolean);
  return `<div class="cols"><div class="mocol">${
    all || b.sp
      ? `<section class="card sec mobon" data-k="hd">${vzGauge(over ? 1 : b.left / all, {
          cls: lei(b.left).length > 10 ? "long" : "",
          t: over ? "red" : "",
          v: vzLei(Math.abs(b.left)),
          l: over ? "mai mult decât ai primit" : `au rămas din ${lei(all)}`,
          goal: z.cur && !over ? z.days / z.dim : null,
          a: over
            ? `Ai cheltuit cu ${lei(-b.left)} mai mult decât ai primit`
            : `Au rămas ${lei(b.left)} din ${lei(all)}`,
        })}<div><dl class="mokv">${rows.map(([a, c]) => `<div><dt>${a}</dt><dd class="d">${c}</dd></div>`).join("")}</dl>${
          b.left > 0 || m.mv.tr[z.k]
            ? `<label class="ck"><input type="checkbox" data-ch="moBonTr"${m.mv.tr[z.k] ? " checked" : ""}>Trece restul în ${nx}</label>`
            : ""
        }</div></section>`
      : ""
  }<section class="card sec">${all || b.sp ? "" : '<p class="lead mogap">Scrie câte bonuri ai primit și ce cheltui din ele. Nu se amestecă cu bugetul.</p>'}<h2 data-k="bh">Adaugă o cheltuială cu bonuri</h2><form data-form="moBon" data-k="bf"><div class="moadd two">${moAmt("", "Suma (lei)", 'placeholder="35"')}<label class="fl">Unde<input name="n" maxlength="60" autocomplete="off" placeholder="Lidl"></label><button type="submit" class="btn pri">Adaugă</button></div>${moErr()}</form>${
    tx.length
      ? `<ul class="mobl" data-k="bl">${tx.map((t) => `<li class="li" data-k="bn${t.id}"><span class="g"><b>${esc(t.note || "Bonuri de masă")}</b><small>${cap(kMid(t.d))}</small></span><span class="r d">${lei(t.amt)}</span>${icBtn("moBonDel", "del", "Șterge", `data-v="${t.id}"`)}</li>`).join("")}</ul>`
      : ""
  }</section></div><aside class="notes"><section><h2>Primite în ${moMonth(z.k)}</h2>${
    mhide
      ? `<p class="mut">Arată sumele ca să schimbi valoarea.</p>`
      : `<form data-form="moBonCr" class="stack mofo">${moAmt(m.mv.cr[z.k] || "", "Valoarea bonurilor (lei)")}<button type="submit" class="btn">Salvează</button></form>`
  }</section></aside></div>`;
}
DOC.moBonTr = (el) =>
  act(el.checked ? "Restul trece în " + moMonth(mshift(mkey, 1)) : "Restul nu mai trece mai departe", () => {
    if (el.checked) MD().mv.tr[mkey] = 1;
    else delete MD().mv.tr[mkey];
  });
DO.moBonDel = (el) =>
  act("Cheltuială cu bonuri ștearsă", () => (MD().mv.tx = MD().mv.tx.filter((t) => t.id != el.dataset.v)));
DOF.moBon = (f) => {
  const e = f.elements,
    x = mnum(e.a.value);
  if (moBad(f, x == null ? "Scrie suma." : "", e.a)) return;
  const o = { id: newId(), d: moDay(), amt: x, note: e.n.value.trim() };
  e.a.value = e.n.value = "";
  act("Adăugat la bonuri: " + lei(x), () => MD().mv.tx.push(o));
};
DOF.moBonCr = (f) => {
  const v = f.elements.a.value.trim(),
    x = mnum(v);
  if (v && x == null) return f.elements.a.focus();
  act("Bonuri primite în " + moMonth(mkey) + ": " + lei(x || 0), () => {
    if (x) MD().mv.cr[mkey] = x;
    else delete MD().mv.cr[mkey];
  });
};
// ===== Contoare: câte ai luat dintr-un lucru. Doar evidență, nu scad din buget. =====
const moCount = (c, k) => MD().cl.filter((l) => l.c == c.id && ymk(l.d) == k);
function moCont(z) {
  const m = MD(),
    pk = mshift(z.k, -1),
    sum = (l) => l.reduce((s, q) => s + q.p, 0),
    all = [].concat(...m.cn.map((c) => moCount(c, z.k))),
    today = mtoday(),
    tile = (c) => {
      const l = moCount(c, z.k),
        pv = moCount(c, pk).length,
        name = esc(c.name),
        days = [...Array(z.dim)].map((_, i) => {
          const d = z.k + "-" + String(i + 1).padStart(2, "0"),
            v = l.filter((q) => q.d == d).length;
          return { v, on: d == today, tip: v ? `${kDay(d)}: ${v}` : "" };
        });
      return `<li class="card motl" data-k="cn${c.id}"><button type="button" class="motn" data-do="moCn" data-v="${c.id}"><b>${name}</b><small>${lei(c.price)} bucata</small>${ic("ed")}</button><p class="motv"><b class="vn" aria-live="polite">${l.length}</b><span>${l.length ? lei(sum(l)) + " luna asta" : "niciunul luna asta"}${pv ? `<br>luna trecută ${pv}` : ""}</span></p>${vzBars(days, { thin: true, h: 34, a: "Pe zile" })}<p class="motb">${btn("moMinus", '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>', `data-v="${c.id}" aria-label="Scoate un ${name}"${l.length ? "" : " disabled"}`)}${btn("moPlus", ic("plus"), `data-v="${c.id}" aria-label="Încă un ${name}"`, "pri")}</p></li>`;
    };
  return `<div class="cols"><div class="mocol">${
    m.cn.length
      ? `<div class="mocg"><section class="card motl motot"><h2>Adunat în ${moMonth(z.k)}</h2>${vzLei(sum(all))}<p class="st">${plural(all.length, "bucată", "bucăți")}. Sunt doar pentru evidență: nu se scad din buget.</p></section><ul>${m.cn.map(tile).join("")}</ul></div>`
      : '<section class="card sec"><p class="lead">Numără lucrurile mici pe care le cumperi des: o cafea, o doză de energizant. Un +1 și vezi la sfârșitul lunii cât s-a adunat.</p><p class="st">Sunt doar pentru evidență: nu se scad din buget.</p></section>'
  }</div><aside class="notes"><section><h2>Contor nou</h2><form data-form="moCnAdd" class="stack mofo"><label class="fl">Ce numeri<input name="n" maxlength="40" autocomplete="off" placeholder="Cafea"></label>${moAmt("", "Prețul unei bucăți (lei)")}<label class="fl">Categoria<select name="c">${moCatOpts("groc")}</select></label>${moErr()}<button type="submit" class="btn pri">Adaugă contorul</button></form></section></aside></div>`;
}
function moCnDraw() {
  const c = MD().cn.find((q) => q.id == MO.id);
  if (!c) return null;
  return `${shHead("Contor", "Prețul nou se aplică de acum înainte.")}<form data-form="moCn" class="stack"><label class="fl">Ce numeri<input name="n" maxlength="40" autocomplete="off" value="${esc(c.name)}"></label>${moAmt(c.price, "Prețul unei bucăți (lei)")}${moCatChips(c.cat)}<p class="err" role="alert">${MO.err}</p><div class="sha"><button type="submit" class="btn pri">Salvează</button>${btn("moCnDel", "Șterge contorul", "", "dng")}</div></form>`;
}
Object.assign(DO, {
  moPlus: (el) => {
    const c = MD().cn.find((q) => q.id == el.dataset.v);
    if (!c) return;
    act("+1 " + c.name, () => MD().cl.push({ id: newId(), c: c.id, d: moDay(), p: c.price }));
    // Cifra crește o clipă, ca să simți apăsarea.
    const n = el.closest("li").querySelector(".vn");
    if (n && n.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      n.animate([{ transform: "scale(1.16)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
  },
  moMinus: (el) => {
    const c = MD().cn.find((q) => q.id == el.dataset.v),
      l = c && moCount(c, mkey).sort((a, b) => b.id - a.id)[0];
    if (l) act("−1 " + c.name, () => (MD().cl = MD().cl.filter((q) => q !== l)));
  },
  moCn: (el) => {
    MO.id = +el.dataset.v;
    MO.err = "";
    sheet(moCnDraw);
  },
  moCnDel: () => {
    const m = MD(),
      c = m.cn.find((q) => q.id == MO.id);
    sheetClose();
    if (c)
      act("Contor șters: " + c.name, () => {
        m.cn = m.cn.filter((q) => q !== c);
        m.cl = m.cl.filter((q) => q.c != c.id);
      });
  },
});
DOF.moCnAdd = (f) => {
  const e = f.elements,
    n = e.n.value.trim(),
    x = mnum(e.a.value);
  if (moBad(f, !n ? "Scrie ce numeri." : x == null ? "Scrie prețul unei bucăți." : "", n ? e.a : e.n)) return;
  const o = { id: newId(), name: n, price: x, cat: e.c.value };
  e.n.value = e.a.value = "";
  act("Contor adăugat: " + n, () => MD().cn.push(o));
};
DOF.moCn = (f) => {
  const e = f.elements,
    c = MD().cn.find((q) => q.id == MO.id),
    n = e.n.value.trim(),
    x = moNum(e.a, c && c.price);
  MO.err = !n ? "Scrie ce numeri." : x == null ? "Scrie prețul unei bucăți." : "";
  if (MO.err || !c) return sheetDraw();
  sheetClose();
  act("Salvat: " + n, () => Object.assign(c, { name: n, price: x, cat: moCatOf(e, c) }));
};
// ===== Planuri: cumpărături la care te gândești, puse la încercare în bugetul lunii =====
function moPlan(z) {
  const l = MD().pl.filter((p) => p.mo == z.k),
    on = l.filter((p) => p.on).reduce((s, p) => s + p.amt, 0),
    left = Math.round((z.left - on) * 100) / 100,
    over = z.bud != null && left < 0,
    day = (x) => lei(Math.floor(x / z.days)),
    parts = [
      ["ink-2", z.spent, "Cheltuit", lei(z.spent)],
      ["ink-3", z.put, "Pus deoparte", lei(z.put)],
      ["warn", on, "Planuri bifate", lei(on)],
      ["pen", Math.max(0, left), "Rămâne", lei(Math.max(0, left))],
    ].filter((q) => q[1] > 0),
    // Ce schimbă fiecare plan: cât ar mai rămâne cu el sau fără el.
    say = (p) => {
      if (z.bud == null) return "";
      if (p.on)
        return left < 0 ? `fără el, ${left + p.amt < 0 ? "tot peste buget" : "încapi în buget"}` : "pus la socoteală";
      return left - p.amt < 0 ? "nu mai încape în buget" : `cu el rămân ${lei(left - p.amt)}`;
    };
  return `<div class="cols"><div class="mocol">${
    !l.length
      ? '<section class="card sec"><p class="lead">Te gândești la ceva mai scump? Scrie-l aici și vezi ce rămâne din buget înainte să-l cumperi.</p></section>'
      : z.bud == null
        ? moHead([["Planurile bifate costă", vzLei(on), "Pune un buget ca să vezi ce-ți rămâne."]])
        : moHead(
            [
              [
                over
                  ? on
                    ? "Cu planurile bifate depășești bugetul cu"
                    : "Ai depășit bugetul cu"
                  : on
                    ? "Cu planurile bifate rămân"
                    : "Fără niciun plan rămân",
                vzLei(Math.abs(left)),
                !on
                  ? `din ${lei(z.bud)}`
                  : !over || z.left < 0
                    ? `în loc de ${lei(Math.abs(z.left))}`
                    : `fără ele rămân ${lei(z.left)}`,
                over,
              ],
              !over &&
                z.days > 1 && [
                  "Pe zi, până la sfârșitul lunii",
                  vzLei(Math.floor(left / z.days)),
                  on ? `în loc de ${day(z.left)}` : plural(z.days, "zi", "zile"),
                ],
            ],
            `<div class="mospl">${vzSplit(parts, "Bugetul cu planurile bifate")}${vzKey(parts)}</div>`,
          )
  }${
    l.length
      ? `<section class="card sec"><h2>Planuri pentru ${moMonth(z.k)}</h2><ul>${l
          .map(
            (p) =>
              `<li class="li mopl" data-k="pl${p.id}"><label><input type="checkbox" class="tkc" data-ch="moPlOn" data-v="${p.id}"${p.on ? " checked" : ""} aria-label="Pune la socoteală: ${esc(p.name)}"></label><button type="button" class="g" data-do="moPl" data-v="${p.id}"><b>${esc(p.name)}</b><small>${[esc(mcat(p.cat).name), say(p)].filter(Boolean).join(", ")}</small></button><span class="r d">${lei(p.amt)}</span>${btn("moPlBuy", "Am cumpărat", `data-v="${p.id}"`)}</li>`,
          )
          .join("")}</ul></section>`
      : ""
  }</div><aside class="notes"><section><h2>Plan nou</h2><form data-form="moPlAdd" class="stack mofo"><label class="fl">Ce vrei să cumperi<input name="n" maxlength="60" autocomplete="off" placeholder="Căști"></label>${moAmt("", "Cât costă (lei)")}<label class="fl">Categoria<select name="c">${moCatOpts("shop")}</select></label>${moErr()}<button type="submit" class="btn pri">Adaugă planul</button></form></section></aside></div>`;
}
function moPlDraw() {
  const p = MD().pl.find((q) => q.id == MO.id);
  if (!p) return null;
  return `${shHead("Plan")}<form data-form="moPl" class="stack"><label class="fl">Ce vrei să cumperi<input name="n" maxlength="60" autocomplete="off" value="${esc(p.name)}"></label><div class="fr">${moAmt(p.amt, "Cât costă (lei)")}<label class="fl">Luna<select name="m">${moMonths()
    .map((k) => opt(k, mlabel(k), p.mo))
    .join(
      "",
    )}</select></label></div>${moCatChips(p.cat)}<p class="err" role="alert">${MO.err}</p><div class="sha"><button type="submit" class="btn pri">Salvează</button>${btn("moPlDel", "Șterge planul", "", "dng")}</div></form>`;
}
Object.assign(DO, {
  moPl: (el) => {
    MO.id = +el.dataset.v;
    MO.err = "";
    sheet(moPlDraw);
  },
  moPlDel: () => {
    const p = MD().pl.find((q) => q.id == MO.id);
    sheetClose();
    if (p) act("Plan șters: " + p.name, () => (MD().pl = MD().pl.filter((q) => q !== p)));
  },
  moPlBuy: (el) => {
    const m = MD(),
      p = m.pl.find((q) => q.id == el.dataset.v);
    if (p)
      act("Trecut la cheltuieli: " + p.name, () => {
        m.tx.push({ id: newId(), d: moDay(), amt: p.amt, cat: p.cat, note: p.name });
        m.pl = m.pl.filter((q) => q !== p);
      });
  },
});
DOC.moPlOn = (el) => act("", () => ((MD().pl.find((q) => q.id == el.dataset.v) || {}).on = el.checked ? 1 : 0));
DOF.moPlAdd = (f) => {
  const e = f.elements,
    n = e.n.value.trim(),
    x = mnum(e.a.value);
  if (moBad(f, !n ? "Scrie ce vrei să cumperi." : x == null ? "Scrie cât costă." : "", n ? e.a : e.n)) return;
  const o = { id: newId(), name: n, amt: x, cat: e.c.value, mo: mkey, on: 1 };
  e.n.value = e.a.value = "";
  act("Plan adăugat: " + n, () => MD().pl.push(o));
};
DOF.moPl = (f) => {
  const e = f.elements,
    p = MD().pl.find((q) => q.id == MO.id),
    n = e.n.value.trim(),
    x = moNum(e.a, p && p.amt);
  MO.err = !n ? "Scrie ce vrei să cumperi." : x == null ? "Scrie cât costă." : "";
  if (MO.err || !p) return sheetDraw();
  sheetClose();
  act("Salvat: " + n, () => Object.assign(p, { name: n, amt: x, cat: moCatOf(e, p), mo: e.m.value }));
};
// ===== Categorii =====
function moCats(z) {
  const m = MD(),
    row = (c) => {
      const n =
          m.tx.filter((t) => t.cat == c.id).length + [...m.rec, ...m.cn, ...m.pl].filter((r) => r.cat == c.id).length,
        now = moTot(z.it.filter((x) => x.c == c.id)),
        name = esc(c.name);
      return `<li data-k="cf${c.id}"><input type="color" aria-label="Culoarea pentru ${name}" data-ch="moCf" data-f="color" data-v="${c.id}" value="${c.color}"><label class="mofi"><span>Numele</span><input data-ch="moCf" data-f="name" data-v="${c.id}" maxlength="30" value="${name}"></label><label class="mofi"><span>Plafon pe lună</span><input data-ch="moCf" data-f="lim" data-v="${c.id}" inputmode="decimal" placeholder="fără"${mhide && c.lim ? ' value="••••" disabled' : ` value="${mval(c.lim)}"`}></label><label class="ck"><input type="checkbox" data-ch="moCf" data-f="sav" data-v="${c.id}"${c.sav ? " checked" : ""}><span>Pus deoparte</span></label><small>${now ? `${lei(now)}<span> luna asta</span>` : n ? plural(n, "folosire", "folosiri") : "nefolosită"}</small>${icBtn("moCfDel", "del", `Șterge categoria ${name}`, `data-v="${c.id}"`)}</li>`;
    };
  return `<div class="cols"><div class="card"><section class="sec"><div class="sh"><h2>${plural(m.cats.length, "categorie", "categorii")}</h2>${btn("moCfNew", ic("plus") + "Categorie nouă")}</div><p class="mocfh" aria-hidden="true"><span>Numele</span><span>Plafon pe lună</span><span>Pus deoparte</span></p><ul class="mocf">${m.cats.map(row).join("")}</ul></section></div><aside class="notes"><section><h2>Plafon</h2><p class="mut">Suma pe care nu vrei s-o treci într-o lună, la o singură categorie. În pagina Luna, bara categoriei se umple până la ea.</p></section><section><h2>Tabel</h2><p class="mut">Cheltuielile din ${mlabel(mkey)}, pentru Excel sau Google Sheets.</p><p>${btn("moCsv", "Descarcă tabelul")}</p></section></aside></div>`;
}
Object.assign(DO, {
  moCfNew: () =>
    act("Categorie adăugată", () =>
      MD().cats.push({
        id: "c" + newId(),
        name: "Categorie nouă",
        color: "#" + (((Math.random() * 0x888888) | 0) + 0x555555).toString(16),
        sav: 0,
        lim: null,
      }),
    ),
  moCfDel: (el) => {
    const c = MD().cats.find((q) => q.id == el.dataset.v);
    if (c)
      act(
        "Categorie ștearsă: " + c.name + ". Cheltuielile ei rămân.",
        () => (MD().cats = MD().cats.filter((q) => q !== c)),
      );
  },
  moCsv: () => {
    const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    saveFile(
      "bani-" + mkey + ".csv",
      "\ufeffdata,categorie,nume,suma,recurent\n" +
        mitems(mkey)
          .map((x) => [x.d || mkey, mcat(x.c).name, x.n || "", x.a, x.rec ? 1 : 0].map(q).join(","))
          .join("\n"),
      "text/csv",
    );
  },
});
DOC.moCf = (el) =>
  act("", () => {
    const c = MD().cats.find((q) => q.id == el.dataset.v),
      f = el.dataset.f;
    if (!c) return false;
    if (f == "name") c.name = el.value.trim().slice(0, 30) || c.name;
    else if (f == "color") c.color = el.value;
    else if (f == "lim") c.lim = mnum(el.value);
    else c.sav = el.checked ? 1 : 0;
  });
