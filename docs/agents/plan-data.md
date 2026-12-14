# Phase A: data plan (Sală, Azi, Mâncare, week balance)

## Decisions

- Two new **top-level** keys: `S.gym` (lazy `GD()`) and `S.cfg` (lazy `CD()`). Add both to `SK`, and in `clean()`: `if (d.gym && typeof d.gym=="object") o.gym = cleanGym(d.gym)` (same for `cfg`).
- **No migration and no `S.v` bump.** A missing key means "empty", and the lazy creators fill it in. A bump would not protect anything either: old clients' `clean()` always writes `v: 6`.
- Why top-level keys: `m3` returns the local value when the remote is missing a top-level key, so an old client that pushes without `gym`/`cfg` cannot delete them. A missing **nested** field is different: it counts as a deletion. So the food profile goes in `S.cfg.body`, not `S.food`.
- Hard rule: `pull()` runs `clean()` on server data. Any field that `clean*` does not copy gets stripped, and the merge then deletes it. **A new field and its clean rule ship in the same commit.**
- Personal records (PRs), the Azi dashboard, and the food and week summaries are **derived** at render time. They are not stored, so they have no merge conflicts and use no space.

## `S.gym`

```json
{
  "ex": [
    { "id": 1, "name": "Genuflexiuni", "mg": "legs" },
    { "id": 172301, "name": "Hip thrust", "mg": "legs", "del": 1 }
  ],
  "pl": [
    {
      "id": 173301,
      "name": "Push A",
      "ser": 1730000001,
      "note": "",
      "it": [{ "id": 173302, "e": 3, "n": 4, "r": [6, 8], "kg": 60 }]
    }
  ],
  "ses": [
    {
      "id": 173401,
      "d": "2026-12-05",
      "pl": 173301,
      "ser": 1730000001,
      "s": 18.5,
      "e": 19.75,
      "note": "umăr ok",
      "ex": [
        {
          "id": 173402,
          "e": 3,
          "st": [
            [8, 60],
            [8, 60],
            [6, 62.5]
          ]
        }
      ]
    }
  ]
}
```

- `GD()` seeds `ex` from a constant catalog with ids `i+1`, the same way `ND()` does. The seed must be deterministic: two devices that both create it then produce identical arrays, and `m3` sees them as equal. User ids come from `nid()` (about 1e14), so they never collide with seed ids.
- **Timetable link**: `pl.ser` and `ses.ser` hold the id of an existing `S.ser` item. The timetable schema does not change. A link to a deleted series is treated as "unlinked".
- Exercises are only soft-deleted (`del: 1`), because sessions refer to them.
- Sets are `[reps, kg]` tuples. They are compact and have no ids, so a concurrent edit to one exercise row resolves as "local wins".

### `cleanGym(d)` rules

