# Arhitectura

Orar este o aplicație web statică (PWA), fără framework și fără pas de build. Browserul încarcă direct
fișierele din repo; hostingul (Vercel, Netlify, Cloudflare Pages, GitHub Pages etc.) le servește așa cum sunt.

## Structura

```
index.html              markup-ul paginii + ordinea în care se încarcă CSS și JS
config.js               URL-ul Supabase și cheia publică (anon/publishable)
sw.js                   service worker: cache pentru offline (lista PRECACHE)
manifest.webmanifest    manifestul PWA; icon.svg, icon-maskable.svg
src/
  styles/               CSS, împărțit pe zone (încărcat în ordinea din index.html)
    base.css            culorile și literele (variabile, două teme), cardul, butoane, câmpuri, categoriile
    viz.css             cifrele și graficele din core/viz.js
    shell.css           bara laterală, bara de sus, antetul paginii, panoul, mesajele, autentificarea
    parts.css           bucăți folosite pe mai multe pagini, căutarea
    dash.css            tabloul Azi: grila, cadrul unui widget, modul de aranjare
    w-day.css, w-study.css, w-life.css   conținutul widgeturilor
    timetable.css, faculty.css, work.css, budget.css, nutrition.css, gym.css, journal.css, settings.css
    print.css           săptămâna tipărită pe A4 (media="print")
  js/
    core/look.js             aspectul ales (S.ui.look): valori, validare; fără interfață
    core/theme.js            pune tema și aspectul pe <html>; ambele rulează în <head>, înaintea foilor de stil

    — datele și regulile (fără interfață; le încarcă și testele unitare) —
    timetable/data.js        disciplinele și orarul fix, perioadele anului, zile libere, credite
    core/util.js             text, numere, date
    core/state.js            starea aplicației (S), migrate(), salvarea în localStorage
    sync/sync.js             push() către Supabase, merge-ul în 3 căi m3(), save()
    timetable/model.js       paritate, laboratoare, activități, excepții: items(w)
    timetable/view-state.js  săptămâna și ziua afișate
    core/backup.js           clean() (validarea datelor), export/import, copiile automate
    faculty/model.js         prezență, note, clădiri, semestrul II (S.fac)
    faculty/import.js        citirea orarului lipit din tabelul facultății
    faculty/exams.js         lista examenelor, planul de studiu din orele libere
    tasks/model.js           teme și lucruri de făcut (S.todo; termenele vechi, S.dl)
    work/model.js            ture, șabloane, ore plătite, ture lipite ca text (S.work)
    timetable/solve.js       suprapunerile și ora celeilalte semigrupe
    timetable/custom.js      ore adăugate, schimbate sau scoase din orar (S.cfg.tt)
    timetable/ics-export.js  exportul în calendar (.ics), cu alarme
    timetable/balance.js     echilibrul săptămânii, blocurile de studiu
    budget/model.js          Bani: starea (S.money), cleanMoney(), calculele pe lună
    nutrition/*.js           data, model, targets: Mâncare (S.food), țintele calculate
    gym/data.js, model.js    Sală: exerciții, programe, istoric (S.gym)
    today/model.js           azSummary(): calculele zilei, folosite de widgeturi
    journal/model.js         Jurnal: datele zilei, obiceiuri, obiective, notițe (S.zi)
    dash/model.js            widgeturile care există (WG), panourile tale, paginile din navigare (S.ui)
    core/quick.js            text obișnuit → tură, examen, activitate, temă, cheltuială
    inbox/model.js           ce vine din telefon și așteaptă confirmarea (vezi INBOX.md)
    core/cfg.js              setările sincronizate (S.cfg)
    search/find.js           căutarea în toate datele

    — interfața —
    core/ui.js               redesenarea, acțiunile delegate, act(), panoul, mesajul cu „Anulează”
    core/viz.js              cifre, cadrane, grafice, explicația de la cursor (data-tip)
    core/nav.js              paginile (PAGES), navigarea, tastele, ceasul
    <zonă>/render.js         pagina fiecărei zone; celelalte fișiere ale zonei sunt panourile ei
    timetable/drag.js        trasul blocurilor cu mouse-ul
    dash/board.js            pagina Azi: panourile, grila, cadrul fiecărui widget
    dash/edit.js             modul de aranjare: mutat, redimensionat, scos
    dash/gallery.js          adăugarea widgeturilor, opțiunile lor, tablourile gata făcute
    dash/w-*.js              ce desenează fiecare widget: WGD.<fel>
    sync/auth.js             autentificare, „fără cont”, pull(), deconectare
    main.js                  pornirea aplicației (ultimul fișier)
supabase/schema.sql     tabelele și regulile RLS
supabase/functions/     funcții Supabase (Deno); estimate-macros = estimarea caloriilor cu AI (docs/AI-MANCARE.md)
scripts/serve.js        server static pentru dezvoltare locală (npm start)
tests/unit/             teste node:test pe fișierele fără interfață
tests/e2e/              teste Playwright pe toate paginile, la mărime de laptop și de telefon
```

