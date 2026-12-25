// Starea vizualizării: săptămâna (wk, din core/state.js) și ziua (dy) alese, marginile calendarului, culorile.
const mob = matchMedia("(max-width: 899px)");
// Ziua de azi ca indice de la începutul anului universitar (0 = 28.09.2026).
const tIdx = () => {
  const n = new Date();
  return Math.floor((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - B0) / DAY);
};
let dy = 0;
const toToday = () => {
  const i = tIdx();
  wk = Math.max(0, Math.min(NW - 1, Math.floor(i / 7)));
  dy = i >= 0 && i < NW * 7 ? i % 7 : (new Date().getDay() + 6) % 7;
};
toToday();
const toDay = (k) => {
  const i = dayIndex(k);
  if (i < 0 || i >= NW * 7) return false;
  wk = Math.floor(i / 7);
  dy = i % 7;
  return true;
};
let lastD = tIdx();
const MIN_DAY = iso(new Date(B0)),
  MAX_DAY = iso(dt(NW - 1, 6));
// Culorile pe care le poate avea o materie sau o activitate (nuanțe HSL).
const HUES = [0, 20, 45, 90, 130, 175, 210, 250, 280, 320];
