// Termene limită și adăugarea rapidă de activități/examene.
const DL = () => (S.dl = S.dl || []);
function dlRender() {
  const t = mtoday(),
    el = $("tdl");
  if (el)
    el.innerHTML = DL()
      .slice()
      .sort((a, b) => a.d.localeCompare(b.d))
      .filter((q) => q.d >= t)
      .map(
        (q) =>
          '<div class="mr"><span><b>' +
          q.name +
          "</b> · " +
          q.d.slice(8) +
          "." +
          q.d.slice(5, 7) +
          '</span><button data-i="' +
          q.id +
          '" aria-label="Șterge">✕</button></div>',
      )
      .join("");
}
$("tdb").onclick = () => {
  const d = $("tdd").value,
    n = esc($("tdn").value.trim());
  if (!n || !/^\d{4}-\d\d-\d\d$/.test(d)) return;
  DL().push({ id: Date.now(), name: n, d });
  $("tdn").value = "";
  save();
  render();
};
$("tdl").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) {
    S.dl = DL().filter((q) => q.id != b.dataset.i);
    save();
    render();
  }
};
$("qqb").onclick = () => {
  const d = $("qqd").value,
    i = dayIndex(d),
    s = tm($("qqs").value),
    e = tm($("qqe").value),
    k = $("qqk").value,
    m = $("qqm");
  if (i < 0 || i >= NW * 7) {
    m.textContent = "Data e în afara semestrului.";
    return;
  }
  if (!(e > s)) {
    m.textContent = "Ora de final trebuie să fie după început.";
    return;
  }
  S.one.push({
    id: Date.now(),
    wk: wkey(Math.floor(i / 7)),
    name: esc($("qqn").value.trim() || (k == "exam" ? "Examen" : "Activitate")),
    kind: k == "work" ? "work" : "personal",
    exam: k == "exam" ? 1 : 0,
    days: [i % 7],
    s,
    e,
    hue: null,
  });
  m.textContent = "Adăugat ✓";
  $("qqn").value = "";
  save();
  render();
};
