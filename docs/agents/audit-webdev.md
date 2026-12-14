# Web/sync/security audit (Phase A, analysis only)

Scope: `src/js/sync/*`, `core/state.js`, `core/backup.js`, `sw.js`, `supabase/`, `index.html`, innerHTML sinks in `src/js`.
Baseline: `npm test` 21/21 pass, `npm run lint` clean. Nothing below needs an `S.v` bump unless noted.

## Prioritized findings

1. **bug - `src/js/sync/auth.js:128-134` + `auth.js:205-213` + `pull()` `auth.js:103-105`. Logging out and back in on the same device wipes the server.**
   Logout removes `orar-v2` and `orar-user` but keeps `orar-base:<uid>`. On re-login `onUser` calls `blank()`. Then `pull()` sees remote == base and local != base, so it calls `push()` and the empty state overwrites the row. If both sides differ, `m3(b=[items], l=[], r=[items])` treats the missing items as local deletions. Either way the data is lost.
   Fix: remove `bkey()` on logout and whenever `blank()` runs for a user. Also, in `pull()` treat a local state with no `ts` as "no base" so that remote wins.

2. **bug - `src/js/sync/sync.js:23,32` (`setBase` at `:71-75`). The base can include edits that never reached the server.**
   `setBase()` stores `pack()` (the current S) after the awaited update, not the `st` that was actually sent. Edits made during the request end up in the base. If another device writes first, the next `pull()` sees `lch=false` and `apply(remote)` drops those edits.
   Fix: change it to `setBase(st)`, i.e. `localStorage.setItem(bkey(), J(strip(st)))`.

3. **bug - `src/js/sync/auth.js:188-196`. Logout silently drops unsynced changes when there is a conflict.**
   An update that matches 0 rows (`ts != RT`) returns no error, so `ok` stays true and `orar-v2` is deleted.
   Fix: require `u.data && u.data.length`. Otherwise run `await pull()` and retry once, and if that fails, show the confirm dialog. Also wait for any `wbusy` push to finish first.

4. **high - `src/js/sync/sync.js` / `auth.js:21-124`. `pull()` and `push()` are not mutually exclusive.**
   The 20 s interval, `visibilitychange` and a push conflict can all overlap. If a pull reads old server data, then a push commits and advances the base, the pull applies the old remote state (`rch=true, lch=false`) and briefly reverts the UI. It also sets `RT` back to a stale value.
   Fix: put one async mutex (a promise chain) around push and pull, and ignore a pull result if `RT` changed while it was awaiting.

5. **high - `src/js/core/state.js:239-243`, `sync.js:63-75`. Two open tabs lose each other's edits.**
   The tabs share `orar-v2` and the base key but each keeps its own `S`. Tab B, with older state, sees base == remote (advanced by tab A) and pushes its own state, which reverts A's changes.
   Fix: add a `storage` event listener on `orar-v2` that reloads S and re-renders. Alternatively use `navigator.locks` or a BroadcastChannel so that one tab syncs.

6. **high - `supabase/functions/estimate-macros/index.ts:40-77`. Cost abuse of the AI endpoint.**
   The only protection is the gateway's `verify_jwt`. Signups are open (`auth.js:159`), there is no per-user rate limit, and the function uses `claude-opus-5-5` with `max_tokens: 2000` for a tiny JSON answer. Anyone can register and burn the credits.
   Fix: verify the user inside the function with `createClient(...).auth.getUser(token)`, which also keeps working if `verify_jwt` is turned off. Add a per-user daily quota, for example a counter table updated through an RPC. Use a small model and set `max_tokens` to about 300. Disable public signups or allowlist user IDs, and set a spend limit in the Anthropic console.

7. **medium - `src/js/budget/model.js:84` (and the limits on `rec`, `cn`, `cl` and `pl`), `backup.js:73,94,102` (`ser`, `one`, `dl`). Truncation becomes deletion.**
   `clean()` keeps only the first N items of the remote data, but local data is not truncated. Past 5000 transactions, any item beyond the limit counts as "deleted remotely" in `m3` and disappears.
   Fix: raise the limits and keep the newest items (`slice(-N)`) instead of the oldest. Better still, never drop items silently: validate them but keep the count, and warn the user.

