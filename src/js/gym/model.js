// Sală: starea (S.gym), creată la prima folosire, și validarea ei (cleanGym). Vezi docs/agents/plan-data.md.
const GD = () => (S.gym = S.gym || { ex: [], pl: [], ses: [] });
function cleanGym(d) {
  return { ex: [], pl: [], ses: [] };
}
// Contract pentru alte zone: antrenamentele planificate într-o zi ("AAAA-LL-ZZ") → [{ s, e, name }] (ore zecimale).
function gyPlanned(dIso) {
  return [];
}
// Contract pentru orar: blocurile de sală din săptămâna w, în formatul elementelor din items().
function gyItems(w) {
  return [];
}
