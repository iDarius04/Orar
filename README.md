# Orarul meu (cu cont propriu, Supabase)

Site static: îl pui pe un hosting gratuit, te autentifici cu emailul și parola ta, iar orarul (schimburi de laborator, program de muncă, modificări pe săptămâni) se sincronizează între laptop și telefon.

## Pașii (≈15 minute)

1. **Proiect Supabase.** Cont gratuit pe supabase.com → _New project_ (alege o parolă pentru baza de date și o regiune din Europa).
2. **Tabelul.** În proiect: _SQL Editor_ → _New query_ → lipești conținutul din `supabase/schema.sql` → _Run_. Asta creează tabelele `orar_data` (folosit de aplicație) și `orar_state` (vechi, citit doar la migrare) și regulile (RLS) care permit fiecărui utilizator să-și vadă doar datele.
3. **Cheile.** _Project Settings → API_ (sau _API Keys_): copiezi **Project URL** și cheia **anon / publishable**. Le pui în `config.js`. Cheia anon e publică prin design; **nu pune niciodată cheia `service_role`**.
4. **Autentificare.** _Authentication → Providers → Email_: pentru uz personal poți dezactiva _Confirm email_ (altfel primești un email de confirmare la crearea contului).
5. **Hosting.** Pune folderul pe un hosting static gratuit: Netlify (Drop: tragi folderul în pagină), Cloudflare Pages, Vercel sau GitHub Pages. Rezultă un link `https://…`.
6. **URL-ul site-ului.** În Supabase: _Authentication → URL Configuration_ → _Site URL_ = linkul de la pasul 5.
7. **Contul.** Deschizi linkul, apeși _Creează cont_ (email + parolă), apoi te autentifici.
8. **Blochezi înregistrările noi** (recomandat): _Authentication → Sign In / Providers_ → dezactivezi _Allow new users to sign up_. Contul tău rămâne.

## Pe telefon

Deschizi același link în browser și te autentifici cu același email și aceeași parolă. Apoi _Adaugă pe ecranul principal_ (Chrome: meniu ⋮ → _Install app_; iPhone/Safari: _Share → Add to Home Screen_). Se comportă ca o aplicație.

## Cum funcționează

- Datele sunt într-un singur rând pe utilizator (`orar_data`, JSON). Ultima modificare câștigă; aplicația verifică la fiecare 20 de secunde și când revii în pagină.
- Funcționează și offline (se deschide din cache), iar modificările se trimit când ai din nou internet.
- _Exportă datele (.json)_ / _Importă din fișier_ pentru copii de siguranță.

## De știut

- Proiectele Supabase gratuite se pun în pauză după ~1 săptămână fără activitate; le reactivezi dintr-un click în panou. Exportul JSON e plasa ta de siguranță.
- Dacă nu completezi `config.js`, aplicația merge doar local (butonul _Continuă fără cont_).

## Dezvoltare

Aplicația nu are pas de build: `index.html` încarcă direct CSS-ul și JavaScript-ul din `src/`.

```sh
npm install
npm start        # http://localhost:8080
npm run check    # lint, formatare, teste unitare
npm run test:e2e # teste în browser (Playwright)
```

- Structura codului și regulile importante: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Cum lucrăm (branch-uri, PR-uri, CI): [CONTRIBUTING.md](CONTRIBUTING.md)

La publicare pe hosting sunt suficiente fișierele aplicației (`index.html`, `config.js`, `sw.js`,
`manifest.webmanifest`, `icon.svg`, `src/`); restul (teste, unelte) nu e folosit de browser.
