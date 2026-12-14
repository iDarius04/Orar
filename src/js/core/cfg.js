// Setări sincronizate (S.cfg), create la prima folosire. Fiecare zonă își validează partea ei:
// bal = echilibrul săptămânii, body = profilul opțional pentru obiectivele de mâncare, azi = tabloul Azi,
// tt = orarul editat (cursuri adăugate/ascunse, vezi timetable/custom.js).
const CD = () => (S.cfg = S.cfg || {});
function cleanCfg(d) {
  const o = {};
  if (d.bal && typeof d.bal == "object") o.bal = balCleanCfg(d.bal);
  if (d.body && typeof d.body == "object") o.body = nutCleanBody(d.body);
  if (d.azi && typeof d.azi == "object") o.azi = azCleanCfg(d.azi);
  if (d.tt && typeof d.tt == "object") o.tt = cleanTT(d.tt);
  return o;
}
