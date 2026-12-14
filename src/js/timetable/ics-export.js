// Exportul orarului în calendar (.ics, RFC 5545).
//
// Fus orar: orele din orar sunt ore locale din Cluj, deci le scriem cu TZID=Europe/Bucharest și includem
// definiția VTIMEZONE (EET/EEST). Google Calendar recunoaște direct identificatorul IANA, iar Outlook/Apple
// folosesc VTIMEZONE; astfel ora 10:00 rămâne 10:00 și după schimbarea orei (25.10 → 28.03), fără să
// depindă de fusul orar al calendarului în care se importă. Varianta în UTC ar fi corectă doar dacă am
// converti fiecare oră ținând cont de DST, iar o eroare acolo ar muta toate cursurile cu o oră.
//
// UID-urile sunt deterministe (data inițială a ocurenței + cheia ei), deci un nou import actualizează
// evenimentele existente în loc să le dubleze. O activitate mutată păstrează UID-ul originalului:
// la reimport, evenimentul vechi se mută, nu rămâne o copie.

const TT_TZID = "Europe/Bucharest",
  TT_VTIMEZONE = [
    "BEGIN:VTIMEZONE",
    "TZID:" + TT_TZID,
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0300",
    "TZNAME:EEST",
    "DTSTART:19700329T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0300",
    "TZOFFSETTO:+0200",
    "TZNAME:EET",
    "DTSTART:19701025T040000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

// Textele sunt salvate cu entități HTML (&amp; &lt; ...); în calendar vrem textul brut. &amp; se decodează ultimul,
// altfel „&amp;lt;” (adică textul „&lt;” tastat de utilizator) ar deveni „<”.
const ttUnesc = (s) =>
  String(s == null ? "" : s)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

// Escaparea valorilor TEXT (RFC 5545 §3.3.11): \ ; , și liniile noi.
const ttIcsText = (s) =>
  String(s == null ? "" : s)
    .replace(/[\\;,]/g, (c) => "\\" + c)
    .replace(/\r\n|\r|\n/g, "\\n");

// Lungimea în octeți UTF-8 a unui caracter (cod punct).
const ttUtf8Len = (ch) => {
  const c = ch.codePointAt(0);
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};

// Plierea liniilor (RFC 5545 §3.1): maximum 75 de octeți pe linie, fără CRLF; continuarea începe cu un spațiu,
// care intră în cei 75. Nu tăiem niciodată un caracter UTF-8 (ex. „ă” are 2 octeți).
const ttFold = (line) => {
  const out = [];
  let cur = "",
    n = 0;
  for (const ch of line) {
    const b = ttUtf8Len(ch);
    if (n + b > 75) {
      out.push(cur);
      cur = " ";
      n = 1;
    }
    cur += ch;
    n += b;
  }
  out.push(cur);
  return out.join("\r\n");
};

const ttP2 = (n) => String(n).padStart(2, "0");

// Data „AAAA-LL-ZZ” mutată cu `add` zile, în format „AAAALLZZ”.
const ttIcsDate = (d, add = 0) =>
  new Date(Date.parse(d + "T00:00:00Z") + add * DAY).toISOString().slice(0, 10).replace(/-/g, "");

// Data + ora zecimală (ex. 10.5, 24) → „AAAALLZZTHHMMSS”. 24:00 devine 00:00 a doua zi.
const ttIcsLocal = (d, t) => {
  const m = Math.round(t * 60),
    r = ((m % 1440) + 1440) % 1440;
  return ttIcsDate(d, Math.floor(m / 1440)) + "T" + ttP2(Math.floor(r / 60)) + ttP2(r % 60) + "00";
};

const ttIcsUtc = (date) => date.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

const ttAlarm = (trigger) => [
  "BEGIN:VALARM",
  "ACTION:DISPLAY",
  "DESCRIPTION:Memento",
  "TRIGGER:" + trigger,
  "END:VALARM",
];

// Construiește fișierul .ics. Funcție pură: nu citește starea aplicației.
// events: [{ uid, date: "AAAA-LL-ZZ", s, e (ore zecimale) sau allDay: true, summary, location?, alarms?: ["-P1D"] }]
// summary/location sunt text brut (nu HTML). nowDate: momentul exportului (DTSTAMP, în UTC).
function buildIcs(events, nowDate) {
  const stamp = ttIcsUtc(nowDate),
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Orar//RO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  L.push(...TT_VTIMEZONE);
  events.forEach((ev) => {
    L.push("BEGIN:VEVENT", "UID:" + ttIcsText(ev.uid), "DTSTAMP:" + stamp);
    if (ev.allDay) L.push("DTSTART;VALUE=DATE:" + ttIcsDate(ev.date), "DTEND;VALUE=DATE:" + ttIcsDate(ev.date, 1));
    else
      L.push(
        "DTSTART;TZID=" + TT_TZID + ":" + ttIcsLocal(ev.date, ev.s),
        "DTEND;TZID=" + TT_TZID + ":" + ttIcsLocal(ev.date, ev.e),
      );
    L.push("SUMMARY:" + ttIcsText(ev.summary));
    if (ev.location) L.push("LOCATION:" + ttIcsText(ev.location));
    (ev.alarms || []).forEach((a) => L.push(...ttAlarm(a)));
    L.push("END:VEVENT");
  });
  L.push("END:VCALENDAR");
  return L.map(ttFold).join("\r\n") + "\r\n";
}

// Adună evenimentele de exportat din starea curentă (orar + termene).
function ttIcsEvents() {
  const ev = [];
  for (let w = 0; w < NW; w++)
    items(w).forEach((x) => {
      if (x.xc || x.g) return;
      const ex = !!x.xm || !!S.exam[x.od + "|" + x.key];
      if (!(x.k == "Personal" || !off(w, x.d) || ex || x.mv)) return;
      ev.push({
        uid: "tt-" + x.od + "-" + x.key.replace(/[^A-Za-z0-9]+/g, "_") + "@orar.app",
        date: dkey(w, x.d),
        s: x.s,
        e: x.e,
        summary: (ex ? "EXAMEN: " : "") + ttUnesc(nm(x)),
        location: x.r ? ttUnesc(x.r) : "",
        alarms: ex ? ["-P1D", "-PT2H"] : [],
      });
    });
  DL().forEach((q) =>
    ev.push({
      uid: "dl-" + q.id + "@orar.app",
      date: q.d,
      allDay: true,
      summary: "Termen: " + ttUnesc(q.name),
      alarms: ["-PT12H"],
    }),
  );
  return ev;
}

$("icsb").onclick = () => {
  const blob = new Blob([buildIcs(ttIcsEvents(), new Date())], { type: "text/calendar;charset=utf-8" }),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = "orar.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
