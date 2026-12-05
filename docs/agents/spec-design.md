# Design spec: consistency fixes, "Azi" + "Sală" screens, 5-tab bar

Sources: `src/styles/base.css`, `colors.css`, `mobile.css`. No Bani/Mâncare-specific CSS was found in these files, and the screenshots could not be listed with the read-only tools I had. Check the cross-tab items against `docs/screenshots/`.

## 1. Consistency review (max 10)

Contrast uses WCAG 2.x relative luminance. Opacity and alpha are composited onto the actual background.

1. **`.b.exam .examt`, dark mode**: `#fff` on `--bad #ff6b5e` is **2.79:1** at 9px (fails). Fix: add `--onbad` (light `#fff` 4.85:1, dark `#10131f` **6.6:1**) and use `color: var(--onbad)`. Also raise the font size to 10px.
2. **`.t-Curs { opacity: .75 }`**: fades the text too. Light `.tm` (`--mut`) on Curs is **2.55:1**, which fails. Fix: remove the opacity and tone down the background only: `.t-Curs{--s:45%}` (dark `--s:25%`) plus `border-left-style:dashed`.
3. **`.b .tm` in dark mode**: `--mut #9a9a94` on a dark block (`hsl(h 35% 24%)`) is **3.15:1** (Seminar) and **3.59:1** (Laborator) at 11px. That fails. Light Laborator is 4.21:1. Fix: `.b .tm{color:inherit;opacity:.8}` gives about **5.5:1** in dark.
4. **Hardcoded shadows** `rgba(20,24,40,…)` / `rgba(15,20,40,…)` in `.gw`, `.scope`, `#lg form` don't show on `#161615` in dark mode, so cards look flat. Fix: `--sh-1`, `--sh-2` tokens. In dark mode use `0 0 0 1px var(--ln)` instead of a drop shadow.
5. **Period tints** `.dc.p-vac/.p-ses/.p-rest` use hardcoded `hsl(… 45–55%/0.1)` and ignore `--s/--l`. Fix: `background-color: hsl(var(--h) 60% 50% / .1)` with `.p-vac{--h:150}` etc. This reuses the `.t-Vac` hues.
6. **Theme tokens split and duplicated**: `--onacc` lives in `mobile.css`, and the dark block is copy-pasted twice in two files. Fix: move all tokens into `base.css` and add new ones there: `--onbad`, `--ok` (light `#2e7d4f`, dark `#6fd39a`), `--warn`, `--sh-*`, `--r-*`, `--fs-*`.
7. **Radius sprawl**: there are 5, 6, 8, 10, 12, 14, 15, 16, 20, 24 and 999. Fix with a scale: `--r-sm:8px` (chips, `.nm`, `.cnm`), `--r-md:12px` (buttons, `.b`, `#cf>div`), `--r-lg:16px` (cards: `.row`, `.frm`, `.pi`, `.cr`, all currently 14 or 16), `--r-xl:20px` (`.gw`, `.scope`), `--r-pill:999px`.
8. **Settings card vs main cards on mobile**: `.cnm` stays 8px / `6px 8px` / 14px while `.nm` is 10px / `7px 10px` / 13px. `.cr` uses radius 14 but `.row` uses 16. Fix: give `.cnm` the same rules as `.nm`, and set `.cr{border-radius:var(--r-lg)}`.
9. **Section header gutter**: `details.cd2` uses `margin:28px 12px` and 13px, but `.w h2` uses `28px 16px`. Fix: use 16px for all text gutters and keep 12px for card edges, so `details.cd2{margin:28px 16px 10px}`.
10. **Type and tap-target scale**: font sizes include 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 15, 16. Min-heights include 30, 32, 36, 40, 42, 44, 46, 48. Fix: `--fs-xs:11px, --fs-sm:12px, --fs-md:13px, --fs-base:14px, --fs-lg:16px`, and a 44px minimum for every tappable element. `#lo` at 30px, `.tools label` at 32px and `.shf button` at 36px are currently below it.

Pairs that pass: `--mut` on `--card` is 5.36:1 light and 5.69:1 dark. `--onacc` on `--acc` is 5.73:1 light and 7.49:1 dark.

## 2. New screens

Reuse `.w`, `h1`, `.w h2` (section label), card = `background:var(--card); border-radius:var(--r-lg); padding:12px 14px; margin:0 12px 8px`. Primary button = the `#ca` style. Pills = `.shf button`. Subject colour = the `hsl(var(--h) var(--s) var(--l))` plus `border-left` pattern from `.b`.

### (a) Azi (`.az-`)

Single column, top to bottom:

