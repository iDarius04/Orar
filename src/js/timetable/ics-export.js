// Exportul orarului în calendar (.ics).
$("icsb").onclick = () => {
  const p = (n) => String(n).padStart(2, "0"),
    T = (d, t) => d.replace(/-/g, "") + "T" + p(Math.floor(t)) + p(Math.round((t % 1) * 60)) + "00",
    u = (s) =>
      String(s)
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/([,;\\])/g, "\\$1"),
    al = (m) => ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "TRIGGER:" + m, "END:VALARM"],
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Orar//RO"];
  let n = 0;
  for (let w = 0; w < NW; w++)
    items(w).forEach((x) => {
      if (x.xc || x.g) return;
      const ex = !!x.xm || !!S.exam[x.od + "|" + x.key];
      if (!(x.k == "Personal" || !off(w, x.d) || ex || x.mv)) return;
      const d = dkey(w, x.d);
      L.push(
        "BEGIN:VEVENT",
        "UID:" + d + "-" + x.key + "-" + n++ + "@orar",
        "DTSTAMP:20260101T000000Z",
        "DTSTART:" + T(d, x.s),
        "DTEND:" + T(d, x.e),
        "SUMMARY:" + (ex ? "EXAMEN: " : "") + u(nm(x)),
      );
      if (x.r) L.push("LOCATION:" + u(x.r));
      if (ex) L.push(...al("-P1D"), ...al("-PT2H"));
      L.push("END:VEVENT");
    });
  DL().forEach((q) =>
    L.push(
      "BEGIN:VEVENT",
      "UID:dl-" + q.id + "@orar",
      "DTSTAMP:20260101T000000Z",
      "DTSTART;VALUE=DATE:" + q.d.replace(/-/g, ""),
      "SUMMARY:Termen: " + u(q.name),
      ...al("-PT12H"),
      "END:VEVENT",
    ),
  );
  L.push("END:VCALENDAR");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([L.join("\r\n")], { type: "text/calendar" }));
  a.download = "orar.ics";
  a.click();
};
