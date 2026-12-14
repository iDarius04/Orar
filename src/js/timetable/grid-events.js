// Interacțiuni pe grilă: drag & drop pentru laboratoare, click pe blocuri.
const G = $("G");
G.addEventListener("dragstart", (e) => {
  const b = e.target.closest(".lab");
  if (!b) return;
  sel = b.dataset.c;
  e.dataTransfer.setData("text/plain", sel);
  e.dataTransfer.effectAllowed = "move";
  G.querySelectorAll('.ghost[data-c="' + sel + '"]').forEach((g) => (g.style.display = "block"));
});
G.addEventListener("dragover", (e) => {
  const g = e.target.closest(".ghost");
  if (g && g.dataset.c == sel) {
    e.preventDefault();
    g.classList.add("ov");
  }
});
G.addEventListener("dragleave", (e) => {
  const g = e.target.closest(".ghost");
  if (g) g.classList.remove("ov");
});
G.addEventListener("drop", (e) => {
  const g = e.target.closest(".ghost");
  if (g && g.dataset.c == sel) {
    e.preventDefault();
    flip(sel);
  }
});
G.addEventListener("dragend", () => {
  sel = null;
  render();
});
// Tastatură: Enter/Spațiu pe un bloc face același lucru ca un click.
G.addEventListener("keydown", (e) => {
  if (e.key != "Enter" && e.key != " ") return;
  const b = e.target.closest('.b[role="button"]');
  if (!b || b !== e.target) return;
  e.preventDefault();
  b.click();
});
G.addEventListener("click", (e) => {
  const qa = e.target.closest(".qa");
  if (qa) {
    const now = new Date(),
      d = +qa.dataset.qa,
      h = wk * 7 + d == tIdx() ? Math.min(22, now.getHours() + 1) : 10;
    startQuickAdd(d, h);
    return;
  }
  const b = e.target.closest(".b");
  if (b) {
    if (b.classList.contains("ghost")) {
      flip(b.dataset.c);
      return;
    }
    if (b.dataset.x) openSheet(b.dataset.x);
    return;
  }
  const cell = e.target.closest(".dc");
  if (!cell || !G.contains(cell)) return;
  const day = Number(cell.dataset.day),
    base = Number(cell.dataset.start),
    rect = cell.getBoundingClientRect();
  if (!Number.isInteger(day) || day < 0 || day > 6 || !Number.isFinite(base) || !HR || !rect.height) return;
  const raw = base + (e.clientY - rect.top) / HR;
  startQuickAdd(day, raw);
});
