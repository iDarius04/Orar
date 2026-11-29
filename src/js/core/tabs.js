// Comutarea între taburi (Orar, Bani, Mâncare). Tabul ales e ținut minte în localStorage["orar-tab"].
// Pentru un tab nou: un buton în #tabs, un <div> pentru conținut și o linie aici [buton, conținut].
const TABS = { t: ["tT", "tt"], m: ["tM", "mn"], n: ["tN", "nt"] };
function setTab(t) {
  if (!TABS[t]) t = "t";
  mtab = t;
  try {
    localStorage.setItem("orar-tab", t);
  } catch (e) {}
  for (const k in TABS) {
    $(TABS[k][1]).style.display = k == t ? (k == "t" ? "" : "block") : "none";
    $(TABS[k][0]).classList.toggle("on", k == t);
  }
  if (t == "m") mrender();
  if (t == "n") {
    nutRender();
    nutAIpending();
  }
}
for (const k in TABS) $(TABS[k][0]).onclick = () => setTab(k);
