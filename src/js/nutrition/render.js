// Mâncare: desenarea tabului (nutRender) și a panoului de jos (nutSheet).
const nfmt = (x) => Math.round(x).toLocaleString("ro-RO"),
  nqty = (it, q) => (it && it.per == "buc" ? q + " buc" : q + " g"),
  nper = (it) => (it.per == "buc" ? "1 bucată" : "100 g"),
  nlabel = (d) => {
    const s = new Date(d + "T12:00:00").toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long" });
    return d == mtoday() ? "Azi, " + s : d == nshift(mtoday(), -1) ? "Ieri, " + s : s;
  };
function nutRender() {
  const f = ND();
  // Utilizator nou (jurnal gol): corecturile listei de pornire se aplică direct, nu există zile de recalculat.
  if (!f.log.length && nutSeedFix(f, true)) {
    nutSeedFix(f);
    save();
  }
  const g = nutTargets(nday),
    hk = !!nutBody().hk,
    { t, by } = nutDay(nday),
    C = 2 * Math.PI * 80,
    pct = g.kcal ? Math.min(1, t.kcal / g.kcal) : 0,
    over = g.kcal && t.kcal > g.kcal + 0.5,
    rest = g.kcal - t.kcal,
    prev = f.log.filter((e) => e.d == nshift(nday, -1)).length,
    w = f.water[nday] || 0;
  const mac = (k, name) => {
    const v = t[k],
      p = g[k] ? Math.min(100, (v / g[k]) * 100) : 0;
    return (
      '<div class="nm-' +
      k +
      '"><span>' +
      name +
      "</span><b>" +
      nfmt(v) +
      " / " +
      nfmt(g[k]) +
      ' g</b><div class="nbar"><i style="width:' +
      p +
      '%"></i></div></div>'
    );
  };
  const meals = NUT_MEALS.map(([mk, mn]) => {
    const rows = by[mk],
      sum = rows.reduce((s, r) => s + r.a.kcal, 0);
    return (
      '<div class="ncard"><div class="nmh"><b>' +
      mn +
      "</b><span>" +
      (rows.length && !hk ? nfmt(sum) + " kcal" : "") +
      "</span></div>" +
      rows
        .map(
          (r) =>
            '<button class="nrow" data-act="edit" data-id="' +
            r.e.id +
            '"><span>' +
            (r.e.txt
              ? san(r.e.txt)
              : (r.it ? san(r.it.name) : "<i>Aliment șters</i>") + " <small>" + nqty(r.it, r.e.q) + "</small>") +
            "</span><span>" +
            (r.e.txt && !r.e.v
              ? '<i class="npend">' + (nutAsking.has(r.e.id) ? "se calculează…" : "de calculat") + "</i>"
              : (r.e.ai ? "≈ " : "") + (hk ? "P " + nfmt(r.a.p) + " g" : nfmt(r.a.kcal) + " kcal")) +
            "</span></button>",
        )
        .join("") +
      '<button class="nadd" data-act="add" data-meal="' +
      mk +
      '">+ Adaugă</button></div>'
    );
  }).join("");
  let glasses = "";
  for (let i = 0; i < Math.max(g.water, w); i++)
    glasses +=
      '<button class="ng' +
      (i < w ? " on" : "") +
      '" data-act="water" data-n="' +
      (i + 1) +
      '" aria-label="' +
      (i + 1) +
      ' pahare"></button>';
  const foods = f.items
    .filter((x) => !x.del)
    .sort((a, b) => (b.fav || 0) - (a.fav || 0) || a.name.localeCompare(b.name, "ro"))
    .map(
      (x) =>
        '<button class="nrow" data-act="food" data-id="' +
        x.id +
        '"><span>' +
        (x.fav ? "★ " : "") +
        san(x.name) +
        " <small>" +
        nper(x) +
        "</small></span><span>" +
        nfmt(x.kcal) +
        " kcal · P " +
        x.p +
        "</span></button>",
    )
    .join("");
  $("nt").innerHTML =
    '<div class="bar nnav"><button data-act="prev" aria-label="Ziua anterioară">←</button><b>' +
    nlabel(nday) +
    '</b><button data-act="next" aria-label="Ziua următoare">→</button>' +
    (nday != mtoday() ? '<button data-act="today">Azi</button>' : "") +
    "</div>" +
    // Fără roșu și fără judecăți când treci de țintă: același stil ca restul textului.
    '<div class="ntop' +
    (hk ? " nhk" : "") +
    '">' +
    (hk
      ? ""
      : '<svg class="nring" viewBox="0 0 200 200" role="img" aria-label="Calorii"><circle class="bg" cx="100" cy="100" r="80"/><circle class="fg" cx="100" cy="100" r="80" stroke-dasharray="' +
        pct * C +
        " " +
        C +
        '" transform="rotate(-90 100 100)"/><text x="100" y="98" class="big">' +
        nfmt(t.kcal) +
        '</text><text x="100" y="124" class="sm">din ' +
        nfmt(g.kcal) +
        " kcal</text></svg>") +
    '<div class="nmac">' +
    (hk
      ? ""
      : '<p class="nrest">' +
        (over ? "Ai trecut de țintă cu " + nfmt(-rest) + " kcal" : "Mai ai " + nfmt(rest) + " kcal") +
        "</p>") +
    (g.gym ? '<p class="nchip">Zi de sală: +' + g.gym + " g carbohidrați · bea 1–2 pahare de apă în plus</p>" : "") +
    mac("p", "Proteine") +
    mac("c", "Carbohidrați") +
    mac("f", "Grăsimi") +
    "</div></div>" +
    (!t.kcal && prev
      ? '<div class="bar"><button data-act="copy">Copiază ziua precedentă (' +
        prev +
        (prev == 1 ? " aliment" : " alimente") +
        ")</button></div>"
      : "") +
    nutSugHtml(g, t, hk) +
    meals +
    '<div class="ncard"><div class="nmh"><b>Apă</b><span>' +
    w +
    " / " +
    g.water +
    ' pahare</span></div><div class="nglass">' +
    glasses +
    '<button class="nadd" data-act="water" data-n="' +
    (w + 1) +
    '">+1</button></div></div>' +
    '<details class="ncard"><summary>Alimentele mele</summary><button class="nadd" data-act="newfood">+ Aliment nou</button>' +
    foods +
    '<p class="st">Valorile de pornire sunt aproximative; le poți corecta apăsând pe aliment.</p>' +
    (nutSeedFix(f, true)
      ? '<button class="nadd" data-act="seedfix">Actualizează valorile de pornire</button><p class="st">Corectează doar alimentele de pornire pe care nu le-ai modificat. Zilele deja notate își păstrează caloriile.</p>'
      : "") +
    "</details>" +
    nutWeekHtml(hk) +
    nutGoalHtml(f.goal);
}
// Panoul de jos: alegerea alimentului, cantitatea, sau formularul unui aliment.
function nutSheet() {
  const sh = $("nsh"),
    s = nsheet;
  sh.hidden = !s;
  if (!s) return;
  const mealSel = (v) =>
    '<select id="nqm">' +
    NUT_MEALS.map(
      (m) => '<option value="' + m[0] + '"' + (m[0] == v ? " selected" : "") + ">" + m[1] + "</option>",
    ).join("") +
    "</select>";
  let h = "";
  if (s.mode == "pick") {
    h =
      '<h3 id="nsht">' +
      "Adaugă la " +
      NUT_MEALS.find((m) => m[0] == s.meal)[1].toLowerCase() +
      '</h3><input id="nq" type="search" placeholder="Caută aliment…" autocomplete="off" />' +
      '<button class="ntxtb" data-act="txt">✎ Nu știi caloriile? Scrie ce ai mâncat</button><div id="nql"></div>' +
      '<div class="acts"><button data-act="newfood">+ Aliment nou</button><button data-act="close">Închide</button></div>';
  } else if (s.mode == "qty") {
    const it = nutFood(s.item),
      e = s.entry && ND().log.find((x) => x.id == s.entry),
      q = e ? e.q : s.q || (it.per == "buc" ? 1 : 100);
    h =
      '<h3 id="nsht">' +
      "" +
      san(it.name) +
      '</h3><div class="st">' +
      nper(it) +
      ": " +
      nfmt(it.kcal) +
      " kcal · P " +
      it.p +
      " g · C " +
      it.c +
      " g · G " +
      it.f +
      ' g</div><div class="nform"><label>Cantitate (' +
      (it.per == "buc" ? "bucăți" : "grame") +
      ') <input id="nqq" type="number" inputmode="decimal" min="0" step="any" value="' +
      q +
      '" /></label><label>Masa ' +
      mealSel(e ? e.meal : s.meal) +
      '</label></div><p id="nqp" class="nprev"></p><div class="acts"><button class="act" data-act="saveq">' +
      (e ? "Salvează" : "Adaugă") +
      "</button>" +
      (e ? '<button data-act="delq">Șterge din jurnal</button>' : '<button data-act="back">Înapoi</button>') +
      '<button data-act="close">Închide</button></div>';
  } else if (s.mode == "txt") {
    const e = s.entry && ND().log.find((x) => x.id == s.entry),
      v = (e && e.v) || {},
      n = (k, l) =>
        "<label>" +
        l +
        ' <input id="nv' +
        k +
        '" type="number" inputmode="decimal" min="0" step="any" value="' +
        (v[k] == null ? "" : v[k]) +
        '" /></label>';
    h =
      '<h3 id="nsht">' +
      "" +
      (e ? "Masă scrisă de tine" : "Scrie ce ai mâncat") +
      '</h3><div class="st">Ex.: „2 sarmale cu mămăligă și smântână”. Dacă nu completezi valorile, masa rămâne „de calculat”.</div>' +
      '<div class="nform"><label class="full">Ce ai mâncat <textarea id="ntx" rows="3" maxlength="300">' +
      san((e && e.txt) || s.txt || "") +
      '</textarea></label><label class="full">Masa ' +
      mealSel(e ? e.meal : s.meal) +
      "</label>" +
      n("kcal", "Calorii (kcal)") +
      n("p", "Proteine (g)") +
      n("c", "Carbohidrați (g)") +
      n("f", "Grăsimi (g)") +
      "</div>" +
      (e && e.note ? '<p class="st">AI: ' + san(e.note) + "</p>" : "") +
      (nutAIerr && e && !e.v ? '<p class="cf">' + san(nutAIerr, 200) + "</p>" : "") +
      (UID
        ? '<p class="st">Lasă valorile goale și AI-ul le calculează după ce salvezi.</p>'
        : '<p class="st">Calculul automat cu AI merge doar când ești conectat cu cont.</p>') +
      '<div class="acts"><button class="act" data-act="savetxt">' +
      (e ? "Salvează" : "Adaugă") +
      "</button>" +
      (e && UID ? '<button data-act="ai">Calculează din nou cu AI</button>' : "") +
      (e ? '<button data-act="delq">Șterge din jurnal</button>' : '<button data-act="back">Înapoi</button>') +
      '<button data-act="close">Închide</button></div>';
  } else if (s.mode == "food") {
    const it = (s.id && nutFood(s.id)) || { name: "", per: "100g", kcal: "", p: "", c: "", f: "" },
      n = (k, l) =>
        "<label>" +
        l +
        ' <input id="nf' +
        k +
        '" type="number" inputmode="decimal" min="0" step="any" value="' +
        it[k] +
        '" /></label>';
    h =
      '<h3 id="nsht">' +
      "" +
      (s.id ? "Editează aliment" : "Aliment nou") +
      '</h3><div class="nform"><label class="full">Nume <input id="nfn" maxlength="60" value="' +
      san(it.name) +
      '" /></label><label class="full">Valori pentru <select id="nfper"><option value="100g">100 g</option><option value="buc"' +
      (it.per == "buc" ? " selected" : "") +
      ">o bucată / porție</option></select></label>" +
      n("kcal", "Calorii (kcal)") +
      n("p", "Proteine (g)") +
      n("c", "Carbohidrați (g)") +
      n("f", "Grăsimi (g)") +
      '<label class="full"><input type="checkbox" id="nffav"' +
      (it.fav ? " checked" : "") +
      ' /> Favorit (apare primul)</label></div><p class="st">Pe etichetele din UE, carbohidrații nu includ fibrele.</p><p id="nfm" class="cf"></p><div class="acts"><button class="act" data-act="savefood">Salvează</button>' +
      (s.id ? '<button data-act="delfood">Șterge alimentul</button>' : "") +
      '<button data-act="close">Închide</button></div>';
  }
  $("nsc").innerHTML = h;
  if (s.mode == "pick") nutPickList();
  if (s.mode == "qty") nutPreview();
}
// Lista din panoul de alegere: recente și favorite, sau rezultatele căutării.
function nutPickList() {
  const q = ($("nq") ? $("nq").value : "").trim().toLowerCase(),
    all = ND().items.filter((x) => !x.del),
    row = (x) =>
      '<button class="nrow" data-act="pick" data-id="' +
      x.id +
      '"><span>' +
      (x.fav ? "★ " : "") +
      san(x.name) +
      " <small>" +
      nper(x) +
      "</small></span><span>" +
      nfmt(x.kcal) +
      " kcal</span></button>";
  let h;
  if (q) {
    const r = all.filter((x) => x.name.toLowerCase().includes(q));
    h = r.length ? r.map(row).join("") : '<p class="st">Nimic găsit. Adaugă-l ca aliment nou.</p>';
  } else {
    const rec = nutRecent(),
      fav = all.filter((x) => x.fav && !rec.includes(x)),
      rest = all.filter((x) => !rec.includes(x) && !fav.includes(x)).sort((a, b) => a.name.localeCompare(b.name, "ro"));
    h =
      (rec.length ? '<div class="nsec">Recente</div>' + rec.map(row).join("") : "") +
      (fav.length ? '<div class="nsec">Favorite</div>' + fav.map(row).join("") : "") +
      '<div class="nsec">Toate</div>' +
      rest.map(row).join("");
  }
  $("nql").innerHTML = h;
}
function nutPreview() {
  const it = nutFood(nsheet.item),
    q = nutNum($("nqq").value);
  $("nqp").textContent = q
    ? (({ kcal, p, c, f }) => nfmt(kcal) + " kcal · P " + nfmt(p) + " g · C " + nfmt(c) + " g · G " + nfmt(f) + " g")(
        nutAmt(it, q),
      )
    : "Scrie o cantitate.";
}
// Săptămâna afișată în rezumat (0 = săptămâna curentă) și vârsta sub 18 ani scrisă în formular (nu se salvează).
let nutWOff = 0,
  nutMinor = false;
