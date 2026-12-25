// De făcut: teme, proiecte și lucruri mărunte. S.todo = [{ id, n: text brut, d: data, h: ora, c: materia, ok: data bifării }].
// Termenele vechi (S.dl, cu numele escapat) apar în aceeași listă; la prima modificare devin elemente din S.todo.
const TD = () => (S.todo = Array.isArray(S.todo) ? S.todo : []),
  DL = () => (S.dl = S.dl || []);
// Taie textul brut la n caractere ÎNAINTE de escapare (altfel tăietura poate rupe o entitate: „&quo”)
// și fără să rupă un caracter din două unități UTF-16 (ex. emoji).
const ttCut = (s, n) => Array.from(s).slice(0, n).join("");
function cleanTodo(d) {
  const ids = new Set();
  return (Array.isArray(d) ? d : [])
    .slice(-500)
    .map((q, i) => {
      if (!q || typeof q != "object") return null;
      const n = ttCut(String(q.n || "").trim(), 120),
        o = { id: Math.floor(num(q.id, 1, 9e15, 1e15 + 8000 + i)), n };
      if (!n || ids.has(o.id)) return null;
      ids.add(o.id);
      if (isK(q.d)) {
        o.d = q.d;
        const h = q.h == null || q.h === "" ? null : num(q.h, 0, 24, null);
        if (h != null) o.h = h;
      }
      if (typeof q.c == "string" && /^[\w?-]{1,40}$/.test(q.c)) o.c = q.c;
      if (isK(q.ok)) o.ok = q.ok;
      return o;
    })
    .filter(Boolean);
}
// Toată lista, ca text brut: [{ id, n, d, h, c, ok, old: 1 = din S.dl }].
const tdAll = () =>
  (Array.isArray(S.todo) ? S.todo : []).concat(
    (S.dl || []).map((q) => ({ id: q.id, n: ttUnesc(q.name || "Termen"), d: q.d, old: 1 })),
  );
// Ordinea: cu termen (cel mai apropiat primul), apoi fără termen, în ordinea adăugării.
const tdSort = (a, b) =>
  (a.d ? 0 : 1) - (b.d ? 0 : 1) || (a.d || "").localeCompare(b.d || "") || (a.h ?? 24) - (b.h ?? 24) || a.id - b.id;
const tdOpen = () =>
  tdAll()
    .filter((q) => !q.ok)
    .sort(tdSort);
// Elementul de editat, adus în S.todo dacă venea din termenele vechi.
function tdTake(id) {
  const o = TD().find((q) => q.id == id);
  if (o) return o;
  const x = (S.dl || []).find((q) => q.id == id);
  if (!x) return null;
  S.dl = S.dl.filter((q) => q !== x);
  const n = { id: x.id, n: ttUnesc(x.name || "Termen"), d: x.d };
  TD().push(n);
  return n;
}
function tdRemove(id) {
  S.todo = TD().filter((q) => q.id != id);
  S.dl = (S.dl || []).filter((q) => q.id != id);
}
