// Bani: desenarea paginii (mrender).
function mrender() {
  const m = MD(),
    k = mkey,
    bud = m.b[k] == null ? null : m.b[k] + (m.carry[k] || 0),
    it = mitems(k),
    sv = (x) => mcat(x.c).sav,
    sm = (f) => it.filter(f).reduce((s, x) => s + x.a, 0),
    spent = sm((x) => !sv(x)),
    put = sm(sv),
    left = (bud || 0) - spent - put,
    pl = m.pl.filter((p) => p.mo == k),
    pp = pl.filter((p) => p.on).reduce((s, p) => s + p.amt, 0),
    tot = Math.max(bud || 0, spent + put + pp) || 1;
  const ps = mitems(mshift(k, -1))
      .filter((x) => !sv(x))
      .reduce((s, x) => s + x.a, 0),
    dl = ps ? Math.round(((spent - ps) / ps) * 100) : null,
    now = mtoday(),
    dim = new Date(+k.slice(0, 4), +k.slice(5), 0).getDate(),
    days = k == ymk(now) ? dim - +now.slice(8) + 1 : k > ymk(now) ? dim : 0;
  const rs = m.rec
      .filter((r) => r.from <= k && (!r.to || r.to >= k) && !(r.off || []).includes(k))
      .reduce((s, r) => s + r.a, 0),
    ci = (x) => {
      const i = m.cats.findIndex((c) => c.id == x.c);
      return i < 0 ? 99 : i;
    },
    C = 2 * Math.PI * 80,
    E = medt && m.tx.find((t) => t.id == medt);
  let pos = 0;
  const arcs = [...it]
    .sort((a, b) => ci(a) - ci(b) || b.a - a.a)
    .map((x) => {
      const l = (x.a / tot) * C,
        s =
          '<circle cx="100" cy="100" r="80" fill="none" stroke="' +
          mcat(x.c).color +
          '" stroke-width="22" stroke-dasharray="' +
          Math.max(0.5, l - (l > 3 ? 1.5 : 0)) +
          " " +
          C +
          '" stroke-dashoffset="' +
          -pos +
          '" transform="rotate(-90 100 100)"/>';
      pos += l;
      return s;
    })
    .join("");
  const parcs = pl
    .filter((p) => p.on)
    .map((p) => {
      const l = (p.amt / tot) * C,
        s =
          '<circle cx="100" cy="100" r="80" fill="none" stroke="' +
          mcat(p.cat).color +
          '" stroke-opacity=".4" stroke-width="22" stroke-dasharray="' +
          Math.max(0.5, l - (l > 3 ? 1.5 : 0)) +
          " " +
          C +
          '" stroke-dashoffset="' +
          -pos +
          '" transform="rotate(-90 100 100)"/>';
      pos += l;
      return s;
    })
    .join("");
  const donut =
    '<svg class="dn" viewBox="0 0 200 200"><circle cx="100" cy="100" r="80" fill="none" stroke="var(--ln)" stroke-width="22"/>' +
    arcs +
    parcs +
    '<text x="100" y="90" font-size="11" opacity=".7">' +
    (bud == null ? "Cheltuit" : "Rămas" + (pp ? " cu planuri" : "")) +
    '</text><text x="100" y="116" font-size="25" font-weight="700" class="' +
    (bud != null && left - pp < 0 ? "neg" : "") +
    '">' +
    lei(bud == null ? spent + put + pp : left - pp, 0) +
    '</text><text x="100" y="134" font-size="11" opacity=".7">' +
    (bud == null ? "" : "din " + lei(bud, 0)) +
    "</text></svg>";
  const opts = (s) =>
    [0, 1]
      .map(
        (g) =>
          '<optgroup label="' +
          (g ? "Pus deoparte" : "Cheltuieli") +
          '">' +
          m.cats
            .filter((c) => c.sav == g)
            .map(
              (c) => '<option value="' + c.id + '"' + (c.id == s ? " selected" : "") + ">" + esc(c.name) + "</option>",
            )
            .join("") +
          "</optgroup>",
      )
      .join("");
  const rows =
    m.cats
      .map((c) => [c, sm((x) => x.c == c.id)])
      .filter((x) => x[1] > 0)
      .map(([c, a]) => {
        const base = c.lim || (c.sav ? a : spent) || a,
          over = c.lim && a > c.lim;
        return (
          '<div class="cr" data-a="flt" data-c="' +
          c.id +
          '" style="' +
          (mfl == c.id ? "font-weight:700" : "") +
          '"><i class="dot" style="background:' +
          c.color +
          '"></i><div class="cb"><div class="mr" style="border:0;padding:0"><span>' +
          esc(c.name) +
          (c.sav ? " · deoparte" : "") +
          (!c.lim && !c.sav && spent ? " <small>" + Math.round((a / spent) * 100) + "%</small>" : "") +
          '</span><span class="' +
          (over ? "neg" : "") +
          '">' +
          lei(a) +
          (c.lim ? " / " + lei(c.lim, 0) : "") +
          '</span></div><div class="mbar"><i style="width:' +
          Math.min(100, (a / base) * 100) +
          "%;background:" +
          (over ? "var(--bad)" : c.color) +
          '"></i></div></div></div>'
        );
      })
      .join("") || '<p class="st">Nicio cheltuială în luna aceasta.</p>';
  const list =
    mitems(k, 1)
      .filter((x) => !mfl || x.c == mfl)
      .sort((a, b) => !!b.rec - !!a.rec || (b.d || "").localeCompare(a.d || "") || b.id - a.id)
      .map((x) => {
        const c = mcat(x.c),
          r = x.rec ? "r" : "t";
        return (
          '<div class="tx' +
          (c.sav ? " sv" : "") +
          (x.off ? " off" : "") +
          '"><div>' +
          (x.rec ? '<input type="checkbox" data-a="tg" data-i="' + x.id + '"' + (x.off ? "" : " checked") + "> " : "") +
          "<b>" +
          esc(x.n || c.name) +
          '</b><small><i class="dot" style="background:' +
          c.color +
          '"></i> ' +
          esc(c.name) +
          " · " +
          (x.d
            ? x.d.slice(8) + "." + x.d.slice(5, 7) + "." + x.d.slice(0, 4)
            : "↻ în fiecare lună" + (x.day ? " · ziua " + x.day : "")) +
          '</small></div><div class="am">' +
          lei(x.a) +
          " " +
          (x.rec && !x.off
            ? '<button data-a="pd" data-i="' +
              x.id +
              '" class="' +
              (x.pd ? "pdd" : "") +
              '">' +
              (x.pd ? "✓ plătită" : "neplătită") +
              "</button>"
            : "") +
          (x.cn
            ? ""
            : ' <button data-a="e' +
              r +
              '" data-i="' +
              x.id +
              '" aria-label="Modifică">✎</button><button data-a="d' +
              r +
              '" data-i="' +
              x.id +
              '" aria-label="Șterge">✕</button>') +
          "</div></div>" +
          (x.rec ? minlHtml("er", x.id, x.a, x.day, "Se aplică începând cu " + mlabel(k) + "; istoricul rămâne.") : "")
        );
      })
      .join("") || '<p class="st">Nimic de afișat.</p>';
  const cfg = mco
    ? m.cats
        .map((c) => {
          const d = 'data-cid="' + c.id + '" data-f=';
          return (
            '<div class="cfg"><input type="color" aria-label="Culoare" ' +
            d +
            '"color" value="' +
            c.color +
            '"><input ' +
            d +
            '"name" aria-label="Nume categorie" value="' +
            esc(c.name) +
            '"><input ' +
            d +
            '"lim" inputmode="decimal" aria-label="Plafon lunar" placeholder="Plafon" value="' +
            (c.lim || "") +
            '"><label><input type="checkbox" ' +
            d +
            '"sav"' +
            (c.sav ? " checked" : "") +
            '> deoparte</label><button data-a="dc" data-c="' +
            c.id +
            '" aria-label="Șterge categoria">✕</button></div>'
          );
        })
        .join("") + '<button data-a="nc">+ Categorie nouă</button>'
    : "";
  const bx =
    bud == null || medit
      ? '<div class="wait"><b>' +
        (bud == null ? "Aștept bugetul pentru " + mlabel(k) : "Buget pentru " + mlabel(k)) +
        '</b><div class="st">Introdu suma primită la sfârșitul lui ' +
        mlabel(mshift(k, -1)) +
        "; ea devine bugetul lunii " +
        mlabel(k) +
        '.</div><div class="mf"><input id="mbi" inputmode="decimal" aria-label="Sumă (lei)" placeholder="Sumă (lei)" value="' +
        (m.b[k] || "") +
        '"><button data-a="bud" class="act">Setează bugetul</button></div></div>'
      : "";
  const extra = mextra(m, k, bud, left);
  $("mn").innerHTML =
    '<h1>Buget și cheltuieli</h1><div class="bar"><button data-a="p" aria-label="Luna anterioară">←</button><b>' +
    mlabel(k) +
    '</b><button data-a="n" aria-label="Luna următoare">→</button><button data-a="hid" style="margin-left:auto" aria-label="Ascunde sumele">👁</button><button data-a="exp">CSV</button><button data-a="bk">Backup</button><button data-a="rs">Restaurează</button><input type="file" id="mrf" accept=".json,application/json" style="display:none"></div>' +
    bx +
    '<div class="dw">' +
    donut +
    '<div class="dcol">' +
    mvDonut(m, k) +
    mtDonut(m, k, bud, spent + put, left) +
    "</div></div>" +
    (bud != null && days
      ? '<p class="st" style="text-align:center;margin:0">≈ <b>' +
        lei(Math.max(0, left) / days) +
        "</b> / zi · " +
        days +
        " zile rămase</p>"
      : "") +
    '<div class="mk" style="grid-template-columns:repeat(3,1fr)"><div>Buget' +
    (bud != null && !medit ? ' <button data-a="bed" aria-label="Modifică">✎</button>' : "") +
    "<b>" +
    (bud == null ? "—" : lei(bud, 0)) +
    "</b></div><div>Cheltuit<b>" +
    lei(spent, 0) +
    "</b>" +
    (dl == null
      ? ""
      : '<small class="' +
        (dl > 0 ? "neg" : "") +
        '">' +
        (dl > 0 ? "▲ " : "▼ ") +
        Math.abs(dl) +
        "% vs luna trecută</small>") +
    "</div><div>Deoparte<b>" +
    lei(put, 0) +
    "</b></div></div>" +
    (bud != null && rs
      ? '<p class="st">Angajat în recurente: <b>' +
        lei(rs) +
        "</b> · liber pentru cheltuieli variabile: <b>" +
        lei(bud - rs) +
        "</b></p>"
      : "") +
    mfc(k, bud, it, sv, put, dim, now) +
    mdue(k, mitems(k), now, dim) +
    mpl(m, k, pl, pp, left, bud, days) +
    extra +
    "<h2>Pe categorii" +
    (mfl ? ' <button data-a="flt" data-c="' + mfl + '">× filtru</button>' : "") +
    "</h2>" +
    rows +
    '<button data-a="co">' +
    (mco ? "Gata" : "Editează categoriile") +
    "</button>" +
    cfg +
    '<div class="fc"><div class="fh">' +
    (E ? "✏️ Modifică tranzacția" : "➕ Adaugă cheltuială") +
    '</div><div class="mf"><input id="mam" class="full amt" inputmode="decimal" aria-label="Sumă (lei)" placeholder="0,00 lei" value="' +
    (E ? E.amt : "") +
    '">' +
    chips(m, "mcat", E ? E.cat : "groc") +
    '<input id="mnt" class="full" aria-label="Nume" placeholder="Nume (ex. Kaufland, cinema)" value="' +
    (E ? esc(E.note) : "") +
    '"><input type="date" id="mdd" value="' +
    (E ? E.d : ymk(now) == k ? now : k + "-01") +
    '"><button data-a="add" class="act">' +
    (E ? "Salvează" : "Adaugă") +
    "</button>" +
    (E ? '<button data-a="ec" class="full">Anulează</button>' : "") +
    "</div></div>" +
    '<div class="fc"><div class="fh">🔁 Plată recurentă <small>lunar, din ' +
    mlabel(k) +
    '</small></div><div class="mf"><input id="mrn" class="full" aria-label="Nume plată recurentă" placeholder="Nume (chirie, abonament…)"><input id="mrm" inputmode="decimal" aria-label="Sumă" placeholder="Sumă"><input id="mrd" inputmode="numeric" aria-label="Ziua scadentă (1-31)" placeholder="Ziua (1-31)">' +
    chips(m, "mrc", "bills") +
    '<button data-a="rec" class="full act">Adaugă recurentă</button></div></div>' +
    mvHtml(m, k) +
    cnHtml(m, k, opts) +
    "<h2>Tranzacțiile lunii</h2>" +
    list +
    '<button class="fab" data-a="qo" aria-label="Adaugă rapid">+</button>' +
    (mq ? qsheet(m) : "");
}
