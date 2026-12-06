# Code audit: src/js (Phase A, analysis only)

Baseline: `npm test` 21/21 pass, `npm run lint` clean. Date math is sound: grid uses UTC midnights (`B0`, `dt`, `dayIndex`), so DST cannot shift days; "today" is local (`tIdx`, `mtoday`). 2026-09-28 is a Monday, NW=21 ends 2027-02-21, `TW` yields 14 teaching weeks (12+2), parity continues after Christmas. Most real bugs are in the ICS export.

## (A) Bugs, prioritized

1. **timetable/ics-export.js:23**: `UID` includes the counter `n++`, so it changes when any earlier event changes. Re-import duplicates; calendars can't update. Fix: deterministic UID from `x.od+"|"+x.key` (+`"|mv"` for moved copies), sanitized, `@orar.app`.
2. **ics-export.js:4**: `T()` emits `T240000` for `e=24` (accepted by `clean()`), and minute can round to `60`. Fix: `m=Math.round(t*60)`, `p(m/60|0)+p(m%60)`; roll 24:00 to next day `000000`.
3. **ics-export.js**: no line folding. RFC 5545 §3.1 caps lines at 75 octets; diacritics are 2 bytes, so long SUMMARY/LOCATION break strict parsers (Outlook). Fix: `fold()` at 75 bytes without splitting UTF-8, joined by `"\r\n "`.
4. **ics-export.js:24,37**: `DTSTAMP:20260101T000000Z` hard-coded. Fix: export time in UTC (`toISOString().replace(/[-:]/g,"").slice(0,15)+"Z"`).
5. **ics-export.js:25-26**: floating times (no TZID) are read in the importing calendar's zone. Fix: `DTSTART;TZID=Europe/Bucharest:` + `VTIMEZONE` (EET/EEST).
6. **ics-export.js:5-11**: newlines not escaped (`\n` → `\\n`); `&amp;` decoded first, so `&amp;lt;` becomes `<`. Fix: decode `&amp;` last, add newline escape. Also Blob (line 46) lacks `;charset=utf-8`; object URL never revoked.
7. **core/backup.js:108**: `san(q.name).slice(0,60)` truncates _after_ escaping, leaving broken entities (`&quo`) that go into `innerHTML` in `dlRender`. Fix: `san(String(q.name||"Termen").slice(0,60))`.
8. **Escaping strategy (deadlines.js:27,60; backup.js:2)**: strings are stored HTML-escaped, so every non-HTML consumer (ICS, aria-labels, AI prompts, future "Azi") must unescape; `san`'s lookahead turns a typed `&lt;` into `<`. New modules: store raw, escape at render.
9. **timetable/data.js:87**: `FREE["2027-01-24"]` lies in the exam session, but `off()` (model.js:20) only checks `FREE` in `did` weeks, so it never applies. Remove or document.
10. **sw.js:2,~57**: cache name `orar-v1` never bumped, old caches never deleted; fallback `caches.match("./")` returns HTML for _any_ failed GET (missing JS → SyntaxError). Fix: versioned name, cleanup in `activate`, `./` fallback only for `r.mode==="navigate"`.

## (B) Refactors worth doing now (low risk)

1. **Tab registry**: `setTab` (core/tabs.js:14-18) and the `render` wrapper (main.js:6-10) duplicate per-tab dispatch. Make `TABS` entries `{btn, panel, render}`, call `tabRender(mtab)` from both; move `let mtab` from budget/model.js:50 to tabs.js; replace the `k=="t"?"":"block"` special case with `hidden`.
2. **Date helpers in one place** (data.js or new `core/dates.js` loaded first): `todayKey()` (= `mtoday`), `tIdx=()=>dayIndex(todayKey())`; move `isK` (backup.js:13) next to `dayIndex`; use `dayIndex` instead of inline math at controls.js:35 and view-state.js:113; `fmtDM(key)` replaces deadlines.js:12 and sheet.js:7,18; reuse `DS` instead of view-state.js:105. The "Azi" dashboard needs these.
3. **Occurrence helpers**: `occKey(x)` for the repeated `x.od+"|"+x.key`; `isExam(x)` for ics-export.js:18 and view-state.js:94; shared `newId()` (generalize nutrition `nid()`) replacing raw `Date.now()` ids.
4. **`downloadFile(name, text, mime)`**: replaces three copies (ics-export.js:45, backup.js:122, budget/events.js:206) with consistent append/click/remove/revoke.
5. **Pure `buildIcs(weeks, deadlines, now)`** split from the click handler, so bugs 1-6 get node unit tests; also removes the local `L` shadowing the global labs table.

### Naming convention

The global scope already has many 1-2 letter names (`C F L D S sw dt fd nm off par pk sel ed wt pt dy wk`). ESLint does **not** catch a top-level name declared in two files; it only fails at runtime.

- Freeze legacy short names; add no new short globals.
- Prefix new top-level names by module: `core`, `tt` (timetable), `money` (legacy `m`), `nut`, `gym` (Sală), `azi` (dashboard), `bal` (balance checker). E.g. `gymRender`, `gymState()`, `GYM_EXERCISES`, `aziRender`, `balCheck`.
- Same prefix for DOM ids (`gym-list`), CSS classes (`.gym-card`), localStorage (`orar-gym-*`), state (`S.gym`).
- Guard: a unit test reusing `sharedGlobals()` logic from eslint.config.js that fails on duplicate top-level names.

## (C) Checklist: adding a new tab (example: Sală)

1. **index.html**: `<button id="tabGym">Sală</button>` in `#tabs`; panel `<div id="gym"></div>` beside `#mn`/`#nt`; link `src/styles/gym.css`; scripts `src/js/gym/{data,model,render,events}.js` **after nutrition, before `core/tabs.js`**.
2. **core/tabs.js**: add `g: ["tabGym","gym"]` to `TABS` and the render call in `setTab` (after B1: one registry entry).
3. **main.js**: add `if (mtab=="g") gymRender();` to the `render` wrapper (unneeded after B1).
4. **State**: lazy `gymState()` like `MD()`/`ND()` (no `migrate()` needed); every list item has an `id` so `m3()` merges per item; add `"gym"` to `SK` (core/state.js:68) or it won't sync.
5. **Validation**: `cleanGym()` in gym/model.js, called from `clean()` in backup.js beside `cleanMoney`/`cleanFood`, or import/pull silently drops the data.
6. **sw.js**: add every new CSS/JS to `PRECACHE`, bump the cache name (`precache.test.js` catches omissions).
7. **ESLint**: nothing to edit; `sharedGlobals()` auto-discovers names. Grep that new names are unique.
8. **Tests**: `tests/unit/gym-clean.test.js`; a Playwright step in `smoke.spec.js` opening the tab; run `npm run check`.
9. **Docs**: update docs/ARCHITECTURE.md (structure, tabs) and the comment atop tabs.js.