| field | rule                                                                                                                                                                                                                                                                                                                                   |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ex`  | ≤ 300; `name` string, trimmed, ≤ 40, default "Exercițiu"; `mg` ∈ {push,pull,legs,core,cardio,other} else "other"; `del`→1                                                                                                                                                                                                              |
| `pl`  | ≤ 30; `name` ≤ 40; `note` ≤ 120; `ser` positive int or dropped; `it` ≤ 20 rows: `e` int>0, `n` 1–10, `r` two ints 1–100 with lo≤hi, `kg` 0–1000 or dropped                                                                                                                                                                             |
| `ses` | stable-sort by `d`, keep the **last 1500**; `d` matches `isK`, between 2000 and 2100; `pl`/`ser` int or dropped; `s`/`e` 0–24, `e>s`, both or neither; `note` ≤ 200; `ex` ≤ 20 rows, `e` int>0, `st` ≤ 15 tuples (reps int 0–100, kg 0–1000 rounded to 0.25); drop rows with no sets; drop the session if it has no `ex` and no `note` |
| all   | unknown keys dropped; strings stored raw and escaped at render with `san()` (the Mâncare convention); ids are positive ints < 9e15                                                                                                                                                                                                     |

**The id fallback must be deterministic** (for example `1e15 + index`, not `Date.now()+i`), so that `cleanGym(cleanGym(x))` equals `cleanGym(x)`. See issue 1.

### How `m3` merges it

`ex`, `pl`, `ses`, `pl.it` and `ses.ex` are id lists, so they merge item by item:

- A session logged on each of two devices: both are kept.
- A session deleted on one device and untouched on the other: it is deleted.
- Delete on one device and edit on the other: the edit wins.

Every element of these lists **must** have an id. If even one lacks it, `m3` falls back to "whole array, local wins". The merged order is local first, so the UI must sort `ses` by `d` and never rely on array order.

### Size

A session with 5 exercises × 4 sets is about 250 B. At 4 sessions a week that is about 52 KB a year, and the 1500 cap is about 375 KB. Plans and catalog together are under 30 KB.

## `S.cfg`

```json
{
  "wb": { "on": 1, "dayH": 10, "weekH": 45, "late": 21, "gym": 3 },
  "azi": { "hide": ["money"] },
  "body": { "goal": "cut", "kg": 78.5, "act": 3 }
}
```

`cleanCfg` rules:

- `wb.on` is 0 or 1.
- `dayH` 4–16, `weekH` 10–80, `late` 17–24, `gym` 0–7; an invalid value falls back to its default.
- `azi.hide` holds only known card ids, at most 10.
- `body` is optional and dropped entirely unless `goal` ∈ {cut, keep, bulk}. `kg` is 30–300 (one decimal) or dropped; `act` is an int 1–5 or dropped. No age, sex or height: targets use kg × an activity factor ± the goal offset. The suggestion is written into the existing `S.food.goal` only when the user taps "Aplică".
- "Șterge profilul" does `delete S.cfg.body`. `m3` propagates that as a deletion.

The weekly food summary needs no state: it is computed from `S.food.log` and `S.food.goal`.

## Unit tests to add

1. `tests/unit/gym.test.js` (`cleanGym`):
   - keeps valid data and drops invalid data: bad date, kg > 1000, fractional reps, more than 15 sets, unknown keys, long strings;
   - with 1600 sessions in shuffled order it keeps the 1500 newest by `d`;
   - it is idempotent, including on items without ids.
2. `GD()`: a fresh `S` gets the seed catalog, and two fresh creations are deep-equal.
3. `clean()` round-trip: `gym` and `cfg` survive; input without them produces no such keys; `SK` contains both.
4. `sync-merge.test.js`:
   - different sessions added on two devices: both kept;
   - delete against untouched: deleted;
   - concurrent edits to the same `st`: local wins;
   - remote without `gym` at top level: local `gym` kept;
   - removing `cfg.body`: propagates.
5. `cleanCfg`: values are clamped or replaced with defaults; an invalid `goal` drops `body`.
6. `migration.test.js`: a v6 state without `gym`/`cfg` comes out unchanged, still with `v` 6.
7. The PR helper, as a pure function: best kg and e1RM (Epley) per exercise, ignoring soft-deleted exercises.

## Issues in existing code and schema

1. **Id fallbacks that change on every run** (`Date.now()+i` in `clean`, `cleanMoney`, `cleanFood`). `pull()` cleans server data every 20 s, so an item without an id gets a new id each time, and `m3` turns that into duplicates. Use deterministic fallbacks and add an idempotence test.
2. **Fields not copied by `clean*` are silently wiped by sync**, as explained in Decisions. Add one test per feature that runs a full state through `clean()` and checks nothing was lost.
3. **The import button "Înlocuiește datele" does not replace everything.** `Object.assign(S, p)` keeps the current `money`/`food`/`dl` (and later `gym`/`cfg`) when the file lacks them. Fix: for every key in `SK` that is not `ts` and is missing from `p`, delete it from `S`.
4. **The row is large and has no limit.** Food `log` allows 30 000 entries, money `cl` 20 000 and `tx` 5 000, and every save pushes the whole row, which can reach several MB. Add `check (octet_length(state::text) < 5000000)` to `orar_data` and a warning in the client.
5. **RLS on the legacy table**: `orar_state` still has insert, update and delete policies, but the app only reads it. Drop the write policies (least privilege). Also, `updated_at` is set by the client; a trigger would be more reliable. The `orar_data` policies themselves are correct.
6. **`san()` truncates to 80 characters.** The renderers escape with `san()`, so a free-text meal (`txt`, up to 300 chars) is cut at 80 when shown. Gym notes (200 chars) would be cut the same way. Add an escape-only helper.
