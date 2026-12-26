# Inbox: ce trimiți din telefon

Tot ce vine din afara aplicației ajunge la **De verificat** (pictograma cu tavă, sus). Apeși pe un rând, vezi ce s-a
înțeles și confirmi. Nimic nu intră în orar, în ture sau în bani până atunci.

| De unde              | Cum                                                      | Unde așteaptă                      |
| -------------------- | -------------------------------------------------------- | ---------------------------------- |
| Meniul Distribuie    | Android, cu aplicația instalată: un text sau o poză      | pe dispozitiv, în cache-ul `share` |
| O poză din aplicație | Adaugă → „Citește o poză”                                | pe dispozitiv, până e rezolvată    |
| Trimitere automată   | Tasker, MacroDroid etc., cu o cheie din Setări → Telefon | în cont, în tabelul `inbox`        |

## Pozele

Poza e micșorată pe telefon și trimisă funcției Supabase `inbox`, care o citește cu Claude (`claude-opus-5-6`). Funcția nu
o păstrează. Folosește cheia `ANTHROPIC_API_KEY` și limita de 60 de cereri pe zi, la fel ca estimarea meselor
([AI-MANCARE.md](AI-MANCARE.md)). Fiecare poză se plătește din creditul Anthropic.

La o poză cu ture vezi și dacă totalul orelor plătite se potrivește cu cel din HRiFlow, ce ture sunt deja în program și ce
ture din program lipsesc din listă (probabil mutate). Pe acestea le scoți doar dacă le bifezi.

## Trimiterea automată

Creezi o cheie în Setări → Telefon. Se vede o singură dată; în cont rămâne doar amprenta ei (SHA-256). Cheia poate doar să
adauge texte. Dacă pierzi telefonul, o ștergi din aceeași listă.

```
POST https://<proiect>.supabase.co/functions/v1/inbox
Authorization: Bearer orar_…

35 lei Lidl
```

Merge și JSON: `{ "txt": "35 lei Lidl", "src": "banca" }`. Limite: 2000 de caractere pe text, 200 de texte neverificate și
300 pe zi. Trimite doar ce e necesar, de exemplu suma și magazinul, nu toată notificarea băncii.

## Cum e făcut

- `manifest.webmanifest` (`share_target`) și `share()` din `sw.js` primesc formularul de la Android, și fără internet.
- `src/js/inbox/model.js` are regulile, `render.js` lista, citirea pozelor și cheile. Textele se deschid în panoul „Adaugă”
  sau în „Lipește turele”.
- `inClaim()` ia elementul chiar înainte de salvare (`done_at` se pune o singură dată), deci două dispozitive nu îl pot
  adăuga de două ori.
- Nu se salvează nimic nou în `S`, deci `DATA_V` a rămas neschimbat.

## Activare

1. Rulează `supabase/schema.sql`.
2. Publică funcția `inbox` cu codul din `supabase/functions/inbox/index.ts` și cu **„Verify JWT” oprit**: telefonul nu are
   sesiune, iar funcția verifică singură cheia sau sesiunea.
3. După publicarea site-ului, deschide o dată aplicația pe telefon. Dacă Orar nu apare la Distribuie, reinstaleaz-o din browser.
