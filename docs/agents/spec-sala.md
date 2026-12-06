# Spec: tab "Sală" (Gym)

Reuse Mâncare patterns: `.ncard`/`.nrow`, bottom sheet like `#nsh`, ← date → nav, `.nsec` (Recente / Favorite / Toate), constant starter list with fixed ids, ro-RO numbers (`62,5 kg`).

## 1. Core flows

**Home:** card "Azi: Upper 1 · 18:00" + **[Începe antrenamentul] (Start workout)**, **[Antrenament liber] (Free workout)**. Below: recent sessions, **Programe (Templates)**, **Progres (Progress)**.

**Session:** one card per exercise; header shows "Data trecută: 60 kg × 8, 8, 7" (Last time) and chip "Sugestie: 62,5 kg" (Suggestion).

- Rows **pre-filled from last session** (same exercise, same set index), greyed until logged.
- **1 tap:** ✓ logs the row as shown. **≤3 taps:** tap kg/reps → stepper sheet (±2,5 kg, ±1) → **Salvează (Save)**.
- **[Repetă ultimul set] (Repeat last set)**: 1 tap.
- Long-press row: **Încălzire (Warm-up)** / **Șterge (Delete)**. Warm-ups excluded from stats.
- **+ Adaugă exercițiu (Add exercise)** → picker, "Caută exercițiu…" (Search).
- **Rest timer** (setting, default on): starts after each set with template rest; sticky bar "Pauză 1:47", **+30 s**, **Sari (Skip)**; vibrates at 0; never blocks logging.
- **[Termină antrenamentul] (Finish)** → summary: duration, sets, PRs.
- Each set saved immediately, offline; killed app resumes the session.

## 2. Templates (Programe)

Compounds rest 2-3 min, isolation 60-90 s. Work at 1-3 reps in reserve (RIR); no failure on heavy compounds. Templates are editable copies.

**T1 Full Body 3×/săpt (beginner), alternate A/B**

| A               | B           |
| --------------- | ----------- |
| sq 3×5-8        | dl 2×4-6    |
| bp 3×6-10       | ohp 3×6-10  |
| row 3×8-12      | lat 3×8-12  |
| rdl 2×8-12      | lp 2×10-15  |
| lr 2×12-20      | bc 2×10-15  |
| plank 2×30-60 s | tpd 2×10-15 |

**T2 Upper/Lower 4×/săpt**

| Upper 1    | Lower 1      | Upper 2       | Lower 2         |
| ---------- | ------------ | ------------- | --------------- |
| bp 4×5-8   | sq 4×5-8     | ohp 3×6-10    | dl 3×3-6        |
| row 4×6-10 | rdl 3×8-10   | pull 3×6-10   | lp 3×10-15      |
| ibp 3×8-12 | bss 3×8-12   | dbrow 3×8-12  | ht 3×8-12       |
| lat 3×8-12 | lc 3×10-15   | dip 3×8-12    | le 3×10-15      |
| lr 3×12-20 | calf 3×10-15 | fp 3×12-20    | calf 3×10-15    |
| hc 2×10-15 | hlr 3×8-15   | skull 2×10-15 | plank 3×30-60 s |

**T3 Push/Pull/Legs (intermediate, 3× or 6×/săpt)**

| Push         | Pull         | Legs         |
| ------------ | ------------ | ------------ |
| bp 4×5-8     | pull 4×6-10  | sq 4×5-8     |
| dbohp 3×8-12 | row 3×6-10   | rdl 3×8-10   |
| ibp 3×8-12   | crow 3×10-12 | lp 3×10-15   |
| lr 4×12-20   | fp 3×12-20   | lc 3×10-15   |
| tpd 3×10-15  | bc 3×8-12    | calf 4×10-15 |
| cfly 2×12-15 | hc 2×10-15   | hlr 3×8-15   |

**Starter exercises `SALA_EX`** (id, Romanian (English); group = primary muscle):

