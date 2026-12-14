# Calculul caloriilor cu AI (tabul Mâncare)

Când adaugi o masă cu „✎ Nu știi caloriile? Scrie ce ai mâncat” și lași valorile goale, aplicația cere unei
funcții Supabase (`estimate-macros`) să estimeze caloriile, proteinele, carbohidrații și grăsimile. Funcția
întreabă Claude (Anthropic) și întoarce valorile, care apar în jurnal cu „≈” în față.

Cheia pentru AI **nu** stă în aplicație (oricine ar putea-o vedea în browser). Stă ca secret în Supabase, iar
funcția răspunde doar utilizatorilor conectați cu cont: verifică singură tokenul fiecărei cereri și are o
**limită de 60 de calcule pe zi pentru fiecare utilizator**, ca nimeni să nu-ți poată consuma creditul.

## Configurare (o singură dată, aproximativ 10 minute)

1. **Cheia Anthropic.** Intră pe [console.anthropic.com](https://console.anthropic.com), creează un cont, adaugă
   credit la Billing (câțiva dolari ajung mult timp: o masă costă sub un cent), apoi la **API Keys** →
   **Create Key**. Copiază cheia (începe cu `sk-ant-`).
2. **Secretul în Supabase.** În proiectul tău Supabase: **Edge Functions** → **Secrets** → adaugă
   `ANTHROPIC_API_KEY` cu valoarea cheii → **Save**.
3. **Tabelul pentru limită.** Rulează din nou `supabase/schema.sql` (SQL Editor → New query → lipești → Run).
   Scriptul poate fi rulat de mai multe ori; adaugă tabelul `ai_usage` și funcția `ai_take` care țin
   socoteala cererilor pe zi. Fără ele, funcția răspunde cu eroare.
4. **Funcția.** Tot la **Edge Functions** → **Deploy a new function** → **Via Editor**. Numele trebuie să fie
   exact `estimate-macros`. Șterge codul de exemplu, lipește tot conținutul fișierului
   `supabase/functions/estimate-macros/index.ts` din acest repo și apasă **Deploy function**.
   Lasă activată opțiunea „Verify JWT” (e implicită). Variabilele `SUPABASE_URL` și `SUPABASE_ANON_KEY`
   sunt puse automat de Supabase; nu trebuie adăugate.
5. **Plafon de cheltuieli (recomandat).** În consola Anthropic, la **Billing → Limits**, pune o limită lunară
   de cheltuieli. Dacă nu folosești conturi noi, poți opri și înregistrarea liberă în Supabase
   (**Authentication → Providers → Email → Allow new users to sign up**).
6. Gata. În aplicație, scrie o masă în cuvinte; după câteva secunde apare cu valorile calculate.

## Instrucțiunile AI-ului (skill-ul tău)

La începutul fișierului `index.ts` e blocul „Instrucțiunile pentru AI”. Acolo poți lipi regulile tale (porțiile
tale obișnuite, ce înseamnă „o farfurie” pentru tine, alimentele pe care le mănânci des). După ce îl schimbi,
lipește din nou codul în editorul funcției din Supabase și apasă **Deploy**.

## Limita zilnică și costul

- Limita e 60 de cereri pe zi pentru fiecare cont. O schimbi în `supabase/schema.sql`, funcția `ai_take`
  (`lim constant integer := 60`), apoi rulezi din nou scriptul.
- Funcția folosește modelul `claude-opus-5-5` (setat în `index.ts`, câmpul `model`), cu `max_tokens: 1024`.
  Pentru o estimare atât de simplă poți încerca un model mai ieftin, de exemplu `claude-haiku-5-5` sau
  `claude-sonnet-5-5`: schimbi doar numele modelului, apoi Deploy. Verifică întâi pe câteva mese că
  estimările rămân bune. Alegerea modelului (și costul) e decizia ta.

## Dacă nu merge

- În jurnal masa rămâne „de calculat”: apasă pe ea; mesajul de eroare apare acolo. Poți apăsa
  „Calculează din nou cu AI” sau poți scrie valorile de mână.
- „Calculul cu AI nu e configurat corect”: verifică secretul de la pasul 2 (detaliul apare în
  **Edge Functions → estimate-macros → Logs**).
- „Limita zilnică nu poate fi verificată”: rulează `supabase/schema.sql` (pasul 3).
- „Ai atins limita zilnică”: s-au folosit cele 60 de calcule de azi; mâine se resetează.
- Fără cont („Continuă fără cont”) calculul cu AI nu e disponibil.
