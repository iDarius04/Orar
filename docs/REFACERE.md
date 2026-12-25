# Refacerea aplicației (Orar nou)

Copie de lucru a aplicației de pe GitHub (`main`, commit `9e1785d`), cu interfața refăcută și cu funcțiile care lipseau.
Documentul spune ce s-a schimbat și de ce. Structura codului e în [ARCHITECTURE.md](ARCHITECTURE.md).

## Ce lipsea

În ordinea importanței pentru un student care și lucrează:

1. **Semestrul II.** Orarul se termina la 21 februarie 2027. Acum axa merge până la 3 octombrie 2027, iar orarul nou se
   lipește din tabelul facultății (Facultate → Materii).
2. **Absențele.** [Regula departamentului](https://www.cs.ubbcluj.ro/wp-content/uploads/Hotarare-CDI-29.04.2020.pdf):
   prezență minimă 75% la seminar și 90% la laborator, altfel nu intri în examen. Aplicația nu ținea evidența lor. Acum
   fiecare materie arată câte absențe ai, câte mai poți avea și ce ai recuperat. Limita se poate schimba la fiecare materie.
3. **Turele pe lună.** Fiecare tură se adăuga separat. Acum alegi o tură și apeși pe zile, sau lipești lista; vezi orele
   plătite și suma.
4. **Suprapunerile.** Aplicația le arăta, dar nu propunea nimic. Acum caută ora liberă la cealaltă semigrupă sau spune
   dacă îți mai permiți o absență.
5. **Sesiunea.** Plan de studiu până la examen, din orele cu adevărat libere.
6. **Temele.** Termen cu materie și oră, bifat când e gata, vizibil și în orar.
7. **Notele.** Media ponderată cu credite și ce notă îți trebuie la examen.
8. **Mementourile.** Fișierul de calendar are alarme alese de tine. Mementouri fără fișier ar cere un server, deci nu sunt aici.
9. **Mărunțișuri care încurcau zilnic:** o singură pagină de Setări, temă închisă la alegere, parolă uitată,
   „fără cont” ținut minte, copii de siguranță automate, căutare, notițe la ore, „Schimbi clădirea” între ore,
   anulare la orice ștergere, tipărirea săptămânii, mutarea blocurilor cu mouse-ul.

## Cum arată

Din 25 decembrie 2026, ideea e **tabloul de bord al săptămânii**: fundal aproape negru tras spre culoarea aleasă, carduri de
sticlă, cifre subțiri cu zecimalele stinse, cadrane luminate. A înlocuit prima variantă, cea cu orarul tipărit și markere.
Regulile complete sunt în [DESIGN.md](DESIGN.md).

- Culoarea spune ceva: accentul = acțiuni și „acum”; ture, studiu, sală, personal și termene au fiecare culoarea lor;
  facultatea e neutră; roșu = examene, suprapuneri, absențe.
- Tema de la început e cea întunecată; există și una luminoasă și „Ca dispozitivul”.
- Fără text sub 12 px; contrastul trece de 4,5:1 în ambele teme, cu orice accent; totul merge de la tastatură.

## Azi: tabloul de widgeturi

- 34 de feluri de widgeturi (program, facultate, muncă, bani, sănătate și jurnal, unelte). „Personalizează” deschide modul de
  aranjare: muți trăgând de card, schimbi mărimea de colț, scoți, adaugi din galerie. Merge cu mouse-ul, pe ecran tactil și din taste.
- Fiecare widget are titlul, culoarea, mărimea, lățimea pe telefon și opțiunile lui (perioada, ținta, graficul).
- Poți avea până la 12 panouri și pornești de la un tablou gata făcut: Student, Ture și bani, Echilibru, Esențial.
- Până nu schimbi nimic, tabloul e cel de la început și nu se scrie nimic în date.

## Ce se poate personaliza

În Setări: șase aspecte gata făcute, culoarea principală (orice nuanță), fundalul, cardurile, colțurile, spațierea, strălucirea,
culoarea fiecărei categorii, ordinea paginilor, paginile ascunse și pagina de pornire. Se sincronizează cu contul; tema și bara
laterală strânsă țin de dispozitiv.

## Navigare

Azi, Orar, Facultate, Muncă, Bani, Sală, Mâncare, Jurnal, Setări: în stânga pe calculator; pe telefon primele cinci sunt jos,
restul sub „Mai mult”. Ordinea o alegi tu.
Butonul „Adaugă”, tasta `n` și widgetul „Adaugă rapid” înțeleg un rând scris obișnuit: „tură mâine 15:30-22”, „tema 5 FBD vineri
la 12”, „35 lei Lidl”.
Taste: `n` adaugă, `/` caută, `t` orarul de azi, săgețile schimbă săptămâna sau luna.

## Ce s-a schimbat față de varianta veche

- Întrerupătorul „Se aplică: doar săptămâna asta / în fiecare săptămână” a dispărut. Fiecare acțiune spune singură ce face
  („Mută doar de data asta”, „Schimbă ora în fiecare săptămână”).
- Tabloul de 16 carduri fixe din Azi e acum tabloul de widgeturi; somnul, cititul, obiceiurile și notițele au și pagina Jurnal.
- Modul „ecran complet” nu mai e: grila ocupă deja ecranul.
- Exportul și importul din Bani sunt în Setări. Fișierele vechi, și cele doar cu banii, se pot importa în continuare.
- Codul vechi al interfeței e în istoricul git (`9e1785d`).

## Date noi

Chei noi la primul nivel al stării, fiecare cu regula ei `clean…()`:

| Cheie    | Conținut                                                                                                         |
| -------- | ---------------------------------------------------------------------------------------------------------------- |
| `S.fac`  | `abs` absențe, `ini` absențe fără dată, `lim` limite, `gr` note, `s2` orele semestrului II, `note` notițe la ore |
| `S.work` | `tpl` șabloane de ture, `rate` lei pe oră, `brk` pauza neplătită                                                 |
| `S.todo` | teme și lucruri de făcut (`id, n, d, h, c, ok`)                                                                  |
| `S.ui`   | `bd` panourile, `wg` widgeturile, `nav` paginile din navigare, `look` aspectul                                   |

Turele rămân în `S.one` (`kind: "work"`), ca să le vadă și aplicația veche. Validarea dă același rezultat ca înainte pentru
toate datele vechi (comparată pe 1.500 de stări). Cele două variante pot folosi același cont pentru o vreme: ce nu știe cea
veche e pus la loc de cea nouă. Nu e o soluție de durată: o absență marcată pe un dispozitiv se vede pe celălalt abia după ce
trece și el la varianta nouă.

## Înainte de publicare

1. `npm run stamp` (scrie `VERSION` în `sw.js`), apoi `npm run check` și `npm run test:e2e`.
2. Pentru „Am uitat parola”: adresa site-ului trebuie să fie în Supabase, la _Authentication → URL Configuration → Redirect URLs_.
3. Jarvis (asistentul din ramura `timetable-editor`) nu e în această copie. Interfața lui e scrisă pentru varianta veche.

## Idei lăsate pentru mai târziu

- Mementouri reale pe telefon sau un calendar care se actualizează singur (cer o funcție nouă în Supabase).
- Sesiunea din vară: datele vin abia după ce e publicat orarul semestrului II.
