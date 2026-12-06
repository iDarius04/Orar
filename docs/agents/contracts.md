# Contracts between the feature builders (stage 2)

Classic scripts share one global scope (docs/ARCHITECTURE.md). These functions already exist as stubs; each
owner fills in its own, the others only call them. Keep the signatures.

| Function          | Owner (file)                       | Returns                                                                                  |
| ----------------- | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `gyPlanned(dIso)` | Sală (`src/js/gym/model.js`)       | planned gym sessions on that date: `[{ s, e, name }]`, hours as decimals (18.5 = 18:30)  |
| `gyItems(w)`      | Sală (`src/js/gym/model.js`)       | gym blocks for timetable week `w`, same object shape as the elements `items(w)` returns  |
| `balObs(w)`       | Echilibru (`timetable/balance.js`) | `[{ id, sev: "bine" \| "info" \| "atentie", d: day index 0–6 or null, msg, tip }]`       |
| `nutToday()`      | Mâncare (`nutrition/targets.js`)   | `{ kcal, p, c, f, tk, tp, tc, tf }` today's totals and targets, or `null` if nothing set |
| `cleanGym(d)`     | Sală                               | validated `S.gym` (see plan-data.md)                                                     |
| `balCleanCfg(d)`  | Echilibru                          | validated `S.cfg.bal`                                                                    |
| `nutCleanBody(d)` | Mâncare                            | validated `S.cfg.body`                                                                   |
| `azCleanCfg(d)`   | Azi                                | validated `S.cfg.azi`                                                                    |

Lazy creators: `GD()` → `S.gym`, `CD()` → `S.cfg` (`src/js/core/cfg.js`). Any new stored field ships with its clean rule.
Naming: prefix every new top-level name with the module prefix (`gy`, `az`, `bal`, `nut`), CSS classes with `.gy-`,
`.az-`, `.bl-`. `tests/unit/globals.test.js` fails on duplicate top-level names.