- **`.az-next`**: hero card with the subject colour (`.b` pattern, 5px left border). Shows the type/room line in `.tm` style, the subject in 16px/650, and `.az-cd` with the countdown ("în 25 min", tabular-nums, 24px/700, `--acc`). During a class it switches to "acum · mai sunt 40 min" with a 4px progress bar (`.az-prog`).
- **`.az-tl`**: today's timeline. Rows `.az-ti` hold `time | 3px colour bar | title`. Past items get `opacity:.5`, applied to the background only, not the text (see item 2). A 2px `--acc` "now" line (`.az-now`) marks the current time.
- **`.az-dl`**: deadlines (exams/tasks). Rows look like `.pi`. The right side holds a pill `.az-due`: ≤2 days uses `--bad` + `--onbad`, otherwise `--ln`.
- **`.az-food`**: two horizontal bars (`.az-bar`, 8px high, `--r-pill`) for kcal and protein. Numbers sit above them ("1450 / 2200 kcal"). The fill is `--acc`; over target it becomes `--warn`. Prefer bars to a ring because they are easier to read at 360px.
- **`.az-money`**: big number "Azi poți cheltui: 42 lei" (`--ok` when positive, `--bad` when negative), with a `.st` line for the monthly remainder.
- **`.bl-card`**: balance observations, max 3 rows `.bl-obs`, each a 20px icon plus one sentence ("3 zile fără sală", "Proteină sub țintă 4/7 zile"). Tone classes `.bl-good/.bl-warn` only set the icon colour (`--ok`/`--warn`), and the text stays `--fg`.

States: **loading** = `.az-skel` blocks (`--ln` background, pulse animation, off under `prefers-reduced-motion`). **Empty** = a card with a `.st` message plus a link button, for example "Nicio oră azi", "Adaugă masa". **Offline** = `.az-off` thin bar under `h1` (`--mut` text, `--ln` border): "Offline · date din 08:12". Countdowns keep running locally.

### (b) Sală (`.gy-`)

- **Template list `.gy-tpl`**: cards with the name, an exercise count and "ultima dată: luni". The whole card is the tap target. A full-width "Începe" primary button sits at the bottom. A dashed `#rs`-style button reads "+ Șablon nou".
- **Active workout `.gy-live`**: a sticky header (`#top` pattern) with the elapsed time and a "Termină" primary button. One card per exercise, `.gy-ex`, with the name and last-session hint in `.st` ("data trecută: 8 × 60").
- **Set row `.gy-set`**: grid `24px 1fr 1fr 52px`. Columns are the index, the reps stepper, the kg stepper and the done check. Steppers `.gy-step` are `− value +`, each button 44×44 with a 20px/700 tabular value. The value shows as "8 × 60 kg". Done (`.gy-set.done`) gets a `color-mix(--acc 10%, --card)` background like `.opt.act`. "+ Serie" copies the last set.
- **Rest timer `.gy-rest`**: fixed above the tab bar (`.scope` geometry), with the `--acc` background and `--onacc` text, the countdown in 22px tabular numbers, and "−15 / +15 / Sari" buttons. It vibrates at 0.
- **Chart `.gy-chart`**: inline SVG `viewBox="0 0 320 120"`, `width:100%`. Y = best estimated 1RM (or top kg) per session, X = session index. Use a `polyline` with `stroke:var(--acc); stroke-width:2; fill:none`, 3px `circle`s, 3 horizontal gridlines `stroke:var(--ln)`, and min/max labels as 11px `--mut` `text`. Add `<title>` for accessibility. Show it only when there are 2 or more sessions.
- **PR badge `.gy-pr`**: an `.examt`-shaped pill, `--ok` background with `--onacc`-style dark text, "PR". It appears on the set row and in the history.

States: **empty** = "Niciun șablon" plus a primary button. **Loading** = skeleton cards. **Offline** = the full workout works locally. `.gy-sync` shows "nesincronizat" in `--mut` until it uploads.

## 3. Tab bar and icons

Order: **Azi · Orar · Sală · Mâncare · Bani**. Azi is home. Daily-use tabs go left, and Bani goes far right because it is checked less often. Sală in the middle matches its "start workout" importance.

- **`.tabs`**: reuse the `.scope` floating-bar geometry (fixed, 12px inset, `--r-xl`, `--card`, `--sh-2`). It replaces `.scope` on non-Orar tabs. Inside Orar, `.scope` should move above the tab bar (`bottom: calc(76px + safe-area)`) and `.w` padding-bottom grows to about 150px.
- **Buttons**: 5 equal `flex:1` buttons, min 52px high, a 22px icon over an 11px/600 label. Active = `--acc` icon and label plus an 4px `--acc` dot, the same as `#dt .td::after`, with no filled pill so the bar stays calm.
- **Icons**: use inline SVG line icons (1.75 stroke, `currentColor`), not emoji. Emoji render differently per OS, ignore dark mode and clash with the flat UI. Suggested glyphs are sun (Azi), calendar (Orar), dumbbell (Sală), fork-knife (Mâncare), wallet (Bani). Keep emoji for content only (for example meal tags), never for navigation or status.
- **Accessibility**: `role="tablist"`, `aria-current="page"`, and labels are always visible.
