// Facultate, partea „Materii”: orele fiecărei materii, semigrupa la laborator, culoarea, orele scoase din orar
// și semestrul II (lipit din tabelul publicat de facultate).
const SB_URL = "https://www.cs.ubbcluj.ro/files/orar/2026-2/tabelar/IA2.html",
  sbPar = (p) => (p ? ", săptămâni " + (p == 1 ? "impare" : "pare") : "");
// Orele unei materii în tot semestrul (nu doar într-o săptămână), ca să le poți edita pe toate dintr-un loc.
function sbHours(sem) {
  const [a, b] = semWeeks(sem),
    seen = new Map();
  for (let w = a; w <= b; w++) {
    if (wtype(w) != "did") continue;
    baseItems(w).forEach((x) => {
      if (x.k == "Personal" || x.g) return;
      const id = x.key + "|" + x.d + "|" + x.s;
      if (!seen.has(id)) seen.set(id, { x, w });
    });
  }
  return [...seen.values()].sort((p, q) => p.x.d - q.x.d || p.x.s - q.x.s);
}
// O oră: tipul, când e, sala cu clădirea și profesorul. Apeși ca s-o schimbi în fiecare săptămână.
function sbHour({ x, w }) {
  const b = x.r ? fcBld(ttUnesc(x.r)) : null,
    when = D[x.d].toLowerCase() + " " + ttTime(x),
    where = [x.r && x.r + (b ? " (" + b.name + ")" : ""), x.t].filter(Boolean).join(", ");
  return `<li><button type="button" class="li" data-do="acEditCourse" ${blAt(x, w)} aria-label="${[x.k, when + sbPar(x.par), where].filter(Boolean).join(", ")}"><span class="sbk"><b>${x.k}</b>${x.par ? `<small>săpt. ${x.par == 1 ? "impare" : "pare"}</small>` : ""}</span><span class="g">${when}<small>${where}</small></span>${ic("ed")}</button></li>`;
}
// Materia cu paleta de culori deschisă; "" = niciuna.
let sbPal = "";
// Cardul unei materii: orele, semigrupa, câte absențe ai voie. Punctul din colț schimbă culoarea ei din orar.
function sbCard(c, hrs, st) {
  const lab = faSem == 1 && L[c] && !ttGet().hide.includes("L:" + c),
    hue = S.col[c],
    lim = st.filter((q) => q.c == c && q.allow != null);
  return `<section class="paper sec sbc" data-k="sb${c}"><div class="sh"><h2><button type="button" class="hbtn" data-do="faSubject" data-v="${c}">${fcName(c)}</button></h2>${
    C[c]
      ? `<span class="d mut">${c}</span><button type="button" class="ib" data-do="sbPal" data-v="${c}" aria-expanded="${sbPal == c}" aria-label="Culoarea în orar la ${fcName(c)}" title="Culoarea în orar"><i class="dot${hue != null ? ` hl hl-hue" style="--h:${hue}` : ""}"></i></button>`
      : ""
  }</div>${
    sbPal == c && C[c]
      ? `<div class="chips" role="group" aria-label="Culoarea în orar la ${fcName(c)}">${HUES.map(
          (h, i) =>
            `<button type="button" class="swt hl hl-hue" style="--h:${h}" data-do="sbCol" data-c="${c}" data-v="${h}" aria-pressed="${hue == h}" aria-label="Culoarea ${i + 1}"></button>`,
        ).join("")}${btn("sbCol", "Fără", `data-c="${c}" data-v="" aria-pressed="${hue == null}"`, "chip")}</div>`
      : ""
  }<ul>${hrs
    .filter((q) => fcSid(q.x) == c)
    .map(sbHour)
    .join("")}</ul>${
    lab
      ? `<div class="fl"><span>Semigrupa la ${c == "ENG" ? "seminar" : "laborator"}</span>${seg(
          "sbGroup",
          L[c].map((v, i) => [
            i,
            `${2 - i} (${DS[v[0]].toLowerCase()} ${v[1]}:00${v[2] ? ", " + (v[2] == 1 ? "imp." : "pare") : ""})`,
          ]),
          S.base[c],
          "Semigrupa la " + fcName(c),
          "full sm",
          `data-c="${c}"`,
        )}</div>`
      : ""
  }${
    lim.length
      ? `<details data-k="sbd${c}"><summary>Absențe permise: ${andList(lim.map((q) => `${q.allow} la ${q.t.toLowerCase()}`))}</summary><div class="fr">${lim
          .map((q) => {
            const rule = fcAllow(q.t, q.n);
            return `<label class="fl">${q.t}<input type="number" inputmode="numeric" min="0" max="30" data-ch="prLim" data-v="${q.id}" value="${q.own ? q.allow : ""}" placeholder="${rule}"><small>regula: ${rule} din ${q.n}</small></label>`;
          })
          .join("")}</div></details>`
      : ""
  }</section>`;
}
function sbPage({ st, gr }) {
  const sem = faSem,
    hrs = sbHours(sem),
    hid = sem == 1 ? ttHidden() : [],
    tt = ttGet(),
    n2 = s2Get().length,
    f = S.fac || {},
    // Două coloane, fiecare cu jumătate din materii: pe telefon rămân în ordine, una sub alta.
    half = Math.ceil(gr.length / 2),
    col = (l) => `<div class="fav">${l.map((q) => sbCard(q.c, hrs, st)).join("")}</div>`,
    pick = (label, ch, l, cur) =>
      `<label class="fl">${label}<select data-ch="${ch}">${l.map(([v, t]) => opt(v, t, cur)).join("")}</select></label>`,
    odd = [
      [1, "impară"],
      [2, "pară"],
    ];
  return `<div class="cols">${gr.length ? `<div class="sbg">${col(gr.slice(0, half))}${col(gr.slice(half))}</div>` : faNone()}<aside class="notes"><section><h2>Orarul semestrului ${sem == 1 ? "I" : "II"}</h2>${
    gr.length
      ? `<p class="mut">${plural(gr.length, "materie", "materii")}, ${plural(
          gr.reduce((s, q) => s + q.cr, 0),
          "credit",
          "credite",
        )}.</p>`
      : ""
  }<div class="stack">${
    sem == 1
      ? pick("Prima săptămână din octombrie este", "sbPar0", odd, S.par0)
      : pick(
          "Semigrupa ta",
          "sbSg",
          [
            [1, 1],
            [2, 2],
          ],
          f.sg || 2,
        ) + pick("Prima săptămână a semestrului este", "sbP2", odd, f.p2 || 1)
  }${btn("acNew", ic("plus") + "Adaugă o oră", 'data-v="course"')}</div></section>${
    hid.length
      ? `<section><h2>Scoase din orar</h2><ul>${hid
          .map(
            (x) =>
              `<li class="li"><span class="g">${C[x.c]}<small>${x.k}, ${D[x.d].toLowerCase()} ${x.s}:00${sbPar(x.par)}</small></span>${btn("sbBack", "Pune înapoi", `data-v="${x.key}"`)}</li>`,
          )
          .join("")}</ul></section>`
      : ""
  }${
    sem == 1 && (tt.add.length || tt.hide.length)
      ? `<section><h2>Orarul de la început</h2><p class="mut">Ai schimbat orarul venit de la facultate.</p>${btn("sbReset", "Revino la orarul facultății")}</section>`
      : ""
  }${
    n2 || sem == 1
      ? `<section><h2>Semestrul II</h2><p class="mut">${n2 ? `Ai ${plural(n2, "oră", "ore")} în orarul semestrului II.` : "Facultatea îl publică de obicei cu puțin înainte de 22 februarie."}</p>${btn("s2Open", n2 ? "Lipește din nou orarul" : "Adaugă orarul semestrului II")}</section>`
      : ""
  }</aside></div>`;
}
Object.assign(DO, {
  sbGroup: (el) => act("Semigrupa schimbată la " + el.dataset.c, () => setPick(el.dataset.c, +el.dataset.v, true)),
  sbPal: (el) => {
    sbPal = sbPal == el.dataset.v ? "" : el.dataset.v;
    render();
  },
  sbCol: (el) =>
    act("", () => {
      if (el.dataset.v === "") delete S.col[el.dataset.c];
      else S.col[el.dataset.c] = +el.dataset.v;
    }),
  sbBack: (el) => act("Pus înapoi în orar", () => ttRestoreKey(el.dataset.v)),
  sbReset: () =>
    act("Orarul facultății e la loc", () => {
      const tt = ttCfg();
      tt.add = tt.add.filter((q) => !q.of);
      tt.hide = [];
    }),
  s2Open: () => {
    Object.assign(S2, { text: "", rows: null, bad: 0, err: "" });
    sheet(s2Draw, true);
  },
  s2Back: () => {
    S2.rows = null;
    sheetDraw();
  },
});
DOC.sbPar0 = (el) => act("Paritatea schimbată", () => (S.par0 = +el.value == 2 ? 2 : 1));
DOC.sbSg = (el) => act("Semigrupa schimbată", () => Object.assign(FA(), { sg: +el.value, pick: {} }));
DOC.sbP2 = (el) => act("Paritatea schimbată", () => (FA().p2 = +el.value == 2 ? 2 : 1));

