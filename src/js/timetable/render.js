// Desenarea orarului săptămânal (render).
let ttDirty = false;
function render() {
  // Cât timp e deschis alt tab (Bani, Mâncare), nu redesenăm grila; setTab("t") o redesenează la revenire.
  if (typeof mtab != "undefined" && mtab != "t") {
    ttDirty = true;
    return;
  }
  ttDirty = false;
  const fsMode = document.body.classList.contains("fs-mode");
  const A = items(wk),
    examSession = wtype(wk) == "ses";
  A.forEach((x) => {
    x.exam = !!S.exam[x.od + "|" + x.key] || !!x.xm;
    x.examTemplate = examSession && !x.exam && x.k != "Personal";
  });
  const vis = A.filter(
      (x) =>
        (x.k == "Personal" || !off(wk, x.d) || x.exam || x.examTemplate || x.mv || x.xc) &&
        (S.showC || x.k != "Curs" || x.exam),
    ),
    ch = vis.filter((x) => !x.g && !x.xc);
  const cols = mob.matches || fsMode ? [dy] : [0, 1, 2, 3, 4, 5, 6],
    gh = new Set(sel ? vis.filter((x) => x.g && x.c == sel).map((x) => x.d) : []);
  const RS = Math.min(8, Math.floor(Math.min(...A.map((x) => x.s)))),
    RE = Math.max(22, Math.ceil(Math.max(...A.map((x) => x.e))));
  const fsAvailable = window.innerHeight - ($("top").offsetHeight || 100) - 58;
  HR = fsMode ? Math.max(28, Math.min(64, Math.floor(fsAvailable / Math.max(1, RE - RS)))) : mob.matches ? 60 : 44;
  $("G").style.setProperty("--hr", HR + "px");
  $("fsToggle").querySelector(".dk").textContent = fsMode ? "Ieșire" : "Ecran complet";
  $("fsToggle").querySelector(".mo").textContent = fsMode ? "✕" : "⛶";
  $("fsToggle").title = fsMode ? "Ieșire din modul ecran complet" : "Activează modul ecran complet";
  $("fsToggle").setAttribute("aria-label", $("fsToggle").title);
  $("fsToggle").setAttribute("aria-pressed", String(fsMode));
  const HH = (RE - RS) * HR;
  // Echilibrul săptămânii: punct discret (chihlimbar, nu roșu) pe zilele cu observații „atenție”.
  const bo = balObs(wk),
    bd = balDots(bo),
    dot = (i) => (bd[i] ? '<i class="bl-dot" title="' + esc(bd[i]) + '"></i>' : "");
  let h =
    '<div class="hd"></div>' +
    cols
      .map(
        (i) =>
          '<div class="hd' +
          (wk * 7 + i == tIdx() ? " td" : "") +
          '">' +
          D[i] +
          dot(i) +
          "<small>" +
          fd(dt(wk, i)) +
          "</small></div>",
      )
      .join("") +
    '<div class="tc" style="height:' +
    HH +
    'px">' +
    [...Array(RE - RS)].map((_, i) => '<span style="top:' + (i * HR + 2) + 'px">' + (RS + i) + ":00</span>").join("") +
    "</div>";
  for (const d of cols) {
    const o = off(wk, d);
    h +=
      '<div class="dc' +
      (o ? " off" : "") +
      (wtype(wk) != "did" ? " p-" + wtype(wk) : "") +
      (wk * 7 + d == tIdx() ? " td" : "") +
      '" data-day="' +
      d +
      '" data-start="' +
      RS +
      '" style="height:' +
      HH +
      'px">' +
      (o
        ? '<div class="ot">' +
          (examSession
            ? "Sesiune · marchează o activitate ca examen sau adaugă un examen nou (Tipul activității → Examen)"
            : o) +
          "</div>"
        : "") +
      // Pentru tastatură: un buton (vizibil doar la focus) care deschide adăugarea rapidă în ziua asta.
      '<button type="button" class="qa" data-qa="' +
      d +
      '">+ Adaugă activitate ' +
      D[d] +
      " " +
      fd(dt(wk, d)) +
      "</button>";
    vis
      .filter((x) => x.d == d)
      .forEach((x) => {
        let n = 1,
          i = 0,
          cf = 0;
        if (!x.g && !x.xc) {
          cf = ch.some((y) => clash(x, y));
          const g = ch.filter((y) => y.d == d && (y === x || ovl(x, y)));
          n = g.length;
          i = g.indexOf(x);
        }
        const pr = x.k == "Personal",
          hu = pr ? x.hue : S.col[x.c],
          tip =
            nm(x) +
            " · " +
            x.k +
            " · " +
            D[d] +
            " " +
            fd(dt(wk, d)) +
            " · " +
            hm(x.s) +
            "–" +
            hm(x.e) +
            (pr ? "" : (x.t ? " · " + x.t : "") + (x.r ? " · " + x.r : ""));
        h +=
          '<div class="b t-' +
          x.k +
          (x.lab && !x.g && !x.xc ? " lab" : "") +
          (x.g ? " ghost" : "") +
          (cf ? " x" : "") +
          (x.xc ? " xc" : "") +
          (x.mv ? " mv" : "") +
          (x.examTemplate ? " exam-template" : "") +
          (x.exam ? " exam" : "") +
          '"' +
          (x.lab ? ' data-c="' + x.c + '"' : "") +
          (x.g ? "" : ' data-x="' + x.od + "|" + x.key + '"') +
          (x.lab && !x.g && !x.xc ? ' draggable="true"' : "") +
          (x.g && sel != x.c ? "" : ' tabindex="0" role="button"') +
          ' aria-label="' +
          (x.g ? "Mută laboratorul aici: " : "") +
          tip.replace(/<[^>]*>/g, "") +
          (x.exam ? " · examen" : "") +
          '" title="' +
          tip +
          '" style="' +
          (hu != null ? "--h:" + hu + ";" : "") +
          "top:" +
          ((x.s - RS) * HR + 1) +
          "px;height:" +
          ((x.e - x.s) * HR - 2) +
          "px;left:calc(" +
          (100 * i) / n +
          "% + 1px);width:calc(" +
          100 / n +
          "% - 2px);z-index:" +
          (pr ? 3 : x.lab ? 2 : 1) +
          (x.g && sel == x.c ? ";display:block" : "") +
          '">' +
          (pr ? "" : '<em class="tm">' + hm(x.s) + "–" + hm(x.e) + "</em>") +
          "<b>" +
          (x.xc ? (x.mvto ? "mutat · " : "anulat · ") : "") +
          nm(x) +
          (x.mod || x.mv ? " ✎" : "") +
          "</b><br>" +
          (x.exam ? '<i class="examt">EXAMEN</i><br>' : "") +
          (pr
            ? hm(x.s) + "–" + hm(x.e)
            : (x.g ? "← " + (x.i ? "1022/1" : "1022/2") + " · lasă aici<br>" : "") +
              [x.k, x.r].filter(Boolean).join(" · ") +
              (x.t ? "<br>" + x.t : "")) +
          "</div>";
      });
    h += "</div>";
  }
  $("G").innerHTML = h;
  $("G").style.gridTemplateColumns =
    "46px repeat(" + cols.length + ",minmax(" + (cols.length > 1 ? "128px" : "0") + ",1fr))";
  $("G").style.minWidth = cols.length > 1 ? "940px" : "0";
  $("dt").innerHTML = DS.map(
    (d, i) =>
      '<button class="' +
      (i == dy ? "act" : "") +
      (wk * 7 + i == tIdx() ? " td" : "") +
      '" data-d="' +
      i +
      '">' +
      d +
      dot(i) +
      "<br><small>" +
      fd(dt(wk, i)) +
      (gh.has(i) ? " ⇄" : "") +
      "</small></button>",
  ).join("");
  const cl = [];
  for (let i = 0; i < ch.length; i++)
    for (let j = i + 1; j < ch.length; j++) if (clash(ch[i], ch[j])) cl.push([ch[i], ch[j]]);
  $("cf").innerHTML = cl.length
    ? cl
        .map(
          ([a, b]) =>
            '<div class="cf">' +
            D[a.d] +
            " " +
            fd(dt(wk, a.d)) +
            " " +
            hm(a.s) +
            ": " +
            nm(a) +
            " (" +
            a.k +
            ") ↔ " +
            nm(b) +
            " (" +
            b.k +
            ")</div>",
        )
        .join("")
    : '<div class="ok">Nicio suprapunere în săptămâna aceasta.</div>';
  // Cardul „Echilibru”: păstrăm deschise secțiunile <details> pe care utilizatorul le-a deschis.
  const bal = $("bal");
  if (bal) {
    const open = new Set([...bal.querySelectorAll("details[open]")].map((x) => x.dataset.bl));
    bal.innerHTML = balCard(wk, bo);
    bal.querySelectorAll("details").forEach((x) => (x.open = open.has(x.dataset.bl)));
  }
  const v = ch.filter((x) => x.k != "Curs" && x.k != "Personal"),
    q = ch.filter((x) => x.k == "Personal");
  $("st").textContent =
    Math.round(v.reduce((s, x) => s + x.e - x.s, 0) * 10) / 10 +
    " ore la seminare/laboratoare · " +
    new Set(v.map((x) => x.d)).size +
    " zile" +
    (q.length ? " · " + Math.round(q.reduce((s, x) => s + x.e - x.s, 0) * 10) / 10 + " ore personale" : "");
  $("ws").innerHTML = [...Array(NW)]
    .map(
      (_, w) =>
        '<option value="' +
        w +
        '"' +
        (w == wk ? " selected" : "") +
        ">" +
        fd(dt(w, 0)) +
        " – " +
        fd(dt(w, 6)) +
        " · " +
        wlab(w) +
        (S.wp[wkey(w)] && Object.keys(S.wp[wkey(w)]).length ? " ✎" : "") +
        "</option>",
    )
    .join("");
  $("pr").textContent =
    wtype(wk) == "did" ? "Săptămâna " + TW[wk] + " din " + NTW + " · S" + par(wk) : perOf(wkey(wk))[3];
  $("pv").disabled = wk == 0;
  $("nx").disabled = wk == NW - 1;
  $("s1").classList.toggle("act", S.scope == "wk");
  $("s2").classList.toggle("act", S.scope == "all");
  $("sg").checked = !!S.struct;
  $("tc").checked = !!S.showC;
  $("p0").value = S.par0;
  let p = "";
  const ttHid = ttGet().hide;
  for (const c in L) {
    if (ttHid.includes("L:" + c)) continue;
    const cur = pk(c, wk),
      ov = S.wp[wkey(wk)] && S.wp[wkey(wk)][c] != null;
    p +=
      '<div class="row"><div class="nm t-' +
      (c == "ENG" ? "Seminar" : "Laborator") +
      '">' +
      C[c] +
      (ov ? " ✎" : "") +
      "</div>" +
      L[c]
        .map(
          (x, i) =>
            '<button class="opt' +
            (cur == i ? " act" : "") +
            '" data-c="' +
            c +
            '" data-i="' +
            i +
            '"><b>' +
            (i ? "1022/1" : "1022/2 (tu)") +
            "</b><br>" +
            D[x[0]] +
            " " +
            x[1] +
            ":00–" +
            (x[1] + 2) +
            ":00" +
            (x[2] ? " · Săpt. " + x[2] : " · în fiecare săpt.") +
            "<br>" +
            x[3] +
            " · " +
            x[4] +
            "</button>",
        )
        .join("") +
      "</div>";
  }
  $("P").innerHTML = p;
  $("CL").innerHTML = Object.keys(C)
    .map((c) => {
      const h = S.col[c];
      return (
        '<div class="cr"><span class="cnm' +
        (h != null ? " set" : "") +
        '"' +
        (h != null ? ' style="--h:' + h + '"' : "") +
        ">" +
        C[c] +
        '</span><span class="swr">' +
        sw(h == null ? null : h, 'data-sc="' + c + '"') +
        "</span></div>"
      );
    })
    .join("");
  const gr = {};
  A.filter((x) => x.k == "Personal" && !x.xc && !x.mv).forEach((x) =>
    (gr[x.pid] = gr[x.pid] || { x, d: [] }).d.push(x.d),
  );
  $("PL").innerHTML = Object.keys(gr).length
    ? Object.values(gr)
        .map(
          ({ x, d }) =>
            '<div class="pi"><span><b>' +
            x.nm +
            "</b> · " +
            d.map((i) => D[i]).join(", ") +
            " · " +
            hm(x.s) +
            "–" +
            hm(x.e) +
            " · " +
            (x.rec
              ? x.mod
                ? "modificat doar în această săptămână"
                : "în fiecare săptămână"
              : "doar această săptămână") +
            '</span><button data-ed="' +
            x.pid +
            '">Editează</button></div>',
        )
        .join("")
    : '<div class="ok">Nimic adăugat în săptămâna aceasta.</div>';
  $("cw").disabled = S.scope == "wk" && !ed;
  $("sc").textContent = ed
    ? "Editezi un program personal. Se aplică: " +
      (ed.one
        ? "doar în săptămâna lui"
        : S.scope == "all"
          ? "în fiecare săptămână (înlocuiește și modificările pe săptămâni)"
          : "doar în săptămâna aceasta") +
      "."
    : "Adăugarea se aplică: " +
      (S.scope == "all" ? "în fiecare săptămână (poți alege S1/S2 din listă)" : "doar în săptămâna aceasta") +
      ".";
  $("ca").textContent = ed ? "Salvează" : "Adaugă";
  $("cdl").hidden = $("cx").hidden = !ed;
  if (typeof ttRenderList == "function") ttRenderList();
  renderMonth();
}
