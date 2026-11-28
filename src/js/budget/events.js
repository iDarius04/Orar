// Bani: acțiunile utilizatorului și comutarea între taburi.
$("mn").onclick = (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a,
    m = MD(),
    v = (id) => $(id).value,
    i = b.dataset.i;
  if (a == "p") mkey = mshift(mkey, -1);
  else if (a == "n") mkey = mshift(mkey, 1);
  else if (a == "bed") medit = 1;
  else if (a == "co") mco = !mco;
  else if (a == "ec") medt = null;
  else if (a == "flt") mfl = mfl == b.dataset.c ? null : b.dataset.c;
  else if (a == "bud") {
    const x = mnum(v("mbi"));
    if (x == null) return;
    m.b[mkey] = x;
    medit = 0;
    save();
  } else if (a == "add") {
    const x = mnum(v("mam")),
      d = v("mdd");
    if (x == null || !/^\d{4}-\d\d-\d\d$/.test(d)) return;
    const o = { d, amt: x, cat: rv("mcat"), note: v("mnt").trim().slice(0, 60) },
      t = medt && m.tx.find((t) => t.id == medt);
    if (t) Object.assign(t, o);
    else m.tx.push({ id: Date.now(), ...o });
    medt = null;
    mkey = ymk(d);
    save();
  } else if (a == "rec") {
    const x = mnum(v("mrm"));
    if (x == null) return;
    m.rec.push({
      id: Date.now(),
      name: v("mrn").slice(0, 60) || "Plată recurentă",
      amt: x,
      cat: rv("mrc"),
      from: mkey,
      to: null,
      day: ((q) => (q >= 1 && q <= 31 ? q : 0))(Math.floor(+v("mrd"))),
    });
    save();
  } else if (a == "et") medt = +i;
  else if (a == "dt") {
    m.tx = m.tx.filter((t) => t.id != i);
    save();
  } else if (a == "dr") {
    const r = m.rec.find((r) => r.id == i);
    if (r) {
      if (r.from >= mkey) m.rec = m.rec.filter((x) => x !== r);
      else r.to = mshift(mkey, -1);
    }
    save();
  } else if (a == "er") {
    const r = m.rec.find((r) => r.id == i),
      q =
        r &&
        prompt(
          "Sumă nouă lunară și, opțional, ziua scadentă (ex: 120 5). Se aplică începând cu " +
            mlabel(mkey) +
            "; istoricul rămâne:",
          r.amt + (r.day ? " " + r.day : ""),
        ),
      [sa, sd] = String(q || "")
        .trim()
        .split(/\s+/),
      x = mnum(sa),
      dy = Math.floor(+sd);
    if (r && x) {
      const day = dy >= 1 && dy <= 31 ? dy : sd ? 0 : r.day || 0;
      if (x != r.amt || day != (r.day || 0)) {
        if (r.from >= mkey) {
          r.amt = x;
          r.day = day;
        } else {
          r.to = mshift(mkey, -1);
          m.rec.push({ ...r, id: Date.now(), amt: x, day, from: mkey, to: null });
        }
        save();
      }
    }
  } else if (a == "nc") {
    m.cats.push({
      id: "c" + Date.now(),
      name: "Categorie nouă",
      color: "#" + (((Math.random() * 0x888888) | 0) + 0x555555).toString(16),
      sav: 0,
      lim: null,
    });
    save();
  } else if (a == "dc") {
    if (confirm("Ștergi categoria? Tranzacțiile rămân, ca „Fără categorie”.")) {
      m.cats = m.cats.filter((c) => c.id != b.dataset.c);
      save();
    }
  } else if (a == "exp") {
    const q = (s) => '"' + String(s).replace(/"/g, '""') + '"',
      u = URL.createObjectURL(
        new Blob(
          [
            "\ufeffdata,categorie,nume,suma,recurent\n" +
              mitems(mkey)
                .map((x) => [x.d || mkey, mcat(x.c).name, x.n || "", x.a, x.rec ? 1 : 0].map(q).join(","))
                .join("\n"),
          ],
          { type: "text/csv" },
        ),
      ),
      l = document.createElement("a");
    l.href = u;
    l.download = "bani-" + mkey + ".csv";
    l.click();
    setTimeout(() => URL.revokeObjectURL(u), 1e3);
    return;
  }
  if (a == "hid") {
    mhide = !mhide;
    try {
      localStorage.setItem("orar-hide", mhide ? 1 : 0);
    } catch (e) {}
  } else if (a == "roll") {
    const x = Math.round(mleft * 100) / 100,
      nx = mshift(mkey, 1),
      id = Date.now();
    if (x > 0) {
      if (b.dataset.t == "b") m.carry[nx] = (m.carry[nx] || 0) + x;
      else
        m.tx.push({
          id,
          d: mkey + "-" + String(new Date(+mkey.slice(0, 4), +mkey.slice(5), 0).getDate()).padStart(2, "0"),
          amt: x,
          cat: (m.cats.find((c) => c.sav) || { id: "sav" }).id,
          note: "Rest lună",
        });
      m.roll[mkey] = { t: b.dataset.t, a: x, id };
      save();
    }
  } else if (a == "unroll") {
    const r = m.roll[mkey],
      nx = mshift(mkey, 1);
    if (r) {
      if (r.t == "b") {
        m.carry[nx] = Math.max(0, (m.carry[nx] || 0) - r.a);
        if (!m.carry[nx]) delete m.carry[nx];
      } else m.tx = m.tx.filter((t) => t.id != r.id);
      delete m.roll[mkey];
      save();
    }
  }
  {
    const md = ymk(mtoday()) == mkey ? mtoday() : mkey + "-15";
    if (a == "tg") {
      const r = m.rec.find((r) => r.id == i);
      if (r) {
        const o = (r.off = r.off || []),
          j = o.indexOf(mkey);
        if (j < 0) o.push(mkey);
        else o.splice(j, 1);
        save();
      }
    } else if (a == "mvcr") {
      const x = mnum(v("mvc"));
      if (x != null) m.mv.cr[mkey] = x;
      else if (!v("mvc").trim()) delete m.mv.cr[mkey];
      else return;
      save();
    } else if (a == "mvad") {
      const x = mnum(v("mva"));
      if (x == null) return;
      m.mv.tx.push({ id: Date.now(), d: md, amt: x, note: v("mvn").trim().slice(0, 60) });
      save();
    } else if (a == "dv") {
      m.mv.tx = m.mv.tx.filter((t) => t.id != i);
      save();
    } else if (a == "mvtr") {
      m.mv.tr[mkey] = 1;
      save();
    } else if (a == "mvun") {
      delete m.mv.tr[mkey];
      save();
    } else if (a == "pd") {
      const r = m.rec.find((r) => r.id == i);
      if (r) {
        const o = (r.paid = r.paid || []),
          j = o.indexOf(mkey);
        if (j < 0) o.push(mkey);
        else o.splice(j, 1);
        save();
      }
    } else if (a == "qo") mq = 1;
    else if (a == "qx") mq = 0;
    else if (a == "qk") return;
    else if (a == "qc") {
      const x = mnum(v("qam"));
      if (x == null) {
        $("qam").focus();
        return;
      }
      m.tx.push({ id: Date.now(), d: md, amt: x, cat: b.dataset.c, note: v("qnt").trim().slice(0, 60) });
      mq = 0;
      save();
    } else if (a == "bk") {
      const u = URL.createObjectURL(
          new Blob([JSON.stringify({ app: "orar", kind: "money", at: new Date().toISOString(), money: m }, null, 1)], {
            type: "application/json",
          }),
        ),
        l = document.createElement("a");
      l.href = u;
      l.download = "buget-backup-" + mtoday() + ".json";
      l.click();
      setTimeout(() => URL.revokeObjectURL(u), 1e3);
      return;
    } else if (a == "rs") {
      $("mrf").click();
      return;
    } else if (a == "pt") {
      const p = m.pl.find((p) => p.id == i);
      if (p) {
        p.on = p.on ? 0 : 1;
        save();
      }
    } else if (a == "pdl") {
      m.pl = m.pl.filter((p) => p.id != i);
      save();
    } else if (a == "ped") {
      const p = m.pl.find((p) => p.id == i),
        x = p && mnum(prompt("Sumă nouă pentru plan:", p.amt));
      if (x) {
        p.amt = x;
        save();
      }
    } else if (a == "pf") {
      const p = m.pl.find((p) => p.id == i);
      if (p) {
        m.tx.push({ id: Date.now(), d: md, amt: p.amt, cat: p.cat, note: p.name });
        m.pl = m.pl.filter((q) => q !== p);
        save();
      }
    } else if (a == "pnew") {
      const n = v("pln").trim().slice(0, 60),
        x = mnum(v("plm"));
      if (!n || x == null) return;
      m.pl.push({ id: Date.now(), name: n, amt: x, cat: rv("plc"), mo: mkey, on: 1 });
      save();
    } else if (a == "cnt") mcn = !mcn;
    else if (a == "cnew") {
      const n = v("cnn").trim().slice(0, 40),
        x = mnum(v("cnp"));
      if (!n || x == null) return;
      m.cn.push({ id: Date.now(), name: n, price: x, cat: rv("cnc") });
      mcn = 0;
      save();
    } else if (a == "cp") {
      const c = m.cn.find((c) => c.id == i);
      if (c) {
        m.cl.push({ id: Date.now(), c: c.id, d: md, p: c.price });
        save();
      }
    } else if (a == "cm") {
      const L = m.cl.filter((l) => l.c == i && ymk(l.d) == mkey).sort((a, b) => b.id - a.id)[0];
      if (L) {
        m.cl = m.cl.filter((l) => l !== L);
        save();
      }
    } else if (a == "cpr") {
      const c = m.cn.find((c) => c.id == i),
        x = c && mnum(prompt("Preț nou (se aplică de acum; istoricul rămâne):", c.price));
      if (x) {
        c.price = x;
        save();
      }
    } else if (a == "cdl") {
      if (confirm("Ștergi contorul și tot istoricul lui?")) {
        m.cn = m.cn.filter((c) => c.id != i);
        m.cl = m.cl.filter((l) => l.c != i);
        save();
      }
    }
  }
  mrender();
  if (a == "et") $("mam").scrollIntoView({ block: "center" });
  if (a == "qo") $("qam").focus();
  if (a == "mvgo") $("mvsec").scrollIntoView({ behavior: "smooth" });
};
$("mn").onchange = (e) => {
  const t = e.target,
    c = t.dataset.cid && MD().cats.find((c) => c.id == t.dataset.cid),
    f = t.dataset.f;
  if (t.id == "mrf") {
    mrestore(t);
    return;
  }
  if (!c) return;
  if (f == "name") c.name = t.value.trim().slice(0, 30) || c.name;
  else if (f == "color") c.color = t.value;
  else if (f == "lim") c.lim = mnum(t.value);
  else c.sav = t.checked ? 1 : 0;
  save();
  mrender();
};
function mSetTab(t) {
  mtab = t;
  try {
    localStorage.setItem("orar-tab", t);
  } catch (e) {}
  $("tt").style.display = t == "t" ? "" : "none";
  $("mn").style.display = t == "m" ? "block" : "none";
  $("tT").classList.toggle("on", t == "t");
  $("tM").classList.toggle("on", t == "m");
  if (t == "m") mrender();
}
$("tT").onclick = () => mSetTab("t");
$("tM").onclick = () => mSetTab("m");
