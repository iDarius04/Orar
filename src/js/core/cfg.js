// Setări sincronizate (S.cfg), create la prima folosire. Fiecare zonă își validează partea ei:
// bal = echilibrul săptămânii, body = profilul opțional pentru obiectivele de mâncare, azi = tabloul Azi.
const CD = () => (S.cfg = S.cfg || {});
function cleanCfg(d) {
  const o = {};
  if (d.bal && typeof d.bal == "object") o.bal = balCleanCfg(d.bal);
  if (d.body && typeof d.body == "object") o.body = nutCleanBody(d.body);
  if (d.azi && typeof d.azi == "object") o.azi = azCleanCfg(d.azi);
  return o;
}
