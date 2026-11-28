// Starea vizualizării (săptămâna/ziua curentă), paleta de culori și calendarul lunar.
const mob = matchMedia("(max-width:720px)");
const tIdx = () => {
  const n = new Date();
  return Math.floor((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - B0) / DAY);
};
let dy = 0;
const toToday = () => {
  const i = tIdx();
  wk = Math.max(0, Math.min(NW - 1, Math.floor(i / 7)));
  dy = i >= 0 && i < NW * 7 ? i % 7 : (new Date().getDay() + 6) % 7;
};
toToday();
let lastD = tIdx();
let HR = 44,
  fh = null;
const HUES = [0, 20, 45, 90, 130, 175, 210, 250, 280, 320];
const sw = (cur, extra) =>
  HUES.map(
    (h) =>
      '<button type="button" class="sw' +
      (cur === h ? " on" : "") +
      '" ' +
      extra +
      ' data-h="' +
      h +
      '" aria-label="Culoare ' +
      h +
      '" style="background:hsl(' +
      h +
      ' 65% 55%)"></button>',
  ).join("") +
  '<button type="button" class="sw def' +
  (cur == null ? " on" : "") +
  '" ' +
  extra +
  ' data-h="" title="Culoare implicită" aria-label="Culoare implicită">✕</button>';
const drawCc = () => {
  $("cc").innerHTML = '<span class="st">Culoare</span>' + sw(fh, "");
};
const MONTHS = [
  "ianuarie",
  "februarie",
  "martie",
  "aprilie",
  "mai",
  "iunie",
  "iulie",
  "august",
  "septembrie",
  "octombrie",
  "noiembrie",
  "decembrie",
];
const minDate = new Date(B0),
  maxDate = dt(NW - 1, 6),
  MIN_DAY = iso(minDate),
  MAX_DAY = iso(maxDate),
  MIN_MONTH = Date.UTC(minDate.getUTCFullYear(), minDate.getUTCMonth(), 1),
  MAX_MONTH = Date.UTC(maxDate.getUTCFullYear(), maxDate.getUTCMonth(), 1);
let calOpen = false,
  calMonth = (() => {
    const i = Math.max(0, Math.min(NW * 7 - 1, tIdx()));
    const d = new Date(B0 + i * DAY);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  })();
const syncCalMonth = () => {
  const d = dt(wk, dy);
  calMonth = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
};
function renderMonth() {
  const box = $("mc");
  box.hidden = !calOpen;
  $("mcToggle").classList.toggle("act", calOpen);
  $("mcToggle").setAttribute("aria-expanded", String(calOpen));
  if (!calOpen) return;
  const first = new Date(calMonth),
    y = first.getUTCFullYear(),
    m = first.getUTCMonth(),
    firstDay = new Date(Date.UTC(y, m, 1)),
    offset = (firstDay.getUTCDay() + 6) % 7,
    daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(),
    rows = Math.ceil((offset + daysInMonth) / 7),
    count = rows * 7;
  $("mcTitle").textContent = MONTHS[m] + " " + y;
  $("mcPrev").disabled = calMonth <= MIN_MONTH;
  $("mcNext").disabled = calMonth >= MAX_MONTH;
  const flags = Object.create(null);
  for (let w = 0; w < NW; w++)
    items(w).forEach((x) => {
      if (x.xc || x.g) return;
      const k = dkey(w, x.d),
        f = flags[k] || (flags[k] = { work: false, exam: false }),
        hasExam = !!x.xm || (x.k != "Personal" && !!S.exam[x.od + "|" + x.key]);
      if (x.k == "Personal" && isWorkShift(x)) f.work = true;
      if (hasExam) {
        f.exam = true;
        (f.en = f.en || []).push({ n: nm(x), t: hm(x.s) + "–" + hm(x.e) });
      }
    });
  (S.dl || []).forEach((q) => {
    const f = flags[q.d] || (flags[q.d] = { work: false, exam: false });
    (f.dl = f.dl || []).push(q.name);
  });
  const weekdays = ["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"];
  let html = weekdays.map((d) => '<div class="mc-weekday">' + d + "</div>").join("");
  for (let i = 0; i < count; i++) {
    const day = new Date(Date.UTC(y, m, 1 + i - offset)),
      key = iso(day),
      inMonth = day.getUTCMonth() == m,
      inRange = key >= MIN_DAY && key <= MAX_DAY,
      f = flags[key] || { work: false, exam: false },
      idx = (Date.parse(key + "T00:00:00Z") - B0) / DAY,
      selected = inRange && Math.floor(idx / 7) == wk && idx % 7 == dy;
    const classes = [
      "mc-day",
      inMonth ? "" : "outside",
      inRange ? "" : "out-range",
      f.work ? "has-work" : "",
      f.exam ? "has-exam" : "",
      selected ? "selected" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const tags =
      (f.work ? '<span class="mc-tag mc-work">Tură</span>' : "") +
      (f.exam
        ? (f.en || [{ n: "Examen", t: "" }])
            .map((z) => '<span class="mc-tag mc-exam" title="Examen ' + z.t + '">' + z.n + "</span>")
            .join("")
        : "");
    html +=
      '<button type="button" class="' +
      classes +
      '"' +
      (inRange
        ? ' data-date="' +
          key +
          '" aria-label="' +
          day.getUTCDate() +
          " " +
          MONTHS[m] +
          " " +
          (f.work ? "tură de muncă " : "") +
          (f.exam ? "examen " + (f.en || []).map((z) => z.n + " " + z.t).join(", ") : "") +
          '"'
        : " disabled") +
      '><span class="mc-num">' +
      day.getUTCDate() +
      '</span><span class="mc-tags">' +
      tags +
      (f.dl || []).map((n) => '<span class="mc-tag mc-dl">⏰ ' + n + "</span>").join("") +
      "</span></button>";
  }
  $("mcGrid").innerHTML = html;
}
