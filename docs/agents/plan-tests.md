# Test plan (Phase A, analysis only)

Baseline: `npm test` gives 21/21 passing (Node 24). E2E not run.

## 1. Coverage today

| Area                    | Covered                                                       | Not covered                                                                                                    |
| ----------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| sync/sync.js            | `m3`, `eq` (5 tests)                                          | `push()` (conflict leads to `pull`, insert when there is no row), `save()` ts monotonicity                     |
| sync/auth.js            | none                                                          | `pull()`: no base, remote newer or older, both changed (merge), invalid server data, fallback to `orar_state`  |
| core/state.js           | `migrate`, startup backup                                     | `pack()`                                                                                                       |
| core/backup.js          | none                                                          | `clean()` (dx/exam/wp/ser/one/dl validation, `san` escaping, caps), import                                     |
| timetable/model.js      | none                                                          | `par`, `pk`, `baseItems`, `items` (dx cancel/move/cross-week), `dayIndex`, `off`, `wlab`, `clash`, `guessKind` |
| timetable/ics-export.js | none                                                          | everything. The logic is inline in `$("icsb").onclick`, so it can't be unit-tested yet                         |
| timetable/deadlines.js  | none                                                          | `DL`, `dlRender` filter/sort, quick-add validation                                                             |
| budget/model.js         | `cleanMoney`, `mnum`, counters vs `mitems`                    | `mitems` rec from/to/off/paid, `mshift`                                                                        |
| budget/widgets.js       | none                                                          | `mvBal` carry-over, `mfc` forecast, `mdue` labels, `mpl`                                                       |
| nutrition/model.js      | `cleanFood`, `nutDay`, `nutCopyDay`, `nutPending`             | `nutAmt`, `nshift` month edges, `nutRecent`                                                                    |
| e2e                     | start, week nav, Money tab, persisting activity, 2 Food flows | ICS, import, exceptions, deadlines                                                                             |

## 2. Top 10 unit tests to add now

1. **par: parity flips with par0 and continues after vacation**: `par(0..NW-1)` follows S1/S2 alternation, and `par0=2` inverts it.
2. **baseItems: lab group and parity filtering**: `g` is true for the other group. A `S.wp` override beats `S.base`. Labs only for week 1 or 2 appear only in matching weeks.
3. **items: cancel marks xc, move in-week duplicates with mv**: `S.dx` `del` gives `xc=1` and no copy. A move gives the original `xc` plus a copy with the new `d/s/e`.
4. **items: cross-week move appears only in target week** (`fromException=1`).
5. **dayIndex rejects invalid dates**: `"2026-02-30"` and `"2026-9-1"` give -1, `B0` gives 0.
6. **clean: drops bad dx/exam/wp/ser/one and escapes names**: `<script>` comes out escaped, names are cut to 80 chars, and `e<=s` is rejected. **Blocker:** `MIN_DAY`/`MAX_DAY` live in view-state.js, and that file calls `matchMedia` at load.
7. **clean is idempotent**: `clean(clean(x))` deep-equals `clean(x)`, which guards import → sync round-trips.
8. **mitems: recurring window, off months and paid flag**: checks `from/to` bounds, that `off` is excluded unless `all`, and that `pd=1` is set when the month is in `paid`.
9. **mvBal: wallet carry-over**: `tr[prev]` chains the leftovers, stops without `tr`, and is capped at depth 60.
10. **pull: both sides changed → m3 merge + push**: this needs a stub `SB` and `push`/`render`/`keepForm` spies. Also: invalid server data not applied.

## 3. New features

For every new feature, also check: `S.v` bump + migration test if the shape changes, a `clean*()` test, the precache test (new files).

**Gym tab (Sală)**

- Unit: `cleanGym` (sets/reps/kg bounds, ids), volume per session, PR detection, `m3` merge of workouts, `clean()` keeps `S.gym`.
- E2E: add a workout with 2 sets → reload → still there.

**Today dashboard (Azi)**

- Unit: a pure `todaySummary(dateKey)` combining classes (`items`), deadlines due ≤3 days, budget left, and kcal vs goal. Cover a free day, vacation week, empty state, and an exam day.
- E2E: with a fixed clock, Azi shows today's first class and a deadline added via `S.dl`.

**Food upgrades (Mâncare: targets + weekly summary)**

- Unit: per-macro target validation in `cleanFood`, and % of target (zero target gives no divide-by-zero). The weekly summary should average only logged days, handle Monday boundaries via `nshift`, and count pending free-text meals as 0 but flagged.
- E2E: set a target → ring/progress reflects it. Log 2 days → weekly summary shows the correct average.

**Week balance / stress check**

- Unit: a pure `weekLoad(w)` giving hours of classes + work + personal + exams + deadlines. It should exclude cancelled items (`xc`), count moved ones in the target week, and apply thresholds (normal/busy/overloaded). Check consistency with `clash()`.
- E2E: inject 3 work shifts via `page.evaluate` → the badge becomes "overloaded". Cancelling one lowers it.

## 4. Test-setup problems

- **Helper limits:** `getElementById` returns a _new_ object on each call, so handlers bound at load (ICS, deadlines, import) can't be invoked. The helper has no way to inject globals (`matchMedia`, `setTimeout`, `SB`, `Blob`, `URL`, a fixed `Date`). As a result view-state.js, `push`, `pull`, `mtoday` and `nday` can't be tested deterministically. Proposal: `loadScripts(files, { globals })` plus a cached element map.
- **Testability refactors (Phase B):** extract `buildIcs()` from the click handler and `forecast()` from `mfc`, and move `MIN_DAY`/`MAX_DAY` to data.js.
- **E2E clock:** `page.clock.setFixedTime` freezes `Date.now()`, but ids come from `Date.now()`. Two items added in one test collide, which breaks deletes and `m3`. Use `clock.install()` + `runFor()`, or space the actions out.
- **E2E:** no `waitForTimeout` (good). `trace: "off"` makes CI failures hard to debug, so use `"on-first-retry"`.
- **CI:** no coverage (`node --test --experimental-test-coverage`) and no Playwright browser cache. The e2e job runs even when lint fails (add `needs: check`). `test-results/` is not uploaded. Only Node 22 is tested (engines says ≥20; the test glob fails under cmd on Node 20).
- The AI function (`estimate-macros`) has no tests or mock.
