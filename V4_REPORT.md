# SNAP RING — v4.0.0 Overnight Report

**Completed:** December 31, 2026 (well before 4:30 AM PHT)
**Repository:** `MicMuz/snap-ring` (`main`)

## 1. Live Mobile Browser QA (`390×844`) & Fixes (v3.9.0)
Ran two full live mobile browser QA passes against `http://127.0.0.1:4173` and fixed every real layout/UX issue found:
- **Top HUD Overflow Fixed:** Converted `.hud` into a clean 2-row flex layout at mobile widths — row 1 shows `SCORE`/`BEST`, row 2 shows an internally scrollable mode pill strip alongside pinned `?`, `🏆`, `🎨`, and `🔊` buttons (zero horizontal page scroll).
- **Puzzle Footer Wrapping Fixed:** Allowed `.bottom-actions` to wrap gracefully so `💡 Hint`, `↶ Undo`, `♪ Music`, `◆ Shapes`, `⚙`, and `↻ Retry` all stay inside `390px` with zero clipping.
- **Leaderboard Modal Overflow Fixed:** Constrained `#leaderboard-dialog` and `.dialog-card` (`box-sizing: border-box; max-width: 100%; overflow-x: hidden`) with an internally scrollable `.mode-pills` strip and full-width `Your tag` input.
- **Toast & Modal Polish:** Restyled `.toast` as a compact dark-glass pill positioned above footer controls (`bottom: 92px`), cleared stale toasts immediately on mode switch, left-aligned `#help-dialog` guide text, added sleek dark custom modal scrollbars, and stretched the 7th Theme card (`Ember Gold`) across both columns so there is no orphan gap.

## 2. New Features & Audio/Visual Craft (v3.6.0 → v3.8.0)
- **v3.6.0 — 4 New Milestones (10 Total):** Added *Boss Slayer* (`boss_wave_3`), *Chain Master* (`streak_10`), *Puzzle Adept* (`puzzle_10`), and *Star Collector* (`puzzle_master`) in `game.js`.
- **v3.7.0 — Visual & Responsive Craft:** Added smooth backdrop blur on toasts, dark modal scrollbars, and balanced touch-target spacing.
- **v3.8.0 — Boss Rush Audio Mix:** Brighter adaptive filter cutoff (`2850 Hz`) and boosted target gain during Boss Rush waves (`audio.js`).

## 3. Previous CI Runs Verified Green
- **`v3.5.0` (`c33eeb9`):**
  - `Build Android Release AAB` (`52827511231`) — **success** (`1m54s`)
  - `Build Android Debug APK` (`52827507343`) — **success** (`2m44s`)
  - `pages-build-deployment` (`52827505205`) — **success** (`50s`)

## 4. Verification Summary (v4.0.0)
- **Unit tests:** `8/8` passing (`tests/game-core.test.mjs`, 30 puzzle stages validated)
- **Smoke check:** `89` DOM IDs verified, `11` SW assets verified, `6` studio ambient WAV stems verified (`tests/smoke-check.mjs`)
- **Android Build:** `versionCode 5`, `versionName "4.0.0"`, `snap-ring-v19` — **29 MB** APK (including 25 MB real stereo soundtrack stems)
- **Note on local preview `403` for `.wav`:** The remote sandbox preview surface logs `403 Forbidden` when fetching `.wav` files over local `http.server`; all 6 WAV files exist on disk with valid `0644` permissions (`4.23 MB` each) and are bundled directly into the Android APK.

## 5. Links
- **Latest APK Release:** https://github.com/MicMuz/snap-ring/releases/latest
- **Live Web / PWA:** https://micmuz.github.io/snap-ring/
