# Arhitectura

Orar este o aplicație web statică (PWA), fără framework și fără pas de build. Browserul încarcă direct
fișierele din repo; hostingul (Netlify, Cloudflare Pages, GitHub Pages etc.) le servește așa cum sunt.

## Structura

```
index.html              markup-ul paginii + ordinea în care se încarcă CSS și JS
config.js               URL-ul Supabase și cheia publică (anon/publishable)
sw.js                   service worker: cache pentru offline (lista PRECACHE)
manifest.webmanifest    manifestul PWA
icon.svg
src/
  styles/               CSS, împărțit pe zone (încărcat în ordinea din index.html)
    base.css            temă (variabile, mod întunecat), stiluri de bază, grila pe desktop
    mobile.css          designul pentru mobil (≤720px)
    sheet.css           panoul de acțiuni și excepțiile (anulat/mutat)
    month-calendar.css  calendarul lunar
    fullscreen.css      modul ecran complet
    colors.css          paleta de culori pe discipline
    budget.css          taburile Orar/Bani și tot ce ține de buget
    nutrition.css       tabul Mâncare (jurnalul de mese) și panoul lui de jos
    dashboard.css       grila de carduri din Azi și taburile deschise din ele
    material.css        texturi de hârtie, umbre și animații (se încarcă ultimul)
  js/
    timetable/data.js        discipline, orarul fix, laboratoare, perioadele semestrului, zile libere
    core/state.js            starea aplicației (S), migrate(), salvarea în localStorage
    sync/sync.js             push() către Supabase, merge-ul în 3 căi m3(), save()
    timetable/model.js       logica orarului: paritate, laboratoare, activități, excepții
    timetable/view-state.js  săptămâna/ziua afișată, paleta, calendarul lunar
    timetable/render.js      render(): desenează orarul săptămânal
    timetable/editor.js      formularul de activitate personală
    timetable/grid-events.js drag & drop și click pe grilă
    timetable/sheet.js       panoul de acțiuni pentru un bloc
    timetable/controls.js    navigare și comutatoare
    core/backup.js           clean() (validarea datelor), export/import JSON, setări
    sync/auth.js             autentificare, pull() (+ migrarea din orar_state), deconectare
    budget/model.js          Bani: categorii, starea bugetului, cleanMoney()
    budget/render.js         Bani: mrender()
    budget/events.js         Bani: acțiunile utilizatorului, comutarea taburilor
    budget/widgets.js        Bani: portofele, donut, plicuri, prognoză, scadențe, plan
    timetable/deadlines.js   termene limită și adăugarea rapidă
    timetable/ics-export.js  exportul în calendar (.ics)
    nutrition/data.js        Mâncare: mesele, obiectivele implicite, lista de pornire cu alimente
    nutrition/model.js       Mâncare: starea (S.food), cleanFood(), totalurile pe zi, copierea unei zile
    nutrition/render.js      Mâncare: nutRender() și panoul de jos (nutSheet)
    nutrition/events.js      Mâncare: acțiunile utilizatorului
    nutrition/ai.js          Mâncare: calculul cu AI al meselor scrise în cuvinte (cheamă funcția Supabase)
    today/render.js          Azi: azSummary() (calculul zilei) și grila de carduri
    today/zi.js              Azi: datele zilei (S.zi: top 3, obiceiuri, somn, citit, stare, jurnal, obiective, notițe)
                             și taburile deschise din carduri
    core/tabs.js             comutarea între taburi (Orar, Bani, Mâncare)
    core/motion.js           pornește animațiile doar la navigare (înfășoară render, setTab, gyRender)
    main.js                  pornirea aplicației (ultimul fișier)
supabase/schema.sql     tabelele și regulile RLS
supabase/functions/     funcții Supabase (Deno); estimate-macros = estimarea caloriilor cu AI (docs/AI-MANCARE.md)
scripts/serve.js        server static pentru dezvoltare locală (npm start)
tests/unit/             teste node:test (merge, buget, migrare, precache)
tests/e2e/              teste Playwright (pornire, navigare, Bani, salvare)
```

## Regula cea mai importantă: ordinea scripturilor

Fișierele din `src/js` sunt **scripturi clasice** (nu module ES). Toate împart același scope global, exact ca
atunci când codul era într-un singur `<script>`: o variabilă sau funcție declarată la nivelul de sus într-un
fișier e vizibilă în toate celelalte.

Consecințe:

- **Ordinea din `index.html` contează.** Codul care rulează imediat la încărcare (nu în interiorul unei funcții
  sau al unui handler) poate folosi doar ce a fost declarat în fișierele de dinainte. Codul din funcții și
  handlere poate folosi orice, pentru că rulează după ce s-a încărcat tot.
- **Numele trebuie să fie unice** în tot proiectul (două `const x` în fișiere diferite = eroare la încărcare).
- `main.js` e ultimul: leagă `render()` de Bani și termene, înregistrează service worker-ul și pornește sesiunea.
- ESLint știe de toate numele declarate în `src/js` (vezi `eslint.config.js`), deci `no-undef` prinde în
  continuare greșelile de scriere.

De ce nu module ES? Codul folosește mult stare globală care se reasignează din mai multe locuri (`S`, `wk`,
`render` etc.). Trecerea la `import`/`export` ar însemna rescrierea acestor legături, deci o schimbare de
comportament posibilă. Împărțirea în scripturi clasice păstrează exact același program (verificat: arborele de
sintaxă al codului concatenat e identic cu cel din vechiul `index.html`). Migrarea la module se poate face
treptat, fișier cu fișier, ca pas separat.

## Datele

- Toată starea e în obiectul `S`. Cheile sincronizate sunt în `SK` (`core/state.js`).
- Local: `localStorage["orar-v2"]`. Pe server: un rând pe utilizator în `orar_data` (coloana `state`, JSON).
- Versiunea formatului e `S.v` (acum 6). Orice schimbare a formei datelor trece prin `migrate()` și primește
  un test în `tests/unit/migration.test.js`.
- Bani e în `S.money`, Mâncare în `S.food`. Ambele se creează la prima folosire (`MD()`, `ND()`), deci nu au
  nevoie de migrare. Elementele din liste au `id`, ca `m3()` să le combine unul câte unul.
- Datele vechi din `orar_state` sunt citite o singură dată, în `pull()`, dacă utilizatorul nu are încă rând în
  `orar_data`.

## Sincronizarea

- `save()` scrie local și programează `push()` (după 700 ms).
- `push()` face update condiționat (`ts` de pe server trebuie să fie cel știut, `RT`). Dacă altcineva a scris
  între timp, face `pull()`.
- `pull()` compară trei variante: ultima stare sincronizată (în `localStorage["orar-base:<user>"]`), cea locală
  și cea de pe server, și le combină cu `m3()`. La conflict câștigă varianta locală.
- `pull()` rulează la login, la fiecare 20 de secunde și când pagina redevine vizibilă.

## Offline

`sw.js` precache-uiește fișierele din `PRECACHE` la instalare și apoi servește „network first, cache ca rezervă”.
Fiecare fișier local încărcat din `index.html` trebuie să fie în `PRECACHE`; testul `precache.test.js` verifică
asta, pentru că un fișier lipsă (sau unul care nu există) strică instalarea service worker-ului.
