// Mâncare: acțiunile utilizatorului (navigare pe zile, jurnal, alimente, obiective, apă).
// Redesenarea păstrează focusul, obiectivele scrise și secțiunile <details> deschise (keepUI din core/tabs.js).
const nutDone = () => {
  save();
  keepUI(nutRender, [], ["nt"]);
  nutSheet();
};
// Ștergerile se pot anula din mesajul de jos: punem înapoi starea Mâncare de dinainte.
const nutUndo = (msg, snap) =>
  undoToast(msg, () => {
    S.food = JSON.parse(snap);
    nutDone();
  });
$("nt").onclick = (ev) => {
  const b = ev.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act,
    f = ND();
  if (a == "prev" || a == "next") nday = nshift(nday, a == "prev" ? -1 : 1);
  else if (a == "today") nday = mtoday();
  else if (a == "add") nsheet = { mode: "pick", meal: b.dataset.meal };
  else if (a == "edit") {
    const e = f.log.find((x) => x.id == b.dataset.id);
    if (e)
      nsheet = e.txt
        ? { mode: "txt", meal: e.meal, entry: e.id }
        : { mode: "qty", item: e.item, meal: e.meal, entry: e.id };
  } else if (a == "food") nsheet = { mode: "food", id: +b.dataset.id };
  else if (a == "newfood") nsheet = { mode: "food" };
  else if (a == "copy") {
    nutCopyDay(nshift(nday, -1), nday);
    return nutDone();
  } else if (a == "water") {
    const n = +b.dataset.n,
      cur = f.water[nday] || 0,
      v = n == cur ? n - 1 : n;
    if (v > 0) f.water[nday] = Math.min(50, v);
    else delete f.water[nday];
    return nutDone();
  }
  keepUI(nutRender, [], ["nt"]);
  nutSheet();
  if (nsheet && nsheet.mode == "pick") $("nq").focus();
};
$("nt").onchange = (ev) => {
  const k = ev.target.dataset.goal;
  if (!k) return;
  const v = nutNum(ev.target.value, 20000);
  if (v != null) ND().goal[k] = v;
  save();
  // După „change" focusul trece la câmpul următor; redesenăm după asta ca să-l păstrăm.
  setTimeout(() => keepUI(nutRender, ["g:" + k], ["nt"]));
};
$("nsh").oninput = (ev) => {
  if (ev.target.id == "nq") nutPickList();
  if (ev.target.id == "nqq") nutPreview();
};
$("nsh").onclick = (ev) => {
  if (ev.target.id == "nsh") {
    nsheet = null;
    return nutSheet();
  }
  const b = ev.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act,
    f = ND(),
    s = nsheet;
  if (a == "close") nsheet = null;
  else if (a == "back") nsheet = { mode: "pick", meal: s.meal };
  else if (a == "txt") nsheet = { mode: "txt", meal: s.meal, txt: $("nq").value.trim() };
  else if (a == "savetxt" || a == "ai") {
    const txt = $("ntx").value.trim().slice(0, 300),
      meal = $("nqm").value,
      v = nutVals({ kcal: $("nvkcal").value, p: $("nvp").value, c: $("nvc").value, f: $("nvf").value });
    if (!txt) return $("ntx").focus();
    let e = s.entry && f.log.find((x) => x.id == s.entry);
    if (!e) f.log.push((e = { id: nid(), d: nday }));
    const same = (x, y) => JSON.stringify(x || null) == JSON.stringify(y || null),
      txtChanged = e.txt != txt;
    Object.assign(e, { meal, txt });
    if (a == "ai" || (e.ai && txtChanged && same(v, e.v))) {
      // Recalculare: valorile vechi ale AI-ului nu mai corespund textului.
      delete e.v;
      delete e.ai;
      delete e.note;
    } else if (!same(v, e.v)) {
      // Valori scrise de mână: nu mai sunt ale AI-ului.
      delete e.ai;
      delete e.note;
      if (v) e.v = v;
      else delete e.v;
    }
    nsheet = null;
    nutDone();
    if (!e.v) {
      nutAIfail.delete(e.id);
      nutAI(e.id);
    }
    return;
  } else if (a == "pick") nsheet = { mode: "qty", item: +b.dataset.id, meal: s.meal };
  else if (a == "newfood") nsheet = { mode: "food", meal: s && s.meal };
  else if (a == "saveq") {
    const q = nutNum($("nqq").value, 10000),
      meal = $("nqm").value;
    if (!q) return $("nqq").focus();
    const e = s.entry && f.log.find((x) => x.id == s.entry);
    if (e) Object.assign(e, { q, meal });
    else f.log.push({ id: nid(), d: nday, meal, item: s.item, q });
    nsheet = null;
    return nutDone();
  } else if (a == "delq") {
    const snap = JSON.stringify(f);
    f.log = f.log.filter((x) => x.id != s.entry);
    nsheet = null;
    nutDone();
    return nutUndo("Șters din jurnal", snap);
  } else if (a == "savefood") {
    const name = $("nfn").value.trim().slice(0, 60),
      v = {};
    if (!name) {
      $("nfm").textContent = "Scrie un nume.";
      return $("nfn").focus();
    }
    ["kcal", "p", "c", "f"].forEach((k) => (v[k] = nutNum($("nf" + k).value, 10000) || 0));
    const it = (s.id && nutFood(s.id)) || { id: nid() };
    Object.assign(it, v, { name, per: $("nfper").value == "buc" ? "buc" : "100g" });
    if ($("nffav").checked) it.fav = 1;
    else delete it.fav;
    if (!s.id) f.items.push(it);
    // Un aliment nou creat din „Adaugă la …” trece direct la cantitate.
    nsheet = !s.id && s.meal ? { mode: "qty", item: it.id, meal: s.meal } : null;
    return nutDone();
  } else if (a == "delfood") {
    // Dacă alimentul apare în jurnal, doar îl ascundem, ca zilele trecute să-și păstreze caloriile.
    const snap = JSON.stringify(f);
    if (f.log.some((e) => e.item == s.id)) nutFood(s.id).del = 1;
    else f.items = f.items.filter((x) => x.id != s.id);
    nsheet = null;
    nutDone();
    return nutUndo("Aliment șters", snap);
  }
  nutSheet();
  if (nsheet && nsheet.mode == "pick") $("nq").focus();
};
