# SNAP RING — Overnight Report (v3.0.0 → v3.5.0)

**Completed:** December 31, 2026 (before 4:30 AM PHT)
**Repository:** `MicMuz/snap-ring` (`main`)

## 1. v3.0.0 CI Verification (v3.1.0)
All three GitHub Actions workflows for `v3.0.0` (`1b67b27`) completed **success**:
- `Build Android Release AAB` (`v3.0.0`, run `52825600527`) — `2m6s`
- `Build Android Debug APK` (`main`, run `52825595681`) — `2m46s`
- `pages-build-deployment` (`main`, run `52825592142`) — `1m1s`

## 2. New Features Shipped (v3.2.0 → v3.5.0)
- **v3.2.0 — Boss Rush Aura & Keyboard Shortcuts**
  - Added a pulsing golden-crimson aura ring around the core during **Boss Rush** mode (`game.js`).
  - Added desktop/web keyboard shortcuts (automatically ignored while typing in input fields):
    - `Space`: Snap ring
    - `R`: Instant restart
    - `Z`: Undo last tap (Puzzle mode)
    - `I`: Show stage hint & pulse sector (Puzzle mode)
    - `H` / `?`: Open How-to-Play guide
- **v3.3.0 — Save Data Backup (Export / Import JSON)**
  - Added **💾 Export Save** and **📂 Import Save** inside **Settings** (`index.html`, `game.js`).
  - Exports all `snapring_*` keys (high scores, puzzle stars, daily streak, stats, milestones, themes, badge, settings) to a dated JSON backup and validates/restores them cleanly on import.
- **v3.4.0 — Puzzle Stage Pack #3 (30 Stages Total) & Daily Puzzle Badge**
  - Added 6 finale stages (**25–30**: *Starforge Gate*, *Dual Eclipse*, *Whisper Vault*, *Prism Cascade*, *Zenith Trial*, *Omega Crown*) in `puzzles.js`.
  - Updated the rotating **Daily Puzzle** card to display `DONE ✓` once today's stage is cleared.
- **v3.5.0 — Version Bump, QA & Delivery**
  - Bumped `package.json` (`3.5.0`), `android/app/build.gradle` (`versionCode 4`, `versionName "3.5.0"`), `sw.js` (`snap-ring-v18`), and `CHANGELOG.md`.
  - Updated `tests/game-core.test.mjs` to validate all **30** puzzle stages.

## 3. Verification Summary
- **Unit tests:** `8/8` passing (`tests/game-core.test.mjs`)
- **Smoke checks:** `89` DOM IDs verified, `11` Service Worker assets verified, `6` studio ambient WAV stems verified (`tests/smoke-check.mjs`)
- **Syntax checks:** `node --check` passed on all 7 JS modules
- **Capacitor Android Sync:** 13 web assets + 6 stereo WAV stems + 5 plugins synced cleanly
- **APK Build:** `android/app/build/outputs/apk/debug/app-debug.apk` (**29 MB**, includes 25 MB of real stereo soundtrack audio)

## 4. Download & Next Optional Cloud Steps
- **Latest APK (GitHub Release):** https://github.com/MicMuz/snap-ring/releases/latest
- **Live Web / PWA:** https://micmuz.github.io/snap-ring/
- **Remaining external-credential steps (cannot be fabricated here):**
  - Add Play Store keystore secrets (`SNAPRING_KEYSTORE_BASE64`, `SNAPRING_STORE_PASSWORD`, `SNAPRING_KEY_ALIAS`, `SNAPRING_KEY_PASSWORD`) in GitHub Actions to sign `.aab` releases automatically.
  - Connect Firebase (`FIREBASE_TOKEN` / `GOOGLE_APPLICATION_CREDENTIALS`) to deploy `backend/leaderboard-function.js`.
  - Replace stub IDs in `ads-bridge.js` with production AdMob App/Unit IDs.
