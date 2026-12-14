// Editorul orarului: cursuri adăugate, modificate sau scoase din orar, salvate în S.cfg.tt (sincronizat).
// Orarul din data.js rămâne cel implicit: tt.hide ascunde cursuri implicite (după cheie), tt.add adaugă cursuri noi.
// Modificarea unui curs implicit = cheia lui în hide + un element nou în add cu valorile noi.
const TT_KINDS = ["Curs", "Seminar", "Laborator"],
  TT_MAX = 100,
  // Cheile tuturor cursurilor implicite: doar acestea pot fi ascunse.
  TT_KEYS = new Set(
    F.map((f) => "F:" + f[0] + ":" + f[1] + ":" + f[2] + ":" + f[3]).concat(Object.keys(L).map((c) => "L:" + c)),
  );
let TTE = null;
// Validează S.cfg.tt la import/sincronizare (din cleanCfg). Textele ies escapate (san), ca la activitățile personale.
function cleanTT(d) {
  const o = { add: [], hide: [] },
    ids = new Set();
  (Array.isArray(d.add) ? d.add : []).slice(-TT_MAX).forEach((q, i) => {
    if (!q || typeof q != "object") return;
    const c = typeof q.c == "string" && Object.prototype.hasOwnProperty.call(C, q.c) ? q.c : "",
      name = typeof q.name == "string" ? san(q.name.trim(), 80) : "",
      day = num(q.d, 0, 6, null),
      s = num(q.s, 0, 24, null),
      e = num(q.e, 0, 24, null),
      id = Math.floor(num(q.id, 1, 9e15, 1e15 + 3000 + i));
    if ((!name && !c) || !Number.isInteger(day) || s == null || e == null || e <= s || ids.has(id)) return;
    ids.add(id);
    o.add.push({
      id,
      c,
      name,
      k: TT_KINDS.includes(q.k) ? q.k : "Curs",
      d: day,
      s,
      e,
      par: q.par == 1 || q.par == 2 ? +q.par : 0,
      t: typeof q.t == "string" ? san(q.t.trim(), 60) : "",
      r: typeof q.r == "string" ? san(q.r.trim(), 40) : "",
    });
    // of = cheia cursului implicit pe care îl înlocuiește (la editarea unui curs implicit).
    if (TT_KEYS.has(q.of)) o.add[o.add.length - 1].of = q.of;
  });
  if (Array.isArray(d.hide)) o.hide = [...new Set(d.hide.filter((k) => TT_KEYS.has(k)))];
  return o;
}
// S.cfg.tt, creat la prima modificare.
const ttCfg = () => {
    const c = CD();
    if (!c.tt || typeof c.tt != "object") c.tt = {};
    if (!Array.isArray(c.tt.add)) c.tt.add = [];
    if (!Array.isArray(c.tt.hide)) c.tt.hide = [];
    return c.tt;
  },
  ttPar = ["în fiecare săpt.", "doar săpt. impară (S1)", "doar săpt. pară (S2)"],
  ttWhen = (x) => D[x.d] + " " + hm(x.s) + "–" + hm(x.e) + " · " + ttPar[x.par || 0],
  // Cursurile implicite scoase din orar, cu datele lor (la laboratoare: grupa aleasă în săptămâna curentă).
  ttHidden = () =>
    ttGet()
      .hide.map((k) => {
        const p = k.split(":");
        if (p[0] == "L") {
          const v = L[p[1]] && L[p[1]][pk(p[1], wk)];
          return (
            v && {
              key: k,
              c: p[1],
              k: p[1] == "ENG" ? "Seminar" : "Laborator",
              d: v[0],
              s: v[1],
              e: v[1] + 2,
              par: v[2],
            }
          );
        }
        const f = F.find((f) => "F:" + f[0] + ":" + f[1] + ":" + f[2] + ":" + f[3] == k);
        return f && { key: k, c: f[0], k: f[1], d: f[2], s: f[3], e: f[3] + 2, par: f[4] };
      })
      .filter(Boolean);
