// Mâncare: panourile. NS = ce e deschis: { m: "pick" | "qty" | "txt" | "food" | "foods" | "goals", meal, item,
// entry: intrarea din jurnal, q: cantitatea, txt, find: căutarea, id: alimentul de editat, back: panoul de dinainte, err }.
let NS = {};
function nutOpen(s) {
  NS = s;
  sheet(() =>
    ({ pick: nutPick, qty: nutQty, txt: nutTxt, food: nutFoodForm, foods: nutFoods, goals: nutGoals })[NS.m](),
  );
}
const NUT_NOTE =
  "Valorile sunt estimări, nu sfat medical. Dacă ai diabet, o boală de rinichi, ești însărcinată, alăptezi sau iei medicamente, vorbește cu un medic sau un dietetician despre ținte.";
const nutHk = () => !!nutBody().hk,
  nutMealSel = (v) =>
    `<label class="fl">Masa<select name="meal">${NUT_MEALS.map((m) => opt(m[0], m[1], v)).join("")}</select></label>`,
  nutEntry = () => NS.entry && ND().log.find((x) => x.id == NS.entry),
  nutVal = (k, label, v) =>
    `<label class="fl">${label}<input type="number" inputmode="decimal" min="0" step="any" name="${k}" value="${v == null ? "" : v}"></label>`,
  // Câmpurile cu valori. „Fără calorii” le ascunde pe acelea și aici; vezi nutRead.
  nutVals4 = (v) => {
    const f = [
      ["kcal", "Calorii (kcal)"],
      ["p", "Proteine (g)"],
      ["c", "Carbohidrați (g)"],
      ["f", "Grăsimi (g)"],
    ].slice(nutHk() ? 1 : 0);
    return `<div class="fr${f.length > 3 ? " nu22" : ""}">${f.map(([k, l]) => nutVal(k, l, v[k])).join("")}</div>`;
  };
// Valorile scrise într-un formular. Fără câmpul de calorii, ele se calculează din macronutrienți (4, 4 și 9 kcal pe gram);
// dacă n-ai schimbat macronutrienții, rămân caloriile știute.
function nutRead(el, old) {
  const v = {};
  ["p", "c", "f"].forEach((k) => (v[k] = nutNum(el[k].value, 10000) || 0));
  if (el.kcal) v.kcal = nutNum(el.kcal.value, 10000) || 0;
  else if (old && ["p", "c", "f"].every((k) => v[k] == (old[k] || 0))) v.kcal = old.kcal;
  else v.kcal = Math.round(4 * v.p + 4 * v.c + 9 * v.f);
  return v;
}
// Un aliment într-o listă de ales: numele, la ce se raportează și cifra lui.
function nutItem(x, act) {
  const hk = nutHk();
  return `<li data-k="np${x.id}"><button type="button" class="li" data-do="${act}" data-v="${x.id}"><span class="g">${san(x.name)}${x.fav ? ' <span class="nufv">favorit</span>' : ""}<small>la ${nper(x)}${hk ? "" : `, ${nfmt(x.p)} g de proteine`}</small></span><span class="r d">${nutTag(x, hk)}</span></button></li>`;
}
const nutFind = (label, at = "") =>
    `<label class="sr" for="nuq">${label}</label><input id="nuq" type="search" class="wide" data-in="nuFind" ${at} autocomplete="off" placeholder="Caută: ouă, orez, iaurt" value="${esc(NS.find || "")}">`,
  nutGroups = (l, act) =>
    l
      .filter((g) => g[1].length)
      .map(([n, a]) => `<h3 class="lgr">${n}</h3><ul>${a.map((x) => nutItem(x, act)).join("")}</ul>`)
      .join(""),
  nutHits = (q) =>
    ND()
      .items.filter((x) => !x.del && (!q || fcAscii(x.name).includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name, "ro"));
