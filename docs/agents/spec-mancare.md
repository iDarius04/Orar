# Spec: Mâncare tab upgrade

All numbers are estimates. UI labels in Romanian.

## 1. Defaults review

**`NUT_GOAL` (2500 kcal / P150 / C280 / F80 / 8 pahare):** sensible for a ~75 kg active male lifter. Macros add up (4·150 + 4·280 + 9·80 = 2440 kcal, within 3%). Protein = 2 g/kg at 75 kg, fat = 29% kcal. Keep as "valori de pornire" and show a one-line hint "Poți calcula ținte personalizate (opțional)".

**Starter foods:** 24 of 30 match USDA-typical values (rice, potatoes, breads, pasta, minced beef 85/15 raw, tuna, salmon raw, beans, lentils, telemea, brânză de vaci, cașcaval, yogurt, milk, whey, tomatoes, cucumber, oil, butter, peanut butter, almonds, 70% chocolate). Corrections:

| Food                        | Current         | Proposed                                                                 | Why                                                                        |
| --------------------------- | --------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Piept de pui                | 165/31/0/3.6    | Rename "Piept de pui (gătit)" + add "Piept de pui (crud)" 120/22.5/0/2.6 | 165 is roasted. Most people weigh it raw, so they over-count by about 35%. |
| Fulgi de ovăz               | 389/16.9/66/6.9 | 379/13.2/67.7/6.5                                                        | Old USDA entry. Protein is too high.                                       |
| Ou                          | 78/6.3/0.6/5.3  | "Ou (L, ~50 g)" 72/6.3/0.4/4.8                                           | 78 is the hard-boiled entry. The raw value is the better default.          |
| Banană                      | 107/…           | "Banană medie (~120 g)" 105/1.3/27/0.4                                   | Say the size.                                                              |
| Măr                         | 94/0.5/25/0.3   | "Măr mediu (~150 g)" 78/0.4/21/0.3                                       | 94 is a 180 g US apple. Local apples are smaller.                          |
| Mămăligă                    | 72/1.7/15.5/0.3 | Keep, add "(moale)". Optionally add "Mămăligă tare" 95/2.2/20.5/0.5      | Firm mămăligă is denser.                                                   |
| Carne tocată de vită, Somon | —               | Add "(crud/crudă)" to the names                                          | Values are for raw.                                                        |

Carbs follow the USDA convention and include fiber. EU labels exclude it, so add a hint in "Aliment nou": "Pe etichetele din UE, carbohidrații nu includ fibrele."

**Migration:** `ND()` seeds `items` only once, and log entries reference items by id. Changing an existing item therefore rewrites historical totals. Rules:

- Put the new values in `NUT_FOODS` only (applies to new users).
- Add new foods with new fixed ids (31+).
- For existing users, add an optional button "Actualizează valorile de pornire". It touches only items whose values still equal the old defaults and never changes `per`.

## 2. Personalized targets (optional)

In "Obiective zilnice", add a choice: **"Folosesc valori manuale"** (default, the current inputs) or **"Calculează pentru mine"**.

Stored in `S.cfg.body = {mode:"manual"|"auto", goal:"cut"|"keep"|"gain", w, h, a, sex:"m"|"f"|"x", act, pkg, gymCarbs, hk, ckw}` (not in `S.food`: a missing nested field counts as a deletion during sync, see plan-data.md). Created via `CD()` and validated by `nutCleanBody(d)`: w 35–250 kg, h 130–220 cm, a 18–90, act ∈ {1.2, 1.375, 1.55, 1.725}, pkg 1.6–2.2; invalid fields and unknown keys are dropped (`"bulk"` is accepted as `"gain"`). `hk` = "Ascunde caloriile", `ckw` = Monday of the week whose check-in card was dismissed. The calculated targets are written to `S.food.goal` only when the user taps "Aplică țintele".

**Inputs:** Obiectiv (Slăbire / Menținere / Masă musculară), Greutate (kg), Înălțime (cm), Vârstă, Sex (Bărbat / Femeie / Prefer să nu spun), Activitate.

**Formulas (Mifflin-St Jeor):**

```
BMR = 10·w + 6.25·h − 5·a + s     s = +5 (m), −161 (f), −78 (x)
TDEE = BMR × act   act: 1.2 Sedentar · 1.375 Ușor activ (1–3 antrenamente/săpt.)
                        1.55 Moderat (3–5) · 1.725 Foarte activ (6–7)
kcal = TDEE × {cut 0.85, keep 1.00, gain 1.10}
kcal = max(kcal, floor, BMR)     floor = 1500 (m), 1200 (f), 1350 (x)
kcal = round to nearest 50
P = round5(pkg × w)              pkg default 1.8 (cut: 2.0), slider 1.6–2.2
F = round5(max(0.6 × w, 0.25 × kcal / 9))
C = round5((kcal − 4P − 9F) / 4)
if C < 100: F = round5(0.6 × w), then recompute C
if C < 0:   kcal = ceil to 50 of (4P + 9F), recompute C, show a note that kcal was raised
```