// Lista de sub orar: cursurile adăugate (Editează) și cele implicite scoase (Readu).
function ttRenderList() {
  const tt = ttGet(),
    hid = ttHidden();
  $("ttL").innerHTML =
    tt.add
      .map(
        (q) =>
          '<div class="pi"><span><b>' +
          nm(ttItem(q)) +
          "</b>" +
          (q.of ? " (modificat)" : "") +
          " · " +
          q.k +
          " · " +
          ttWhen(q) +
          '</span><button type="button" data-tte="' +
          q.id +
          '" aria-label="Editează ' +
          nm(ttItem(q)) +
          '">Editează</button></div>',
      )
      .join("") +
    hid
      .map(
        (x) =>
          '<div class="pi"><span><b>' +
          C[x.c] +
          "</b> · " +
          x.k +
          " · " +
          ttWhen(x) +
          ' · <i>scos din orar</i></span><button type="button" data-ttr="' +
          x.key +
          '" aria-label="Readu în orar ' +
          C[x.c] +
          '">Readu</button></div>',
      )
      .join("");
  $("ttRst").disabled = !tt.add.length && !tt.hide.length;
}
// Formularul de curs, în panoul de jos. x = un curs din orar (editare) sau null (curs nou).
function ttOpenForm(x) {
  SHK = null;
  SHX = null;
  TTE = x ? { key: x.key, uid: x.uid, c: x.c } : {};
  const v = x || { k: "Curs", d: typeof dy == "number" ? dy : 0, s: 10, e: 12, par: 0 };
  $("sht").textContent = x ? "Editează cursul" : "Adaugă curs";
  $("shi").textContent = !x
    ? "Cursul apare în orar în săptămânile alese."
    : x.uid != null
      ? "Modificarea se aplică în fiecare săptămână."
      : "Cursul din orarul inițial e înlocuit cu varianta ta în fiecare săptămână. Îl poți readuce oricând.";
  // Etichete legate prin for=id (nu prin încadrare), ca numele accesibil al listelor să nu includă opțiunile.
  const field = (id, label, control, full) =>
      '<div class="fld' +
      (full ? " full" : "") +
      '"><label for="' +
      id +
      '">' +
      label +
      "</label>" +
      control +
      "</div>",
    choice = (id, opts) =>
      '<select id="' +
      id +
      '">' +
      opts.map((o, i) => '<option value="' + i + '">' + o + "</option>").join("") +
      "</select>",
    text = (id, n) => '<input id="' + id + '" maxlength="' + n + '" autocomplete="off">',
    time = (id) => '<input type="time" id="' + id + '" required>';
  $("shb").innerHTML =
    '<form id="ttF" class="ttf" novalidate>' +
    field("ttn", "Numele cursului", '<input id="ttn" maxlength="80" autocomplete="off" required>', 1) +
    field("ttk", "Tipul", choice("ttk", TT_KINDS)) +
    field("ttd", "Ziua", choice("ttd", D)) +
    field("tts", "De la", time("tts")) +
    field("tte", "Până la", time("tte")) +
    field(
      "ttp",
      "Săptămânile",
      choice("ttp", ["Mereu (în fiecare săpt.)", "Doar săpt. impară (S1)", "Doar săpt. pară (S2)"]),
      1,
    ) +
    field("ttt", "Profesor", text("ttt", 60)) +
    field("ttr", "Sala", text("ttr", 40)) +
    '<div class="acts full"><button type="submit" class="pri">' +
    (x ? "Salvează cursul" : "Adaugă cursul") +
    '</button><button type="button" data-a="cl">Închide</button></div></form><div class="cf" id="shm" aria-live="polite"></div>';
  // Valorile se pun prin .value (nu în HTML), deci textul utilizatorului nu poate strica marcajul.
  $("ttn").value = x ? ttUnesc(nm(x)) : "";
  $("ttk").value = String(Math.max(0, TT_KINDS.indexOf(v.k)));
  $("ttd").value = String(v.d);
  $("tts").value = hm(v.s).padStart(5, "0");
  $("tte").value = hm(v.e).padStart(5, "0");
  $("ttp").value = String(v.par || 0);
  $("ttt").value = x ? ttUnesc(x.t || "") : "";
  $("ttr").value = x ? ttUnesc(x.r || "") : "";
  $("sh").hidden = false;
}
function ttSave() {
  const msg = (t) => ($("shm").textContent = t),
    name = $("ttn").value.trim(),
    s = tm($("tts").value),
    e = tm($("tte").value);
  if (!TTE) return;
  if (!name) return msg("Scrie numele cursului.");
  if (!$("tts").value || !$("tte").value || !(e > s)) return msg("Ora de final trebuie să fie după ora de început.");
  const tt = ttCfg(),
    isNew = TTE.uid == null;
  if (isNew && tt.add.length >= TT_MAX) return msg("Poți adăuga cel mult " + TT_MAX + " cursuri.");
  const rec = cleanTT({
    add: [
      {
        id: isNew ? Date.now() : TTE.uid,
        c: TTE.c || "",
        of: isNew ? TTE.key : (ttGet().add.find((q) => q.id == TTE.uid) || {}).of,
        name,
        k: TT_KINDS[+$("ttk").value],
        d: +$("ttd").value,
        s,
        e,
        par: +$("ttp").value,
        t: $("ttt").value,
        r: $("ttr").value,
      },
    ],
  }).add[0];
  if (!rec) return msg("Verifică datele cursului.");
  if (!isNew) tt.add = tt.add.map((q) => (q.id == rec.id ? rec : q));
  else {
    if (TTE.key && TT_KEYS.has(TTE.key) && !tt.hide.includes(TTE.key)) tt.hide.push(TTE.key);
    tt.add.push(rec);
  }
  TTE = null;
  closeSheet();
  save();
  render();
}
// Scoate un curs din orar (în fiecare săptămână), cu „Anulează” timp de câteva secunde.
function ttDelete(x) {
  const tt = ttCfg(),
    before = JSON.stringify(tt);
  if (x.uid != null) tt.add = tt.add.filter((q) => q.id != x.uid);
  else if (TT_KEYS.has(x.key) && !tt.hide.includes(x.key)) tt.hide.push(x.key);
  closeSheet();
  save();
  render();
  undoToast("Scos din orar: " + ttUnesc(nm(x)), () => {
    CD().tt = JSON.parse(before);
    save();
    render();
  });
}
// Readu: cursul implicit revine, iar copiile lui modificate (of == key) dispar, ca să nu apară de două ori.
function ttRestoreKey(key) {
  const tt = ttCfg();
  tt.hide = tt.hide.filter((k) => k != key);
  tt.add = tt.add.filter((q) => q.of != key);
}
function ttSheetAct(t) {
  const x = SHX;
  if (t == "tted" && x) ttOpenForm(x);
  else if (t == "ttdel" && x) ttDelete(x);
  else if (t == "ttrst") {
    if (S.cfg) delete S.cfg.tt;
    closeSheet();
    save();
    render();
  }
}
$("sh").addEventListener("submit", (e) => {
  if (e.target.id != "ttF") return;
  e.preventDefault();
  ttSave();
});
$("ttAdd").onclick = () => ttOpenForm(null);
// Restabilirea cere confirmare în panoul de jos: se pierd cursurile adăugate și modificările.
$("ttRst").onclick = () => {
  const tt = ttGet();
  SHK = null;
  SHX = null;
  $("sht").textContent = "Restabilești orarul inițial?";
  $("shi").textContent =
    "Cursurile scoase revin, iar cele adăugate sau modificate de tine se șterg (" +
    tt.add.length +
    " adăugate, " +
    tt.hide.length +
    " scoase). Nu se poate anula.";
  $("shb").innerHTML =
    '<div class="acts"><button class="dng" data-a="ttrst">Da, restabilește orarul inițial</button>' +
    '<button data-a="cl" data-first>Închide</button></div>';
  $("sh").hidden = false;
};
$("ttL").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tte],[data-ttr]");
  if (!b) return;
  if (b.dataset.ttr) {
    ttRestoreKey(b.dataset.ttr);
    save();
    render();
    return;
  }
  const q = ttGet().add.find((q) => String(q.id) == b.dataset.tte);
  if (q) ttOpenForm(ttItem(q));
});