- **Piept (Chest):** `bp` Împins la orizontală cu haltera (Bench press); `ibp` Împins înclinat cu gantere (Incline DB press); `dip` Flotări la paralele (Dips); `pu` Flotări (Push-up); `cfly` Fluturări la cablu (Cable fly)
- **Spate (Back):** `dl` Îndreptări (Deadlift); `row` Ramat cu haltera (Barbell row); `dbrow` Ramat cu gantera (DB row); `pull` Tracțiuni (Pull-up); `lat` Tras la helcometru (Lat pulldown); `crow` Ramat la cablu (Cable row)
- **Umeri (Shoulders):** `ohp` Împins deasupra capului (Overhead press); `dbohp` Împins cu gantere din șezut (Seated DB press); `lr` Ridicări laterale (Lateral raise); `fp` Tras la față (Face pull); `rf` Fluturări inverse (Reverse fly)
- **Cvadricepși (Quads):** `sq` Genuflexiuni cu haltera (Back squat); `gsq` Genuflexiuni goblet (Goblet squat); `lp` Presa pentru picioare (Leg press); `bss` Fandări bulgărești (Bulgarian split squat); `le` Extensii pentru cvadriceps (Leg extension)
- **Femurali/Fesieri (Hamstrings/Glutes):** `rdl` Îndreptări românești (Romanian deadlift); `lc` Flexii pentru femurali (Leg curl); `ht` Împins din șold (Hip thrust)
- **Gambe (Calves):** `calf` Ridicări pe vârfuri (Calf raise)
- **Biceps:** `bc` Flexii cu haltera (Barbell curl); `hc` Flexii ciocan (Hammer curl)
- **Triceps:** `tpd` Extensii la cablu (Pushdown); `skull` Extensii franceze (Skull crusher)
- **Abdomen (Core):** `plank` Planșă (Plank); `hlr` Ridicări de picioare din atârnat (Hanging leg raise); `abw` Roata abdominală (Ab wheel)

Flags: `bw` bodyweight (kg = added load); `inc` smallest step (2,5 default; 1-2 for dumbbells).

## 3. Progress (Progres)

- **Cel mai bun set (Best set):** working set with highest e1RM.
- **1RM estimat (Est. 1RM), Epley:** `kg × (1 + reps/30)`, only for 1-10 reps (inaccurate above). Always labelled "estimat"; never prompt a real max test.
- **Chart** per exercise: best e1RM per session (8/26/52 weeks).
- **Volum săptămânal (Weekly volume):** working sets per muscle group, Mon-Sun, with a neutral "10-20 seturi" reference band (info, not a target).
- **Record (PR) badges:** new e1RM, heaviest weight, or most reps at a weight; shown in summary and history. Derived, not stored.
- **Suggestion (double progression):**
  1. All working sets hit the top of the range → **+inc**. `bw`: +1 rep until top, then add load.
  2. Otherwise → same weight, +1 rep on the weakest set.
  3. Below the bottom of the range 2 sessions in a row → **−10%**, build back.
  4. Hints only; typed values win.

## 4. Timetable integration

- **Planifică (Plan):** weekday, start, duration (default 75 min), template day. Shown on the Orar week grid as "Sală · Upper 1" in its own color; tap to start.
- **Soft warnings** (amber, never blocking), emitted in the existing **balance check** format so all warnings live in one place:
  - Overlap with class/shift: "Se suprapune cu …" (Overlaps with …)
  - Starts <3 h after a shift ending ≥21:00: "După o tură târzie recuperarea e mai grea" (Recovery is harder after a late shift)
  - <8 h between session end and next day's first class: "Mai puțin de 8 h până la curs" (Under 8 h before class)
- Missed sessions are never shown as failures.

## 5. In-app safety (Siguranță)

Shown on first workout, then in a card:

- "Durere ascuțită sau în articulații? Oprește exercițiul și mergi la medic sau kinetoterapeut." (Sharp/joint pain? Stop and see a doctor or physio.)
- "Tehnica înaintea greutății." (Technique before weight.)
- "Încălzește-te cu 1-3 seturi ușoare." (Warm up with 1-3 light sets.)
- "Folosește opritoare sau un partener la genuflexiuni și împins." (Use safety bars or a spotter.)

**Do NOT build:** diagnosis, rehab or "train through pain" advice; body-weight/BMI/ideal-body or before/after comparisons, or any shaming copy; guilt notifications or punishing streaks; calorie-burn claims; supplement/PED recommendations; max-out or to-failure prompts.

## 6. Data (compact, synced like Mâncare)

```js
SALA_EX = [[id, nume, grup, inc, bw], ...]   // constant in code
GD() = {
  ex:   [{id, n, g, inc, bw, fav, del}],     // custom exercises / overrides only
  tpl:  [{id, n, days:[{n, it:[[exId, sets, lo, hi, restS]]}]}],  // starters: t1, t2, t3
  plan: [{id, dow, t:"18:00", dur:75, tpl, day}],
  ses:  [{id, d:"2026-12-05", t0, t1, tpl, day, s:[[exId, kg, reps, w]]}],  // w=1 warm-up
  set:  {timer:true, inc:2.5}
}
```

e1RM, PRs, volume and suggestions are all derived from `ses`. Fixed starter ids prevent duplicates across devices.
