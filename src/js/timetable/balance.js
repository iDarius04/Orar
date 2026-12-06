// Echilibrul săptămânii: observații despre încărcare, pauze, odihnă și termene (vezi docs/agents/spec-balance.md).
// Validează setările echilibrului (S.cfg.bal).
function balCleanCfg(d) {
  return {};
}
// Contract: observațiile pentru săptămâna w → [{ id, sev: "bine"|"info"|"atentie", d: indexul zilei sau null, msg, tip }].
function balObs(w) {
  return [];
}