## Regula cea mai importantă: ordinea scripturilor

Fișierele din `src/js` sunt **scripturi clasice** (nu module ES). Toate împart același scope global: o variabilă
sau funcție declarată la nivelul de sus într-un fișier e vizibilă în toate celelalte.

- **Ordinea din `index.html` contează.** Codul care rulează imediat la încărcare poate folosi doar ce a fost
  declarat în fișierele de dinainte. Codul din funcții poate folosi orice, pentru că rulează după ce s-a încărcat tot.
- **Numele trebuie să fie unice** în tot proiectul (două `const x` în fișiere diferite = eroare la încărcare).
  `globals.test.js` verifică asta. Fiecare zonă are un prefix: `tt` și `bl` orar, `ac` formularul, `fa`/`fc`/`pr`/`ex`/`gr`
  facultate, `tk`/`td` teme, `wo` muncă, `mo` bani, `nut`/`nu` mâncare, `gy` sală, `jr`/`zi` jurnal, `se` setări, `sr` căutare.
- ESLint știe de toate numele declarate în `src/js` (vezi `eslint.config.js`), deci `no-undef` prinde greșelile de scriere.

## Interfața

O pagină e o funcție care întoarce HTML din stare. Nu există stare ascunsă în DOM.

- **`paint(element, html)`** schimbă în pagină doar ce diferă, deci focusul, textul scris și secțiunile deschise rămân.
  Elementele dintr-o listă au `data-k`, ca să fie recunoscute după mutare. Un câmp cu `data-ch` arată mereu starea.
- **Acțiunile** sunt delegate: `data-do="nume"` cheamă `DO.nume(element)` la click, `data-ch` → `DOC` la schimbare,
  `data-in` → `DOI` la scris, `<form data-form>` → `DOF` la trimitere. Fiecare fișier își adaugă funcțiile acolo.
- **`act(mesaj, fn)`** e singurul drum prin care interfața schimbă datele: rulează `fn`, salvează, redesenează și arată
  mesajul cu „Anulează”. Anularea scoate doar schimbarea aceea; ce a venit între timp de pe alt dispozitiv rămâne.
- **`sheet(draw)`** deschide panoul (`<dialog>`); `draw()` e chemată din nou la fiecare redesenare, iar `null` îl închide.
- **`ask(titlu, text, …)`** e întrebarea cu două răspunsuri, doar pentru ce nu se poate anula.
- **Pagină nouă:** o linie în `PAGES` (core/nav.js), cheia ei în `UI_NAV` (dash/model.js), un `<div class="pg">` în
  `index.html`, fișierul ei.
- **Widget nou:** o intrare în `WG` (dash/model.js) și funcția lui `WGD.<fel>` într-un `dash/w-*.js` (vezi [DESIGN.md](DESIGN.md)).

### Text: escapat sau brut

Numele din orar, notițele la ore și textele din Jurnal sunt salvate **escapate** (`san()`), deci se pun direct în HTML.
Temele, cheltuielile, șabloanele de ture, alimentele și tot ce e în `S.ui` (numele panourilor, titlurile și textele din
widgeturi) sunt salvate **brut** și trec prin `esc()` sau `san()` la afișare.
`safety.spec.js` pune HTML în toate câmpurile și verifică fiecare pagină și panou.

### Aspectul

Regulile sunt în [DESIGN.md](DESIGN.md). Pe scurt: accentul (`--pen`) = acțiuni și „acum”; categoriile (`.hl-work`, `.hl-own`,
`.hl-gym`, `.hl-study`, `.hl-task`) = viața ta; facultatea e neutră; roșu = examene, suprapuneri, absențe. Culorile sunt
variabile în `base.css`, iar nuanțele le alege utilizatorul, deci nu se scriu niciodată direct.

## Datele

