// Bani: componente (portofele, donut, plicuri, prognoză, scadențe, plan).
const mvBal = (m, k, d = 0) => {
  const v = m.mv,
    p = mshift(k, -1),
    ci = d < 60 && v.tr[p] ? mvBal(m, p, d + 1).left : 0,
    cr = v.cr[k] || 0,
    sp = v.tx.filter((t) => ymk(t.d) == k).reduce((s, t) => s + t.amt, 0);
  return { ci, cr, sp, left: Math.round((ci + cr - sp) * 100) / 100 };
};
function mvHtml(m, k) {
  const v = m.mv,
    b = mvBal(m, k),
    nx = mshift(k, 1),
    tr = v.tr[k],
    t = b.ci + b.cr,
    pc = t > 0 ? Math.min(100, (b.sp / t) * 100) : 0,
    rows = v.tx
      .filter((t) => ymk(t.d) == k)
      .sort((a, b) => b.d.localeCompare(a.d) || b.id - a.id)
      .map(
        (t) =>
          '<div class="tx"><div><b>' +
          esc(t.note || "Bon de masă") +
          "</b><small>" +
          t.d.slice(8) +
          "." +
          t.d.slice(5, 7) +
          '</small></div><div class="am">' +
          lei(t.amt) +
          ' <button data-a="dv" data-i="' +
          t.id +
          '" aria-label="Șterge">✕</button></div></div>',
      )
      .join("");
  return (
    '<div class="tk" id="mvsec"><div class="fh">🎟️ Bonuri de masă <small>' +
    mlabel(k) +
    '</small></div><div class="tkb"><div><small>Rămas</small><b class="' +
    (b.left < 0 ? "neg" : "") +
    '">' +
    lei(b.left) +
    '</b></div><div class="tkr">primite ' +
    lei(b.cr, 0) +
    (b.ci ? " · transferat " + lei(b.ci, 0) : "") +
    "<br>cheltuit " +
    lei(b.sp, 0) +
    '</div></div><div class="mbar"><i style="width:' +
    pc +
    '%;background:#e0892b"></i></div><div class="mf" style="margin-top:8px"><input id="mva" class="full amt" inputmode="decimal" aria-label="Cheltuit cu bonuri (lei)" placeholder="Cheltuit cu bonuri (lei)"><input id="mvn" class="full" aria-label="Unde (opțional)" placeholder="Unde (opțional)"><button data-a="mvad" class="act full">Adaugă cheltuială</button></div><div class="mf tkx"><input id="mvc" inputmode="decimal" aria-label="Bonuri primite luna asta (lei)" placeholder="Primite luna asta" value="' +
    (v.cr[k] || "") +
    '"><button data-a="mvcr">Salvează primite</button>' +
    (tr
      ? '<button class="full" data-a="mvun">Anulează transferul către ' + mlabel(nx) + "</button>"
      : b.left > 0
        ? '<button class="full" data-a="mvtr">→ Transferă ' + lei(b.left) + " în " + mlabel(nx) + "</button>"
        : "") +
    "</div>" +
    rows +
    "</div>"
  );
}
function mvDonut(m, k) {
  const b = mvBal(m, k),
    t = b.ci + b.cr,
    C = 2 * Math.PI * 80,
    f = t > 0 ? Math.min(1, b.sp / t) : 0;
  return (
    '<div class="dv" data-a="mvgo"><svg class="dn" viewBox="0 0 200 200"><circle cx="100" cy="100" r="80" fill="none" stroke="var(--ln)" stroke-width="22"/>' +
    (f > 0
      ? '<circle cx="100" cy="100" r="80" fill="none" stroke="#e0892b" stroke-width="22" stroke-dasharray="' +
        f * C +
        " " +
        C +
        '" transform="rotate(-90 100 100)"/>'
      : "") +
    '<text x="100" y="80" font-size="15" opacity=".7">Bonuri</text><text x="100" y="114" font-size="25" font-weight="700" class="' +
    (b.left < 0 ? "neg" : "") +
    '">' +
    (t || b.sp ? lei(b.left, 0) : "—") +
    '</text><text x="100" y="136" font-size="13" opacity=".7">' +
    (t ? "din " + lei(t, 0) : "adaugă") +
    "</text></svg></div>"
  );
}
function cnHtml(m, k, opts) {
  const cn = (c, q) => m.cl.filter((l) => l.c == c.id && ymk(l.d) == q),
    sm = (L) => L.reduce((a, l) => a + l.p, 0),
    tot = m.cn.reduce((s, c) => s + sm(cn(c, k)), 0),
    pk = mshift(k, -1);
  return (
    "<h2>Contoare" +
    (tot ? " <small>· total " + lei(tot) + " · doar evidență, nu scade din buget</small>" : "") +
    '</h2><div class="cng">' +
    m.cn
      .map((c) => {
        const L = cn(c, k),
          pv = cn(c, pk).length;
        return (
          '<div class="cnc" style="--cc:' +
          mcat(c.cat).color +
          '"><div class="ed"><button data-a="cpr" data-i="' +
          c.id +
          '" aria-label="Modifică prețul">✎</button><button data-a="cdl" data-i="' +
          c.id +
          '" aria-label="Șterge">✕</button></div><div class="nm">' +
          esc(c.name) +
          '</div><div class="tt">' +
          lei(c.price) +
          ' / buc</div><div class="big">' +
          L.length +
          '</div><div class="tt"><b>' +
          lei(sm(L)) +
          "</b> în " +
          mlabel(k) +
          (pv ? "<br>luna trecută: " + pv : "") +
          '</div><div class="row"><button data-a="cm" data-i="' +
          c.id +
          '" aria-label="Scade">−</button><button class="pl" data-a="cp" data-i="' +
          c.id +
          '" aria-label="Adaugă">+</button></div>' +
          minlHtml("cpr", c.id, c.price, 0, "Se aplică de acum; istoricul rămâne.") +
          "</div>"
        );
      })
      .join("") +
    (mcn ? "" : '<button class="cnn" data-a="cnt">+ Contor nou</button>') +
    "</div>" +
    (mcn
      ? '<div class="mf"><input id="cnn" aria-label="Nume contor" placeholder="Nume (ex. Monster)"><input id="cnp" inputmode="decimal" aria-label="Preț / bucată" placeholder="Preț / bucată">' +
        chips(m, "cnc", "groc") +
        '<button data-a="cnt">Anulează</button><button data-a="cnew" class="act">Adaugă</button></div>'
      : "")
  );
}
function mfc(k, bud, it, sv, put, dim, now) {
  if (bud == null || k != ymk(now)) return "";
  const d = +now.slice(8);
  if (d < 3) return "";
  const fx = it.filter((x) => !sv(x) && x.rec).reduce((s, x) => s + x.a, 0),
    vr = it.filter((x) => !sv(x) && !x.rec).reduce((s, x) => s + x.a, 0),
    pr = (vr / d) * dim,
    lf = Math.round(bud - put - fx - pr);
  return (
    '<p class="st">Prognoză la ritmul actual (' +
    lei(vr / d) +
    "/zi variabil): cheltuit ≈ <b>" +
    lei(fx + pr, 0) +
    '</b> · rămâne ≈ <b class="' +
    (lf < 0 ? "neg" : "") +
    '">' +
    lei(lf, 0) +
    "</b> la final de lună</p>"
  );
}
function mdue(k, it, now, dim) {
  const R = it.filter((x) => x.rec);
  if (!R.length) return "";
  const tot = R.reduce((s, x) => s + x.a, 0),
    pd = R.filter((x) => x.pd).reduce((s, x) => s + x.a, 0),
    L = R.filter((x) => x.day && !x.pd).sort((a, b) => a.day - b.day),
    cur = k == ymk(now),
    t = +now.slice(8);
  return (
    '<div class="fc"><div class="fh">🔁 Recurente <small>' +
    R.filter((x) => x.pd).length +
    "/" +
    R.length +
    " plătite · " +
    lei(pd, 0) +
    " din " +
    lei(tot, 0) +
    '</small></div><div class="mbar"><i style="width:' +
    (tot ? (pd / tot) * 100 : 0) +
    '%"></i></div>' +
    L.map((x) => {
      const dd = Math.min(x.day, dim) - t,
        rel = cur
          ? dd < 0
            ? "întârziată cu " + -dd + (dd == -1 ? " zi" : " zile")
            : dd == 0
              ? "astăzi"
              : "în " + dd + (dd == 1 ? " zi" : " zile")
          : "ziua " + x.day;
      return (
        '<div class="tx"><div><b>' +
        esc(x.n) +
        '</b><small class="' +
        (cur && dd < 0 ? "neg" : "") +
        '">' +
        rel +
        '</small></div><div class="am">' +
        lei(x.a) +
        ' <button data-a="pd" data-i="' +
        x.id +
        '">✓ plătit</button></div></div>'
      );
    }).join("") +
    "</div>"
  );
}
const rv = (n) => {
  const e = document.querySelector('#mn input[name="' + n + '"]:checked');
  return e ? e.value : (MD().cats[0] || {}).id;
};
const chips = (m, n, s) =>
  '<div class="chs">' +
  m.cats
    .map(
      (c) =>
        '<label class="ch2" style="--cc:' +
        c.color +
        '"><input type="radio" name="' +
        n +
        '" value="' +
        c.id +
        '"' +
        (c.id == s ? " checked" : "") +
        "><span>" +
        esc(c.name) +
        "</span></label>",
    )
    .join("") +
  "</div>";