const NUT_DISCLAIMER =
  "Valorile sunt estimări orientative, nu sfat medical. Dacă ai diabet, boli de rinichi, ești însărcinată, alăptezi sau iei medicamente, discută țintele cu un medic sau un dietetician.";
// Masa potrivită orei curente, pentru o sugestie aleasă.
const nutMealNow = () => {
  const h = new Date().getHours();
  return h < 11 ? "b" : h < 16 ? "l" : h < 21 ? "d" : "s";
};
// „Idei pentru restul zilei”: doar azi, după prima intrare, cât mai ai ≥150 kcal.
function nutSugHtml(g, t, hk) {
  if (nday != mtoday() || !ND().log.some((e) => e.d == nday)) return "";
  const rec = new Set(nutRecent().map((x) => x.id)),
    r = nutSuggest(ND().items, g, t, rec);
  if (!r.length) return "";
  return (
    '<div class="ncard nsug"><div class="nmh"><b>Idei pentru restul zilei</b><span>' +
    { p: "proteine", c: "carbohidrați", f: "grăsimi" }[r[0].k] +
    "</span></div>" +
    r
      .map(
        (x) =>
          '<button class="nrow" data-act="sug" data-id="' +
          x.it.id +
          '" data-n="' +
          x.q +
          '"><span>' +
          san(x.it.name) +
          " <small>" +
          nqty(x.it, x.q) +
          "</small></span><span>" +
          (hk ? "" : nfmt(x.a.kcal) + " kcal · ") +
          "P " +
          nfmt(x.a.p) +
          " g</span></button>",
      )
      .join("") +
    "</div>"
  );
}
// „Săptămâna asta”: zile notate, medii, proteine constante (7 puncte) și ≤3 observații neutre.
function nutWeekHtml(hk) {
  const mon = nshift(nutMonday(mtoday()), 7 * nutWOff),
    w = nutWeek(mon),
    b = nutBody(),
    title =
      nutWOff == 0
        ? "Săptămâna asta"
        : nutWOff == -1
          ? "Săptămâna trecută"
          : new Date(mon + "T12:00:00").toLocaleDateString("ro-RO", { day: "numeric", month: "short" }) +
            " – " +
            new Date(nshift(mon, 6) + "T12:00:00").toLocaleDateString("ro-RO", { day: "numeric", month: "short" }),
    dots = w.dots
      .map(
        (v, i) =>
          '<i class="' +
          (v == 1 ? "on" : v == 0 ? "" : "na") +
          '" title="' +
          new Date(nshift(mon, i) + "T12:00:00").toLocaleDateString("ro-RO", { weekday: "short" }) +
          '"></i>',
      )
      .join("");
  let body;
  if (w.n < 3)
    body = '<p class="st">Ai notat ' + w.n + (w.n == 1 ? " zi" : " zile") + "; rezumatul apare de la 3 zile.</p>";
  else {
    body =
      '<p class="nwl">Zile notate: <b>' +
      w.n +
      "</b></p>" +
      (hk ? "" : '<p class="nwl">Medie: <b>' + nfmt(w.kcal) + " / " + nfmt(w.tk) + " kcal</b></p>") +
      '<p class="nwl">Proteine: <b>' +
      nfmt(w.p) +
      " / " +
      nfmt(w.tp) +
      ' g</b></p><p class="nwl">Proteine constante <span class="ndots" aria-label="' +
      w.pOk +
      " din " +
      w.n +
      ' zile la țintă">' +
      dots +
      "</span></p>" +
      // Mesajul blând înlocuiește observațiile; fără cifre și se poate închide.
      (w.check && b.ckw != mon
        ? '<div class="ncheck"><p>Pare că ai mâncat puțin în câteva zile. Dacă mâncatul a devenit stresant, merită să vorbești cu cineva: un medic de familie sau un psiholog.</p><button data-act="ckno" data-d="' +
          mon +
          '">Închide</button></div>'
        : w.ins.length
          ? '<ul class="nins">' + w.ins.map((x) => "<li>" + x + "</li>").join("") + "</ul>"
          : "");
  }
  return (
    '<div class="ncard nweek"><div class="nmh nwh"><button data-act="wprev" aria-label="Săptămâna anterioară">←</button><b>' +
    title +
    '</b><button data-act="wnext" aria-label="Săptămâna următoare"' +
    (nutWOff >= 0 ? " disabled" : "") +
    ">→</button></div>" +
    body +
    '<p class="st">' +
    NUT_DISCLAIMER +
    "</p></div>"
  );
}
// „Obiective zilnice”: valori manuale (implicit) sau calculate din profil; opțiunile sală / ascunde caloriile.
function nutGoalHtml(g) {
  const b = nutBody(),
    auto = b.mode == "auto",
    sel = (id, list, v) =>
      '<select id="' +
      id +
      '"><option value="">—</option>' +
      list
        .map(
          (x) =>
            '<option value="' + x[0] + '"' + (String(x[0]) == String(v) ? " selected" : "") + ">" + x[1] + "</option>",
        )
        .join("") +
      "</select>",
    inp = (id, l, v, u, mn, mx) =>
      "<label>" +
      l +
      ' <input id="' +
      id +
      '" type="number" inputmode="decimal" min="' +
      mn +
      '" max="' +
      mx +
      '" value="' +
      (v == null ? "" : v) +
      '" /> ' +
      u +
      "</label>",
    gin = (k, name, unit) =>
      "<label>" +
      name +
      ' <input type="number" inputmode="decimal" min="0" data-goal="' +
      k +
      '" value="' +
      g[k] +
      '" /> ' +
      unit +
      "</label>";
  let prof = "";
  if (auto) {
    const pkg = b.pkg || (b.goal == "cut" ? 2 : 1.8),
      r = nutMinor ? null : nutCalc(Object.assign({}, b, { pkg }));
    prof =
      '<div class="nform nprof">' +
      '<label class="full">Obiectiv ' +
      sel("nbgoal", NUT_GOALS, b.goal) +
      "</label>" +
      inp("nbw", "Greutate", b.w, "kg", 35, 250) +
      inp("nbh", "Înălțime", b.h, "cm", 130, 220) +
      inp("nba", "Vârstă", b.a, "ani", 18, 90) +
      "<label>Sex " +
      sel("nbsex", NUT_SEX, b.sex) +
      "</label>" +
      '<label class="full">Activitate ' +
      sel("nbact", NUT_ACT, b.act) +
      "</label>" +
      '<label class="full">Proteine: <b>' +
      pkg.toFixed(1).replace(".", ",") +
      ' g/kg</b> <input id="nbpkg" type="range" min="1.6" max="2.2" step="0.1" value="' +
      pkg +
      '" /></label></div>' +
      (nutMinor
        ? '<p class="st">Pentru vârste sub 18 ani, discută ținte cu un medic.</p>'
        : r
          ? '<p class="nprev">' +
            nfmt(r.kcal) +
            " kcal · P " +
            r.p +
            " g · C " +
            r.c +
            " g · G " +
            r.f +
            " g</p>" +
            (r.note ? '<p class="st">' + r.note + "</p>" : "") +
            '<p class="st">Estimare de pornire; ajustează după cum te simți în 2–3 săptămâni.</p><div class="acts"><button class="act" data-act="applyt">Aplică țintele</button></div>'
          : '<p class="st">Completează toate câmpurile ca să vezi o estimare.</p>');
  }
  return (
    '<details class="ncard ngoal"><summary>Obiective zilnice (ținte estimate)</summary>' +
    '<p class="st">Țintele sunt estimate: un punct de pornire, nu sfat medical.</p>' +
    '<div class="nmode"><label><input type="radio" name="nbmode" value="manual"' +
    (auto ? "" : " checked") +
    ' /> Folosesc valori manuale</label><label><input type="radio" name="nbmode" value="auto"' +
    (auto ? " checked" : "") +
    " /> Calculează pentru mine</label></div>" +
    (auto ? "" : '<p class="st">Valori de pornire. Poți calcula ținte personalizate (opțional).</p>') +
    prof +
    gin("kcal", "Calorii", "kcal") +
    gin("p", "Proteine", "g") +
    gin("c", "Carbohidrați", "g") +
    gin("f", "Grăsimi", "g") +
    gin("water", "Apă", "pahare") +
    (g.kcal > 0 && g.kcal < 1200
      ? '<p class="st">Ținta e destul de joasă. Dacă vrei să slăbești, un ritm lent e mai sigur; un medic sau dietetician te poate ajuta.</p>'
      : "") +
    '<label class="full nopt"><input type="checkbox" id="nbgym"' +
    (b.gymCarbs ? " checked" : "") +
    ' /> Mai mulți carbohidrați în zilele de sală</label><label class="full nopt"><input type="checkbox" id="nbhk"' +
    (b.hk ? " checked" : "") +
    ' /> Ascunde caloriile (arată doar mesele și proteinele)</label><p class="st">' +
    NUT_DISCLAIMER +
    "</p></details>"
  );
}