// Alegerea alimentului: recente și favorite, sau rezultatele căutării.
function nutPick() {
  const q = fcAscii(NS.find || "").trim(),
    all = nutHits(q),
    rec = q ? [] : nutRecent(),
    fav = q ? [] : all.filter((x) => x.fav && !rec.includes(x)),
    rest = all.filter((x) => !rec.includes(x) && !fav.includes(x));
  return `${shHead("Adaugă la " + NUT_MEALS.find((m) => m[0] == NS.meal)[1].toLowerCase())}${nutFind("Caută un aliment", "data-first")}<p class="rowb nupk">${btn("nuWrite", "Scrie în cuvinte ce ai mâncat")}${btn("nuFood", "Aliment nou", 'data-v="0"')}</p>${nutGroups(
    [
      ["Recente", rec],
      ["Favorite", fav],
      [q ? "Găsite" : "Toate", rest],
    ],
    "nuPick",
  )}${q && !rest.length ? `<p class="empty">Niciun aliment cu numele acesta. Adaugă-l ca aliment nou sau scrie masa în cuvinte.</p>` : ""}`;
}
// Cantitatea propusă: cea scrisă acum, cea din jurnal, cea de data trecută, altfel o bucată sau 100 g.
function nutQ0(it, e) {
  if (NS.q != null) return NS.q;
  if (e) return e.q;
  const l = ND().log;
  for (let i = l.length - 1; i >= 0; i--) if (l[i].item == it.id) return l[i].q;
  return it.per == "buc" ? 1 : 100;
}
function nutQty() {
  const it = nutFood(NS.item),
    e = nutEntry(),
    hk = nutHk();
  if (!it) return null;
  const q = nutQ0(it, e),
    a = q ? nutAmt(it, q) : null,
    v = a || { kcal: 0, p: 0, c: 0, f: 0 },
    figs = [
      ["Calorii", v.kcal, "kcal"],
      ["Proteine", v.p, "g"],
      ["Carbohidrați", v.c, "g"],
      ["Grăsimi", v.f, "g"],
    ].filter((x, i) => (hk ? i == 1 : true));
  return `${shHead(
    san(it.name),
    `La ${nper(it)}: ${hk ? `${nr(it.p)} g de proteine` : `${nfmt(it.kcal)} kcal, ${nr(it.p)} g proteine, ${nr(it.c)} g carbohidrați, ${nr(it.f)} g grăsimi`}.`,
  )}<form data-form="nuQty" class="stack"><div class="fr"><label class="fl">${it.per == "buc" ? "Bucăți" : "Grame"}<input name="q" type="number" inputmode="decimal" min="0" step="any" data-in="nuQ" data-first value="${q || ""}"></label>${nutMealSel(e ? e.meal : NS.meal)}</div><div class="chips" role="group" aria-label="Cantități obișnuite">${(it.per ==
  "buc"
    ? [1, 2, 3, 4]
    : [50, 100, 150, 200, 250]
  )
    .map(
      (x) =>
        `<button type="button" class="chip" data-do="nuQs" data-v="${x}" aria-pressed="${x == q}">${nqty(it, x)}</button>`,
    )
    .join(
      "",
    )}</div><dl class="figs" aria-hidden="true">${figs.map(([l, x, u]) => `<div><dt>${l}</dt><dd>${vzNum(nfmt(x), u)}</dd></div>`).join("")}</dl><p class="sr" aria-live="polite">${a ? `${hk ? "" : nfmt(a.kcal) + " kcal, "}${nfmt(a.p)} g proteine` : "Scrie o cantitate."}</p><div class="sha"><button type="submit" class="btn pri"${a ? "" : " disabled"}>${e ? "Salvează" : "Adaugă"}</button>${e ? btn("nuDel", "Șterge din ziua asta", "", "dng") : btn("nuBack", "Alege altceva")}</div></form>`;
}
// O masă scrisă în cuvinte: valorile le pui tu sau le calculează AI-ul (doar cu cont și internet).
function nutTxt() {
  const e = nutEntry(),
    v = (e && e.v) || {},
    off = navigator.onLine === false,
    say = !UID
      ? "Calculul cu AI merge doar cu cont. Fără el, scrie valorile de mână sau lasă-le goale."
      : off
        ? "Nu ai internet acum. Lasă valorile goale și se calculează singure când ai din nou."
        : "Lasă valorile goale și le calculează AI-ul după ce salvezi.";
  return `${shHead(e ? "Masă scrisă de tine" : "Scrie ce ai mâncat", "De exemplu: 2 sarmale cu mămăligă și smântână.")}<form data-form="nuTxt" class="stack"><label class="fl">Ce ai mâncat<textarea name="t" rows="3" maxlength="300" data-first>${san((e && e.txt) || NS.txt || "", 300)}</textarea></label>${nutMealSel(e ? e.meal : NS.meal)}${nutVals4(v)}${e && e.note && !(nutHk() && /kcal|calor/i.test(e.note)) ? `<p class="st">Cum a calculat AI-ul: ${san(e.note, 200)}</p>` : ""}${nutAIerr && e && !e.v && nutAIfail.has(e.id) ? `<p class="note">${san(nutAIerr, 200)}</p>` : ""}<p class="st">${say}</p><div class="sha"><button type="submit" class="btn pri">${e ? "Salvează" : "Adaugă"}</button>${e && UID && !off ? '<button type="submit" class="btn" data-ai="1">Calculează din nou cu AI</button>' : ""}${e ? btn("nuDel", "Șterge din ziua asta", "", "dng") : btn("nuBack", "Alege din listă")}</div></form>`;
}
// ===== Alimentele tale =====
function nutFoods() {
  const f = ND(),
    q = fcAscii(NS.find || "").trim(),
    all = nutHits(q),
    fav = all.filter((x) => x.fav);
  return `${shHead("Alimentele tale", "Valorile de pornire sunt aproximative. Apasă pe un aliment ca să le corectezi.")}${nutFind("Caută un aliment")}<p class="rowb nupk">${btn("nuFood", ic("plus") + "Aliment nou", 'data-v="0"')}${nutSeedFix(f, true) ? btn("nuSeed", "Actualizează valorile de pornire") : ""}</p>${nutSeedFix(f, true) ? `<p class="st">Se schimbă doar alimentele pe care nu le-ai modificat; zilele notate rămân la fel.</p>` : ""}${nutGroups(
    [
      ["Favorite", fav],
      [q ? "Găsite" : fav.length ? "Restul" : "Toate", all.filter((x) => !x.fav)],
    ],
    "nuFood",
  )}${all.length ? "" : `<p class="empty">Niciun aliment cu numele acesta.</p>`}`;
}
function nutFoodForm() {
  const it = (NS.id && nutFood(NS.id)) || { name: NS.find || "", per: "100g" };
  return `${shHead(NS.id ? "Aliment" : "Aliment nou")}<form data-form="nuFood" class="stack"><label class="fl">Numele<input name="n" maxlength="60" autocomplete="off" data-first value="${san(it.name)}"></label><label class="fl">Valorile sunt pentru<select name="per">${opt("100g", "100 g", it.per)}${opt("buc", "o bucată sau o porție", it.per)}</select></label>${nutVals4(it)}<label class="ck"><input type="checkbox" name="fav"${it.fav ? " checked" : ""}>Favorit, apare printre primele</label><p class="err" role="alert">${NS.err || ""}</p><div class="sha"><button type="submit" class="btn pri">${NS.id ? "Salvează" : "Adaugă alimentul"}</button>${NS.id ? btn("nuFoodDel", "Șterge alimentul", "", "dng") : ""}</div></form>`;
}
// ===== Obiectivele: scrise de mână sau calculate din profil =====
function nutGoals() {
  const g = ND().goal,
    b = nutBody(),
    hk = nutHk(),
    auto = b.mode == "auto",
    n = (k, label, v, a, z, step = "any") =>
      `<label class="fl">${label}<input type="number" inputmode="decimal" min="${a}" max="${z}" step="${step}" data-ch="nuBody" data-f="${k}" value="${v == null ? "" : v}"></label>`,
    pick = (k, label, list, v) =>
      `<label class="fl">${label}<select data-ch="nuBody" data-f="${k}">${opt("", "alege", v == null ? "" : v)}${list.map((q) => opt(q[0], q[1], v)).join("")}</select></label>`;
  let prof = "";
  if (auto) {
    const pkg = b.pkg || (b.goal == "cut" ? 2 : 1.8),
      r = NU.minor ? null : nutCalc(Object.assign({}, b, { pkg }));
    prof = `<div class="stack">${pick("goal", "Obiectivul", NUT_GOALS, b.goal)}<div class="fr">${n("w", "Greutatea (kg)", b.w, 35, 250)}${n("h", "Înălțimea (cm)", b.h, 130, 220)}</div><div class="fr">${n("a", "Vârsta", b.a, 18, 90)}${pick("sex", "Sexul", NUT_SEX, b.sex)}</div>${pick("act", "Câtă mișcare faci", NUT_ACT, b.act)}<label class="fl">Proteine: ${nr(pkg)} g pe kilogram<input type="range" min="1.6" max="2.2" step="0.1" data-ch="nuBody" data-f="pkg" value="${pkg}"></label>${
      NU.minor
        ? `<p>Sub 18 ani, vorbește despre ținte cu un medic.</p>`
        : r
          ? `<div class="note"><p>${hk ? `<b>${r.p} g proteine</b>.` : `<b>${nfmt(r.kcal)} kcal</b>, ${r.p} g proteine, ${r.c} g carbohidrați, ${r.f} g grăsimi.${r.note ? " " + r.note : ""}`} E un punct de pornire: ajustează după două-trei săptămâni.</p>${btn("nuApply", "Folosește țintele astea", "", "pri")}</div>`
          : `<p class="mut">Completează toate câmpurile ca să vezi o estimare.</p>`
    }</div>`;
  }
  return `${shHead("Obiectivele zilnice", "Ținta față de care se compară ziua.")}<div class="stack">${seg(
    "nuMode",
    [
      ["manual", "Le scriu eu"],
      ["auto", "Calculează-le"],
    ],
    auto ? "auto" : "manual",
    "Cum pui obiectivele",
    "full",
  )}${prof}<div class="fr">${[
    ["kcal", "Calorii (kcal)"],
    ["p", "Proteine (g)"],
    ["c", "Carbohidrați (g)"],
    ["f", "Grăsimi (g)"],
    ["water", "Apă (pahare)"],
  ]
    .filter(([k]) => !hk || k == "p" || k == "water")
    .map(
      ([k, l]) =>
        `<label class="fl">${l}<input type="number" inputmode="decimal" min="0" data-ch="nuGoal" data-f="${k}" value="${g[k]}"></label>`,
    )
    .join(
      "",
    )}</div>${!hk && g.kcal > 0 && g.kcal < 1200 ? `<p>Ținta e destul de joasă. Dacă vrei să slăbești, un ritm lent e mai sigur; te poate ajuta un medic sau un dietetician.</p>` : ""}<div><label class="ck"><input type="checkbox" data-ch="nuBody" data-f="gymCarbs"${b.gymCarbs ? " checked" : ""}>Mai mulți carbohidrați în zilele de sală</label><label class="ck"><input type="checkbox" data-ch="nuBody" data-f="hk"${hk ? " checked" : ""}>Fără calorii: arată doar mesele și proteinele</label></div><p class="st">${NUT_NOTE}</p></div>`;
}
// ===== Acțiuni =====
// Schimbă profilul opțional (S.cfg.body); trece mereu prin nutCleanBody, ca să rămână valid la sincronizare.
const nutSetBody = (patch) => {
  CD().body = nutCleanBody(Object.assign({}, nutBody(), patch));
};
Object.assign(DO, {
  nuAdd: (el) => nutOpen({ m: "pick", meal: el.dataset.v }),
  nuBack: () => nutOpen({ m: "pick", meal: NS.meal }),
  nuPick: (el) => nutOpen({ m: "qty", item: +el.dataset.v, meal: NS.meal }),
  nuSug: (el) => nutOpen({ m: "qty", item: +el.dataset.v, meal: nutMealNow(), q: +el.dataset.n }),
  nuWrite: () => nutOpen({ m: "txt", meal: NS.meal, txt: NS.find || "" }),
  nuFoods: () => nutOpen({ m: "foods" }),
  nuGoals: () => nutOpen({ m: "goals" }),
  nuQs: (el) => {
    NS.q = +el.dataset.v;
    sheetDraw();
  },
  nuFood: (el) => {
    const on = $("sheet").open ? NS : {};
    nutOpen({ m: "food", id: +el.dataset.v || 0, meal: on.meal || "", find: on.find || "", back: on.m });
  },
  nuEdit: (el) => {
    const e = ND().log.find((x) => x.id == el.dataset.v);
    if (e) nutOpen({ m: e.txt ? "txt" : "qty", item: e.item, meal: e.meal, entry: e.id });
  },
  nuDel: () => {
    const id = NS.entry;
    sheetClose();
    act("Șters din ziua asta", () => (ND().log = ND().log.filter((x) => x.id != id)));
  },
  nuFoodDel: () => {
    const { id, back, find } = NS;
    // Panoul se închide doar dacă nu urmează altul în locul lui.
    if (back == "foods") nutOpen({ m: "foods", find });
    else sheetClose();
    act("Aliment șters", () => {
      const f = ND();
      // Dacă alimentul apare în jurnal îl ascundem doar, ca zilele trecute să-și păstreze caloriile.
      if (f.log.some((e) => e.item == id)) nutFood(id).del = 1;
      else f.items = f.items.filter((x) => x.id != id);
    });
  },
  nuSeed: () => act("Valorile de pornire sunt la zi", () => void nutSeedFix(ND())),
  nuMode: (el) => act("", () => nutSetBody({ mode: el.dataset.v })),
  nuApply: () => {
    const p = nutBody(),
      r = nutCalc(Object.assign({}, p, { pkg: p.pkg || (p.goal == "cut" ? 2 : 1.8) }));
    if (r) act("Țintele zilnice sunt schimbate", () => ["kcal", "p", "c", "f"].forEach((k) => (ND().goal[k] = r[k])));
  },
});
DOI.nuFind = (el) => {
  NS.find = el.value;
  sheetDraw();
};
DOI.nuQ = (el) => {
  NS.q = nutNum(el.value, 10000) || 0;
  // Redesenăm fără să atingem câmpul în care scrii (valoarea lui o păstrăm noi).
  const v = el.value;
  sheetDraw();
  el.value = v;
};
DOC.nuBody = (el) => {
  const k = el.dataset.f;
  // Sub 18 ani nu calculăm și nu salvăm vârsta; arătăm doar mesajul.
  if (k == "a") NU.minor = el.value !== "" && +el.value < 18;
  act("", () =>
    nutSetBody({ [k]: el.type == "checkbox" ? (el.checked ? 1 : 0) : el.value === "" ? undefined : el.value }),
  );
};
DOC.nuGoal = (el) => {
  const k = el.dataset.f,
    v = nutNum(el.value, 20000);
  act("", () => {
    if (v == null) return;
    ND().goal[k] = k == "water" ? Math.max(1, Math.min(30, Math.round(v))) : v;
    // Ai schimbat o țintă de mână: nu mai e cea calculată.
    if (nutBody().mode == "auto" && k != "water") nutSetBody({ mode: "manual" });
  });
};
DOF.nuQty = (f) => {
  const q = nutNum(f.elements.q.value, 10000),
    meal = f.elements.meal.value,
    e = nutEntry(),
    item = NS.item;
  if (!q) return f.elements.q.focus();
  sheetClose();
  act(e ? "" : "Adăugat: " + ttUnesc(nutFood(item).name), () => {
    if (e) Object.assign(e, { q, meal });
    else ND().log.push({ id: nid(), d: nday, meal, item, q });
  });
};
DOF.nuTxt = (f, ev) => {
  const el = f.elements,
    txt = el.t.value.trim().slice(0, 300),
    meal = el.meal.value,
    again = !!(ev.submitter && ev.submitter.dataset.ai);
  if (!txt) return el.t.focus();
  let e = nutEntry();
  const id = e ? e.id : nid(),
    v = nutVals(nutRead(el, e && e.v));
  sheetClose();
  act(e ? "" : "Masă adăugată", () => {
    if (!e) ND().log.push((e = { id, d: nday }));
    const changed = e.txt != txt;
    Object.assign(e, { meal, txt });
    if (again || (e.ai && changed && eq(v, e.v))) {
      // Recalculare: valorile vechi ale AI-ului nu mai corespund textului.
      delete e.v;
      delete e.ai;
      delete e.note;
    } else if (!eq(v || null, e.v || null)) {
      // Valori scrise de mână: nu mai sunt ale AI-ului.
      delete e.ai;
      delete e.note;
      if (v) e.v = v;
      else delete e.v;
    }
  });
  if (!e.v) {
    nutAIfail.delete(id);
    // Fără internet nu încercăm degeaba: masa rămâne în așteptare până revine (vezi mai jos).
    if (navigator.onLine !== false) nutAI(id);
  }
};
DOF.nuFood = (f) => {
  const el = f.elements,
    name = el.n.value.trim().slice(0, 60),
    old = NS.id && nutFood(NS.id),
    id = old ? old.id : nid(),
    { meal, back, find } = NS;
  NS.err = name ? "" : "Scrie numele alimentului.";
  if (!name) return sheetDraw();
  act(old ? "" : "Aliment adăugat: " + name, () => {
    const it = old || { id };
    Object.assign(it, nutRead(el, old), { name, per: el.per.value == "buc" ? "buc" : "100g" });
    if (el.fav.checked) it.fav = 1;
    else delete it.fav;
    if (!old) ND().items.push(it);
  });
  // Un aliment nou făcut din „Adaugă la …” trece direct la cantitate; din lista de alimente, înapoi la ea.
  if (!old && meal) nutOpen({ m: "qty", item: id, meal });
  else if (back == "foods") nutOpen({ m: "foods", find: old ? find : "" });
  else sheetClose();
};
// Mesele scrise fără internet se calculează când revine.
window.addEventListener("online", () => S.food && nutAIpending());
