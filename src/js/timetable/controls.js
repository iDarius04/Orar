// Navigare (săptămâni, zile, lună, ecran complet) și comutatoarele din bara de unelte.
// Panourile de jos (#sh, #nsh, .qs din Bani) se comportă ca dialoguri: focusul intră în ele, Tab rămâne
// înăuntru, Escape le închide, pagina din spate nu se derulează, iar la închidere focusul revine de unde a plecat.
const DLGS = [
  { el: () => (!$("sh").hidden ? $("sh") : null), close: () => closeSheet() },
  {
    el: () => (!$("nsh").hidden ? $("nsh") : null),
    close: () => {
      nsheet = null;
      nutSheet();
    },
  },
  {
    el: () => document.querySelector("#mn .qs"),
    close: () => {
      mq = 0;
      keepUI(mrender, ["i:qam", "i:qnt"]);
    },
  },
];
let dlgOpen = -1,
  dlgBack = null,
  dlgLast = null;
// Ultimul element focusat din afara dialogurilor: acolo revine focusul la închidere.
document.addEventListener("focusin", (e) => {
  if (!DLGS.some((d) => d.el() && d.el().contains(e.target))) dlgLast = { el: e.target, key: uiKey(e.target) };
});
const dlgCur = () => DLGS.findIndex((d) => d.el()),
  dlgFocusables = (el) =>
    [...el.querySelectorAll("button,input,select,textarea,a[href],[tabindex]")].filter(
      (x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length,
    );
function dlgSync() {
  const i = dlgCur();
  if (i == dlgOpen) return;
  if (i >= 0 && dlgOpen < 0) dlgBack = dlgLast;
  dlgOpen = i;
  document.documentElement.classList.toggle("dlg-open", i >= 0);
  if (i >= 0) {
    const el = DLGS[i].el();
    if (!el.contains(document.activeElement)) {
      const f = dlgFocusables(el);
      (el.querySelector("[data-first]") || f.find((x) => x.matches("input,textarea,select")) || f[0] || el).focus();
    }
  } else if (dlgBack) {
    let t = dlgBack.el;
    if (!t || !t.isConnected) t = dlgBack.key && uiFind([document.body], dlgBack.key);
    dlgBack = null;
    if (t && t.focus) t.focus({ preventScroll: true });
  }
}
new MutationObserver(dlgSync).observe(document.body, {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ["hidden"],
});
document.addEventListener("keydown", (e) => {
  const i = dlgCur();
  if (i < 0) return;
  if (e.key == "Escape") {
    e.preventDefault();
    e.stopImmediatePropagation();
    DLGS[i].close();
    return;
  }
  if (e.key == "Tab") {
    const el = DLGS[i].el(),
      f = dlgFocusables(el);
    if (!f.length) return;
    const first = f[0],
      last = f[f.length - 1];
    if (!el.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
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
let rzRaf = 0;
window.addEventListener("resize", () => {
  if (!document.body.classList.contains("fs-mode") || rzRaf) return;
  // Cel mult o redesenare pe cadru.
  rzRaf = requestAnimationFrame(() => {
    rzRaf = 0;
    render();
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && dlgOpen < 0 && !document.fullscreenElement && document.body.classList.contains("fs-mode"))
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