`round5(x) = 5 × Math.round(x / 5)`. If BMI ≥ 30, use `w_ref = 25 × (h/100)²` for P and F. Show the results as editable fields. Editing any field switches the mode to manual.

**Example (75 kg, 180 cm, 21, m, 1.55, gain):** BMR 1775 → TDEE 2751 → 3050 kcal, P 135, F 85, C 435.

**Wording:** say "Estimare de pornire; ajustează după cum te simți în 2–3 săptămâni." Never use BMI labels, "ideal weight" or anything judgemental. Under 18: don't calculate. Show "Pentru vârste sub 18 ani, discută ținte cu un medic."

## 3. Weekly summary ("Săptămâna asta", Mon–Sun, with ← → navigation)

- **Zile notate:** days with ≥1 valued entry. Pending "de calculat" entries are excluded.
- **Media kcal / proteine:** average over logged days only, shown next to the target ("Medie: 2.310 / 2.500 kcal").
- **Proteine constante:** count of days with P ≥ 0.9 × target, shown as 7 small dots (filled, empty, or grey for not logged).
- If fewer than 3 days are logged, show only "Ai notat X zile; rezumatul apare de la 3 zile." No insights.

**Insights:** at most 3, in priority order, all factual and neutral.

1. P ≥ 0.9 × target on fewer than half the logged days: "Proteina a fost sub țintă în 4 din 5 zile notate. Idee: un iaurt sau ton la o masă."
2. Logged days < 5: "Ai notat 3 zile. Rezumatul e mai precis cu mai multe zile (fără presiune)."
3. Average kcal more than 10% above or below target: "Media caloriilor a fost cu ~12% peste/sub țintă." Same tone in both directions.
4. Water average < 0.75 × target: "Apa: în medie 5 din 8 pahare."
5. Consistent protein: "Proteina a fost la țintă în 6 din 7 zile." Protein only, never calories.

## 4. Suggestions ("Idei pentru restul zilei")

Show only on today's date, when `rem.kcal = goal.kcal − t.kcal ≥ 150` and at least one entry exists.

- **Gap focus:** the macro with the largest `rem[k]/goal[k]`, using protein if tied.
- **Candidates:** non-deleted items, excluding items with >800 kcal/100 g (oil, butter).
- **Portion:** `buc` → 1. `100g` → `clamp(round10(min(rem.kcal × 0.6, 400) / kcal × 100), 30, 200)` g.
- **Score:** protein focus → `4p/kcal`, carbs → `4c/kcal`, fat → `9f/kcal`. ×1.15 for favorites or recent items. Drop items whose portion exceeds `rem.kcal`.
- Show the top 3 as "Ton în apă · 150 g · 174 kcal · P 39 g". Tapping one opens the `qty` sheet with that portion.
- Once over target, hide the card silently.

## 5. Gym link

Add an option `gymCarbs` (off by default): "Mai mulți carbohidrați în zilele de sală". On days where the Sală tab reports a session (planned or logged, through e.g. `gymIsTrainingDay(d)`):

- `C += round5(0.15 × C)` (≈ +40–60 g), and kcal rises by 4 × that amount.
- Show the chip "Zi de sală: +45 g carbohidrați" and suggest +1–2 pahare of water.
- Rest days stay unchanged. No carb cycling.

## 6. Safety

- **Floors:** auto targets never go below the floor or BMR (§2). If a manual kcal target is below 1200, show one calm note (no blocking): "Ținta e destul de joasă. Dacă vrei să slăbești, un ritm lent e mai sigur; un medic sau dietetician te poate ajuta."
- **No goal ramps:** no deficit beyond −15% and no "faster" option.
- **Neutral feedback:**
  - Replace the red `.neg` "Peste obiectiv cu X kcal" with neutral "Ai trecut de țintă cu X kcal" (same colour as normal text).
  - Never praise eating less than the target.
  - No calorie or weight-loss streaks, badges or "zi perfectă".
  - No weight graph in this tab.
  - No words like "cuminte", "trișat" or "vinovat".
- **Gentle check-in:** if, in one week, ≥3 days are logged with ≥3 entries each and are below 60% of target (or below the floor), replace the insights with one soft card: "Pare că ai mâncat puțin în câteva zile. Dacă mâncatul a devenit stresant, merită să vorbești cu cineva: un medic de familie sau un psiholog." No numbers on that card, and it can be dismissed.
- **Optional "Ascunde caloriile":** show only meals and protein, with no kcal ring.
- **Disclaimer** (in Obiective and the weekly summary): "Valorile sunt estimări orientative, nu sfat medical. Dacă ai diabet, boli de rinichi, ești însărcinată, alăptezi sau iei medicamente, discută țintele cu un medic sau un dietetician."
