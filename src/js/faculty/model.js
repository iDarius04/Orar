// Facultate: prezențe, note, notițe la ore, semestrul II, clădiri. Datele stau în S.fac, validate de cleanFac():
// S.fac = {
//   abs: [{ id, k: "data|cheia orei", c: materia, t: "Seminar"|"Laborator"|"Curs", st: 1 absent | 2 recuperat, u }],
//   ini: { "materia|tip": { a: absențe fără dată, r: din ele recuperate } },
//   lim: { "materia|tip": câte absențe sunt permise } (altfel se calculează din regula departamentului),
//   gr:  { materia: { cr: credite, ev: "E"|"C", x: 1 = nu intră în medie, g: nota finală, comp: [{ id, n, p, v }] } },
//   note: { "data|cheia orei": "text" }, sg: semigrupa din semestrul II, p2: paritatea primei săptămâni din semestrul II,
//   s2: orele din semestrul II [{ id, c, name, k, d, s, e, par, t, r, g }], pick: { "materia|tip": semigrupa aleasă }
// }
// „Materia” e codul din C (ex. „SD”) sau, pentru cursurile cu nume propriu, numele simplificat (fcSlug).
const FA = () => {
  const f = (S.fac = S.fac || {});
  ["abs", "s2"].forEach((k) => (f[k] = Array.isArray(f[k]) ? f[k] : []));
  ["ini", "lim", "gr", "note", "pick"].forEach((k) => (f[k] = f[k] && typeof f[k] == "object" ? f[k] : {}));
  return f;
};
const FC_KINDS = ["Curs", "Seminar", "Laborator", "Proiect"],
  FC_GRP = "1022",
  // Regula departamentului (hotărârea din 29.04.2020): prezență minimă 75% la seminar și 90% la laborator.
  FC_MIN = { Seminar: 0.75, Laborator: 0.9, Proiect: 0.9 };
// Fără diacritice, litere mici: „Analiză numerică” → „analiza numerica”.
const fcAscii = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[șşȘŞ]/g, "s")
      .replace(/[țţȚŢ]/g, "t")
      .toLowerCase(),
  fcSlug = (s) =>
    fcAscii(ttUnesc(s))
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40),
  // Identitatea materiei pentru o oră din orar.
  fcSid = (x) => x.c || fcSlug(x.nm || x.name) || "?";
