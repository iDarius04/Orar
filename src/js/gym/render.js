// Sală: desenarea tabului (#gy) și a panoului de jos (#gysh, desenat tot aici).
// Starea de interfață (nu se salvează): panoul deschis, valorile încă nelogate din rânduri, cronometrul de pauză.
const gyUI = { sh: null, draft: {}, extra: {}, rest: null, range: 8 };
const GY_DOW = ["Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă", "Duminică"];
const gyDate = (d, o = { weekday: "short", day: "numeric", month: "short" }) =>
    new Date(d + "T12:00:00").toLocaleDateString("ro-RO", o),
  gyWhen = (d) => {
    const t = mtoday();
    if (d == t) return "azi";
    if (d == nshift(t, -1)) return "ieri";
    return d > nshift(t, -7) ? gyDate(d, { weekday: "long" }) : gyDate(d, { day: "numeric", month: "short" });
  },
  gyMin = (h) => Math.round(h * 60),
  gyDur = (m) => (m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min" : m + " min"),
  gyClk = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"),
  // Un set: „8 × 60 kg”; la greutatea corpului „8 × corp (+5 kg)”; la planșă „45 s”.
  gySet = (t, x) =>
    x && x.sec
      ? t[0] + " s" + (t[1] ? " +" + gyKg(t[1]) + " kg" : "")
      : t[0] + " × " + (x && x.bw ? (t[1] ? "corp +" + gyKg(t[1]) + " kg" : "corp") : gyKg(t[1]) + " kg"),
  gyBtn = (act, label, extra = "", cls = "") =>
    '<button type="button" data-act="' +
    act +
    '"' +
    (cls ? ' class="' + cls + '"' : "") +
    extra +
    ">" +
    label +
    "</button>",
  gyLastUsed = (pl) => {
    const s = gySesSorted().filter((x) => x.pl == pl);
    return s.length ? s[s.length - 1].d : null;
  };
function gyRender() {
  const root = $("gy");
  if (!root) return;
  const live = gyLive();
  root.innerHTML =
    '<div class="gy-wrap">' + (live ? gyLiveHTML(live) : gyHomeHTML()) + "</div>" + gyRestHTML() + gySheetHTML();
  gyTick();
}
// ---- pagina principală ----
function gyHomeHTML() {
  const g = GD(),
    today = mtoday(),
    plan = gyPlanned(today),
    p0 = plan[0] && g.sch.find((x) => x.id == plan[0].id),
    recent = gySesSorted().slice(-5).reverse();
  let h =
    '<div class="gy-card gy-today"><div class="st">' +
    gyDate(today, { weekday: "long", day: "numeric", month: "long" }) +
    "</div><b>" +
    (plan.length
      ? "Azi: " + esc(plan[0].name.replace(/^Sală · /, "")) + " · " + hm(plan[0].s)
      : "Nimic planificat azi") +
    "</b>" +
    '<div class="gy-acts">' +
    gyBtn("start", "Începe antrenamentul", p0 && p0.pl ? ' data-id="' + p0.pl + '"' : "", "gy-pri") +
    gyBtn("free", "Antrenament liber") +
    "</div></div>";
  // Recente
  h += '<h2 class="gy-sec">Recente</h2>';
  h += recent.length
    ? '<div class="gy-card">' + recent.map(gyHistRow).join("") + "</div>"
    : '<div class="gy-card gy-empty"><p class="st">Niciun antrenament încă. Alege un program mai jos sau începe unul liber.</p></div>';
  // Programe
  h += '<h2 class="gy-sec">Programe</h2>';
  const own = g.pl;
  if (own.length)
    h +=
      '<div class="gy-card"><b>Programele mele</b>' +
      own.map((p) => gyDayRow({ id: p.id, n: p.name, it: p.it }, 1)).join("") +
      "</div>";
  h += GY_TPL.map(
    (p) =>
      '<details class="gy-card gy-tpl"><summary><b>' +
      p.n +
      '</b> <span class="st">' +
      p.lvl +
      "</span></summary>" +
      p.days.map((d) => gyDayRow(d, 0)).join("") +
      "</details>",
  ).join("");
  h += '<button type="button" class="gy-dash" data-act="newtpl">+ Program nou</button>';
  // Planificare în orar
  h += '<h2 class="gy-sec">În orar</h2><div class="gy-card">';
  h += g.sch.length
    ? g.sch
        .slice()
        .sort((a, b) => a.dow - b.dow || a.s - b.s)
        .map((x) => {
          const d = x.pl ? gyDay(x.pl) : null;
          return (
            '<div class="gy-row"><span><b>' +
            GY_DOW[x.dow] +
            " " +
            hm(x.s) +
            "</b> · " +
            x.dur +
            " min" +
            (d ? " · " + esc(d.n) : "") +
            "</span>" +
            gyBtn("unsch", "✕", ' data-id="' + x.id + '" aria-label="Scoate din orar"', "gy-x") +
            "</div>"
          );
        })
        .join("")
    : '<p class="st">Planifică sala pe zile și ore; apare în orar ca „Sală · …”.</p>';
  const days = [...GY_TPL.flatMap((p) => p.days), ...g.pl.map((p) => ({ id: p.id, n: p.name }))];
  h +=
    '<div class="gy-form"><label>Ziua<select id="gyw">' +
    GY_DOW.map((d, i) => '<option value="' + i + '">' + d + "</option>").join("") +
    '</select></label><label>Ora<input id="gyt" type="time" value="18:00" /></label><label>Durata (min)<input id="gydur" type="number" inputmode="numeric" min="15" max="240" step="5" value="75" /></label><label>Antrenament<select id="gyp"><option value="0">liber</option>' +
    days.map((d) => '<option value="' + d.id + '">' + esc(d.n) + "</option>").join("") +
    "</select></label>" +
    gyBtn("sch", "Adaugă în orar", "", "gy-pri") +
    '<p class="st" id="gyschm" role="status"></p></div></div>';
  // Progres
  h += '<h2 class="gy-sec">Progres</h2>' + gyVolHTML(today) + gyProgList();
  // Siguranță și setări
  h +=
    '<details class="gy-card"><summary><b>Siguranță</b></summary><ul class="gy-safe">' +
    GY_SAFE.map((s) => "<li>" + s + "</li>").join("") +
    "</ul></details>" +
    '<div class="gy-card"><label class="gy-tgl"><input type="checkbox" id="gytm"' +
    (g.set.tm ? " checked" : "") +
    " /> Cronometru de pauză după fiecare set</label></div>";
  return h;
}
function gyDayRow(d, own) {
  const last = gyLastUsed(d.id);
  return (
    '<div class="gy-row gy-day"><button type="button" class="gy-open" data-act="day" data-id="' +
    d.id +
    '"><b>' +
    esc(d.n) +
    '</b><span class="st">' +
    d.it.length +
    " exerciții" +
    (last ? " · ultima dată: " + gyWhen(last) : "") +
    "</span></button>" +
    gyBtn("start", "Începe", ' data-id="' + d.id + '"', "gy-pri gy-sm") +
    "</div>"
  );
}
function gyHistRow(s) {
  const day = s.pl ? gyDay(s.pl) : null,
    n = s.ex.reduce((a, r) => a + gyWork(r.st).length, 0),
    pr = gyPRs(s).length;
  return (
    '<button type="button" class="gy-row gy-open" data-act="ses" data-id="' +
    s.id +
    '"><span><b>' +
    (day ? esc(day.n) : "Antrenament liber") +
    '</b><span class="st">' +
    gyWhen(s.d) +
    " · " +
    n +
    " seturi" +
    (s.e != null && s.s != null ? " · " + gyDur(gyMin(s.e - s.s)) : "") +
    "</span></span>" +
    (pr ? '<i class="gy-pr">PR</i>' : "") +
    "</button>"
  );
}
// Volumul săptămânii: seturi de lucru pe grupă, cu banda neutră 10–20 (informativ, nu țintă).
function gyVolHTML(d) {
  const v = gyWeekVol(d),
    ks = Object.keys(GY_GR).filter((k) => v[k]);
  if (!ks.length) return "";
  const W = 25;
  return (
    '<div class="gy-card"><b>Volum săptămâna asta</b><span class="st"> · seturi de lucru pe grupă; banda = 10–20 seturi (informativ)</span>' +
    ks
      .map(
        (k) =>
          '<div class="gy-vol"><span>' +
          GY_GR[k][0] +
          '</span><div class="gy-vbar" style="--b0:' +
          (10 / W) * 100 +
          "%;--b1:" +
          (20 / W) * 100 +
          '%"><i style="width:' +
          Math.min(100, (v[k] / W) * 100) +
          '%"></i></div><b>' +
          v[k] +
          "</b></div>",
      )
      .join("") +
    "</div>"
  );
}
function gyProgList() {
  const seen = new Map();
  gySesSorted().forEach((s) => s.ex.forEach((r) => gyWork(r.st).length && seen.set(r.e, s.d)));
  if (!seen.size)
    return '<div class="gy-card gy-empty"><p class="st">Progresul apare după primul antrenament.</p></div>';
  return (
    '<div class="gy-card">' +
    [...seen.entries()]
      .sort((a, b) => (a[1] < b[1] ? 1 : -1))
      .map(([e]) => {
        const x = gyEx(e),
          h = gyHist(e),
          b = h.reduce((m, y) => (!m || y.best.v > m.v ? y.best : m), null);
        return (
          '<button type="button" class="gy-row gy-open" data-act="prog" data-id="' +
          e +
          '"><span>' +
          esc(gyExName(e)) +
          '</span><span class="st">' +
          (b ? (b.e1 ? "1RM est. " + gyKg(Math.round(b.e1 * 2) / 2) + " kg" : gySet([b.reps, b.kg], x)) : "") +
          "</span></button>"
        );
      })
      .join("") +
    "</div>"
  );
}
// ---- antrenamentul în curs ----
// Valorile propuse pentru setul `i` (de lucru) al unui exercițiu: ce ai modificat tu, altfel data trecută,
// altfel ultimul set de azi, altfel minimul intervalului.
function gyPre(s, row, i) {
  const k = row.e + ":" + i;
  if (gyUI.draft[k]) return gyUI.draft[k];
  const last = gyLast(row.e, s.id),
    r = s.ex.find((y) => y.e == row.e),
    today = r ? gyWork(r.st) : [];
  if (last && last.st.length) {
    const t = last.st[Math.min(i, last.st.length - 1)];
    return [t[0], t[1]];
  }
  if (today.length) return [today[today.length - 1][0], today[today.length - 1][1]];
  return [row.r[0], row.kg || 0];
}
function gyLiveHTML(s) {
  const m = gyLiveGet() || {},
    day = s.pl ? gyDay(s.pl) : null,
    rows = gyLiveRows(s);
  let h =
    '<div class="gy-live-h"><div><b>' +
    (day ? esc(day.n) : "Antrenament liber") +
    '</b><span class="st" id="gyclk" data-t0="' +
    (m.t0 || Date.now()) +
    '">0:00</span></div>' +
    gyBtn("finish", "Termină", "", "gy-pri") +
    "</div>";
  rows.forEach((row) => {
    const x = gyEx(row.e) || { name: "Exercițiu șters", inc: 2.5 },
      r = s.ex.find((y) => y.e == row.e),
      st = r ? r.st : [],
      work = gyWork(st).length,
      last = gyLast(row.e, s.id),
      sug = gySuggest(row.e, row.r[0], row.r[1], row.n, s.id),
      pend = Math.max(0, row.n + (gyUI.extra[row.e] || 0) - work);
    h +=
      '<section class="gy-card gy-ex" aria-label="' +
      esc(x.name) +
      '"><div class="gy-exh"><b>' +
      esc(x.name) +
      '</b><span class="st">' +
      row.n +
      " × " +
      row.r[0] +
      "–" +
      row.r[1] +
      (x.sec ? " s" : "") +
      "</span></div>" +
      '<div class="st">' +
      (last ? "Data trecută: " + gyLastStr(last.st, x) : "Prima dată: alege o greutate ușoară, cu tehnică bună.") +
      "</div>" +
      (sug && !x.sec
        ? '<button type="button" class="gy-chip" data-act="sug" data-id="' +
          row.e +
          '" title="' +
          sug.why +
          '">Sugestie: ' +
          (x.bw && !sug.kg ? sug.reps.join(", ") + " rep." : gyKg(sug.kg) + " kg") +
          "</button>"
        : "");
    let wi = 0;
    st.forEach((t, j) => {
      const w = !!t[2];
      h +=
        '<div class="gy-set done' +
        (w ? " warm" : "") +
        '"><span class="gy-i">' +
        (w ? "Î" : ++wi) +
        '</span><button type="button" class="gy-val" data-act="eset" data-id="' +
        row.e +
        '" data-i="' +
        j +
        '">' +
        gySet(t, x) +
        (w ? " <small>încălzire</small>" : "") +
        '</button><span class="gy-ok" aria-label="Logat">✓</span></div>';
    });
    for (let p = 0; p < pend; p++) {
      const i = work + p,
        v = gyPre(s, row, i);
      h +=
        '<div class="gy-set"><span class="gy-i">' +
        (i + 1) +
        "</span>" +
        gyStep(row.e, i, "r", v[0], x.sec ? "s" : "rep.") +
        gyStep(row.e, i, "k", v[1], x.bw ? "+kg" : "kg") +
        '<button type="button" class="gy-do" data-act="log" data-id="' +
        row.e +
        '" data-i="' +
        i +
        '" aria-label="Loghează setul ' +
        (i + 1) +
        ": " +
        gySet(v, x) +
        '">✓</button></div>';
    }
    h +=
      '<div class="gy-acts gy-exa">' +
      (st.length ? gyBtn("again", "Repetă ultimul set", ' data-id="' + row.e + '"') : "") +
      gyBtn("more", "+ Serie", ' data-id="' + row.e + '"') +
      "</div></section>";
  });
  h += '<button type="button" class="gy-dash" data-act="pick">+ Adaugă exercițiu</button>';
  return h;
}
const gyLastStr = (st, x) => {
  const kg = st.map((t) => t[1]);
  return kg.every((k) => k == kg[0]) && !x.sec
    ? (x.bw ? (kg[0] ? "corp +" + gyKg(kg[0]) + " kg" : "corp") : gyKg(kg[0]) + " kg") +
        " × " +
        st.map((t) => t[0]).join(", ")
    : st.map((t) => gySet(t, x)).join(", ");
};
function gyStep(e, i, f, v, unit) {
  const lab = f == "r" ? "repetări" : "kilograme";
  return (
    '<div class="gy-step" role="group" aria-label="' +
    lab +
    '">' +
    gyBtn(
      "dec",
      "−",
      ' data-id="' + e + '" data-i="' + i + '" data-n="' + f + '" aria-label="Mai puține ' + lab + '"',
    ) +
    "<b>" +
    (f == "k" ? gyKg(v) : v) +
    "<small>" +
    unit +
    "</small></b>" +
    gyBtn("inc", "+", ' data-id="' + e + '" data-i="' + i + '" data-n="' + f + '" aria-label="Mai multe ' + lab + '"') +
    "</div>"
  );
}
// ---- cronometrele ----
function gyRestHTML() {
  if (!gyUI.rest || !gyLive()) return "";
  return (
    '<div class="gy-rest" role="timer" aria-live="off"><span>Pauză <b id="gyrest">' +
    gyClk(Math.max(0, (gyUI.rest.end - Date.now()) / 1000)) +
    "</b></span>" +
    gyBtn("rest+", "+30 s") +
    gyBtn("rest0", "Sari") +
    "</div>"
  );
}
let gyTimer = 0;
function gyTick() {
  clearInterval(gyTimer);
  if (!gyLive()) return;
  const step = () => {
    if (typeof mtab != "undefined" && mtab != "g") return;
    const c = $("gyclk");
    if (c) c.textContent = gyClk((Date.now() - +c.dataset.t0) / 1000);
    if (gyUI.rest) {
      const left = (gyUI.rest.end - Date.now()) / 1000,
        r = $("gyrest");
      if (left <= 0) {
        gyUI.rest = null;
        try {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        } catch (e) {}
        const bar = document.querySelector(".gy-rest");
        if (bar) bar.remove();
      } else if (r) r.textContent = gyClk(left);
    }
  };
  step();
  gyTimer = setInterval(step, 1000);
}
// ---- graficul de progres (SVG inline) ----
function gyChart(e) {
  const x = gyEx(e) || {},
    { m, pts } = gyChartData(e, nshift(mtoday(), -7 * gyUI.range));
  if (pts.length < 2) return '<p class="st">Graficul apare după cel puțin 2 antrenamente în perioada aleasă.</p>';
  const lo = Math.min(...pts.map((p) => p.v)),
    hi = Math.max(...pts.map((p) => p.v)),
    span = hi - lo || 1,
    X = (i) => 34 + (i * 276) / (pts.length - 1),
    Y = (v) => 104 - ((v - lo) / span) * 88,
    unit = m == "rep" ? (x.sec ? " s" : " rep.") : " kg",
    what =
      m == "rep"
        ? x.sec
          ? "Cele mai multe secunde"
          : "Cele mai multe repetări"
        : m == "kg"
          ? "Greutatea maximă"
          : "1RM estimat";
  return (
    '<p class="st gy-cm">Grafic: ' +
    what.toLowerCase() +
    " pe antrenament" +
    (m == "kg" ? " (ai seturi de peste 10 repetări, unde 1RM estimat nu e precis)" : "") +
    '</p><svg class="gy-chart" viewBox="0 0 320 120" role="img"><title>' +
    what +
    " pe sesiune: de la " +
    gyKg(Math.round(lo)) +
    " la " +
    gyKg(Math.round(hi)) +
    unit +
    "</title>" +
    [16, 60, 104].map((y) => '<line x1="34" x2="310" y1="' + y + '" y2="' + y + '" />').join("") +
    '<text x="0" y="20">' +
    gyKg(Math.round(hi)) +
    '</text><text x="0" y="108">' +
    gyKg(Math.round(lo)) +
    '</text><polyline points="' +
    pts.map((p, i) => X(i).toFixed(1) + "," + Y(p.v).toFixed(1)).join(" ") +
    '" />' +
    pts.map((p, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="3" />').join("") +
    "</svg>"
  );
}
// ---- panoul de jos ----
function gySheetHTML() {
  const s = gyUI.sh;
  if (!s) return "";
  const g = GD();
  let t = "",
    b = "";
  if (s.t == "pick") {
    t = "Adaugă exercițiu";
    b =
      '<input id="gyq" type="search" placeholder="Caută exercițiu…" autocomplete="off" aria-label="Caută exercițiu" /><div id="gyql">' +
      gyPickList("") +
      '</div><details class="gy-new"><summary>+ Exercițiu nou</summary><label>Nume<input id="gynn" maxlength="40" /></label><label>Grupa<select id="gyng">' +
      Object.keys(GY_GR)
        .map((k) => '<option value="' + k + '">' + GY_GR[k][0] + "</option>")
        .join("") +
      '</select></label><label class="gy-tgl"><input type="checkbox" id="gynb" /> cu greutatea corpului</label>' +
      gyBtn("newex", "Adaugă", "", "gy-pri") +
      "</details>";
  } else if (s.t == "eset") {
    const live = gyLive(),
      r = live && live.ex.find((y) => y.e == s.e),
      v = r && r.st[s.i];
    if (!v) return "";
    const x = gyEx(s.e) || {};
    t = esc(gyExName(s.e));
    s.v = s.v || [v[0], v[1], v[2] ? 1 : 0];
    b =
      '<div class="gy-set gy-edit">' +
      gyStep(s.e, -1, "r", s.v[0], x.sec ? "s" : "rep.") +
      gyStep(s.e, -1, "k", s.v[1], x.bw ? "+kg" : "kg") +
      '</div><label class="gy-tgl"><input type="checkbox" id="gywu"' +
      (s.v[2] ? " checked" : "") +
      " /> Încălzire (nu intră în statistici)</label>" +
      '<div class="acts">' +
      gyBtn("esave", "Salvează", "", "gy-pri") +
      gyBtn("edel", "Șterge setul", "", "gy-dng") +
      gyBtn("close", "Închide") +
      "</div>";
  } else if (s.t == "day") {
    const d = gyDay(s.id);
    if (!d) return "";
    const own = g.pl.find((p) => p.id == s.id);
    t = esc(d.n);
    b =
      '<div class="st">' +
      esc(d.prog) +
      " · pauză 2–3 min la exercițiile compuse, 60–90 s la izolare · 1–3 repetări în rezervă</div>" +
      (own ? '<label>Nume<input id="gypn" maxlength="40" value="' + esc(own.name) + '" /></label>' : "") +
      '<ul class="gy-list">' +
      d.it
        .map(
          (r) =>
            "<li><span>" +
            esc(gyExName(r.e)) +
            "</span><span>" +
            (own
              ? gyBtn("tn-", "−", ' data-id="' + r.id + '" aria-label="O serie mai puțin"', "gy-sm") +
                " " +
                r.n +
                " × " +
                r.r[0] +
                "–" +
                r.r[1] +
                " " +
                gyBtn("tn+", "+", ' data-id="' + r.id + '" aria-label="O serie în plus"', "gy-sm") +
                gyBtn("tdel", "✕", ' data-id="' + r.id + '" aria-label="Scoate exercițiul"', "gy-x")
              : r.n + " × " + r.r[0] + "–" + r.r[1] + ((gyEx(r.e) || {}).sec ? " s" : "")) +
            "</span></li>",
        )
        .join("") +
      "</ul>" +
      '<div class="acts">' +
      gyBtn("start", "Începe", ' data-id="' + d.id + '"', "gy-pri") +
      (own
        ? gyBtn("tadd", "+ Adaugă exercițiu", ' data-id="' + d.id + '"') +
          gyBtn("tsave", "Salvează numele", ' data-id="' + d.id + '"') +
          gyBtn("tplx", "Șterge programul", ' data-id="' + d.id + '"', "gy-dng")
        : gyBtn("copy", "Copiază ca program propriu (editabil)", ' data-id="' + d.id + '"')) +
      gyBtn("close", "Închide") +
      "</div>";
  } else if (s.t == "ses" || s.t == "sum") {
    const se = g.ses.find((x) => x.id == s.id);
    if (!se) return "";
    const day = se.pl ? gyDay(se.pl) : null,
      prs = gyPRs(se),
      n = se.ex.reduce((a, r) => a + gyWork(r.st).length, 0);
    t = s.t == "sum" ? "Bravo! Antrenament salvat" : day ? esc(day.n) : "Antrenament liber";
    b =
      '<div class="st">' +
      gyDate(se.d, { weekday: "long", day: "numeric", month: "long" }) +
      (se.s != null && se.e != null ? " · " + hm(se.s) + "–" + hm(se.e) + " · " + gyDur(gyMin(se.e - se.s)) : "") +
      " · " +
      n +
      " seturi de lucru" +
      (prs.length ? " · " + prs.length + " PR" : "") +
      "</div>" +
      '<ul class="gy-list">' +
      se.ex
        .map((r) => {
          const x = gyEx(r.e) || {},
            p = prs.find((q) => q.e == r.e);
          return (
            "<li><span>" +
            esc(gyExName(r.e)) +
            (p ? ' <i class="gy-pr" title="Record: ' + p.t + '">PR</i>' : "") +
            '</span><span class="st">' +
            r.st.map((q) => (q[2] ? "Î " : "") + gySet(q, x)).join(", ") +
            "</span></li>"
          );
        })
        .join("") +
      '</ul><div class="acts">' +
      (s.t == "ses" ? gyBtn("sdel", "Șterge antrenamentul", ' data-id="' + se.id + '"', "gy-dng") : "") +
      gyBtn("close", s.t == "sum" ? "Gata" : "Închide", "", s.t == "sum" ? "gy-pri" : "") +
      "</div>";
  } else if (s.t == "prog") {
    const x = gyEx(s.e) || {},
      h = gyHist(s.e),
      best = h.reduce((m, y) => (!m || y.best.v > m.v ? y.best : m), null);
    t = esc(gyExName(s.e));
    b =
      (best
        ? '<div class="gy-kpi"><div><span class="st">Cel mai bun set</span><b>' +
          gySet([best.reps, best.kg], x) +
          "</b></div>" +
          (best.e1
            ? '<div><span class="st">1RM estimat (Epley)</span><b>' +
              gyKg(Math.round(best.e1 * 2) / 2) +
              " kg</b></div>"
            : "") +
          "</div>"
        : "") +
      '<div class="gy-seg" role="group" aria-label="Perioada">' +
      [8, 26, 52]
        .map((w) =>
          gyBtn(
            "range",
            w + " săpt.",
            ' data-n="' + w + '" aria-pressed="' + (gyUI.range == w) + '"',
            gyUI.range == w ? "on" : "",
          ),
        )
        .join("") +
      "</div>" +
      gyChart(s.e) +
      '<p class="st">1RM estimat = greutate × (1 + repetări/30), doar din seturi de 1–10 repetări. E o estimare, nu un test de maxim.</p>' +
      '<ul class="gy-list">' +
      h
        .slice(-8)
        .reverse()
        .map((p) => "<li><span>" + gyWhen(p.d) + "</span><span>" + gySet([p.best.reps, p.best.kg], x) + "</span></li>")
        .join("") +
      '</ul><div class="acts">' +
      gyBtn("close", "Închide") +
      "</div>";
  } else if (s.t == "safe") {
    t = "Înainte de primul antrenament";
    b =
      '<ul class="gy-safe">' +
      GY_SAFE.map((q) => "<li>" + q + "</li>").join("") +
      '</ul><div class="acts">' +
      gyBtn(
        "safeok",
        "Am înțeles, începe",
        s.id ? ' data-id="' + s.id + '"' : s.free ? ' data-n="free"' : "",
        "gy-pri",
      ) +
      gyBtn("close", "Închide") +
      "</div>";
  } else if (s.t == "start") {
    t = "Alege antrenamentul";
    b =
      '<ul class="gy-list">' +
      [...g.pl.map((p) => ({ id: p.id, n: p.name })), ...GY_TPL.flatMap((p) => p.days)]
        .map((d) => "<li>" + gyBtn("start", esc(d.n), ' data-id="' + d.id + '"', "gy-open") + "</li>")
        .join("") +
      '</ul><div class="acts">' +
      gyBtn("close", "Închide") +
      "</div>";
  }
  return (
    '<div class="gy-sh" id="gysh"><div class="sc" role="dialog" aria-modal="true" aria-labelledby="gysht"><h3 id="gysht">' +
    t +
    "</h3>" +
    b +
    "</div></div>"
  );
}
// Lista din „Adaugă exercițiu”: Favorite, apoi toate pe grupe; cu text, doar potrivirile.
function gyPickList(q) {
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""),
    qq = norm(q.trim()),
    all = GD()
      .ex.filter((x) => !x.del)
      .map((x) => gyEx(x.id))
      .filter((x) => !qq || norm(x.name).includes(qq)),
    item = (x) =>
      '<button type="button" class="gy-row gy-open" data-act="addex" data-id="' +
      x.id +
      '"><span>' +
      esc(x.name) +
      '</span><span class="st">' +
      (GY_GR[x.g] ? GY_GR[x.g][0] : "") +
      "</span></button>";
  if (!all.length) return '<p class="st">Niciun exercițiu găsit.</p>';
  if (qq) return all.map(item).join("");
  let h = "";
  Object.keys(GY_GR).forEach((k) => {
    const a = all.filter((x) => x.g == k);
    if (a.length) h += '<div class="gy-sec">' + GY_GR[k][0] + "</div>" + a.map(item).join("");
  });
  const rest = all.filter((x) => !GY_GR[x.g]);
  if (rest.length) h += '<div class="gy-sec">Altele</div>' + rest.map(item).join("");
  return h;
}