- Toată starea e în obiectul `S`. Cheile sincronizate sunt în `SK` (`core/state.js`).
- Local: `localStorage["orar-v2"]`. Pe server: un rând pe utilizator în `orar_data` (coloana `state`, JSON).
- Versiunea formatului e `DATA_V` (`core/state.js`, acum 6) și stă în date ca `S.v`. Orice schimbare a formei datelor trece
  prin `migrate()` și primește un test în `tests/unit/migration.test.js`. O cheie nouă are nevoie de regula ei `clean…()`,
  altfel dispare la sincronizare.
- **`DATA_V` crește la orice cheie sau câmp nou salvat**, chiar dacă datele vechi rămân bune. Altfel versiunile vechi ale
  aplicației nu au cum să știe că există ceva ce ele ar șterge (vezi „Sincronizarea”).
- `S.money`, `S.food`, `S.gym`, `S.zi`, `S.fac`, `S.work`, `S.todo` și `S.ui` se creează la prima folosire. Elementele din
  liste au `id`, ca `m3()` să le combine unul câte unul.
- `S.ui` = tabloul Azi (`bd` panouri, `wg` widgeturi), paginile din navigare (`nav`) și aspectul (`look`). Cât timp n-ai
  schimbat nimic, cheile lipsesc și se folosesc valorile de la început, cu aceleași id-uri pe orice dispozitiv.
- **O oră din orar** se identifică prin `„data|cheie”` (ex. `2026-12-07|F:FBD:Curs:0:10`): `F:` orar fix, `L:` laborator,
  `U:` oră adăugată sau din semestrul II, `P:` activitate repetată, `O:` activitate cu o singură dată, `G:` sală.
  Aceeași cheie e folosită la mutări și anulări (`S.dx`), examene (`S.exam`), absențe (`S.fac.abs`) și notițe (`S.fac.note`).
- Doar pe dispozitiv: tema, bara laterală strânsă, panoul deschis, vederea din Orar, alarmele alese, „fără cont” și copiile
  automate (`orar-auto:<zi>`, ultimele 7). `orar-look` e doar o copie a aspectului, ca pagina să nu clipească la pornire.

## Sincronizarea

- `save()` scrie local și programează `push()` (după 700 ms).
- `push()` face update condiționat (`ts` de pe server trebuie să fie cel știut, `RT`). Dacă altcineva a scris
  între timp, face `pull()`.
- `pull()` compară trei variante: ultima stare sincronizată (în `localStorage["orar-base:<user>"]`), cea locală
  și cea de pe server, și le combină cu `m3()`. La conflict câștigă varianta locală.
- `pull()` rulează la login, la fiecare 20 de secunde și când pagina redevine vizibilă.
- **Date dintr-o versiune mai nouă.** Aplicația se deschide din copia de pe dispozitiv, deci după o lansare versiunea veche mai
  rulează o dată. Dacă în cont găsește `v` mai mare decât `DATA_V`, `holdSync()` oprește sincronizarea: nu ia și nu trimite
  nimic, modificările rămân pe dispozitiv, iar când versiunea nouă s-a instalat apare butonul „Reîncarcă”. După reîncărcare
  se combină cu contul. De aceea, după o lansare care crește `DATA_V`, o problemă se repară cu încă o versiune, nu prin
  întoarcerea la cea veche.
- **Varianta veche a aplicației** nu cunoaște `S.fac`, `S.work`, `S.todo` și `S.ui` și șterge mutările din semestrul II. Dacă ea a
  scris ultima, `fromOld()` (sync/auth.js) pune la loc ce lipsește din ultima stare sincronizată și trimite înapoi în cont.

## Offline

`sw.js` salvează fișierele din `PRECACHE` la instalare și apoi deschide aplicația din copia aceasta, fără să aștepte
rețeaua. O versiune nouă se descarcă întreagă în fundal și se vede la următoarea deschidere. Pe `localhost` rețeaua are
întâietate, ca să vezi imediat modificările; pe `127.0.0.1` se poartă ca pe site.
Fiecare fișier local încărcat din `index.html` trebuie să fie în `PRECACHE`; testul `precache.test.js` verifică
asta, pentru că un fișier lipsă (sau unul care nu există) strică instalarea service worker-ului. `VERSION` e
amprenta acestor fișiere: după orice modificare la ele rulează `npm run stamp`, altfel testul pică (și modificarea n-ar
ajunge pe dispozitivele care au deja aplicația).