// Materiile din planul semestrului 4 (IA, engleză), ca să primească diacritice și credite la lipirea orarului.
const FC_S4 = [
  [/analiza numerica|numerical analysis/, "Analiză numerică", 6, "C"],
  [/big data/, "Introducere în Big Data", 6, "C"],
  [/invatarii automate|machine learning/, "Fundamentele învățării automate", 6, "E"],
  [/metaeuristic|metaheuristic/, "Metaeuristici", 6, "E"],
  [/medii de proiectare|programming environments|environments for/, "Medii de proiectare și programare", 6, "E"],
  [/limba engleza|english language/, "Limba engleză (2)", 3, "C"],
  [/didactica/, "Didactica informaticii", 5, "E", 1],
];
const fcS4 = (name) => {
  const a = fcAscii(name);
  return FC_S4.find((q) => q[0].test(a)) || null;
};
// Numele unei materii după identitate (escapat, ca numele din orar).
function fcName(sid) {
  if (C[sid]) return C[sid];
  const u = ttGet()
    .add.concat(s2Get())
    .find((q) => !q.c && fcSlug(q.name) == sid);
  if (u) return u.name;
  const g = S.fac && S.fac.gr && S.fac.gr[sid];
  return (g && g.nm) || sid.replace(/-/g, " ");
}
// Codul scurt: „SD”, iar pentru un nume propriu inițialele cuvintelor importante („Analiză numerică” → „AN”).
const FC_SMALL = /^(si|de|in|la|cu|din|pentru|a|al|ale|the|of|and|for|to)$/;
function fcCode(x) {
  if (x.c && x.c != "X") return x.c;
  const w = ttUnesc(x.nm || x.name || "")
    .replace(/\(.*?\)/g, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((q) => q && !FC_SMALL.test(fcAscii(q)));
  if (w.length > 1)
    return w
      .slice(0, 5)
      .map((q) => q[0].toUpperCase())
      .join("");
  return (w[0] || "?").slice(0, 5).toUpperCase();
}

// ===== Clădiri =====
// Sala → clădirea și adresa ei. Ordinea contează: DC… înainte de C….
const FC_BLD = [
  [/^\d+\s*\/\s*I+$|^MOS/i, "Clădirea Centrală", "M. Kogălniceanu 1"],
  [/^DC/i, "Cantemir", "T. Mihali 56"],
  [/^[CL]\s?\d/i, "FSEGA", "T. Mihali 58–60"],
  [/^A\s?\d/i, "Avram Iancu", ""],
  [/^(lambda|pi|e)$/i, "Mathematica", "Ploiești 23–25"],
];
function fcBld(room) {
  const r = String(room || "").trim(),
    b = r && FC_BLD.find((q) => q[0].test(r));
  return b ? { name: b[1], addr: b[2] } : null;
}

// ===== Prezență =====
// Toate întâlnirile dintr-un semestru (fără cele ale celeilalte semigrupe), pe materie și tip:
// [{ k, d, s, e, r, w, c, t, free, xc }], în ordinea datei. Zilele libere oficiale contează ca prezent.
function fcMeet(sem) {
  const [a, b] = semWeeks(sem),
    out = [],
    seen = new Set();
  for (let w = a; w <= b; w++) {
    const did = wtype(w) == "did";
    items(w).forEach((x) => {
      if (x.k == "Personal" || x.g || x.xm || (!did && !x.mv)) return;
      if (x.xc && x.mvto) return; // contează copia mutată
      const k = x.od + "|" + x.key,
        free = !x.mv && !!off(w, x.d);
      if (seen.has(k) || (S.exam[k] && !did)) return;
      seen.add(k);
      out.push({ k, d: dkey(w, x.d), s: x.s, e: x.e, r: x.r, w, c: fcSid(x), t: x.k, free, xc: !!x.xc });
    });
  }
  return out.sort((p, q) => p.d.localeCompare(q.d) || p.s - q.s);
}
// Câte absențe permite regula la n întâlniri. null = tipul acesta nu are prezență obligatorie (cursurile).
const fcAllow = (t, n) => (FC_MIN[t] ? Math.max(0, n - Math.ceil(n * FC_MIN[t] - 1e-9)) : null);
const fcAbs = () => (S.fac && Array.isArray(S.fac.abs) ? S.fac.abs : []),
  fcAt = (k) => fcAbs().find((q) => q.k == k) || null;
// Situația pe materie și tip: [{ id: "SD|Laborator", c, t, n, allow, own, abs, rec, left, sq: întâlnirile, ini }].
// abs = absențe care contează, rec = recuperate, left = câte mai poți face (negativ = peste limită).
function fcStand(sem) {
  const f = S.fac || {},
    map = new Map();
  fcMeet(sem).forEach((m) => {
    const id = m.c + "|" + m.t;
    if (!map.has(id)) map.set(id, { id, c: m.c, t: m.t, sq: [] });
    map.get(id).sq.push(m);
  });
  return [...map.values()]
    .map((o) => {
      const n = o.sq.filter((m) => !m.xc).length,
        own = (f.lim || {})[o.id],
        allow = own != null ? own : fcAllow(o.t, n),
        ini = (f.ini || {})[o.id] || { a: 0, r: 0 },
        mine = fcAbs().filter((q) => q.c == o.c && q.t == o.t && fcSemK(q.k) == sem),
        abs = mine.filter((q) => q.st == 1).length + Math.max(0, ini.a - ini.r),
        rec = mine.filter((q) => q.st == 2).length + Math.min(ini.a, ini.r);
      return Object.assign(o, { n, own: own != null, allow, abs, rec, ini, left: allow == null ? null : allow - abs });
    })
    .sort((a, b) => fcName(a.c).localeCompare(fcName(b.c), "ro") || FC_KINDS.indexOf(a.t) - FC_KINDS.indexOf(b.t));
}
const fcSemK = (k) => {
  const i = dayIndex(k.slice(0, 10));
  return i >= 0 && Math.floor(i / 7) >= SEM2W ? 2 : 1;
};
// Situația pentru o oră anume (din orar), sau null dacă nu are prezență obligatorie.
const fcFor = (x, w) => fcStand(semOf(w)).find((q) => q.id == fcSid(x) + "|" + x.k && q.allow != null) || null;
// „mai poți lipsi de 2 ori”, „nu mai poți lipsi”, „peste limită cu 1”.
function fcLeft(q) {
  if (q.allow == null) return q.abs ? plural(q.abs, "absență", "absențe") : "fără limită";
  if (q.left < 0) return "peste limită cu " + -q.left;
  if (!q.left) return q.abs ? "nu mai poți lipsi" : "nu poți lipsi";
  return q.left == 1 ? "mai poți lipsi o dată" : "mai poți lipsi de " + q.left + " ori";
}
// Marchează o întâlnire: st = 0 prezent (șterge marcajul), 1 absent, 2 recuperat/motivat.
function fcMark(m, st) {
  const f = FA(),
    old = f.abs.find((q) => q.k == m.k);
  if (!st) f.abs = f.abs.filter((q) => q.k != m.k);
  else if (old) Object.assign(old, { st, u: Date.now() });
  else f.abs.push({ id: newId(), k: m.k, c: m.c, t: m.t, st, u: Date.now() });
}

// ===== Note =====
// Fișa unei materii: creditele și forma de evaluare vin din planul de învățământ, dacă nu le-ai schimbat.
function fcGr(sid) {
  const g = (S.fac && S.fac.gr && S.fac.gr[sid]) || {},
    d = CRED[sid] || (fcS4(fcName(sid)) || []).slice(2);
  return {
    cr: g.cr != null ? g.cr : d[0] || 0,
    ev: g.ev || d[1] || "E",
    x: g.x != null ? g.x : d[2] ? 1 : 0,
    g: g.g != null ? g.g : null,
    comp: Array.isArray(g.comp) ? g.comp : [],
  };
}
// Media ponderată cu creditele, doar din materiile cu notă care intră în medie.
function fcAvg(list) {
  const a = list.filter((q) => q.g != null && !q.x && q.cr > 0),
    cr = a.reduce((s, q) => s + q.cr, 0);
  return cr ? { avg: a.reduce((s, q) => s + q.g * q.cr, 0) / cr, cr, n: a.length } : null;
}
// Din componente (pondere p%, nota v sau null): cât ai strâns și ce notă îți trebuie la rest ca să ajungi la `target`.
function fcNeed(comp, target) {
  const known = comp.filter((q) => q.v != null),
    rest = comp.filter((q) => q.v == null).reduce((s, q) => s + q.p, 0),
    got = known.reduce((s, q) => s + q.v * q.p, 0) / 100,
    all = comp.reduce((s, q) => s + q.p, 0);
  if (!rest) return { got, rest: 0, all, need: null };
  return { got, rest, all, need: Math.ceil(((target - got) * 100 * 100) / rest - 1e-6) / 100 };
}
// Materiile unui semestru, în ordinea numelui: [sid].
function fcSubjects(sem) {
  const s = new Set();
  if (sem == 1) {
    F.forEach((f) => s.add(f[0]));
    Object.keys(L).forEach((c) => s.add(c));
    const hid = new Set(ttGet().hide);
    // O materie dispare doar dacă toate orele ei au fost scoase și nu are altele adăugate.
    [...s].forEach((c) => {
      const all = F.filter((f) => f[0] == c)
        .map((f) => "F:" + f[0] + ":" + f[1] + ":" + f[2] + ":" + f[3])
        .concat(L[c] ? ["L:" + c] : []);
      if (all.every((k) => hid.has(k))) s.delete(c);
    });
    ttGet().add.forEach((u) => s.add(fcSid(ttItem(u))));
  } else s2Get().forEach((u) => s.add(fcSid(ttItem(u))));
  return [...s].sort((a, b) => fcName(a).localeCompare(fcName(b), "ro"));
}

// ===== Validarea la import și sincronizare (din clean(), core/backup.js) =====
function cleanFac(d) {
  const o = { abs: [], ini: {}, lim: {}, gr: {}, note: {}, s2: [], pick: {} },
    id = (q, i, base) => Math.floor(num(q.id, 1, 9e15, 1e15 + base + i)),
    kRe = /^\d{4}-\d\d-\d\d\|[FLU]:[\w:.-]{1,60}$/,
    cRe = /^[\w?-]{1,40}$/,
    ctRe = /^[\w?-]{1,40}\|(Curs|Seminar|Laborator|Proiect)$/,
    obj = (x) => (x && typeof x == "object" && !Array.isArray(x) ? x : {}),
    ks = new Set();
  o.sg = d.sg == 1 ? 1 : 2;
  o.p2 = d.p2 == 2 ? 2 : 1;
  (Array.isArray(d.abs) ? d.abs : []).slice(-600).forEach((q, i) => {
    if (!q || !kRe.test(q.k) || !cRe.test(q.c) || !FC_KINDS.includes(q.t) || ks.has(q.k)) return;
    if (dayIndex(q.k.slice(0, 10)) < 0) return;
    ks.add(q.k);
    o.abs.push({ id: id(q, i, 5000), k: q.k, c: q.c, t: q.t, st: q.st == 2 ? 2 : 1, u: num(q.u, 0, 9e15, 0) });
  });
  for (const k in obj(d.ini)) {
    const q = obj(d.ini[k]),
      a = Math.floor(num(q.a, 0, 30, 0));
    if (ctRe.test(k) && a) o.ini[k] = { a, r: Math.min(a, Math.floor(num(q.r, 0, 30, 0))) };
  }
  for (const k in obj(d.lim)) {
    const n = d.lim[k] == null ? null : num(d.lim[k], 0, 30, null);
    if (ctRe.test(k) && n != null) o.lim[k] = Math.floor(n);
  }
  for (const k in obj(d.gr)) {
    if (!cRe.test(k)) continue;
    const q = obj(d.gr[k]),
      r = {},
      grade = (v) => (v == null || v === "" ? null : num(v, 1, 10, null));
    if (q.cr != null) r.cr = num(q.cr, 0, 30, 0);
    if (q.ev == "E" || q.ev == "C") r.ev = q.ev;
    if (q.x != null) r.x = q.x ? 1 : 0;
    if (grade(q.g) != null) r.g = grade(q.g);
    if (typeof q.nm == "string") r.nm = san(q.nm, 80);
    if (Array.isArray(q.comp) && q.comp.length)
      r.comp = q.comp.slice(0, 12).map((c, i) => ({
        id: id(c || {}, i, 6000),
        n: san((c || {}).n || "Parte", 40),
        p: num((c || {}).p, 0, 100, 0),
        v: grade((c || {}).v),
      }));
    if (Object.keys(r).length) o.gr[k] = r;
  }
  for (const k of Object.keys(obj(d.note)).slice(-400))
    if (kRe.test(k) && typeof d.note[k] == "string" && d.note[k].trim()) o.note[k] = san(d.note[k].trim(), 280);
  const ids = new Set();
  (Array.isArray(d.s2) ? d.s2 : []).slice(0, 120).forEach((q, i) => {
    if (!q || typeof q != "object") return;
    const s = num(q.s, 0, 24, null),
      e = num(q.e, 0, 24, null),
      day = num(q.d, 0, 6, null),
      n = id(q, i, 7000),
      name = san(String(q.name || "").trim(), 80);
    if (!name || !Number.isInteger(day) || s == null || e == null || e <= s || ids.has(n)) return;
    ids.add(n);
    o.s2.push({
      id: n,
      name,
      k: FC_KINDS.includes(q.k) ? q.k : "Curs",
      d: day,
      s,
      e,
      par: q.par == 1 || q.par == 2 ? +q.par : 0,
      t: san(String(q.t || "").trim(), 60),
      r: san(String(q.r || "").trim(), 40),
      g: q.g == 1 || q.g == 2 ? String(q.g) : "",
    });
  });
  for (const k in obj(d.pick)) if (d.pick[k] == 1 || d.pick[k] == 2) o.pick[san(k, 100)] = String(d.pick[k]);
  return o;
}
