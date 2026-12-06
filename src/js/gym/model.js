// Sală: starea (S.gym), creată la prima folosire, și validarea ei (cleanGym). Vezi docs/agents/plan-data.md.
const GD = () => (S.gym = S.gym || { ex: [], pl: [], ses: [] });
function cleanGym(d) {
  return { ex: [], pl: [], ses: [] };
}