function mpl(m, k, pl, pp, left, bud, days) {
  const rows = pl
      .map((p) => {
        const c = mcat(p.cat);
        return (
          '<div class="pr' +
          (p.on ? " on" : "") +
          '"><label class="tgl"><input type="checkbox" data-a="pt" data-i="' +
          p.id +
          '"' +
          (p.on ? " checked" : "") +
          ' aria-label="Include în simulare"></label><div class="pn"><b>' +
          esc(p.name) +
          '</b><small><i class="dot" style="background:' +
          c.color +
          '"></i> ' +
          esc(c.name) +
          '</small></div><div class="am">' +
          lei(p.amt) +
          '<button data-a="pf" data-i="' +
          p.id +
          '">✓ Fă-o</button><button data-a="ped" data-i="' +
          p.id +
          '" aria-label="Modifică suma">✎</button><button data-a="pdl" data-i="' +
          p.id +
          '" aria-label="Șterge">✕</button></div></div>' +
          minlHtml("ped", p.id, p.amt)
        );
      })
      .join(""),
    sim = pl.length
      ? bud == null
        ? '<p class="st">Planuri bifate: <b>' + lei(pp) + "</b></p>"
        : '<div class="sim"><div><small>Fără planuri</small><b>' +
          lei(left, 0) +
          '</b></div><span>→</span><div><small>Cu planurile bifate</small><b class="' +
          (left - pp < 0 ? "neg" : "") +
          '">' +
          lei(left - pp, 0) +
          "</b></div></div>" +
          (days
            ? '<p class="st">≈ ' +
              lei(Math.max(0, left - pp) / days) +
              " / zi cu planuri · fără: " +
              lei(Math.max(0, left) / days) +
              " / zi</p>"
            : "")
      : '<p class="st">Adaugă gânduri de cheltuieli (un telefon, o excursie…), bifează-le și vezi cum se schimbă bugetul. Când te hotărăști, le treci la cheltuieli cu un buton.</p>';
  return (
    '<div class="fc"><div class="fh">🎯 Planuri de cheltuit <small>simulare, nu afectează bugetul</small></div>' +
    sim +
    rows +
    '<div class="mf" style="margin-top:8px"><input id="pln" class="full" aria-label="Ce vrei să cumperi?" placeholder="Ce vrei să cumperi?"><input id="plm" class="full" inputmode="decimal" aria-label="Sumă" placeholder="Sumă">' +
    chips(m, "plc", "groc") +
    '<button data-a="pnew" class="full act">+ Adaugă plan</button></div></div>'
  );
}
function mtDonut(m, k, bud, out, left) {
  const b = mvBal(m, k),
    t = (bud || 0) + b.ci + b.cr,
    C = 2 * Math.PI * 80,
    a1 = t > 0 ? Math.min(1, out / t) : 0,
    a2 = t > 0 ? Math.min(1 - a1, b.sp / t) : 0,
    r = (bud == null ? 0 : left) + b.left,
    arc = (f, o, c) =>
      f > 0
        ? '<circle cx="100" cy="100" r="80" fill="none" stroke="' +
          c +
          '" stroke-width="22" stroke-dasharray="' +
          f * C +
          " " +
          C +
          '" stroke-dashoffset="' +
          -o * C +
          '" transform="rotate(-90 100 100)"/>'
        : "";
  return (
    '<div class="dv"><svg class="dn" viewBox="0 0 200 200"><circle cx="100" cy="100" r="80" fill="none" stroke="var(--ln)" stroke-width="22"/>' +
    arc(a1, 0, "var(--acc)") +
    arc(a2, a1, "#e0892b") +
    '<text x="100" y="80" font-size="15" opacity=".7">Total</text><text x="100" y="114" font-size="25" font-weight="700" class="' +
    (r < 0 ? "neg" : "") +
    '">' +
    (t ? lei(r, 0) : "—") +
    '</text><text x="100" y="136" font-size="13" opacity=".7">' +
    (t ? "din " + lei(t, 0) : "") +
    "</text></svg></div>"
  );
}
const qsheet = (m) =>
  '<div class="qs" data-a="qx"><div data-a="qk" role="dialog" aria-modal="true" aria-labelledby="qsh"><b id="qsh">Adăugare rapidă</b><input id="qam" inputmode="decimal" aria-label="Sumă (lei)" placeholder="Sumă (lei)"><input id="qnt" aria-label="Nume (opțional)" placeholder="Nume (opțional)" style="font-size:16px"><div class="ch">' +
  m.cats
    .map((c) => '<button data-a="qc" data-c="' + c.id + '" style="--cc:' + c.color + '">' + esc(c.name) + "</button>")
    .join("") +
  "</div></div></div>";
