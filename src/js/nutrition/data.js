// Mâncare: mesele zilei, obiectivele implicite și lista de pornire cu alimente obișnuite.
const NUT_MEALS = [
  ["b", "Mic dejun"],
  ["l", "Prânz"],
  ["d", "Cină"],
  ["s", "Gustări"],
];
const NUT_GOAL = { kcal: 2500, p: 150, c: 280, f: 80, water: 8 };
// [nume, la ce se raportează valorile ("100g" sau "buc"), kcal, proteine, carbohidrați, grăsimi]
// Valori aproximative din tabele nutriționale uzuale; se pot corecta din „Alimentele mele”.
// Id-urile fixe (1, 2, 3…) fac ca lista să nu se dubleze când două dispozitive o creează în același timp.
const NUT_FOODS = [
  ["Ou", "buc", 78, 6.3, 0.6, 5.3],
  ["Piept de pui", "100g", 165, 31, 0, 3.6],
  ["Orez fiert", "100g", 130, 2.7, 28, 0.3],
  ["Cartofi fierți", "100g", 87, 1.9, 20, 0.1],
  ["Pâine albă", "100g", 265, 9, 49, 3.2],
  ["Pâine integrală", "100g", 247, 13, 41, 3.4],
  ["Paste fierte", "100g", 158, 5.8, 31, 0.9],
  ["Fulgi de ovăz", "100g", 389, 16.9, 66, 6.9],
  ["Mămăligă", "100g", 72, 1.7, 15.5, 0.3],
  ["Carne tocată de vită", "100g", 215, 18.6, 0, 15],
  ["Ton în apă (conservă)", "100g", 116, 26, 0, 1],
  ["Somon", "100g", 208, 20, 0, 13],
  ["Crenvurști", "100g", 290, 12, 2, 26],
  ["Fasole boabe fiartă", "100g", 127, 8.7, 22.8, 0.5],
  ["Linte fiartă", "100g", 116, 9, 20, 0.4],
  ["Brânză telemea", "100g", 270, 17, 1, 22],
  ["Brânză de vaci", "100g", 98, 11, 3.4, 4.3],
  ["Cașcaval", "100g", 357, 25, 1.5, 28],
  ["Iaurt 3,5%", "100g", 61, 3.5, 4.7, 3.3],
  ["Lapte 1,5%", "100g", 46, 3.4, 4.9, 1.5],
  ["Proteină whey (1 cupă, 30 g)", "buc", 120, 24, 3, 1.5],
  ["Banană", "buc", 107, 1.3, 27.6, 0.4],
  ["Măr", "buc", 94, 0.5, 25, 0.3],
  ["Roșii", "100g", 18, 0.9, 3.9, 0.2],
  ["Castraveți", "100g", 15, 0.7, 3.6, 0.1],
  ["Ulei de floarea-soarelui", "100g", 884, 0, 0, 100],
  ["Unt", "100g", 717, 0.9, 0.1, 81],
  ["Unt de arahide", "100g", 588, 25, 20, 50],
  ["Migdale", "100g", 579, 21, 22, 50],
  ["Ciocolată neagră 70%", "100g", 598, 7.8, 46, 43],
];
