# Cum contribui

## Pregătire

Ai nevoie de Node.js 20+ (doar pentru unelte și teste; aplicația în sine nu are build).

```sh
npm install
npx playwright install chromium   # o singură dată, pentru testele e2e
npm start                         # http://localhost:8080
```

Fără `config.js` completat sau fără internet, aplicația merge în modul local (_Continuă fără cont_).

## Fluxul de lucru

1. Fă un branch din `main` (ex. `bani/plafoane-lunare`, `orar/fix-export-ics`).
2. Fă schimbarea, cu commit-uri mici și mesaje care spun ce s-a schimbat (ex. „Bani: arată restul pe categorie”).
3. Ai modificat fișiere ale aplicației? Rulează `npm run stamp`, ca dispozitivele să afle că există o versiune nouă.
4. Rulează `npm run check` (și `npm run test:e2e` dacă ai atins interfața).
5. Deschide un pull request; CI rulează lint, formatare, testele unitare și pe cele e2e.
6. Merge în `main` după ce CI e verde. `main` e ce ajunge pe hosting.

## Comenzi

| Comandă            | Ce face                                        |
| ------------------ | ---------------------------------------------- |
| `npm start`        | server local pe portul 8080                    |
| `npm test`         | teste unitare (`tests/unit`)                   |
| `npm run test:e2e` | teste în browser (`tests/e2e`, Playwright)     |
| `npm run lint`     | ESLint                                         |
| `npm run format`   | formatează tot codul cu Prettier               |
| `npm run stamp`    | scrie în `sw.js` amprenta fișierelor (VERSION) |
| `npm run check`    | lint + verificarea formatării + teste unitare  |

## Reguli

- **Fără pas de build.** Codul din `src/` e exact ce rulează în browser.
- **Ordinea scripturilor contează** și numele de nivel înalt sunt globale. Citește
  [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) înainte să muți cod între fișiere.
- **Fișier nou?** Adaugă-l în `index.html` (la locul potrivit în ordine) și în `PRECACHE` din `sw.js`.
- **Schimbi date din interfață?** Prin `act(mesaj, fn)`, ca să se poată anula. Textul scris de utilizator trece prin `esc()`
  (vezi „Text: escapat sau brut” în ARCHITECTURE.md).
- **Câmp nou salvat?** Crește `DATA_V` (`core/state.js`) și dă-i regula lui `clean…()`. Fără creștere, un dispozitiv care
  rulează încă versiunea veche l-ar șterge din cont.
- **Schimbi forma datelor?** Crește `DATA_V`, adaugă pasul în `migrate()` și un test. Datele utilizatorilor
  trebuie să se încarce și după actualizare.
- **Interfața e în română**, la fel și mesajele din cod și documentația.
- **Nu pune niciodată cheia `service_role`** în repo. `config.js` conține doar cheia publică.
- Formatarea e automată (Prettier, `.editorconfig`); nu discutăm stilul în review.
