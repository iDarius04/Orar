// Pagina Azi: antetul zilei, panourile și grila de widgeturi. Fiecare widget își desenează conținutul în fișierele w-*.js,
// prin WGD.<felul> = (z, o, b, w) => HTML sau { b: HTML, n: titlul, s: subtitlul, tn: culoarea }.
//   z = azSummary(acum) (today/model.js), o = opțiunile (wgOpts), w = widgetul din stare,
//   b = { w: coloane, h: rânduri, ph: pe telefon, half: jumătate de telefon }: cât loc are, ca să alegi ce arăți.
// Aranjarea panoului e în dash/edit.js, galeria și lista panourilor în dash/gallery.js.
const WGD = {},
  // ed = modul de aranjare, b = panoul deschis (ținut minte pe dispozitiv), drag = tragerea în curs (dash/edit.js),
  // hot = widgetul luminat scurt după ce l-ai adăugat, z = calculele ultimei desenări.
  DSH = { ed: false, b: +localStorage.getItem("orar-board") || 1, drag: null, hot: 0, z: null };
const dshPhone = matchMedia("(max-width: 699px)"),
  dshMid = matchMedia("(max-width: 1159px)"),
  // Coloanele grilei: 12 pe ecran mare, 6 pe unul mediu, 2 pe telefon.
  dshCols = () => (dshPhone.matches ? 2 : dshMid.matches ? 6 : WG_COLS),
  dshBoard = () => (bdGet(DSH.b) || bdList()[0]).id,
  // Widgeturile care se văd acum. Cele ascunse pe telefon apar doar la aranjat.
  dshShown = () => wgList(dshBoard()).filter((w) => WG[w.t] && (DSH.ed || !dshPhone.matches || w.p != 3));
// Rezultatul unui calcul folosit de mai multe widgeturi, ținut minte cât durează o redesenare.
const wgMemo = (z, k, fn) => {
  const m = (z.memo = z.memo || {});
  return k in m ? m[k] : (m[k] = fn());
};
// Mesajul unui widget fără date: ce lipsește și ce poți face.
const wgEmpty = (text, action = "") => `<div class="wge"><p>${text}</p>${action}</div>`;
// Numele widgetului, text brut: al tău sau al felului.
const wgName = (w) => w.n || WG[w.t].n;
// Cât loc are widgetul, în coloane de ecran mare: una din 6 e cât o coloană și jumătate din 12.
const wgBox = (p, cols) =>
  cols == 2
    ? { w: p.w * 2, h: p.w == 2 ? p.q.h : Math.min(p.q.h, 2), ph: true, half: p.w == 1 }
    : { w: cols == WG_COLS ? p.w : Math.round(p.w * 1.47), h: p.h, ph: false, half: false };
