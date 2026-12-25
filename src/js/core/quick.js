// Adăugarea rapidă: un text obișnuit devine tură, examen, activitate, temă sau cheltuială.
// „dentist marți la 16” · „tură 12.12 9-18” · „examen SD 25.01 la 9” · „tema 4 FBD vineri” · „35 lei Lidl”
// „dentist marți la 16” → { name, d, s, e }; doar cu zi → { name, d } (termen); fără zi → null (notiță).
// Acceptă: azi, mâine, poimâine, zilele săptămânii, zz.ll, „12 decembrie”; ora ca 16:00, „la 16”, „ora 16” sau 16-18.
function ziParse(raw, today) {
  const map = { ă: "a", â: "a", î: "i", ș: "s", ş: "s", ț: "t", ţ: "t" };
  let txt = raw.normalize("NFC").trim();
  // Aceeași lungime ca originalul, ca să putem tăia din textul cu diacritice.
  const low = () => txt.toLowerCase().replace(/[ăâîșşțţ]/g, (c) => map[c]),
    take = (re) => {
      const m = low().match(re);
      if (m) txt = txt.slice(0, m.index) + " " + txt.slice(m.index + m[0].length);
      return m;
    };
  let d = null,
    m = take(/\b(\d{1,2})[./](\d{1,2})(?![\d:])/);
  if (!m && (m = take(/\b(\d{1,2}) (ian|feb|mar|apr|mai|iun|iul|aug|sep|oct|noi|dec)[a-z]*\b/)))
    m[2] = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "noi", "dec"].indexOf(m[2]) + 1;
  if (m) {
    const of = (y) => y + "-" + azP2(+m[2]) + "-" + azP2(+m[1]),
      ok = (k) => !isNaN(Date.parse(k + "T00:00:00Z")) && azAdd(k, 0) == k;
    let k = of(+today.slice(0, 4));
    if (ok(k) && k < today) k = of(+today.slice(0, 4) + 1);
    if (!ok(k)) return null;
    d = k;
  } else {
    m = take(/\b(poimaine|maine|azi|luni|marti|miercuri|joi|vineri|sambata|duminica)\b/);
    if (!m) return null;
    const near = ["azi", "maine", "poimaine"].indexOf(m[1]),
      wd = ["luni", "marti", "miercuri", "joi", "vineri", "sambata", "duminica"].indexOf(m[1]),
      now = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7;
    d = azAdd(today, near >= 0 ? near : (wd - now + 7) % 7 || 7);
  }
  let s = null,
    e = null;
  if ((m = take(/\b(?:(?:de )?la |ora )?(\d{1,2})(?::(\d\d))?\s*[-–]\s*(\d{1,2})(?::(\d\d))?\b/))) {
    s = +m[1] + (+m[2] || 0) / 60;
    e = +m[3] + (+m[4] || 0) / 60;
  } else if ((m = take(/\b(?:la |ora )*(\d{1,2}):(\d\d)\b/))) s = +m[1] + +m[2] / 60;
  else if ((m = take(/\b(?:la ora|la|ora) (\d{1,2})\b/))) s = +m[1] < 7 ? +m[1] + 12 : +m[1]; // „la 4” = 16:00
  const name = txt.replace(/\s+/g, " ").trim();
  if (!name) return null;
  if (s == null || s >= 24) return { name, d };
  if (e == null || e <= s || e > 24) e = Math.min(24, s + 1);
  return { name, d, s, e };
}
const QK_TYPES = { todo: "De făcut", own: "Activitate", work: "Tură", exam: "Examen", cash: "Cheltuială" };
// Cum mai sunt numite materiile din semestrul I; pentru celelalte se caută numele lor.
const QK_SUBJ = [
  ["BLFP", /\b(blfp|plf|programare logica|programarii logice|prolog|lisp)\b/],
  ["FBD", /\b(fbd|bd|baze de date|bazelor de date)\b/],
  ["SD", /\b(sd|sisteme dinamice)\b/],
  ["TAP", /\b(tap|tehnici avansate|java)\b/],
  ["STAT", /\b(stat|statistica)\b/],
  ["AC", /\b(ac|arhitectura( calculatoarelor)?|asamblare)\b/],
  ["ENG", /\b(eng|engleza)\b/],
  ["PED", /\b(ped|pedagogie|instruirii)\b/],
];
function qkSubject(text, sem) {
  const t = fcAscii(text);
  if (sem == 1) {
    const q = QK_SUBJ.find((x) => x[1].test(t));
    if (q) return q[0];
  }
  return (
    fcSubjects(sem).find((c) => {
      const words = fcAscii(ttUnesc(fcName(c)))
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 4);
      return words.some((w) => new RegExp("\\b" + w.slice(0, 7)).test(t));
    }) || ""
  );
}
// Categoria unei cheltuieli: ca data trecută la același nume, altfel după cuvinte cunoscute.
const QK_CATS = [
  ["groc", /lidl|kaufland|carrefour|mega ?image|profi|auchan|penny|aliment|piata|paine|supermarket/],
  ["trans", /uber|bolt(?! ?food)|taxi|ctp|autobuz|tren|cfr|benzin|motorin|parcare|bilet/],
  ["out", /restaurant|pizza|kfc|mcdo|shaorma|saorma|cafea|cafe|glovo|tazz|bolt ?food|pranz|cina|meniu|burger/],
  ["bills", /chirie|factur|curent|gaz|internet|digi|orange|vodafone|telekom|intretinere|camin/],
  ["health", /farmaci|catena|doctor|medic|dentist|pastile|analize|sala|abonament sala/],
  ["study", /carte|carti|xerox|print|caiet|taxa|rechizite/],
  ["fun", /cinema|film|steam|joc|bere|club|concert|netflix|spotify|bowling/],
  ["shop", /haine|zara|decathlon|emag|pantofi|telefon|ikea|cadou/],
];
function qkCat(note) {
  const n = fcAscii(note).trim(),
    // Doar citim: previzualizarea nu trebuie să creeze S.money.
    m = S.money || {},
    cats = m.cats || MDEF.map((c) => ({ id: c[0], sav: c[3] ? 1 : 0 })),
    has = (id) => cats.some((c) => c.id == id),
    old = n && [...(m.tx || [])].reverse().find((t) => fcAscii(t.note).trim() == n);
  if (old && has(old.cat)) return old.cat;
  const q = QK_CATS.find((x) => x[1].test(n));
  if (q && has(q[0])) return q[0];
  return has("oth") ? "oth" : (cats.find((c) => !c.sav) || cats[0] || { id: "oth" }).id;
}
// Textul → { type, name, d, s, e, h, c, amt, cat }. d lipsește dacă nu ai scris nicio zi.
function quickParse(raw, today, nowH = 0) {
  const text = String(raw || "").trim();
  if (!text) return null;
  const low = fcAscii(text);
  let m = low.match(/((?:\d{1,3}(?:\.\d{3})+|\d+)(?:[.,]\d{1,2})?)\s*(?:de )?(?:lei|ron)\b/);
  if (m) {
    const cut = (text.slice(0, m.index) + " " + text.slice(m.index + m[0].length)).trim(),
      back = /\bieri\b/.test(low),
      p = back ? null : ziParse(cut, today),
      // O zi din viitor nu are sens la o cheltuială: „joi” înseamnă joia trecută.
      d = back ? azAdd(today, -1) : p && p.d ? (p.d > today ? azAdd(p.d, -7) : p.d) : today,
      name = (back ? cut.replace(/\bieri\b/i, " ") : p ? p.name : cut)
        .replace(/^\s*(pe|la|pentru|in|în)\s+/i, "")
        .replace(/\s+/g, " ")
        .trim();
    return { type: "cash", name, amt: mnum(m[1]), d: d > today ? today : d, cat: qkCat(name) };
  }
  // Ora fără zi înseamnă azi (sau mâine, dacă ora a trecut).
  let p = ziParse(text, today);
  if (!p) {
    const q = ziParse(text + " azi", today);
    if (q && q.s != null) p = Object.assign(q, { d: q.s < nowH ? azAdd(today, 1) : today });
  }
  const d = p ? p.d : null,
    name = p ? p.name : text,
    i = d ? dayIndex(d) : -1,
    sem = i >= 0 ? semOf(Math.floor(i / 7)) : semOf(wk),
    timed = !!p && p.s != null;
  if (/\b(tura|ture|munca|lucrez|shift)\b/.test(low) && timed)
    return { type: "work", name: "Muncă", d, s: p.s, e: p.e };
  if (/\b(examen|colocviu|partial|restanta)\b/.test(low) && timed)
    return {
      type: "exam",
      name: cap(name),
      d,
      s: p.s,
      e: p.e == p.s + 1 ? Math.min(24, p.s + 2) : p.e,
      c: qkSubject(name, sem),
    };
  // „până vineri la 12” e un termen, nu o activitate de la 12.
  if (timed && !/\b(tema|proiect|termen|deadline|pana|predat|predare|de facut)\b/.test(low))
    return { type: "own", name: cap(name), d, s: p.s, e: p.e };
  return {
    type: "todo",
    name: cap(name.replace(/\s+(până|pana)(\s+la)?\s*$/i, "").trim() || name),
    d,
    h: timed ? p.s : null,
    c: qkSubject(name, sem),
  };
}
// Salvează rezultatul (după ce l-ai văzut și corectat în panou). Întoarce mesajul de confirmare sau null.
function quickSave(q) {
  const when = q.d ? kMid(q.d) : "";
  if (q.type == "cash") {
    if (!q.amt) return null;
    MD().tx.push({ id: newId(), d: q.d, amt: q.amt, cat: q.cat, note: q.name.slice(0, 60) });
    return "Cheltuială adăugată: " + lei(q.amt);
  }
  if (q.type == "todo") {
    if (!q.name.trim()) return null;
    TD().push(...cleanTodo([{ id: newId(), n: q.name, d: q.d, h: q.h, c: q.c || undefined }]));
    return "Adăugat la De făcut" + (when ? ", până " + when : "");
  }
  const i = q.d ? dayIndex(q.d) : -1;
  if (i < 0 || i >= NW * 7 || !(q.e > q.s)) return null;
  if (q.type == "work")
    return woAdd(q.d, q.s, q.e, q.name || "Muncă") ? "Tură adăugată: " + when : "Tura era deja în program";
  S.one.push({
    id: newId(),
    wk: wkey(Math.floor(i / 7)),
    name: san(q.name.trim() || (q.type == "exam" ? "Examen" : "Activitate"), 80),
    kind: "personal",
    exam: q.type == "exam" ? 1 : 0,
    days: [i % 7],
    s: q.s,
    e: q.e,
    hue: null,
  });
  return (q.type == "exam" ? "Examen adăugat: " : "Adăugat în orar: ") + when + " la " + hm(q.s);
}