function mrestore(t) {
  const f = t.files[0];
  t.value = "";
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result),
        d = (j && j.money) || j;
      if (!d || !Array.isArray(d.tx)) throw 0;
      const n = cleanMoney(d);
      if (
        !confirm(
          "Restaurezi bugetul din fișier (" +
            n.tx.length +
            " tranzacții, " +
            n.rec.length +
            " recurente)? Datele de buget actuale vor fi înlocuite.",
        )
      )
        return;
      S.money = n;
      save();
      mrender();
    } catch (e) {
      alert("Fișier invalid.");
    }
  };
  r.readAsText(f);
}
function mextra(m, k, bud, left) {
  mleft = left;
  const nx = mshift(k, 1);
  const rl = m.roll[k];
  let h = "";
  if (bud != null && (left > 0 || rl))
    h +=
      '<h2>Restul lunii</h2><div class="mf"><div class="full">' +
      (rl
        ? "Raportat " + (rl.t == "b" ? "în bugetul lunii " + mlabel(nx) : "la economii") + " · " + lei(rl.a)
        : "Rămas: " + lei(left)) +
      "</div>" +
      (rl
        ? '<button class="full" data-a="unroll">Anulează raportarea</button>'
        : '<button data-a="roll" data-t="b">→ buget ' +
          mlabel(nx) +
          '</button><button data-a="roll" data-t="s">→ economii</button>') +
      "</div>";
  const dat = [5, 4, 3, 2, 1, 0].map((i) => {
      const c = mshift(k, -i),
        sp = mitems(c)
          .filter((x) => !mcat(x.c).sav)
          .reduce((s, x) => s + x.a, 0);
      return { c, sp, bb: m.b[c] == null ? null : m.b[c] + (m.carry[c] || 0) };
    }),
    mx = Math.max(1, ...dat.map((d) => Math.max(d.sp, d.bb || 0)));
  return (
    h +
    '<h2>Ultimele 6 luni</h2><svg viewBox="0 0 300 110" class="dn" style="width:100%;max-width:420px">' +
    dat
      .map((d, i) => {
        const x = 10 + i * 48,
          hs = (d.sp / mx) * 80,
          hb = ((d.bb || 0) / mx) * 80;
        return (
          '<rect x="' +
          x +
          '" y="' +
          (90 - hs) +
          '" width="28" height="' +
          hs +
          '" rx="3" fill="var(--acc)" opacity="' +
          (d.c == k ? 1 : 0.55) +
          '"/>' +
          (d.bb == null
            ? ""
            : '<line x1="' +
              (x - 4) +
              '" x2="' +
              (x + 32) +
              '" y1="' +
              (90 - hb) +
              '" y2="' +
              (90 - hb) +
              '" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/>') +
          '<text x="' +
          (x + 14) +
          '" y="104" font-size="10" opacity=".7">' +
          MONTHS[+d.c.slice(5) - 1].slice(0, 3) +
          "</text>"
        );
      })
      .join("") +
    '</svg><p class="st">Bară = cheltuit · linie punctată = buget</p>'
  );
}
// Formularul de editare pe loc a unei sume (în loc de prompt()); `day` doar pentru plățile recurente.
function minlHtml(kind, id, amt, day, note) {
  if (minl != kind + ":" + id) return "";
  return (
    '<div class="mf inl"><input id="ieA" inputmode="decimal" aria-label="' +
    (kind == "cpr" ? "Preț nou pe bucată (lei)" : "Sumă nouă (lei)") +
    '" value="' +
    amt +
    '">' +
    (kind == "er"
      ? '<input id="ieD" inputmode="numeric" aria-label="Ziua scadentă (1-31, opțional)" placeholder="Ziua (1-31)" value="' +
        (day || "") +
        '">'
      : "") +
    '<button data-a="' +
    kind +
    's" data-i="' +
    id +
    '" class="act">Salvează</button><button data-a="inx" data-o="' +
    kind +
    '" data-i="' +
    id +
    '">Anulează</button>' +
    (note ? '<small class="st full">' + note + "</small>" : "") +
    "</div>"
  );
}
