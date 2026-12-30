# SNAP RING — v5.0.0 Release Report

**Completed:** December 31, 2026
**Repository:** `MicMuz/snap-ring` (`main`)

## Release Progression (v4.1.0 → v5.0.0)
- **v4.1.0 — Verified `v4.0.0` CI Green:**
  - `Build Android Release AAB` (`v4.0.0`, `52829105643`) — **success** (`2m30s`)
  - `Build Android Debug APK` (`main`, `52829102603`) — **success** (`2m55s`)
  - `pages-build-deployment` (`main`, `52829099096`) — **success** (`1m37s`)
- **v4.2.0 — Daily Quests System (`progression.js`, `#lb-tab-quests`):**
  - 3 deterministic daily quests rotated by date with live progress `(x/target)` and XP rewards (`snapring_quests_<YYYY-MM-DD>`).
- **v4.3.0 — Player Level & XP Progression (`snapring_total_xp`):**
  - Earn XP from snaps, cascades, Fever Mode, Puzzle clears, and Daily Quests.
  - Displays `⭐ LV X` + live XP progress bar in Settings and Quests footer.
- **v4.4.0 — In-Game Pause Button (`⏸`) & Pause Menu Modal (`#pause-dialog`):**
  - Clean `Resume`, `Restart Run`, and `Settings` menu, `P` keyboard shortcut, and Android back-button support.
- **v4.5.0 — Spin Speed Presets (`Chill 0.8×`, `Normal 1.0×`, `Turbo 1.28×`):**
  - Persisted in `localStorage` (`snapring_speed_preset`) and applied live to spinning rings.
- **v4.6.0 — Clean Pause Simulation Freeze:**
  - `loop()` renders a sharp static frame while freezing ring motion, Blitz timer, and Fever timer during pause.
- **v4.7.0 — Level-Up / Quest Fanfare (`playLevelUp()`):**
  - Celebratory arpeggio chime with music ducking and haptics in `audio.js`.
- **v4.8.0 — Progression Unit Test Suite:**
  - Added 3 unit tests in `tests/game-core.test.mjs` covering `getDailyQuests`, `getLevelFromXp`, and `SPEED_PRESETS`.
- **v4.9.0 — Live Mobile Browser QA (`390×844`):**
  - Verified zero JS errors, Pause dialog, Quests tab, XP/Level banner, and Speed Presets on mobile portrait viewport.
- **v5.0.0 — Flagship Release Bump & Delivery:**
  - Bumped `package.json` (`5.0.0`), `android/app/build.gradle` (`versionCode 6`, `versionName "5.0.0"`), `sw.js` (`snap-ring-v20`), and `CHANGELOG.md`.

## Verification Summary
- **Unit tests:** `11/11` passing (`tests/game-core.test.mjs`)
- **Smoke check:** `100` DOM IDs, `12` SW assets, `6` stereo WAV stems verified (`tests/smoke-check.mjs`)
- **Capacitor Android sync:** 14 web assets + 6 audio stems + 5 plugins
- **Android APK:** `29 MB` debug APK built cleanly (`./gradlew assembleDebug --no-daemon`)

## Links
- **Latest APK Release:** https://github.com/MicMuz/snap-ring/releases/latest
- **Live Web / PWA:** https://micmuz.github.io/snap-ring/
