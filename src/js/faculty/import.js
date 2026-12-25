// Citirea orarului lipit din tabelul facultății (www.cs.ubbcluj.ro/files/orar/…/tabelar/IA2.html).
// Coloanele: Ziua | Orele | Frecventa | Sala | Formatia | Tipul | Disciplina | Cadrul didactic.
// Copiat din browser, tabelul are taburi între celule; unele telefoane pun fiecare celulă pe rândul ei.
const FI_DAY = /^(luni|marti|miercuri|joi|vineri|sambata|duminica)\b/,
  FI_DAYS = ["luni", "marti", "miercuri", "joi", "vineri", "sambata", "duminica"],
  FI_HOURS = /^(\d{1,2})(?:[:.](\d\d))?\s*[-–]\s*(\d{1,2})(?:[:.](\d\d))?$/,
  FI_FREQ = /^sapt\.?\s*([12])$/,
  FI_KIND = /^(curs|seminar|laborator|proiect)/,
  FI_TITLE = /\s((?:prof|conf|lect|asist|dr|drd|c\.\s?d|cd|cadru)\b\.?.*)$/i;
// Id stabil din conținut: la o nouă lipire, aceeași oră își păstrează id-ul, deci și absențele și mutările.
function fiId(q) {
  const s = [fcSlug(q.name), q.k, q.d, q.s, q.e, q.par, q.g].join("|");
  let a = 0x811c9dc5,
    b = 0x1000193;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b + c, 0x85ebca6b) >>> 0;
  }
  return 1e15 + (a * 2 ** 18 + (b % 2 ** 18)) + 1;
}
// Un rând din tabel (celulele lui) → oră sau null.
function fiRow(cells) {
  const c = cells.map((x) => x.replace(/\s+/g, " ").trim()),
    low = c.map(fcAscii),
    di = low.findIndex((x) => FI_DAY.test(x)),
    hi = c.findIndex((x) => FI_HOURS.test(x)),
    ki = low.findIndex((x) => FI_KIND.test(x));
  if (di < 0 || hi < 0 || ki < 0) return null;
  const h = c[hi].match(FI_HOURS),
    s = +h[1] + (+h[2] || 0) / 60,
    e = +h[3] + (+h[4] || 0) / 60,
    fi = low.findIndex((x) => FI_FREQ.test(x)),
    // Între oră (sau frecvență) și tip stau sala și formația, în ordinea aceasta.
    mid = c.slice(Math.max(hi, fi) + 1, ki).filter(Boolean),
    grp = mid.length ? mid[mid.length - 1] : "",
    room = mid.length > 1 ? mid[0] : "",
    kind = cap(low[ki].match(FI_KIND)[1]),
    rest = c.slice(ki + 1).filter(Boolean);
  let name = rest[0] || "",
    who = rest[1] || "";
  if (!who && FI_TITLE.test(" " + name)) {
    who = (" " + name).match(FI_TITLE)[1].trim();
    name = name.slice(0, name.length - who.length).trim();
  }
  if (!name || !(e > s) || e > 24) return null;
  const known = fcS4(name),
    sub = grp.match(/\/\s*([12])$/),
    q = {
      name: known ? known[1] : name,
      k: kind,
      d: FI_DAYS.indexOf(low[di].match(FI_DAY)[1]),
      s,
      e,
      par: fi >= 0 ? +low[fi].match(FI_FREQ)[1] : 0,
      t: who,
      r: room,
      g: sub ? sub[1] : "",
      grp,
    };
  q.id = fiId(q);
  // Formațiile altor grupe rămân în listă, dar nebifate.
  q.on = !/\d/.test(grp) || !/^\d/.test(grp) || grp.replace(/\s/g, "").startsWith(FC_GRP);
  return q;
}
// Textul lipit → { rows: [ore], bad: câte rânduri cu zi nu s-au înțeles }.
function fiParse(text) {
  const lines = String(text || "")
      .replace(/\u00a0/g, " ")
      .split(/\r\n|\r|\n/),
    rows = [],
    ids = new Set();
  let bad = 0;
  const push = (cells) => {
    const q = fiRow(cells);
    if (!q) bad++;
    else if (!ids.has(q.id)) {
      ids.add(q.id);
      rows.push(q);
    }
  };
  if (lines.some((l) => /\t|\|/.test(l) && FI_DAY.test(fcAscii(l.replace(/^[\s|]+/, "")))))
    lines.forEach((l) => {
      const t = l.replace(/^\s*\|/, "").replace(/\|\s*$/, "");
      if (FI_DAY.test(fcAscii(t.trim()))) push(t.split(/\t|\|/));
    });
  else if (lines.some((l) => FI_DAY.test(fcAscii(l.trim())) && /\d\s*[-–]\s*\d/.test(l)))
    // Un rând întreg, cu spații între celule.
    lines.forEach((l) => {
      const t = l.trim();
      if (!FI_DAY.test(fcAscii(t))) return;
      const m = t.match(
        /^(\S+)\s+(\d{1,2}(?::\d\d)?\s*[-–]\s*\d{1,2}(?::\d\d)?)\s+(?:(sapt\.?\s*[12])\s+)?(.*?)\s+(\S+)\s+(Curs|Seminar|Laborator|Proiect)\s+(.+)$/i,
      );
      if (m) push([m[1], m[2], m[3] || "", m[4], m[5], m[6], m[7]]);
      else bad++;
    });
  else {
    // Fiecare celulă pe rândul ei: un rând nou începe la fiecare zi a săptămânii.
    let cur = null;
    lines.forEach((l) => {
      const t = l.trim();
      if (!t) return;
      if (FI_DAY.test(fcAscii(t)) && t.length < 12) {
        if (cur) push(cur);
        cur = [t];
      } else if (cur) cur.push(t);
    });
    if (cur) push(cur);
  }
  return { rows: rows.sort((a, b) => a.d - b.d || a.s - b.s), bad };
}
// Înlocuiește orarul semestrului II cu orele alese.
function fiSave(rows) {
  const f = FA();
  f.s2 = cleanFac({ s2: rows.map((q) => Object.assign({}, q, { on: undefined, grp: undefined })) }).s2;
  // Creditele din plan se văd imediat în Note, chiar dacă fișa materiei nu e completată (fcGr).
}
