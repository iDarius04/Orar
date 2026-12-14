// Formularul de activitate personală (adăugare rapidă, editare, ștergere).
drawCc();
const flip = (c) => setPick(c, 1 - pk(c, wk));
$("cd").innerHTML = DS.map(
  (d, i) => '<label class="chip"><input type="checkbox" value="' + i + '"> ' + d + "</label>",
).join("");
const tm = (v) => {
    const [h, m] = (v || "0:0").split(":").map(Number);
    return h + m / 60;
  },
  go = (w) => {
    wk = Math.max(0, Math.min(NW - 1, w));
    sel = null;
    if (calOpen) syncCalMonth();
    render();
  };
function clear() {
  ed = null;
  fh = null;
  drawCc();
  $("activityForm").classList.remove("prefilled");
  $("cm").textContent = "";
  $("cn").value = "Muncă";
  $("ck").value = "work";
  $("cs").value = "10:00";
  $("ce").value = "18:00";
  $("cw").value = 0;
  $("cd")
    .querySelectorAll("input")
    .forEach((i) => (i.checked = false));
}
function startQuickAdd(day, rawHour) {
  if (ed) clear();
  const start = Math.max(0, Math.min(23, Math.round(rawHour * 2) / 2)),
    end = Math.min(23.5, start + 1);
  dy = day;
  $("cn").value = "Muncă";
  $("ck").value = "work";
  $("cs").value = hm(start).padStart(5, "0");
  $("ce").value = hm(end).padStart(5, "0");
  $("cw").value = 0;
  $("cd")
    .querySelectorAll("input")
    .forEach((i) => (i.checked = +i.value === day));
  $("cm").textContent =
    "Interval selectat: " +
    D[day] +
    " " +
    fd(dt(wk, day)) +
    " · " +
    hm(start) +
    "–" +
    hm(end) +
    ". Modifică detaliile, apoi apasă Adaugă.";
  $("activityForm").classList.add("prefilled");
  if (document.body.classList.contains("fs-mode")) {
    fsNative = false;
    document.body.classList.remove("fs-mode");
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  render();
  if ($("activityForm").scrollIntoView) $("activityForm").scrollIntoView({ behavior: "smooth", block: "center" });
  // Focusul merge pe nume, ca să poți scrie direct (și ca utilizatorii de tastatură să nu se piardă).
  $("cn").focus({ preventScroll: true });
}
$("ca").onclick = () => {
  const days = [...$("cd").querySelectorAll("input:checked")].map((i) => +i.value),
    s = tm($("cs").value),
    e = tm($("ce").value),
    name = esc($("cn").value.trim() || "Program personal"),
    pa = +$("cw").value,
    o = {
      name,
      kind: $("ck").value == "work" ? "work" : "personal",
      exam: $("ck").value == "exam" ? 1 : 0,
      days,
      s,
      e,
      hue: fh,
    };
  if (!days.length) {
    $("cm").textContent = "Alege cel puțin o zi.";
    return;
  }
  if (!(e > s)) {
    $("cm").textContent = "Ora de final trebuie să fie după ora de început.";
    return;
  }
  if (ed) {
    if (ed.one)
      Object.assign(
        S.one.find((q) => q.id == ed.id),
        o,
      );
    else {
      o.exam = 0;
      const q = S.ser.find((q) => q.id == ed.id);
      if (S.scope == "all") {
        Object.assign(q, o, { par: pa });
        q.ex = {};
      } else q.ex[wkey(wk)] = o;
    }
  } else if (S.scope == "all" && !o.exam) S.ser.push(Object.assign({ id: Date.now(), par: pa, ex: {} }, o));
  else S.one.push(Object.assign({ id: Date.now(), wk: wkey(wk) }, o));
  clear();
  save();
  render();
};
$("cdl").onclick = () => {
  if (!ed) return;
  if (ed.one) S.one = S.one.filter((q) => q.id != ed.id);
  else if (S.scope == "all") S.ser = S.ser.filter((q) => q.id != ed.id);
  else S.ser.find((q) => q.id == ed.id).ex[wkey(wk)] = { del: 1 };
  clear();
  save();
  render();
};
$("cx").onclick = () => {
  clear();
  render();
};
function edit(id) {
  const one = S.one.find((q) => q.id == id),
    q = one || S.ser.find((q) => q.id == id);
  if (!q) return;
  const z = one ? q : q.ex[wkey(wk)] || q;
  ed = { id: q.id, one: !!one };
  $("cn").value = z.name
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
  $("ck").value = z.exam ? "exam" : z.kind || guessKind(z.name);
  $("cs").value = hm(z.s).padStart(5, "0");
  $("ce").value = hm(z.e).padStart(5, "0");
  $("cw").value = q.par || 0;
  fh = z.hue != null ? z.hue : null;
  drawCc();
  $("cd")
    .querySelectorAll("input")
    .forEach((i) => (i.checked = z.days.includes(+i.value)));
  render();
  if ($("ft").scrollIntoView) $("ft").scrollIntoView({ behavior: "smooth" });
}
$("PL").addEventListener("click", (e) => {
  const b = e.target.closest("[data-ed]");
  if (b) edit(+b.dataset.ed);
});
$("cc").addEventListener("click", (e) => {
  const b = e.target.closest(".sw");
  if (!b) return;
  fh = b.dataset.h === "" ? null : +b.dataset.h;
  drawCc();
});
$("CL").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sc]");
  if (!b) return;
  if (b.dataset.h === "") delete S.col[b.dataset.sc];
  else S.col[b.dataset.sc] = +b.dataset.h;
  save();
  render();
});
