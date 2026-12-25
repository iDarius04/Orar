// Tema (întunecată, luminoasă sau ca dispozitivul) și aspectul din core/look.js, puse pe <html> înaintea foilor de stil,
// ca pagina să nu clipească. Tema și bara laterală strânsă țin de dispozitiv; aspectul se sincronizează.
// localStorage poate fi blocat sau poate avea altceva în el: pagina pornește oricum, cu valorile de la început.
// Blocat = orice citire dă eroare. Atunci îl înlocuim cu unul care ține cât e deschisă pagina, ca restul codului să meargă.
try {
  void window.localStorage;
} catch (e) {
  const m = new Map();
  Object.defineProperty(window, "localStorage", {
    value: {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => void m.set(k, String(v)),
      removeItem: (k) => void m.delete(k),
      key: (i) => [...m.keys()][i] ?? null,
      get length() {
        return m.size;
      },
    },
  });
}
const thRead = (k) => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  thSave = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  },
  thDark = matchMedia("(prefers-color-scheme: dark)"),
  // Luminozitatea și croma lui --desk din base.css, pentru bara de sus a telefonului (verificate în look.spec.js).
  TH_DESK = { dark: [0.155, 0.012], light: [0.95, 0.008] };
let thNow = thRead("orar-theme"),
  thHue = LK_DEF.ac;
const thGet = () => (thNow == "light" || thNow == "auto" ? thNow : "dark"),
  thIsDark = () => thGet() == "dark" || (thGet() == "auto" && thDark.matches);
function thApply() {
  document.documentElement.dataset.theme = thIsDark() ? "dark" : "light";
  thBar();
}
function thSet(t) {
  thNow = t;
  thSave("orar-theme", t);
  thApply();
}
// theme-color = culoarea fundalului. Nu primește oklch() pe orice telefon, deci e calculată aici ca #rrggbb.
function thBar() {
  const m = document.querySelector('meta[name="theme-color"]'),
    [l, c] = TH_DESK[thIsDark() ? "dark" : "light"],
    u = (thHue * Math.PI) / 180,
    a = c * Math.cos(u),
    b = c * Math.sin(u),
    [p, q, r] = [
      l + 0.3963377774 * a + 0.2158037573 * b,
      l - 0.1055613458 * a - 0.0638541728 * b,
      l - 0.0894841775 * a - 1.291485548 * b,
    ].map((x) => x ** 3),
    hex = (x) =>
      Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))
        .toString(16)
        .padStart(2, "0");
  if (m)
    m.content =
      "#" +
      hex(4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * r) +
      hex(-1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * r) +
      hex(-0.0041960863 * p - 0.7034186147 * q + 1.707614701 * r);
}
let lkOn = {},
  lkNow = "",
  lkDraft = null;
// Aspectul pe <html>: nuanțele ca variabile, restul ca atribute data-*, citite din base.css.
function lkApply(d) {
  const o = lkFull(d),
    r = document.documentElement;
  lkOn = d;
  ["bg", "cd", "rd", "dn", "gl"].forEach((k) => (r.dataset[k] = o[k]));
  r.toggleAttribute("data-mono", o.ac < 0);
  thHue = o.ac < 0 ? LK_GREY : o.ac;
  r.style.setProperty("--ah", thHue);
  for (const c in LK_K) r.style.setProperty("--h-" + c, o.k[c]);
  thBar();
}
// Pune aspectul din stare pe pagină și în copia de pe dispozitiv, doar când s-a schimbat (chemată din render()).
function lkSync(look) {
  if (lkDraft) return;
  const j = JSON.stringify(cleanLook(look));
  if (j == lkNow) return;
  lkNow = j;
  lkApply(JSON.parse(j));
  thSave("orar-look", j);
}
// Arată un aspect care încă se alege (cât tragi de un cursor), fără să-l salveze. null = gata: la următoarea redesenare
// revine cel din stare.
function lkTry(look) {
  lkDraft = look;
  lkNow = "";
  if (look) lkApply(look);
}
// Bara laterală strânsă (doar pictograme), pe ecran mare. Cât timp n-ai ales tu, e strânsă pe un ecran îngust.
const railMid = matchMedia("(min-width: 900px) and (max-width: 1099px)"),
  railGet = () => document.documentElement.hasAttribute("data-mini"),
  railAuto = () =>
    document.documentElement.toggleAttribute("data-mini", (thRead("orar-rail") || +railMid.matches) == 1);
function railSet(mini) {
  thSave("orar-rail", mini ? "1" : "0");
  document.documentElement.toggleAttribute("data-mini", mini);
}
railAuto();
thApply();
try {
  lkSync(JSON.parse(thRead("orar-look")));
} catch (e) {
  lkSync({});
}
if (thDark.addEventListener) thDark.addEventListener("change", thApply);
// Pe hârtie: mereu tema luminoasă, fără desenul din fundal.
window.addEventListener("beforeprint", () =>
  Object.assign(document.documentElement.dataset, { theme: "light", bg: "simplu" }),
);
window.addEventListener("afterprint", () => {
  thApply();
  lkApply(lkOn);
});