// Titlul e buton: deschide pagina din care vin datele.
function wgGoAt(w) {
  const [act, v] = WG[w.t].go;
  return `data-do="${act}" ${act == "nav" ? `data-p="${v}"` : v ? `data-v="${v}"` : `data-id="${w.id}"`}`;
}
// Conținutul unui widget. O greșeală într-unul nu strică pagina.
function wgDraw(w, z, b) {
  try {
    const r = WGD[w.t](z, wgOpts(w), b, w);
    return typeof r == "string" ? { b: r } : r;
  } catch (e) {
    console.error(e);
    return { b: wgEmpty("Widgetul nu s-a putut afișa.") };
  }
}
// Un widget la locul lui p (vezi wgLay). ed = cu mânerul și butoanele de aranjare, iar conținutul doar de văzut.
function wgHtml(p, z, cols, ed = DSH.ed) {
  const w = p.q,
    g = WG[w.t],
    b = wgBox(p, cols),
    r = wgDraw(w, z, b),
    title = w.n ? esc(w.n) : r.n || g.n,
    tn = w.c != null ? `--tn:oklch(var(--k-l) var(--k-c) ${w.c});` : vzT(r.tn || g.tn),
    d = ed && DSH.drag && DSH.drag.id == w.id ? DSH.drag : null,
    cls = [
      "wg card w-" + w.t,
      b.half ? "half" : "",
      !b.ph && p.h == 1 ? "one" : "",
      DSH.hot == w.id ? "hot" : "",
      ed && b.ph && w.p == 3 ? "off" : "",
      d ? (d.k == "mv" ? "lift" : "sizing") : "",
    ];
  return `<section class="${cls.filter(Boolean).join(" ")}" data-k="wg${w.id}" data-id="${w.id}" style="--x:${p.x + 1};--y:${p.y + 1};--w:${p.w};--h:${p.h};${tn}${d ? dshLift(d) : ""}" aria-labelledby="wgt${w.id}"><header class="wgh">${
    ed
      ? wgTools(w, title, b)
      : `<h2 id="wgt${w.id}"><button type="button" class="hbtn" ${wgGoAt(w)}>${title}</button>${r.s ? `<small>${r.s}</small>` : ""}</h2><span class="wgi" aria-hidden="true">${ic(g.i)}</span>`
  }</header>${ed && b.ph ? "" : `<div class="wgb"${ed ? " inert" : ""}>${r.b}</div>`}${ed ? wgCorner(w, b, d) : ""}</section>`;
}
// Locurile widgeturilor, în ordinea din listă. În timpul unei trageri, cele de după ea.
function dshPlaces(list, cols) {
  const d = DSH.drag,
    q = d && list.find((w) => w.id == d.id),
    rest = list.filter((w) => w != q),
    lay = wgLay(
      !q
        ? list
        : d.k == "mv"
          ? [...rest.slice(0, d.at), q, ...rest.slice(d.at)]
          : list.map((w) => (w == q ? Object.assign({}, w, { w: d.w, h: d.h }) : w)),
      cols,
    ),
    by = new Map(lay.map((p) => [p.q.id, p]));
  return list.map((w) => by.get(w.id));
}
// Panourile, dacă ai mai multe sau când aranjezi.
function dshTabs(cur) {
  const l = bdList();
  if (l.length < 2 && !DSH.ed) return "";
  return `<div class="subs" role="group" aria-label="Panourile">${l
    .map(
      (q) =>
        `<button type="button" data-k="bt${q.id}" data-do="bdGo" data-v="${q.id}"${q.id == cur ? ' aria-current="page"' : ""}>${esc(q.n)}</button>`,
    )
    .join(
      "",
    )}${DSH.ed ? `<button type="button" class="bdn" data-k="btn" data-do="bdNew">${ic("plus")}Panou nou</button>` : ""}</div>`;
}
function dshRender() {
  dshRefit();
  const z = (DSH.z = azSummary(new Date())),
    b = dshBoard(),
    cols = dshCols(),
    places = dshPlaces(dshShown(), cols),
    to = DSH.drag && DSH.drag.k == "mv" && places.find((p) => p.q.id == DSH.drag.id);
  paint(
    $("az"),
    `<header class="ph"><div class="tt"><h1>${z.date}</h1><p class="sub">${cap(z.free && z.wl != z.free ? z.free + ", " + z.wl : z.wl || "în afara anului universitar")}</p></div>${
      DSH.ed ? "" : `<div class="tools">${btn("dshEdit", ic("aranj") + "Personalizează")}</div>`
    }</header>${DSH.ed ? "" : `<p class="say">${z.say}</p>`}${dshTabs(b)}${DSH.ed ? dshBar() : ""}${
      places.length
        ? `<div class="dsh${DSH.ed ? " ed" : ""}" data-k="b${b}" style="--cols:${cols}">${places.map((p) => wgHtml(p, z, cols)).join("")}${
            to
              ? `<div class="wgp" data-k="wgp" style="--x:${to.x + 1};--y:${to.y + 1};--w:${to.w};--h:${to.h}"></div>`
              : ""
          }</div>`
        : dshNone(b)
    }`,
  );
}
// Un panou fără nimic de arătat: gol (pui un widget sau un tablou gata făcut) ori cu tot ce are ascuns pe telefon.
const dshNone = (b) =>
  wgList(b).some((w) => WG[w.t])
    ? `<section class="card dshe" data-k="b${b}"><h2>Nimic de arătat pe telefon</h2><p>Widgeturile de pe panoul „${esc(bdGet(b).n)}” sunt ascunse pe telefon. Le găsești la „Personalizează”.</p></section>`
    : `<section class="card dshe" data-k="b${b}"><h2>Panoul „${esc(bdGet(b).n)}” e gol</h2><p>Pune pe el widgeturile de care ai nevoie sau pornește de la un tablou gata făcut.</p><p class="rowb">${btn("wgNew", ic("plus") + "Adaugă un widget", "", "pri")}${btn("bdOpen", "Alege un tablou gata făcut")}</p></section>`;
// Deschide un panou și îl ține minte pe dispozitiv.
function dshGo(id) {
  DSH.b = +id;
  try {
    localStorage.setItem("orar-board", DSH.b);
  } catch (e) {}
}
DO.bdGo = (el) => {
  dshGo(el.dataset.v);
  render();
  window.scrollTo(0, 0);
};
// Altă mărime de ecran = alt număr de coloane.
[dshPhone, dshMid].forEach((m) =>
  m.addEventListener("change", () => {
    dshDrop(false);
    if (mtab == "a") render();
  }),
);