// ===== Lipirea orarului din semestrul II =====
const S2 = { text: "", rows: null, bad: 0, err: "" };
function s2Draw() {
  if (!S2.rows)
    return `${shHead("Orarul semestrului II")}<form data-form="s2" class="stack"><ol class="steps"><li>Deschide <a href="${SB_URL}" target="_blank" rel="noopener">tabelul anului 2 IA</a>. Până când e publicat, pagina dă eroare.</li><li>Selectează rândurile grupei tale (sau tot tabelul) și copiază-le.</li><li>Lipește-le aici.</li></ol><label class="fl">Rândurile din tabel<textarea name="t" rows="8" data-in="s2" spellcheck="false" placeholder="Luni&#9;8-10&#9;sapt. 1&#9;L001&#9;1022/2&#9;Laborator&#9;Metaeuristici&#9;Prof. …">${esc(S2.text)}</textarea></label><p class="err" role="alert">${S2.err}</p><div class="sha"><button type="submit" class="btn pri">Arată orele găsite</button></div></form>`;
  const on = S2.rows.filter((q) => q.on).length,
    row = (q, i) =>
      q &&
      `<li><label class="li"><input type="checkbox" class="tkc" data-ch="s2Row" data-i="${i}"${q.on ? " checked" : ""}><span class="g"><b>${esc(q.name)}</b><small>${q.k}, ${ttTime(q)}${sbPar(q.par)}${q.grp ? ", " + esc(q.grp) : ""}</small><small>${esc([q.r, q.t].filter(Boolean).join(", "))}</small></span></label></li>`;
  return `${shHead("Ore găsite: " + S2.rows.length, "Debifează ce nu e al tău. Orele semigrupei 1 și 2 rămân amândouă: a ta apare în orar, cealaltă ajută la mutări.")}<form data-form="s2Save" class="stack">${D.map(
    (n, d) => {
      const l = S2.rows.map((q, i) => (q.d == d ? row(q, i) : "")).join("");
      return l && `<div><h3>${n}</h3><ul>${l}</ul></div>`;
    },
  ).join(
    "",
  )}${S2.bad ? `<p class="mut">${plural(S2.bad, "rând nu a putut fi citit. Pe acela îl", "rânduri nu au putut fi citite. Pe acelea le")} adaugi de mână.</p>` : ""}${s2Get().length ? `<p class="mut">Înlocuiește cele ${s2Get().length} ore din semestrul II care sunt acum în orar. Absențele la orele neschimbate rămân.</p>` : ""}<div class="sha"><button type="submit" class="btn pri"${on ? "" : " disabled"}>Pune ${plural(on, "oră", "ore")} în orar</button>${btn("s2Back", "Înapoi la text")}</div></form>`;
}
DOI.s2 = (el) => (S2.text = el.value);
DOC.s2Row = (el) => {
  S2.rows[+el.dataset.i].on = el.checked;
  sheetDraw();
};
DOF.s2 = (f) => {
  S2.text = f.elements.t.value;
  const r = fiParse(S2.text);
  S2.err = r.rows.length ? "" : "Nu am găsit nicio oră. Copiază rândurile întregi din tabel, cu ziua și ora lor.";
  S2.rows = r.rows.length ? r.rows : null;
  S2.bad = r.bad;
  sheetDraw();
};
DOF.s2Save = () => {
  const rows = S2.rows.filter((q) => q.on);
  sheetClose();
  faSem = 2;
  act(plural(rows.length, "oră pusă", "ore puse") + " în orarul semestrului II", () => fiSave(rows));
};
