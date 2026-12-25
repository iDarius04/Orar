# Designul

Tabloul de bord al săptămânii tale: fundal aproape negru, tras spre culoarea aleasă, carduri de sticlă, cifre subțiri cu
zecimalele stinse, cadrane luminate. Restul e liniștit, ca cifrele să se vadă primele.

Codul: culorile și elementele de bază în `styles/base.css`, cifrele și graficele în `core/viz.js` + `styles/viz.css`,
cadrul paginii în `styles/shell.css`, widgeturile în `dash/`.

## Culoarea spune mereu ceva

| Variabilă                                                 | Pentru                                                                                          |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `--desk`, `--paper`, `--paper-2`, `--paper-3`             | fundal, card, câmp sau element dintr-un card, element ales sau apăsat                           |
| `--ink`, `--ink-2`, `--ink-3`                             | text principal, secundar, stins (zecimale, etichete de axă)                                     |
| `--rule-2`, `--rule`, `--field`                           | linii între rânduri, între zone, marginea unui câmp                                             |
| `--pen`, `--on-pen`, `--pen-bg`                           | accentul: acțiuni, „acum”, selecție                                                             |
| `--red`, `--ok`, `--warn` (și `-bg`)                      | greșit sau peste limită, bine, atenție; mereu cu un cuvânt sau o pictogramă lângă               |
| `--k-work`, `--k-study`, `--k-gym`, `--k-own`, `--k-task` | ture, studiu, sală, personal, termene: culoarea plină, pentru grafice și marginea blocurilor    |
| `--k-class`, `--k-exam`                                   | facultate (neutru), examene (roșu)                                                              |
| `--hl-work` … cu text `--on-hl`                           | fondul stins al categoriei. Clasele `.hl.hl-work` … dau `--c` (fond) și `--c2` (culoarea plină) |
| `--tn`                                                    | culoarea graficului din jur; o alege widgetul sau pagina                                        |

- Culorile sunt OKLCH cu luminozitate fixă, iar nuanțele vin din `core/look.js`. Folosește variabilele, niciodată coduri
  de culoare scrise direct: altfel tema luminoasă și culorile alese de utilizator nu mai merg.
- Ordinea categoriilor în grafice: facultate, ture, studiu, sală, personal, termene. E verificată pentru daltonism.
- Textul nu ia culoarea datelor; lângă el stă un punct sau o bară colorată. Excepții: `--red`, `--ok`, `--pen`.

## Litere și mărimi

- `--body` pentru text, `--disp` pentru titluri și cifre. Fonturi din sistem, fără descărcări.
- Titlul paginii 26/32 px, titlul unui card 14–16 px, text 15 px, detalii 13–14 px. Nimic sub 12 px.
- Cifra mare: `vzNum(77.3, "%")` = întreg luminos, zecimale și unitate stinse, grosime 300. Orele și codurile dintr-un rând: `.d`.

## Suprafețe

- Orice stă pe `.card` (sau `.paper`, numele vechi). În card, elementele folosesc `--paper-2`; nu pune card în card.
- Spațiere: `--gap` între carduri, `--pc` în card. Colțuri: `--r` card, `--r-s` buton și câmp, `--r-xs` marcaj.
  Utilizatorul le schimbă din Setări, deci nu scrie valori fixe.
- Pe telefon (sub 900 px) totul pe o coloană sau două, ținte de cel puțin 44 px.

## Bucăți gata făcute

`.btn` (`.pri` acțiunea principală, `.dng` periculos, `.lk` în text), `.ib` buton cu pictogramă, `.seg` alegere între
variante, `.chip`, `.fl` câmp cu etichetă, `.ck` bifă cu text, `.li` rând de listă, `.sec` / `.sh` secțiune și titlul ei,
`.cols` + `.notes` foaie și margine, `.subs` subpagini, `.mark.hl.hl-…` nume însemnat cu o categorie, `.ring` examen,
`.note` observație, `.empty` nimic de arătat. În JS: `btn`, `icBtn`, `seg`, `stepper`, `ic`, `shHead`, `sheet`, `act`, `ask`.

## Cifre și grafice (`core/viz.js`)

| Funcția                                         | Ce desenează                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------- |
| `vzNum(v, unit)`, `vzLei(x)`, `vzH(ore)`        | cifra mare; `vzLei` respectă sumele ascunse                                   |
| `vzGauge(p, { v, l, t, a, goal })`              | cadran semicircular, p = 0…1                                                  |
| `vzRing(p, { v, t, a })`                        | inel mic (`--vs` = mărimea)                                                   |
| `vzMeter(p, { t, a, tk, goal })`                | bară; `tk` = cu riglă gradată                                                 |
| `vzBars(list, { goal, gl, thin, every, h, a })` | coloane; `list = [{ v, l, tip, on, t }]`                                      |
| `vzStack(list, …)`                              | coloane pe categorii; `p: [["work", 6.5], …]`                                 |
| `vzDots(list, { rows, u, at })`                 | matrice de puncte, un rând de puncte = o unitate; `at` face coloanele butoane |
| `vzLine(list, { ghost, goal, gl, area, zero })` | linie în timp; `ghost` = perioada de dinainte                                 |
| `vzSplit(parts)`, `vzKey(parts)`                | întreg împărțit pe categorii, legenda                                         |
| `vzKpi({ l, v, s, t, viz, at })`, `vzKpis([…])` | rândul de cifre din capul unei pagini                                         |

- `a` = ce citește un cititor de ecran: numele graficului. Valorile vin din `tip`-uri, deci pune `tip` la fiecare marcaj.
- O singură axă. Fără cifră pe fiecare coloană: explicația de la cursor (`data-tip`) o arată. Linia de referință are nume și valoare.
- Legendă când sunt cel puțin două categorii. O singură cifră nu are nevoie de grafic.

## Widgeturi (`dash/`)

- `dash/model.js`: `WG` (felurile, mărimile, opțiunile), `WG_DEF` (tabloul de la început), `S.ui` și schimbările lui.
- Un widget nou = o intrare în `WG` și o funcție `WGD.<fel> = (z, o, b, w) => HTML` într-un fișier `w-*.js`:
  `z` = `azSummary()`, `o` = opțiunile alese, `b` = `{ w, h, ph, half }` cât loc are, `w` = widgetul. Poate întoarce și
  `{ b: HTML, n: titlul, s: subtitlul, tn: culoarea }`. Calcule grele: `wgMemo(z, "cheie", fn)`.
- Cadrul (titlu, pictogramă, mărime, culoare) îl pune `dash/board.js`. `.wg` e un container CSS: folosește `@container wg (…)`.
- Fără date, un widget spune ce lipsește și dă butonul potrivit: `wgEmpty(text, buton)`.

## Cum se scrie

Propoziții scurte, la persoana a doua, cu literă mare doar la început. Butonul spune ce face („Adaugă tura”), iar mesajul
de după folosește același cuvânt („Tura e adăugată”). Fără MAJUSCULE, fără emoji, fără șiruri legate cu „·”, fără săgeți în text.

## De verificat la orice schimbare

Ambele teme, calculator și telefon, tastatura, `prefers-reduced-motion`, un nume lung, zero date, zoom 200%. Contrast de
4,5:1 la text și 3:1 la margini și grafice. `npm run check` și `npm run test:e2e`.
