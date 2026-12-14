// Sală: acțiunile utilizatorului din tabul #gy. Fiecare schimbare de date → save() (local + sincronizare),
// apoi redesenare cu keepUI, ca să rămână ce ai scris și focusul.
const gyDone = (data = true) => {
  if (data) save();
  keepUI(gyRender, [], ["gy"]);
};
const gyUndo = (msg, snap) =>
  undoToast(msg, () => {
    S.gym = JSON.parse(snap);
    gyDone();
  });
const GY_SAFE_KEY = "orar-gy-safe";
function gyBegin(pl) {
  if (!gyLive()) {
    gyUI.draft = {};
    gyUI.extra = {};
    gyUI.rest = null;
    gyStart(pl && gyDay(pl) ? pl : 0);
  }
  gyUI.sh = null;
  gyDone();
  window.scrollTo(0, 0);
}
$("gy").addEventListener("click", (ev) => {
  if (ev.target.id == "gysh") {
    gyUI.sh = null;
    return gyDone(false);
  }
  const b = ev.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act,
    id = +b.dataset.id || 0,
    i = b.dataset.i == null ? -1 : +b.dataset.i,
    g = GD(),
    live = gyLive(),
    sh = gyUI.sh;
  if (a == "start" || a == "free") {
    let seen = null;
    try {
      seen = localStorage.getItem(GY_SAFE_KEY);
    } catch (e) {}
    if (!seen && !live) {
      gyUI.sh = { t: "safe", id: a == "start" ? id : 0, free: a == "free" };
      return gyDone(false);
    }
    if (a == "start" && !id && !live) {
      gyUI.sh = { t: "start" };
      return gyDone(false);
    }
    return gyBegin(a == "start" ? id : 0);
  }
  if (a == "safeok") {
    try {
      localStorage.setItem(GY_SAFE_KEY, "1");
    } catch (e) {}
    if (!id && b.dataset.n != "free") {
      gyUI.sh = { t: "start" };
      return gyDone(false);
    }
    return gyBegin(id);
  }
  if (a == "close") gyUI.sh = null;
  else if (a == "day") gyUI.sh = { t: "day", id };
  else if (a == "ses") gyUI.sh = { t: "ses", id };
  else if (a == "prog") gyUI.sh = { t: "prog", e: id };
  else if (a == "range") gyUI.range = +b.dataset.n || 8;
  else if (a == "pick") gyUI.sh = { t: "pick" };
  else if (a == "tadd") gyUI.sh = { t: "pick", tpl: id };
  else if (a == "eset") gyUI.sh = { t: "eset", e: id, i };
  else if (a == "more") gyUI.extra[id] = Math.min(10, (gyUI.extra[id] || 0) + 1);
  else if (a == "rest+") {
    if (gyUI.rest) gyUI.rest.end += 30000;
  } else if (a == "rest0") gyUI.rest = null;
  else if (a == "inc" || a == "dec") {
    const x = gyEx(id) || { inc: 2.5 },
      f = b.dataset.n,
      sg = a == "inc" ? 1 : -1;
    let v;
    if (i < 0 && sh && sh.t == "eset") v = sh.v;
    else if (live) {
      const row = gyLiveRows(live).find((r) => r.e == id);
      if (!row) return;
      v = gyUI.draft[id + ":" + i] = gyPre(live, row, i).slice();
    }
    if (!v) return;
    if (f == "r") v[0] = Math.max(0, Math.min(100, v[0] + sg * (x.sec ? 5 : 1)));
    else v[1] = Math.max(0, Math.min(1000, Math.round((v[1] + sg * x.inc) * 4) / 4));
  } else if (a == "sug" && live) {
    const row = gyLiveRows(live).find((r) => r.e == id),
      sug = row && gySuggest(id, row.r[0], row.r[1], row.n, live.id),
      r = live.ex.find((y) => y.e == id),
      done = r ? gyWork(r.st).length : 0;
    if (sug) for (let k = done; k < row.n; k++) gyUI.draft[id + ":" + k] = [sug.reps[k] || sug.reps[0], sug.kg];
  } else if ((a == "log" || a == "again") && live) {
    const row = gyLiveRows(live).find((r) => r.e == id);
    if (!row) return;
    let v;
    if (a == "log") v = gyPre(live, row, i);
    else {
      const r = live.ex.find((y) => y.e == id);
      v = r && r.st[r.st.length - 1];
      if (v && v[2]) v = gyWork(r.st).slice(-1)[0] || v;
      if (v && gyWork(r.st).length >= row.n + (gyUI.extra[id] || 0)) gyUI.extra[id] = (gyUI.extra[id] || 0) + 1;
    }
    if (!v || !gyLog(live, id, v[0], v[1])) return;
    delete gyUI.draft[id + ":" + i];
    if (g.set.tm) gyUI.rest = { end: Date.now() + (row.rs || 90) * 1000 };
    return gyDone();
  } else if ((a == "esave" || a == "edel") && live && sh && sh.t == "eset") {
    const r = live.ex.find((y) => y.e == sh.e);
    if (r && r.st[sh.i]) {
      if (a == "edel") r.st.splice(sh.i, 1);
      else r.st[sh.i] = sh.v[2] ? [sh.v[0], sh.v[1], 1] : [sh.v[0], sh.v[1]];
      if (!r.st.length) live.ex = live.ex.filter((y) => y !== r);
    }
    gyUI.sh = null;
    return gyDone();
  } else if (a == "finish" && live) {
    gyUI.rest = null;
    gyUI.draft = {};
    gyUI.extra = {};
    const s = gyFinish(live);
    gyUI.sh = s ? { t: "sum", id: s.id } : null;
    return gyDone();
  } else if (a == "sdel") {
    const snap = JSON.stringify(g);
    g.ses = g.ses.filter((x) => x.id != id);
    gyUI.sh = null;
    gyDone();
    return gyUndo("Antrenament șters", snap);
  } else if (a == "addex" || a == "newex") {
    let e = id;
    if (a == "newex") {
      const n = $("gynn").value.trim().slice(0, 40),
        gr = GY_GR[$("gyng").value] ? $("gyng").value : "ab";
      if (!n) return $("gynn").focus();
      e = nid();
      const x = { id: e, name: n, mg: GY_GR[gr][1], g: gr };
      if ($("gynb").checked) x.bw = 1;
      g.ex.push(x);
    }
    if (sh && sh.tpl) {
      const p = g.pl.find((x) => x.id == sh.tpl);
      if (p && p.it.length < 20) {
        const x = gyEx(e) || {};
        p.it.push({ id: nid(), e, n: 3, r: x.sec ? [30, 60] : [8, 12] });
      }
      gyUI.sh = { t: "day", id: sh.tpl };
    } else {
      const m = gyLiveGet();
      if (m && live) {
        m.add = (m.add || []).filter((x) => x != e).concat(e);
        gyLiveSet(m);
      }
      gyUI.sh = null;
    }
    return gyDone();
  } else if (a == "sch") {
    const t = $("gyt").value,
      dur = Math.round(+$("gydur").value),
      msg = $("gyschm");
    if (!/^\d\d:\d\d$/.test(t) || !(dur >= 15 && dur <= 240)) {
      msg.textContent = "Alege o oră și o durată între 15 și 240 de minute.";
      return;
    }
    if (g.sch.length >= 21) {
      msg.textContent = "Poți planifica cel mult 21 de antrenamente pe săptămână.";
      return;
    }
    const x = { id: nid(), dow: +$("gyw").value, s: +t.slice(0, 2) + +t.slice(3) / 60, dur },
      pl = +$("gyp").value;
    if (pl && gyDay(pl)) x.pl = pl;
    g.sch.push(x);
    if (typeof render == "function") render();
    gyDone();
    const m = $("gyschm");
    if (m) m.textContent = "Adăugat. Îl vezi în orar.";
    return;
  } else if (a == "unsch") {
    const snap = JSON.stringify(g);
    g.sch = g.sch.filter((x) => x.id != id);
    if (typeof render == "function") render();
    gyDone();
    return gyUndo("Scos din orar", snap);
  } else if (a == "newtpl" || a == "copy") {
    if (g.pl.length >= 30) return;
    const src = a == "copy" ? gyDay(id) : null,
      p = {
        id: nid(),
        name: src ? (src.n + " (copie)").slice(0, 40) : "Program nou",
        it: src ? src.it.map((r) => Object.assign({}, r, { id: nid() })) : [],
      };
    g.pl.push(p);
    gyUI.sh = { t: "day", id: p.id };
    return gyDone();
  } else if ((a == "tn-" || a == "tn+" || a == "tdel" || a == "tsave" || a == "tplx") && sh && sh.t == "day") {
    const p = g.pl.find((x) => x.id == sh.id);
    if (!p) return;
    const r = p.it.find((x) => x.id == id);
    if (a == "tn-" && r) r.n = Math.max(1, r.n - 1);
    if (a == "tn+" && r) r.n = Math.min(10, r.n + 1);
    if (a == "tdel") p.it = p.it.filter((x) => x.id != id);
    if (a == "tsave") p.name = $("gypn").value.trim().slice(0, 40) || p.name;
    if (a == "tplx") {
      const snap = JSON.stringify(g);
      g.pl = g.pl.filter((x) => x !== p);
      gyUI.sh = null;
      gyDone();
      return gyUndo("Program șters", snap);
    }
    return gyDone();
  } else return;
  gyDone(false);
});
$("gy").addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.id == "gytm") {
    GD().set.tm = t.checked ? 1 : 0;
    if (!t.checked) gyUI.rest = null;
    gyDone();
  } else if (t.id == "gywu" && gyUI.sh && gyUI.sh.v) gyUI.sh.v[2] = t.checked ? 1 : 0;
});
$("gy").addEventListener("input", (ev) => {
  if (ev.target.id == "gyq") $("gyql").innerHTML = gyPickList(ev.target.value);
});
document.addEventListener("keydown", (ev) => {
  if (ev.key == "Escape" && gyUI.sh && typeof mtab != "undefined" && mtab == "g") {
    gyUI.sh = null;
    gyDone(false);
  }
});
// Un bloc „Sală · …” din orar deschide tabul Sală cu antrenamentul lui (în loc de panoul obișnuit al orarului).
// Ascultăm în faza de captură pe #G, înaintea handlerului din grid-events.js.
$("G").addEventListener(
  "click",
  (ev) => {
    const bl = ev.target.closest && ev.target.closest(".b[data-x]");
    if (!bl || !/\|G:\d+$/.test(bl.dataset.x)) return;
    ev.stopImmediatePropagation();
    ev.preventDefault();
    const x = GD().sch.find((y) => "G:" + y.id == bl.dataset.x.split("|")[1]);
    setTab("g");
    gyUI.sh = gyLive() ? null : x && x.pl && gyDay(x.pl) ? { t: "day", id: x.pl } : { t: "start" };
    gyDone(false);
  },
  true,
);
