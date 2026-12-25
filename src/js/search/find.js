// Căutarea în tot ce ține aplicația: pagini, materii, ore, ture, examene, teme, notițe, jurnal, cheltuieli și zile.
// srFind(text, azi) → [{ g: titlul grupei, sub: rezumatul ei, l: [{ t, s, do, at }] }], fără desenare.
// t și s sunt text brut (nu HTML); do + at = acțiunea din DO și atributele ei (vezi search/search.js).
const SR_PAGES = [
  ["Azi", "azi program zi acum", "nav", { p: "a" }],
  ["Orar", "orar saptamana calendar grila ore", "nav", { p: "t" }],
  ["Muncă", "munca ture tura luna plata ore platite salariu", "nav", { p: "w" }],
  ["Bani", "bani buget cheltuieli", "nav", { p: "m" }],
  ["Sală", "sala antrenament exercitii gym", "nav", { p: "g" }],
  ["Mâncare", "mancare calorii proteine alimente apa", "nav", { p: "n" }],
  ["Jurnal", "jurnal obiceiuri obiective somn citit notite stare", "nav", { p: "j" }],
  ["Absențe și prezență", "absente prezenta facultate registru", "faOpen", { v: "prez" }],
  ["Teme și termene", "teme termene de facut proiecte deadline", "faOpen", { v: "teme" }],
  ["Examene și planul de studiu", "examene sesiune plan de studiu invatat", "faOpen", { v: "ex" }],
  ["Note și medie", "note medie credite bursa", "faOpen", { v: "note" }],
  ["Materii, semigrupe și semestrul II", "materii semigrupa culori semestrul ii 2 orar nou", "faOpen", { v: "mat" }],
  ["Setări: cont și sincronizare", "setari cont email parola sincronizare iesire logout", "seOpen", { v: "cont" }],
  [
    "Setări: tema închisă sau deschisă",
    "setari aspect tema intunecata luminoasa dark light",
    "seOpen",
    { v: "aspect" },
  ],
  [
    "Setări: culori, fundal, carduri, colțuri și spațiere",
    "setari aspect culoare principala accent nuanta categorii design personalizare compact bara laterala",
    "seOpen",
    { v: "aspect" },
  ],
  [
    "Setări: ordinea paginilor și pagina de pornire",
    "setari pagini meniu navigare ascunde ascunse muta porneste cu start",
    "seOpen",
    { v: "pagini" },
  ],
  ["Setări: panourile din Azi", "setari azi tablou panou widget widgeturi", "seOpen", { v: "azi" }],
  ["Personalizează pagina Azi", "azi tablou widget widgeturi muta adauga scoate aranjeaza", "dshEdit", {}],
  ["Setări: ture, pauze și plata pe oră", "setari munca sabloane ture pauza plata pe ora", "seOpen", { v: "munca" }],
  [
    "Setări: echilibrul săptămânii",
    "setari echilibru praguri odihna pauza prea plin avertizari studiu",
    "seOpen",
    { v: "bal" },
  ],
  [
    "Setări: mementouri în calendarul telefonului",
    "setari mementouri alarme notificari calendar ics export",
    "seOpen",
    { v: "cal" },
  ],
  ["Setări: copie de siguranță", "setari copie de siguranta backup import export", "seOpen", { v: "date" }],
];
// Cuvintele căutate → funcție care spune dacă le conține un text. Un cuvânt trebuie să fie începutul unui cuvânt din
// text („tura” nu găsește „Arhitectura”); un cod cu cifre (sala „310”) se caută oriunde.
function srHit(raw) {
  const words = fcAscii(raw)
    .split(/\s+/)
    .filter(Boolean)
    .map(
      (w) =>
        new RegExp((w.length < 3 || !/\d/.test(w) ? "(^|[^a-z0-9])" : "") + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
  return (...texts) => {
    const hay = fcAscii(texts.map(ttUnesc).join(" "));
    return words.length > 0 && words.every((w) => w.test(hay));
  };
}
// Orele și activitățile potrivite, câte un rând pentru fiecare serie: cu data următoare (sau ultima, dacă a trecut).
function srPlan(hit, today) {
  const rows = new Map();
  for (let w = 0; w < NW; w++)
    items(w).forEach((x) => {
      if (x.g || x.xc) return;
      const k = dkey(w, x.d),
        cls = x.k != "Personal",
        ex = cxExam(x);
      // În vacanță și în zilele libere orele nu se țin.
      if (cls && !ex && !x.mv && off(w, x.d)) return;
      const work = !cls && isWorkShift(x) && !isGym(x),
        b = x.r ? fcBld(ttUnesc(x.r)) : null;
      if (
        !hit(
          nm(x),
          x.c != "X" ? x.c : "",
          cls ? x.k : "",
          x.r || "",
          x.t || "",
          b ? b.name : "",
          work ? "tura munca" : "",
          ex ? "examen" : "",
          isGym(x) ? "sala" : "",
        )
      )
        return;
      // Turele sunt activități separate, dar la căutare sunt același lucru; la fel sesiunile de studiu.
      const id = ex ? "x" + k + x.key : work ? "work" : x.c + "|" + ttUnesc(nm(x)) + "|" + x.k,
        r = rows.get(id) || rows.set(id, { x, next: null, last: null, n: 0, cls, ex, work }).get(id),
        at = { k, w, x };
      if (k >= today) {
        if (!r.next) r.next = at;
        r.n++;
      } else r.last = at;
    });
  return [...rows.values()].sort(
    (a, b) =>
      (a.next ? 0 : 1) - (b.next ? 0 : 1) ||
      (a.next && b.next
        ? a.next.k.localeCompare(b.next.k) || a.next.x.s - b.next.x.s
        : b.last.k.localeCompare(a.last.k)),
  );
}
function srFind(raw, today) {
  const text = String(raw || "").trim();
  if (text.length < 2) return [];
  const hit = srHit(text),
    out = [],
    put = (g, l, sub = "", max = 6) =>
      l.length && out.push({ g, sub, more: Math.max(0, l.length - max), l: l.slice(0, max) }),
    when = (k) => cap(kMid(k)) + (Math.abs(azDiff(today, k)) < 7 ? ", " + azWhen(azDiff(today, k)) : "");
  // O zi scrisă („mâine”, „12 decembrie”, „25.01”) deschide orarul acolo.
  const day = ziParse("x " + text, today);
  if (day && day.name == "x" && dayIndex(day.d) >= 0 && dayIndex(day.d) < NW * 7)
    out.push({
      g: "Zi",
      sub: "",
      more: 0,
      l: [{ t: cap(kLong(day.d)), s: "Deschide orarul la ziua asta", do: "ttGo", at: { v: day.d } }],
    });
  const sem = semOf(Math.max(0, Math.min(NW - 1, Math.floor(dayIndex(today) / 7))));
  put(
    "Materii",
    [...new Set([sem, 3 - sem].flatMap((q) => fcSubjects(q)))]
      .filter((c) => hit(fcName(c), C[c] ? c : ""))
      .map((c) => ({ t: ttUnesc(fcName(c)), s: "Prezența și notele", do: "faSubject", at: { v: c } })),
  );
  put(
    "Orar",
    srPlan(hit, today).map((r) => {
      const a = r.next || r.last,
        x = a.x,
        what = r.ex ? "examen" : r.cls ? x.k.toLowerCase() : "";
      return {
        t: ttUnesc(nm(x)) + (what && !(r.ex && !r.cls) ? ", " + what : ""),
        s:
          (r.next ? "" : "Ultima dată: ") +
          when(a.k) +
          ", " +
          ttTime(x) +
          (x.r ? ", " + ttUnesc(x.r) : "") +
          (r.n > 1 ? ". " + cap(plural(r.n, "dată", r.work ? "ture" : "ori")) + " de acum încolo" : ""),
        do: "srOpen",
        at: { d: a.k, key: x.od + "|" + x.key, w: a.w },
      };
    }),
    "",
    8,
  );
  put(
    "De făcut",
    [...tdOpen(), ...tdAll().filter((q) => q.ok)]
      .filter((q) => hit(q.n, q.c ? fcName(q.c) : "", q.c && C[q.c] ? q.c : ""))
      .map((q) => ({
        t: q.n,
        s: q.ok ? "Făcut" : q.d ? "Până " + when(q.d).toLowerCase() : "Fără termen",
        do: "tkOpen",
        at: { v: q.id },
      })),
  );
  put(
    "Notițe la ore",
    Object.entries((S.fac && S.fac.note) || {})
      .filter(([, n]) => hit(n))
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, n]) => {
        const k = key.slice(0, 10),
          w = Math.floor(dayIndex(k) / 7),
          x = w >= 0 && w < NW ? ttFind(key, w) : null;
        return { t: ttUnesc(n), s: (x ? ttUnesc(nm(x)) + ", " : "") + kMid(k), do: "srOpen", at: { d: k, key, w } };
      }),
  );
  put("Jurnal", srJournal(hit));
  const tx = ((S.money && S.money.tx) || [])
    .filter((t) => hit(t.note || "", mcat(t.cat).name))
    .sort((a, b) => b.d.localeCompare(a.d));
  put(
    "Cheltuieli",
    tx.map((t) => ({
      t: (t.note || mcat(t.cat).name) + ", " + lei(t.amt),
      s: cap(kLong(t.d)),
      do: "moTx",
      at: { v: t.id },
    })),
    tx.length > 1
      ? plural(tx.length, "cheltuială", "cheltuieli") + ", " + lei(tx.reduce((s, t) => s + t.amt, 0)) + " în total"
      : "",
  );
  put(
    "Pagini",
    SR_PAGES.filter((q) => hit(q[0], q[1])).map((q) => ({ t: q[0], s: "", do: q[2], at: q[3] })),
  );
  return out;
}
function srJournal(hit) {
  const z = S.zi || {},
    l = [];
  Object.keys(z.d || {}).forEach((k) => {
    const q = z.d[k];
    if (q.ln && hit(q.ln)) l.push({ k, t: ttUnesc(q.ln) });
    ["t0", "t1", "t2"].forEach((f) => q[f] && hit(q[f].x) && l.push({ k, t: ttUnesc(q[f].x) }));
  });
  ziList("note").forEach((q) => hit(q.x) && l.push({ k: q.d, t: ttUnesc(q.x) }));
  return l
    .sort((a, b) => b.k.localeCompare(a.k))
    .map((q) => ({ t: q.t, s: cap(kLong(q.k)), do: "jrGo", at: { v: q.k } }))
    .concat(
      ziList("goal").flatMap((g) =>
        hit(g.n, g.next || "") ? [{ t: ttUnesc(g.n), s: "Obiectiv", do: "nav", at: { p: "j" } }] : [],
      ),
    );
}
