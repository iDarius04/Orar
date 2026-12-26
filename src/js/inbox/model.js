// Inbox: ce a venit din afara aplicației și așteaptă să fie verificat (vezi docs/INBOX.md).
// Pe dispozitiv: ce ai trimis din meniul Distribuie al telefonului (sw.js îl lasă în cache-ul „share”) și pozele alese aici.
// În cont: textele trimise de telefon cu o cheie (tabelul inbox). Nimic nu intră în S până nu confirmi.
// IN.loc / IN.rem = [{ id, at, txt, src, img, kind, total, note, err, fresh }]; img = poza încă necitită (/share/<id>.img).
const IN = { loc: [], rem: [], keys: null, key: "", kerr: "", kload: false, now: null },
  IN_CACHE = "share";
const inAll = () => IN.loc.concat(IN.rem).sort((a, b) => b.at - a.at);
// Textul unei liste de ture se deschide în „Lipește turele”, orice altceva în „Adaugă”.
const inIsShifts = (it, today) => it.kind == "shifts" || woParse(it.txt, today).rows.length > 1;
// Ce știm sigur dintr-un element citit din cache, care poate fi vechi sau stricat.
function inClean(q) {
  if (!q || typeof q != "object" || !/^[\w-]{1,60}$/.test(q.id)) return null;
  const s = (x, n) => (typeof x == "string" ? x.trim().slice(0, n) : "");
  const o = { id: q.id, at: num(q.at, 0, 9e15, 0), txt: s(q.txt, 2000), src: s(q.src, 40), note: s(q.note, 300) };
  if (q.img) o.img = 1;
  if (q.fresh) o.fresh = 1;
  if (q.kind == "shifts") o.kind = "shifts";
  if (q.total > 0) o.total = num(q.total, 0, 400, 0);
  return o.txt || o.img || o.note ? o : null;
}
// Turele din program care lipsesc din lista primită, între prima și ultima ei zi: probabil au fost mutate sau scoase.
function inGone(rows) {
  if (!rows.length) return [];
  const ds = rows.map((q) => q.d).sort();
  return woList(ds[0], ds[ds.length - 1]).filter((q) => !rows.some((r) => r.d == q.d && r.s == q.s && r.e == q.e));
}
