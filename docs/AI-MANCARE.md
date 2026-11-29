# Calculul caloriilor cu AI (tabul Mâncare)

Când adaugi o masă cu „✎ Nu știi caloriile? Scrie ce ai mâncat” și lași valorile goale, aplicația cere unei
funcții Supabase (`estimate-macros`) să estimeze caloriile, proteinele, carbohidrații și grăsimile. Funcția
întreabă Claude (Anthropic) și întoarce valorile, care apar în jurnal cu „≈” în față.

Cheia pentru AI **nu** stă în aplicație (oricine ar putea-o vedea în browser). Stă ca secret în Supabase, iar
funcția răspunde doar utilizatorilor conectați cu cont.

## Configurare (o singură dată, aproximativ 10 minute)

1. **Cheia Anthropic.** Intră pe [console.anthropic.com](https://console.anthropic.com), creează un cont, adaugă
   credit la Billing (câțiva dolari ajung mult timp: o masă costă sub un cent), apoi la **API Keys** →
   **Create Key**. Copiază cheia (începe cu `sk-ant-`).
2. **Secretul în Supabase.** În proiectul tău Supabase: **Edge Functions** → **Secrets** → adaugă
   `ANTHROPIC_API_KEY` cu valoarea cheii → **Save**.
3. **Funcția.** Tot la **Edge Functions** → **Deploy a new function** → **Via Editor**. Numele trebuie să fie
   exact `estimate-macros`. Șterge codul de exemplu, lipește tot conținutul fișierului
   `supabase/functions/estimate-macros/index.ts` din acest repo și apasă **Deploy function**.
   Lasă activată opțiunea „Verify JWT” (e implicită).
4. Gata. În aplicație, scrie o masă în cuvinte; după câteva secunde apare cu valorile calculate.

## Instrucțiunile AI-ului (skill-ul tău)

La începutul fișierului `index.ts` e blocul „Instrucțiunile pentru AI”. Acolo poți lipi regulile tale (porțiile
tale obișnuite, ce înseamnă „o farfurie” pentru tine, alimentele pe care le mănânci des). După ce îl schimbi,
lipește din nou codul în editorul funcției din Supabase și apasă **Deploy**.

## Dacă nu merge

- În jurnal masa rămâne „de calculat”: apasă pe ea; mesajul de eroare apare acolo. Poți apăsa
  „Calculează din nou cu AI” sau poți scrie valorile de mână.
- „Cheia ANTHROPIC_API_KEY nu e validă”: verifică secretul de la pasul 2.
- Fără cont („Continuă fără cont”) calculul cu AI nu e disponibil.
