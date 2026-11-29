// Validarea datelor (clean), export/import JSON și setări.
const san = (s) =>
  String(s == null ? "" : s)
    .slice(0, 80)
    .replace(/&(?!amp;|lt;|gt;|quot;)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const num = (v, a, b, d) => {
  v = +v;
  return isFinite(v) && v >= a && v <= b ? v : d;
};
const isK = (k) => typeof k == "string" && /^\d{4}-\d\d-\d\d$/.test(k);
function clean(d) {
  if (!d || typeof d != "object") throw new Error("format necunoscut");
  d = migrate(JSON.parse(JSON.stringify(d)));
  const o = {
    v: 6,
    dx: {},
    exam: {},
    par0: d.par0 == 2 ? 2 : 1,
    struct: d.struct == 0 ? 0 : 1,
    showC: d.showC == 0 ? 0 : 1,
    col: {},
    base: {},
    wp: {},
    ser: [],
    one: [],
  };
  for (const c in L) o.base[c] = d.base && d.base[c] == 1 ? 1 : 0;
  if (d.col && typeof d.col == "object")
    for (const c in C) {
      const h = d.col[c];
      if (h != null && isFinite(+h) && +h >= 0 && +h <= 360) o.col[c] = +h;
    }
  if (d.dx && typeof d.dx == "object")
    for (const k in d.dx) {
      const m = /^\d{4}-\d\d-\d\d\|[FLPO]:[\w:.-]{1,60}$/.test(k),
        e = d.dx[k],
        source = k.slice(0, 10);
      if (!m || source < MIN_DAY || source > MAX_DAY || dayIndex(source) < 0 || !e || typeof e != "object") continue;
      if (e.del) o.dx[k] = { del: 1, u: num(e.u, 0, 9e15, 0) };
      else if (isK(e.d) && e.d >= MIN_DAY && e.d <= MAX_DAY && dayIndex(e.d) >= 0) {
        const a = num(e.s, 0, 24, null),
          b = num(e.e, 0, 24, null);
        if (a != null && b != null && b > a) o.dx[k] = { d: e.d, s: a, e: b, u: num(e.u, 0, 9e15, 0) };
      }
    }
  if (d.exam && typeof d.exam == "object")
    for (const k in d.exam)
      if (/^\d{4}-\d\d-\d\d\|[FL]:[\w:.-]{1,60}$/.test(k) && d.exam[k]) o.exam[k] = { u: num(d.exam[k].u, 0, 9e15, 0) };
  if (d.wp && typeof d.wp == "object")
    for (const k in d.wp) {
      if (!isK(k)) continue;
      for (const c in L) {
        const v = d.wp[k] && d.wp[k][c];
        if (v === 0 || v === 1) (o.wp[k] = o.wp[k] || {})[c] = v;
      }
    }
  const itm = (q) => {
    q = q || {};
    const s = num(q.s, 0, 24, null),
      e = num(q.e, 0, 24, null),
      dd = Array.isArray(q.days)
        ? [...new Set(q.days.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < 7))]
        : [],
      name = san(q.name || "Program personal"),
      kind = q.kind == "work" || q.kind == "personal" ? q.kind : guessKind(name);
    return s == null || e == null || e <= s || !dd.length
      ? null
      : { name, kind, exam: q.exam ? 1 : 0, days: dd, s, e, hue: q.hue == null ? null : num(q.hue, 0, 360, null) };
  };
  (Array.isArray(d.ser) ? d.ser : []).slice(0, 200).forEach((q, i) => {
    const b = itm(q);
    if (!b) return;
    const ex = {};
    if (q.ex && typeof q.ex == "object")
      for (const k in q.ex) {
        if (!isK(k)) continue;
        const x = q.ex[k];
        if (x && x.del) ex[k] = { del: 1 };
        else {
          const y = itm(x);
          if (y) ex[k] = y;
        }
      }
    o.ser.push(
      Object.assign(
        { id: Math.floor(num(q.id, 1, 9e15, Date.now() + i)), par: Math.floor(num(q.par, 0, 2, 0)), ex },
        b,
      ),
    );
  });
  (Array.isArray(d.one) ? d.one : []).slice(0, 500).forEach((q, i) => {
    const b = itm(q),
      k = (q || {}).wk;
    if (!b || !isK(k)) return;
    o.one.push(Object.assign({ id: Math.floor(num(q.id, 1, 9e15, Date.now() + 1000 + i)), wk: k }, b));
  });
  if (d.money && typeof d.money == "object") o.money = cleanMoney(d.money);
  if (d.food && typeof d.food == "object") o.food = cleanFood(d.food);
  if (Array.isArray(d.dl))
    o.dl = d.dl
      .slice(0, 300)
      .filter((q) => q && /^\d{4}-\d\d-\d\d$/.test(q.d))
      .map((q, i) => ({
        id: Math.floor(+q.id > 0 ? +q.id : Date.now() + i),
        name: san(q.name || "Termen").slice(0, 60),
        d: q.d,
      }));
  return o;
}
async function doExport() {
  const data = JSON.stringify(
      { app: "orar-1022", versiune: 6, exportat: new Date().toISOString(), date: pack() },
      null,
      1,
    ),
    fn = "orar-" + new Date().toISOString().slice(0, 10) + ".json";
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = fn;
    document.body.appendChild(a);
    a.click();
    a.remove();
    $("xm").textContent = "Export pornit.";
  } catch (e) {
    $("xm").textContent = "Nu am putut exporta.";
  }
}
$("ex").onclick = doExport;
$("im").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  const ic = $("ic");
  ic.hidden = false;
  try {
    const j = JSON.parse(await f.text()),
      p = clean(j.date || j),
      n = p.ser.length + p.one.length,
      m = Object.keys(p.wp).length;
    ic.innerHTML =
      "Fișier: <b>" +
      san(f.name) +
      "</b>" +
      (j.exportat ? " (exportat " + san(String(j.exportat).slice(0, 10)) + ")" : "") +
      " · " +
      n +
      " programe personale, " +
      m +
      ' săptămâni cu schimburi de laborator. Importul <b>înlocuiește</b> datele curente.<div class="bar" style="margin:6px 0 0"><button id="iy">Înlocuiește datele</button><button id="in">Anulează</button></div>';
    $("iy").onclick = () => {
      Object.assign(S, p);
      ed = null;
      sel = null;
      save();
      ic.hidden = true;
      $("xm").textContent = "Date importate.";
      render();
    };
    $("in").onclick = () => {
      ic.hidden = true;
    };
  } catch (err) {
    ic.textContent = "Fișier invalid: " + err.message;
  }
};
$("sg").onchange = (e) => {
  S.struct = e.target.checked ? 1 : 0;
  save();
  render();
};
$("p0").onchange = (e) => {
  S.par0 = +e.target.value;
  save();
  render();
};
$("rs").onclick = () => {
  for (const c in L) S.base[c] = DEF[c] || 0;
  S.wp = {};
  sel = null;
  save();
  render();
};
