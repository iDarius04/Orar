# Spec: Week balance & stress check ("Echilibru")

## 0. Data source

- Use `items(w)` (model.js); count only real commitments: `!x.g && !x.xc` (no ghost labs, no cancelled originals; moved copies `mv` count). `s`/`e` are decimal hours, `d` is 0–6 (Luni–Duminică).
- Count courses even when hidden (`S.showC` is display-only). Gym = `Personal` item (later `kind: "gym"`): counts for load.
- Deadlines: `S.dl` = `{id, name, d: "YYYY-MM-DD"}`; exams: `x.exam` / `x.xm`.
- Sunday→Monday checks use `items(w+1)` day 0 (skip when `w == NW-1`).
- Pure function `balance(w) -> {obs, days}`, no DOM; called from `render()`.

## 1. Rules (defaults, all adjustable)

Day load = length of the union of intervals (overlaps counted once).

| id                   | Condition                                                                         | Severity | Message (RO)                                                         | Suggestion (RO)                                                               |
| -------------------- | --------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `zi-plina`           | Day load > **10 h**                                                               | atenție  | „{Zi}: aproximativ {n} ore programate."                              | „Dacă se poate, mută ceva mai ușor pe altă zi și păstrează pauzele scurte."   |
| `fara-pauza`         | Continuous stretch > **4 h** with no gap ≥ **30 min** (smaller gaps merge blocks) | atenție  | „{Zi}, {hh:mm}–{hh:mm}: {n} ore fără o pauză mai lungă."             | „Ia apă și o gustare; și 10 minute de mers între activități ajută."           |
| `odihna-scurta`      | Day ends ≥ **22:00** and `24 − e + s_next` < **10 h**                             | atenție  | „Între {Zi} seara ({hh:mm}) și {Zi+1} ({hh:mm}) rămân doar {n} ore." | „Pregătește lucrurile de dimineață din timp și culcă-te cât mai repede după." |
| `fara-zi-libera`     | **≥ 6** consecutive days with commitments (may cross into next week)              | info     | „Ai activități {n} zile la rând."                                    | „Încearcă să păstrezi măcar o jumătate de zi fără obligații."                 |
| `termene-aglomerate` | **≥ 3** deadlines/exams in any **3-day** window starting this week                | atenție  | „{n} termene între {dd.mm} și {dd.mm}."                              | „Începe cu cel mai apropiat; vezi blocurile de studiu propuse."               |
| `fara-seara-libera`  | No day with nothing scheduled after **18:00**                                     | info     | „Săptămâna aceasta nu ai nicio seară liberă."                        | „Poți păstra o seară pentru odihnă, chiar și scurtă."                         |

### Positive observations (info)

| id             | Condition                            | Message (RO)                                     |
| -------------- | ------------------------------------ | ------------------------------------------------ |
| `seara-libera` | First day with nothing after 18:00   | „Ai o seară liberă {joi} — bună pentru odihnă."  |
| `zi-libera`    | A day with zero commitments          | „{Zi} e complet liberă."                         |
| `somn-ok`      | Late shift(s) but no `odihna-scurta` | „După turele de seară ai destul timp de odihnă." |

### Selection

Max **3** observations: atenție first (by day), then max 1 positive. If none: „Săptămână echilibrată. Nimic de semnalat."

## 2. Where it appears

- **Card „Echilibru"** (week view, next to conflicts `#cf` / stats `#st`): 0–3 lines (message + smaller suggestion), „✕" per line, small „Ajutor" link in the footer. **No score, no ratings, no streaks.**
- **Grid markers**: small soft-amber dot in the day header (`.hd`) and mobile tab (`#dt`) for days with atenție; `title` = message. Not red (red = clashes `.x`).
- **„Azi" dashboard**: max 1 line for today/tonight→tomorrow, plus today's study-block suggestion if any.

## 3. Tone & control

- Describe the schedule, never the person. Avoid „stres", „epuizare", „prea mult", „trebuie", „greșit". No diagnosis, no guilt, no comparisons. Suggestions stay optional („poți", „dacă se poate").
- **Dismiss**: „Ascunde pentru săptămâna aceasta" → `S.bal.dis[wkey(w)].push(id)`; returns next week if still true.
- **Settings**: toggle „Verificare echilibru săptămânal" (`S.bal.on`, default on; off = nothing computed or shown). „Praguri": ore/zi 10, ore fără pauză 4, pauză minimă 30 min, seara târziu 22:00, odihnă minimă 10 h, zile la rând 6, termene/zile 3/3, început seară 18:00, bloc studiu 90 min; button „Resetează la implicit".
- Persist `S.bal = {on, th:{}, dis:{}}` via `save()`.

## 4. Help („Ajutor")

- Small, always-available link in the card footer; opens:
  > „Dacă te simți copleșit, nu trebuie să te descurci singur. Vorbește cu cineva de încredere sau cu cabinetul de consiliere al universității. Linia gratuită de sprijin emoțional ARPS: **0800 801 200**. În caz de urgență: **112**."
- **Never** opened, highlighted or suggested automatically from schedule data or observation count. Same plain style every week.

## 5. Study blocks

- For each deadline/exam in the next **7 days**, scan from today to the day before for free slots **≥ 90 min** between **08:00–21:00**, with a **15 min** buffer around existing items.
- Max **2 slots per deadline**, earliest first, preferring lighter days; never on a `zi-plina` day or the morning after `odihna-scurta`.
- UI: „Pentru {nume} ({dd.mm}): {Zi} {hh:mm}–{hh:mm} liber." + button **„Adaugă bloc de studiu"** → pushes to `S.one` `{name: "Studiu · {nume}", kind: "personal", days:[d], s, e, wk}` (90 min, editable), then `save(); render();`; label becomes „Adăugat ✓". Nothing is added automatically.

## 6. Acceptance checks

- Muncă Luni until 22:00 + lab Marți 08:00 → gap exactly 10 h → no `odihna-scurta`; shift until 22:30 → 9.5 h → triggers.
- Cancelled (`xc`) and ghost (`g`) items never count.
- Dismissed id hidden only for that `wkey`.
- Feature off → no card, no dots, no Azi line.
