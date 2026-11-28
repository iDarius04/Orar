// Navigare (săptămâni, zile, lună, ecran complet) și comutatoarele din bara de unelte.
document.addEventListener("keydown", (e) => {
  if (e.key == "Escape") closeSheet();
});
$("P").addEventListener("click", (e) => {
  const b = e.target.closest(".opt");
  if (b) setPick(b.dataset.c, +b.dataset.i);
});
$("pv").onclick = () => go(wk - 1);
$("nx").onclick = () => go(wk + 1);
$("ws").onchange = (e) => go(+e.target.value);
$("mcToggle").onclick = () => {
  calOpen = !calOpen;
  if (calOpen) syncCalMonth();
  renderMonth();
  if (calOpen) $("mc").scrollIntoView({ behavior: "smooth", block: "start" });
};
$("mcPrev").onclick = () => {
  calMonth = Math.max(
    MIN_MONTH,
    Date.UTC(new Date(calMonth).getUTCFullYear(), new Date(calMonth).getUTCMonth() - 1, 1),
  );
  renderMonth();
};
$("mcNext").onclick = () => {
  calMonth = Math.min(
    MAX_MONTH,
    Date.UTC(new Date(calMonth).getUTCFullYear(), new Date(calMonth).getUTCMonth() + 1, 1),
  );
  renderMonth();
};
$("mcGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-date]");
  if (!b) return;
  const idx = Math.round((Date.parse(b.dataset.date + "T00:00:00Z") - B0) / DAY);
  if (idx < 0 || idx >= NW * 7) return;
  wk = Math.floor(idx / 7);
  dy = idx % 7;
  syncCalMonth();
  sel = null;
  render();
  $("G").scrollIntoView({ behavior: "smooth", block: "start" });
});
let fsNative = false;
$("fsToggle").onclick = async () => {
  const entering = !document.body.classList.contains("fs-mode");
  if (entering) {
    document.body.classList.add("fs-mode");
    render();
    if (document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
        fsNative = !!document.fullscreenElement;
      } catch (e) {
        fsNative = false;
      }
    }
  } else {
    const wasNative = !!document.fullscreenElement;
    fsNative = false;
    if (wasNative && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch (e) {}
    }
    document.body.classList.remove("fs-mode");
  }
  render();
};
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && fsNative) {
    fsNative = false;
    document.body.classList.remove("fs-mode");
    render();
  }
});
window.addEventListener("resize", () => {
  if (document.body.classList.contains("fs-mode")) render();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.fullscreenElement && document.body.classList.contains("fs-mode"))
    $("fsToggle").click();
});
$("td").onclick = () => {
  toToday();
  if (calOpen) syncCalMonth();
  sel = null;
  render();
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && tIdx() != lastD) {
    lastD = tIdx();
    toToday();
    if (calOpen) syncCalMonth();
    sel = null;
    render();
  }
});
$("dt").onclick = (e) => {
  const b = e.target.closest("[data-d]");
  if (b) {
    dy = +b.dataset.d;
    if (calOpen) syncCalMonth();
    render();
  }
};
if (mob.addEventListener) mob.addEventListener("change", () => render());
$("s1").onclick = () => {
  S.scope = "wk";
  save();
  render();
};
$("s2").onclick = () => {
  S.scope = "all";
  save();
  render();
};
$("tc").onchange = (e) => {
  S.showC = e.target.checked ? 1 : 0;
  save();
  render();
};
document.querySelectorAll("[data-sh]").forEach(
  (b) =>
    (b.onclick = () => {
      const [a, z] = b.dataset.sh.split("-");
      $("cs").value = a;
      $("ce").value = z;
      if ($("cd").querySelectorAll("input:checked").length && !ed) $("ca").click();
      else if (!ed) $("cm").textContent = "Alege zilele, apoi tura (sau apasă Adaugă).";
    }),
);
