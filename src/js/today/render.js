// Bucățile programului de azi, folosite de widgeturi: fâșia orelor, rândurile zilei și absența marcată de aici.
// Calculele sunt în today/model.js, aspectul în styles/w-day.css.
const AZ_H = [8, 22];
// Culoarea unui rând sau bloc: --c = fondul, --c2 = culoarea plină. O materie sau o activitate poate avea nuanța aleasă de tine.
const azOwnHue = (x) => x.hue != null && x.kind != "gym" && !x.exam,
  azTone = (x) => (x.exam ? "wa-k exm" : azOwnHue(x) ? "hl hl-hue" : x.kind == "class" ? "wa-k" : "hl hl-" + x.kind),
  azHue = (x) => (azOwnHue(x) ? `--h:${x.hue};` : ""),
  azKind = (x) =>
    x.exam
      ? "examen"
      : x.kind == "class"
        ? x.type.toLowerCase()
        : x.kind == "work"
          ? "tură"
          : x.kind == "gym"
            ? "sală"
            : "",
  // Butonul care deschide fișa orei; sala din afara calendarului nu are fișă, deci duce la pagina ei.
  azOpen = (x, w) => (x.x && x.x.key ? `data-do="ttOpen" ${blAt(x.x, w)}` : 'data-do="nav" data-p="g"'),
  // „6/II, Clădirea Centrală”.
  azPlace = (x) => {
    const b = x.room && fcBld(ttUnesc(x.room));
    return x.room ? `<span class="d">${x.room}</span>${b ? ", " + b.name : ""}` : "";
  };
// Fâșia zilei: orele de la 8 la 22 (sau cât ține ziua), cu facultatea sus și restul jos. Aceleași lucruri sunt și în
// rândurile de sub ea, deci cititoarele de ecran o sar.
function azStrip(z) {
  const all = z.tl,
    a = Math.min(AZ_H[0], ...all.map((x) => Math.floor(x.s))),
    b = Math.max(AZ_H[1], ...all.map((x) => Math.ceil(x.e))),
    pc = (h) => vzR((h / (b - a)) * 100) + "%",
    top = (x) => x.kind == "class" || x.exam,
    name = (x) =>
      x.exam && x.kind != "class"
        ? ttExShort(x.x)
        : x.kind == "class"
          ? fcCode(x.x)
          : x.kind == "work"
            ? "Tură"
            : x.kind == "gym"
              ? "Sală"
              : x.name,
    lane = (l) => {
      const m = ttLanes(l);
      return l.length
        ? `<div class="ln">${l
            .map((x) => {
              const { i, n } = m.get(x);
              return `<span class="ds ${azTone(x)}${x.past ? " past" : ""}" style="${azHue(x)}--l:${pc(x.s - a)};--w:${pc(x.e - x.s)};--i:${i};--m:${n}" data-tip="${vzA(x.name + ", " + ttTime(x))}"><b>${name(x)}</b></span>`;
            })
            .join("")}</div>`
        : "";
    };
  return `<div class="wa-strip" aria-hidden="true">${lane(all.filter(top))}${lane(all.filter((x) => !top(x)))}<div class="sc" style="--n:${b - a}">${[
    ...Array(b - a + 1),
  ]
    .map((_, i) => ((a + i) % 2 ? "" : `<i style="--l:${pc(i)}">${a + i}</i>`))
    .join("")}</div>${z.h >= a && z.h <= b ? `<i class="nw1" style="--l:${pc(z.h - a)}"></i>` : ""}</div>`;
}
// Marcajul unei ore și butonul care îl scoate. La o oră care n-a început încă, absența e doar un plan.
const azMark = (x, h) =>
    x.mark == 1 ? `<b class="bad">${x.s > h ? "Vei lipsi" : "Absent"}</b>` : '<b class="good">Recuperat</b>',
  azBackBtn = (x, h, at) => btn("azBack", x.s > h ? "Merg, totuși" : "Am fost, de fapt", at, "lk");
// Un rând din program. Apeși pe el pentru fișa orei. Ce a trecut se strânge pe o linie, ca să se vadă ce urmează.
function azRow(x, z) {
  const w = z.w >= 0 ? z.w : 0,
    st = x.stand,
    b = x.bld,
    len = azDur((x.e - x.s) * 60),
    kind = x.kind == "gym" || (x.exam && /^examen/i.test(x.name)) ? "" : cap(azKind(x)),
    room = x.room ? `<span class="d">${x.room}</span>` : "",
    more = [b && b.name, x.prof].filter(Boolean).join(", "),
    meta = x.kind != "class" ? [kind, len] : x.past ? [kind] : [kind, room],
    mark = x.mark ? azMark(x, z.h) : "",
    left = !st || (x.past && !x.mark) ? "" : mark ? mark + ", " + fcLeft(st) : cap(fcLeft(st)),
    // „Am lipsit” apare după ce a început ora, cât timp nu e marcată.
    skip = !st
      ? ""
      : x.mark
        ? azBackBtn(x, z.h, blAt(x.x, w))
        : x.s <= z.h
          ? btn("azSkip", "Am lipsit", blAt(x.x, w), x.past ? "lk" : "")
          : "";
  return `${
    x.move && !x.past
      ? `<li class="mvb" data-k="mv${x.key}">${ic("loc")}<span>Schimbi clădirea: ${x.move.name}${x.move.addr ? `<span class="wa-w">, ${x.move.addr}</span>` : ""}</span></li>`
      : ""
  }<li class="ag ${azTone(x)}${x.past ? " past" : ""}${x.now ? " on" : ""}" style="${azHue(x)}" data-k="${x.key || "g" + x.s + x.name}"><button type="button" class="g" ${azOpen(x, w)}><span class="t d">${hm(x.s)}<i>${hm(x.e)}</i></span><span class="b"><b class="n">${x.kind == "class" ? waName(x) : x.name}</b>${
    x.now ? `<small class="wa-live">Acum, încă ${azDur((x.e - z.h) * 60)}</small>` : ""
  }<small>${meta.filter(Boolean).join(", ")}${x.past && room ? `<span class="wa-w">, ${room}</span>` : more && !x.past ? `<span class="wa-w">, ${more}</span>` : ""}</small>${
    x.note && !x.past ? `<small class="nt1">${x.note}</small>` : ""
  }${left ? `<small${st.left < 0 ? ' class="bad"' : ""}>${left}</small>` : ""}</span></button>${skip}</li>`;
}
const azAgenda = (z, l) => `<ol class="agenda">${l.map((x) => azRow(x, z)).join("")}</ol>`;
Object.assign(DO, {
  azSkip: (el) => {
    const x = elX(el);
    if (x) act("Absență marcată: " + fcCode(x), () => fcMark(blMeet(x), 1));
  },
  azBack: (el) => {
    const x = elX(el);
    if (x) act("Absența e ștearsă: " + fcCode(x), () => fcMark(blMeet(x), 0));
  },
});
