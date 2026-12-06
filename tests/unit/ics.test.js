// Exportul .ics (src/js/timetable/ics-export.js): buildIcs e pur, deci îl testăm direct.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("../helpers/load-scripts");

const app = loadScripts(["src/js/timetable/data.js", "src/js/timetable/ics-export.js"]);
const buildIcs = app.get("buildIcs");
const NOW = new Date(Date.UTC(2026, 11, 5, 14, 3, 9));
const ev = (o) => ({ uid: "tt-1@orar.app", date: "2026-10-05", s: 10, e: 12, summary: "Curs", ...o });
const lines = (ics) => ics.split("\r\n");
// Despliază liniile (RFC 5545 §3.1): CRLF urmat de spațiu înseamnă continuare.
const unfold = (ics) => lines(ics.replace(/\r\n /g, ""));
// Proprietățile din VEVENT-uri (VTIMEZONE are și el DTSTART, pe care îl ignorăm aici).
const prop = (ics, name) => {
  const u = unfold(ics);
  return u.slice(u.indexOf("BEGIN:VEVENT")).filter((l) => l.startsWith(name));
};

test("folosește CRLF, se termină cu CRLF și nu are LF singure", () => {
  const ics = buildIcs([ev()], NOW);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal(ics.replace(/\r\n/g, "").includes("\n"), false);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
});

test("plierea: maximum 75 de octeți UTF-8 pe linie, fără caractere rupte", () => {
  const summary = "Teoria și metodologia instruirii / evaluării – ăâîșț ".repeat(6) + "😀".repeat(30);
  const ics = buildIcs([ev({ summary })], NOW);
  for (const l of lines(ics)) {
    assert.ok(Buffer.byteLength(l, "utf8") <= 75, "linie prea lungă: " + l);
    assert.equal(l.includes("�"), false);
    // Nicio jumătate de pereche surogat la capăt de linie.
    assert.equal(/[\uD800-\uDBFF]$/.test(l), false);
  }
  assert.ok(
    lines(ics).some((l) => l.startsWith(" ")),
    "linia lungă trebuie pliată",
  );
  assert.deepEqual(prop(ics, "SUMMARY:"), ["SUMMARY:" + summary]);
});

test("escapează \\ ; , și liniile noi în SUMMARY și LOCATION", () => {
  const ics = buildIcs([ev({ summary: "a\\b;c,d\ne\r\nf", location: "C310; etaj 3, aripa\\B" })], NOW);
  assert.deepEqual(prop(ics, "SUMMARY:"), ["SUMMARY:a\\\\b\\;c\\,d\\ne\\nf"]);
  assert.deepEqual(prop(ics, "LOCATION:"), ["LOCATION:C310\\; etaj 3\\, aripa\\\\B"]);
});

test("UID-urile sunt stabile: depind de eveniment, nu de ordine", () => {
  const a = ev({ uid: "tt-2026-10-05-F_SD_Curs_2_12@orar.app" }),
    b = ev({ uid: "tt-2026-10-06-P_7@orar.app", date: "2026-10-06" });
  const uids = (ics) => prop(ics, "UID:").sort();
  assert.deepEqual(uids(buildIcs([a, b], NOW)), uids(buildIcs([b, a], new Date())));
  assert.deepEqual(uids(buildIcs([a, b], NOW)), ["UID:" + a.uid, "UID:" + b.uid].sort());
});

test("24:00 devine 00:00 a doua zi (și la sfârșit de lună)", () => {
  const ics = buildIcs([ev({ date: "2026-10-31", s: 22.5, e: 24 })], NOW);
  assert.deepEqual(prop(ics, "DTSTART"), ["DTSTART;TZID=Europe/Bucharest:20261031T223000"]);
  assert.deepEqual(prop(ics, "DTEND"), ["DTEND;TZID=Europe/Bucharest:20261101T000000"]);
});

test("minutele nu ajung la 60 din cauza rotunjirii", () => {
  const ics = buildIcs([ev({ s: 9.9999, e: 10.25 })], NOW);
  assert.deepEqual(prop(ics, "DTSTART"), ["DTSTART;TZID=Europe/Bucharest:20261005T100000"]);
  assert.deepEqual(prop(ics, "DTEND"), ["DTEND;TZID=Europe/Bucharest:20261005T101500"]);
});

test("fus orar: VTIMEZONE Europe/Bucharest și TZID pe DTSTART/DTEND", () => {
  const ics = buildIcs([ev()], NOW);
  const u = unfold(ics);
  const i = u.indexOf("BEGIN:VTIMEZONE");
  assert.ok(i > 0 && i < u.indexOf("BEGIN:VEVENT"));
  assert.ok(u.includes("TZID:Europe/Bucharest"));
  assert.ok(u.includes("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU"));
  assert.ok(u.includes("RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU"));
  assert.ok(u.includes("TZOFFSETTO:+0300") && u.includes("TZOFFSETTO:+0200"));
  for (const l of prop(ics, "DTSTART").concat(prop(ics, "DTEND")))
    assert.match(l, /;TZID=Europe\/Bucharest:\d{8}T\d{6}$/);
});

test("DTSTAMP e momentul exportului, în UTC", () => {
  assert.deepEqual(prop(buildIcs([ev()], NOW), "DTSTAMP:"), ["DTSTAMP:20261205T140309Z"]);
});

test("evenimentele de o zi întreagă au DTSTART/DTEND cu VALUE=DATE și alarmele cerute", () => {
  const ics = buildIcs(
    [{ uid: "dl-1@orar.app", date: "2026-12-31", allDay: true, summary: "Termen", alarms: ["-PT12H"] }],
    NOW,
  );
  assert.deepEqual(prop(ics, "DTSTART"), ["DTSTART;VALUE=DATE:20261231"]);
  assert.deepEqual(prop(ics, "DTEND"), ["DTEND;VALUE=DATE:20270101"]);
  assert.deepEqual(prop(ics, "TRIGGER:"), ["TRIGGER:-PT12H"]);
});

test("ttUnesc decodează &amp; ultimul (textul „&lt;” tastat rămâne „&lt;”)", () => {
  const ttUnesc = app.get("ttUnesc");
  assert.equal(ttUnesc("a &amp;lt; b &lt; c &amp; d &quot;x&quot;"), 'a &lt; b < c & d "x"');
});
