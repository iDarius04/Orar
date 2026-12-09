// Panoul de acțiuni pentru un bloc (anulează, mută, examen etc.).
let SHK = null,
  SHX = null;
const closeSheet = () => {
    $("sh").hidden = true;
  },
  dn = (q) => D[(new Date(q).getUTCDay() + 6) % 7];
function openSheet(k) {
  const matches = items(wk).filter((y) => !y.g && y.od + "|" + y.key == k),
    x = matches.find((y) => y.mv) || matches.find((y) => !y.xc) || matches[0];
  if (!x) return;
  SHK = k;
  SHX = x;
  const e = S.dx[k],
    pr = x.k == "Personal",
    template = wtype(wk) == "ses",
    sourceDate = k.slice(0, 10),
    dateLabel = (q) => {
      const z = new Date(q + "T00:00:00Z");
      return D[(z.getUTCDay() + 6) % 7] + " " + fd(z) + " " + z.getUTCFullYear();
    };
  $("sht").innerHTML = nm(x);
  $("shi").textContent =
    (x.mv ? "Mutat din " + dateLabel(sourceDate) + " · " : "") +
    D[x.d] +
    " " +
    fd(dt(wk, x.d)) +
    " · " +
    hm(x.s) +
    "–" +
    hm(x.e) +
    (pr ? "" : " · " + x.k + (x.r ? " · " + ttUnesc(x.r) : ""));
  let b = "";
  if (e)
    b +=
      '<div class="chg">' +
      (e.del
        ? "Activitatea este anulată doar pe " + dateLabel(sourceDate) + "."
        : "Mutare valabilă doar pentru " +
          dateLabel(sourceDate) +
          ": " +
          dateLabel(e.d) +
          ", " +
          hm(e.s) +
          "–" +
          hm(e.e) +
          ".") +
      "</div>";
  b += '<div class="acts">';
  if (e && e.del) b += '<button class="pri" data-a="rv">Revino la programul normal</button>';
  else if (!template || e) {
    b += '<button class="dng" data-a="cx">Anulează doar pe ' + dateLabel(sourceDate) + "</button>";
    b +=
      '<div class="mvf"><label>Mută pe data<input type="date" id="shd" min="' +
      MIN_DAY +
      '" max="' +
      MAX_DAY +
      '" value="' +
      (e ? e.d : sourceDate) +
      '"></label><label>De la<input type="time" id="shs" value="' +
      hm(e ? e.s : x.s).padStart(5, "0") +
      '"></label><label>Până la<input type="time" id="she" value="' +
      hm(e ? e.e : x.e).padStart(5, "0") +
      '"></label></div><button data-a="mv">' +
      (e ? "Actualizează mutarea" : "Mută doar pe data asta") +
      "</button>";
    if (e) b += '<button class="pri" data-a="rv">Revino la programul normal</button>';
  }
  if (x.lab && !x.mv && !x.xc)
    b +=
      '<button data-a="sw">Schimbă grupa de laborator (' +
      (S.scope == "all" ? "în fiecare săpt." : "doar săpt. asta") +
      ")</button>";
  if (!pr && !x.g && !x.xc)
    b +=
      '<button data-a="exam" class="' +
      (S.exam[k] ? "dng" : "pri") +
      '">' +
      (S.exam[k] ? "Elimină marcajul de examen" : "Marchează ca examen pe data asta") +
      "</button>";
  if (pr && !x.mv) b += '<button data-a="ed">Editează programul</button>';
  // Cursurile (din orarul inițial sau adăugate): modificarea și ștergerea se aplică în fiecare săptămână (timetable/custom.js).
  if (!pr && !x.g && !x.mv)
    b +=
      '<button data-a="tted">Editează cursul (în fiecare săpt.)</button>' +
      '<button class="dng" data-a="ttdel">Șterge din orar (în fiecare săpt.)</button>';
  $("shb").innerHTML = b + '<button data-a="cl">Închide</button></div><div class="cf" id="shm"></div>';
  $("sh").hidden = false;
}
$("sh").onclick = (e) => {
  if (e.target.id == "sh") {
    closeSheet();
    return;
  }
  const a = e.target.closest("[data-a]");
  if (!a) return;
  if (a.dataset.a == "cl") {
    closeSheet();
    return;
  }
  // Acțiunile editorului de orar (formular, ștergere, restabilire) sunt în timetable/custom.js.
  if (a.dataset.a.startsWith("tt")) {
    ttSheetAct(a.dataset.a);
    return;
  }
  if (!SHK) return;
  const k = SHK,
    x = SHX,
    t = a.dataset.a;
  if (t == "exam") {
    if (S.exam[k]) delete S.exam[k];
    else S.exam[k] = { u: Date.now() };
    closeSheet();
    save();
    render();
    return;
  }
  if (t == "sw") {
    closeSheet();
    flip(x.c);
    return;
  }
  if (t == "ed") {
    closeSheet();
    edit(x.pid);
    return;
  }
  let navigateTo = -1;
  if (t == "rv") {
    delete S.dx[k];
    navigateTo = dayIndex(k.slice(0, 10));
  } else if (t == "cx") {
    S.dx[k] = { del: 1, u: Date.now() };
    navigateTo = dayIndex(k.slice(0, 10));
  } else if (t == "mv") {
    const target = $("shd").value,
      a1 = tm($("shs").value),
      b1 = tm($("she").value);
    if (!isK(target) || target < MIN_DAY || target > MAX_DAY || dayIndex(target) < 0) {
      $("shm").textContent = "Alege o dată din perioada calendarului.";
      return;
    }
    if (!(b1 > a1)) {
      $("shm").textContent = "Ora de final trebuie să fie după ora de început.";
      return;
    }
    S.dx[k] = { d: target, s: a1, e: b1, u: Date.now() };
    navigateTo = dayIndex(target);
  }
  if (navigateTo >= 0) {
    wk = Math.floor(navigateTo / 7);
    dy = navigateTo % 7;
    if (calOpen) syncCalMonth();
  }
  closeSheet();
  save();
  render();
};
