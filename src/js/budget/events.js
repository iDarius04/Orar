// Bani: acțiunile utilizatorului și comutarea între taburi.
// Editarea pe loc a unei sume („er:id”, „ped:id”, „cpr:id”), în loc de prompt().
let minl = null;
$("mn").onclick = (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a,
    m = MD(),
    v = (id) => $(id).value,
    i = b.dataset.i,
    // Ștergerile se fac imediat și se pot anula din mesajul de jos (în loc de confirm()).
    DEL = {
      dt: "Tranzacție ștearsă",
      dr: "Plată recurentă oprită",
      dv: "Cheltuială cu bonuri ștearsă",
      pdl: "Plan șters",
      dc: "Categorie ștearsă",
      cdl: "Contor șters",
    },
    snap = DEL[a] ? JSON.stringify(m) : null;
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
  } else if (a == "er" || a == "ped" || a == "cpr") minl = minl == a + ":" + i ? null : a + ":" + i;
  else if (a == "inx") minl = null;
  else if (a == "ers") {
    // Editarea pe loc a unei plăți recurente (înlocuiește vechiul prompt „120 5”).
    const r = m.rec.find((r) => r.id == i),
      x = mnum(v("ieA")),
      q = Math.floor(+v("ieD")),
      day = q >= 1 && q <= 31 ? q : 0;
    if (!r || !x) return $("ieA").focus();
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
    minl = null;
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
    m.cats = m.cats.filter((c) => c.id != b.dataset.c);
    save();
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
    } else if (a == "peds") {
      const p = m.pl.find((p) => p.id == i),
        x = mnum(v("ieA"));
      if (!p || !x) return $("ieA").focus();
      p.amt = x;
      minl = null;
      save();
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
    } else if (a == "cprs") {
      const c = m.cn.find((c) => c.id == i),
        x = mnum(v("ieA"));
      if (!c || !x) return $("ieA").focus();
      c.price = x;
      minl = null;
      save();
    } else if (a == "cdl") {
      m.cn = m.cn.filter((c) => c.id != i);
      m.cl = m.cl.filter((l) => l.c != i);
      save();
    }
  }
  // Redesenăm păstrând textul scris în celelalte formulare și focusul; golim doar formularul folosit.
  const MONTHLY = ["i:mbi", "i:mvc", "i:mdd"],
    SKIP = {
      add: ["i:mam", "i:mnt", "i:mdd", "r:mcat"],
      et: ["i:mam", "i:mnt", "i:mdd", "r:mcat"],
      ec: ["i:mam", "i:mnt", "i:mdd", "r:mcat"],
      rec: ["i:mrn", "i:mrm", "i:mrd", "r:mrc"],
      bud: ["i:mbi"],
      bed: ["i:mbi"],
      mvad: ["i:mva", "i:mvn"],
      mvcr: ["i:mvc"],
      pnew: ["i:pln", "i:plm", "r:plc"],
      cnew: ["i:cnn", "i:cnp", "r:cnc"],
      qc: ["i:qam", "i:qnt"],
      qo: ["i:qam", "i:qnt"],
      p: MONTHLY,
      n: MONTHLY,
    },
    INL = ["i:ieA", "i:ieD"];
  ["er", "ped", "cpr", "ers", "peds", "cprs", "inx"].forEach((k) => (SKIP[k] = (SKIP[k] || []).concat(INL)));
  if (a == "p" || a == "n") minl = null;
  keepUI(mrender, SKIP[a] || []);
  if (snap && snap != JSON.stringify(m))
    undoToast(DEL[a], () => {
      S.money = JSON.parse(snap);
      save();
      keepUI(mrender);
    });
  if (a == "et") $("mam").scrollIntoView({ block: "center" });
  if (a == "qo") $("qam").focus();
  if (minl && $("ieA") && (a == "er" || a == "ped" || a == "cpr")) $("ieA").focus();
  else if (/^(ers|peds|cprs|inx)$/.test(a)) {
    // Focusul revine pe butonul ✎ de la care a pornit editarea.
    const o = $("mn").querySelector(
      '[data-a="' + (a == "inx" ? b.dataset.o : a.slice(0, -1)) + '"][data-i="' + i + '"]',
    );
    if (o) o.focus();
  }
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
  // După „change" focusul trece la câmpul următor; redesenăm după asta ca să-l păstrăm.
  setTimeout(() => keepUI(mrender));
};