8. **medium - `src/js/sync/auth.js:128-134`. Local-only data ("Continuă fără cont") is discarded at the first login without warning.**
   `blank()` runs whenever `orar-user` differs from the logged-in user.
   Fix: if `orar-user` is empty and local `S.ts` exists, ask whether to keep or merge the local data (merge with base = `{}`). Otherwise run `doExport()` automatically first.

9. **medium - `index.html:196`. The CDN script has no SRI and the page has no CSP.**
   Fix: add `integrity="sha384-..." crossorigin="anonymous"` to the supabase-js tag, or vendor the file and add it to `PRECACHE`. That also fixes the first offline start, because the CDN file is currently cached only on the second online load. The page has no inline scripts, so a strict meta CSP is possible: `default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; connect-src https://<proj>.supabase.co wss://<proj>.supabase.co; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'`.

10. **medium - `sw.js:48-58`. Fetch handler problems.**
    (a) It caches every response, including 404/500 and opaque ones, so an error can replace a good cached copy. Check `x.ok` (and `x.type == "basic"` or a CDN allowlist).
    (b) When an asset request fails, it falls back to `./`, which returns HTML in place of JS or CSS. Use that fallback only when `r.mode == "navigate"`.
    (c) Network-first has no timeout, so on a weak connection startup can hang. Race the fetch against a 3-4 s timeout.
    (d) Requests with query strings fill the cache without limit.

11. **medium - `sw.js:1,43-47`. Update flow.**
    The cache name `orar-v1` never changes and `activate` never deletes old caches. With `skipWaiting` and `clients.claim`, an open page can run a mix of old and new files.
    Fix: version the cache name, and on activate delete every key `!== C`. Show a "new version, reload" message from `controllerchange` instead of swapping files silently.

12. **medium - `src/js/core/backup.js:2-8`, `timetable/deadlines.js:14`, `timetable/render.js`. HTML is escaped when data is stored instead of when it is rendered.**
    Timetable and deadline names are stored already escaped (`esc`/`san`) and inserted into innerHTML as-is. Budget and food data are escaped at render time instead. No exploitable XSS was found, because remote data always goes through `clean()`. However, `san(...).slice(0,60)` in `backup.js:108` can cut an entity in half, which causes endless "changed" syncs. Any new path that skips `clean()` would also become XSS.
    Fix: store raw text and escape at render time everywhere. **This needs an `S.v` 7 migration** to unescape the stored `ser`/`one`/`dl` names. In the meantime, truncate before escaping.

13. **low - `supabase/schema.sql:13-18,37-40`. Database hardening.**
    RLS is correct: every policy checks `auth.uid() = user_id` and update has `with check`. Still worth adding: a size limit on `state` (`check (pg_column_size(state) < 2000000)`) so a signed-up user cannot fill the database, and making the legacy table `orar_state` read-only by dropping its insert and update policies (`:29-30`).

14. **low - `index.ts:22-26,67`. CORS and error messages.**
    CORS is `*`. With bearer-token auth this is not a CSRF risk, but it can be limited to the app's origin. The error "Cheia ANTHROPIC_API_KEY nu e validă" tells any caller about the server configuration. Log it server-side and return a generic 500. Prompt injection is low impact: the output follows a schema and is clamped, `note` is escaped with `san()` and limited to 200 characters, and the result only affects the caller's own data.

15. **low - `sync.js:40-42`, `auth.js:121-123`. Errors are hidden.**
    Every failure, including RLS or 4xx errors, is reported as "offline", and a failed push is only retried by the next pull, 20 s later.
    Fix: show auth errors (401/403, an expired session) differently, retry on the `online` event, and `console.warn(e)` so problems can be debugged.
