# Front-end / UI-UX audit (Phase A, analysis only)

Scope: `index.html`, `src/js/**`, `src/styles/**` on branch `agents-version`. Code-read audit (app not run). Line numbers refer to the current files.

## Prioritized findings

1. **bug** - `src/js/sync/auth.js:69-73` - A background `pull()` that brings remote changes calls `apply()`, which sets `ed = null`. If the user is editing a personal activity, the form silently switches from "Salvează" to "Adaugă", so the next click **creates a duplicate** instead of saving. **Fix:** in `apply()`, keep `ed` if `S.ser` still contains `ed.id` (reset only if it was deleted); do the same for `SHK` / an open `#sh`.

2. **bug** - `src/js/budget/events.js:283,288-302`, `src/js/nutrition/events.js:38-44` - Every click or change re-renders all of `#mn` / `#nt` with `innerHTML`. (a) Tabbing out of a category name/limit field or a goal field fires `change`, the DOM is replaced and focus goes back to `<body>`. (b) Unsaved text typed in the "Adaugă cheltuială" or "Plată recurentă" forms is wiped when the user clicks any other button (month arrow, filter, "plătit", counter +/−). **Fix:** wrap user-triggered `mrender()` / `nutRender()` calls in the existing `keepForm()` (`sync/sync.js:125`), and after the change handler move focus to the next field (by id).

3. **high** - `src/js/timetable/render.js:96-136`, `grid-events.js:33-51` - Timetable blocks are `<div>`s with a `title`, and empty slots respond only to mouse clicks. Keyboard and screen-reader users cannot open the action sheet, flip a ghost lab, or use quick-add from the grid. **Fix:** render blocks as `<button type="button" class="b …" aria-label="{tip}">`, or add `tabindex="0" role="button"` plus an Enter/Space handler that reuses the click handler.

4. **high** - `timetable/sheet.js:83`, `nutrition/render.js` (`#nsh`), `budget/widgets.js:311` (`.qs`) - The three bottom sheets have no `role="dialog"`, `aria-modal` or label. Focus does not move into a sheet and is not returned when it closes, Tab escapes to the page behind it, and Escape closes only `#sh` (`controls.js:2`). The page also scrolls behind the sheet. **Fix:** use a native `<dialog>` with `showModal()`, which gives focus containment, Escape and `::backdrop` for free. The alternative is a shared `openModal()`/`closeModal()` helper that sets the ARIA attributes, moves focus, restores focus and locks body scroll.

5. **high** - `src/styles/budget.css:217,380,390,555` - Dark-mode contrast. White text (`#fff`) sits on `--acc` (`#7ea2ff` in dark mode), about 2.5:1, which fails WCAG AA. This affects the FAB "+", the "plătit" pill and the chips. `mobile.css:8-16` already defines `--onacc` for this. **Fix:** move `--onacc` into `base.css` and use it here. Also add `color-scheme: light dark` to `:root` (and `color-scheme: dark`/`light` under `[data-theme]`). Without it, native date/time pickers, selects, checkboxes and scrollbars stay light in dark mode.

6. **medium** - Inputs whose only label is a placeholder: `index.html:24-29` (login), `:115,:124` (`qqn`, `tdn`), `budget/render.js:214,276-292` (`mbi`, `mam`, `mnt`, `mrn`, `mrm`, `mrd`), `widgets.js:311` (`qam`, `qnt`). Controls with no accessible name: `#pv`/`#nx` "←/→" (`index.html:48-50`), the budget month arrows (`render.js:222`), and `#ws`. **Fix:** add `aria-label` (Romanian) or a visually hidden `<label>`.

7. **medium** - iOS zooms in when focusing any input under 16px. The body is 14px, and most inputs in `#mn`, `#nt`, `.frm` and `#qqa` inherit that. Only some inputs are set to 16px (`mobile.css:93,368`, `sheet.css:79`, the inline style on `qnt`). **Fix:** inside `@media (max-width:720px)` set `input, select, textarea { font-size: 16px }`.

8. **medium** - `index.html:37-39`, `core/tabs.js` - The tabs have no semantics: no `role="tablist"`/`tab`, no `aria-selected` or `aria-current`. The active tab is shown only by a 1px shadow. On mobile, `#tabs` scrolls away, while `#top` stays sticky inside Orar only. **Fix:** add the ARIA attributes in `setTab()`, give the active tab a stronger style (filled `--acc` + `--onacc`), and make the tab bar sticky on mobile.

9. **medium** - Destructive actions behave inconsistently. Deleting a transaction (`budget/events.js:46`), a plan (`:225`), a mileage entry (`:174`), a food log entry (`nutrition/events.js:102`) or a food (`:122`) happens instantly with no way back. Deleting a category or counter uses a blocking `confirm()`. **Fix:** one shared "Șters · Anulează" undo toast that restores a snapshot taken before the change. Use it everywhere instead of `confirm()`.

10. **medium** - `budget/events.js:60,230,270` - Editing a recurring amount, a plan or a counter price uses `prompt()`. The recurring prompt even expects the syntax `"120 5"`. It looks bad on mobile and does not match the sheets used elsewhere. **Fix:** use inline edit fields or reuse the bottom sheet, with separate "Sumă" / "Zi" inputs.

11. **medium** - `timetable/editor.js:32-62` - Tapping an empty grid slot scrolls away to the form far below the grid and does not focus the name field, so the user loses sight of the grid. **Fix:** open the activity form in the bottom sheet (or `<dialog>`), or at least focus `#cn` and offer "Înapoi la orar" after saving.

12. **medium (perf)** - `timetable/render.js:2-316` + `main.js:3-10` - Every `render()` rebuilds the grid, the day bar, all ~21 `#ws` options, `#P`, `#CL` (every subject × every hue swatch) and `#PL`. It also re-renders Bani or Mâncare, and it runs even when the Orar tab is hidden (for example on every sync). In full-screen mode, `resize` calls `render()` with no throttling (`controls.js:77`). **Fix:** when `mtab != "t"`, set a dirty flag and render on the next tab switch. Throttle resize with `requestAnimationFrame`. Render `#CL` only while its `<details>` is open.

13. **low** - `index.html:154-179` - The Orar tab is one long page that mixes daily use with rarely used settings (export/import, year structure, colours, notes). **Fix:** group them in a collapsed `<details>` "Setări și date".

14. **low** - The water glasses are 26×32px and are explicitly excluded from the 44px touch rule (`nutrition.css:137-140,231`). The colour swatches are 28px (`colors.css:9-10`). **Fix:** give them a hit area of at least 44px (padding or an `::after` overlay) without changing how they look.

15. **low** - Status messages (`#sy`, `#cm`, `#le`, `#qqm`, `#xm`, `#nfm`) are not announced to screen readers. `theme-color` is a fixed value (`index.html:7`). **Fix:** add `aria-live="polite"` to the messages, and add a second `<meta name="theme-color" media="(prefers-color-scheme: dark)">`.

## Do not change (works well)

- `keepForm()` (`sync/sync.js:125`) and the "no redraw if the server matches" short-circuit in `pull()`. Reuse them; do not replace them.
- The fixed scope pill on mobile (`mobile.css:448-489`), the sticky `#top` with the day strip, and the one-day grid on mobile.
- `--onacc`, `:focus-visible` outlines (`mobile.css:18-22`), the coarse-pointer 44px rules in Bani and Mâncare, and the safe-area insets.
- The `.dk`/`.mo` short-label swap. The `aria-expanded`/`aria-pressed` updates on `#mcToggle`/`#fsToggle`.
- Escaping on input (`esc`/`san`), and unescaping when values are loaded back into inputs.
- The quick-add "prefilled" outline cue, and full-screen mode with a fallback when native fullscreen is denied.
