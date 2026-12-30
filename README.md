# SNAP RING

A one-tap, zero-text, portrait-mode concentric ring cascade puzzle prototype designed for Android & mobile web.

## How to Play
- **Tap / click anywhere** (or press `Space`) to snap the spinning outer ring inward onto the stack.
- Align matching colors (3+ connected arcs) to trigger **inward-collapsing chain reactions** with rising pentatonic marimba audio and haptic ticks.
- Survive without touching the dashed red **Danger Line**.

## Features
- **One-Thumb Portrait UX** — Instant 3-second clarity, Ghost Snap Preview, zero-lag touch-down input, and 0.3s retry.
- **Fever Mode (`🔥 2×`)** — Land 3 consecutive scoring snaps to ignite a 10-second golden Fever state (stacks with Speed Zones for `4×` points!).
- **Locked Segments (`🔒`)** — Armored arcs that shatter on their first match and pop on the next (or instantly with the *Shatter Master* perk).
- **Golden Speed Zones (`2×`)** — Periodic overdrive sectors that accelerate the spinning ring and double turn points when snapped on target.
- **Endless Mode** — Escalating color tiers + 7 passive micro-roguelike perks unlocked every 10 rings.
- **Daily Ring Mode & Streak (`🔥`)** — Deterministic 25-ring daily seed, Daily Streak tracker with 1-day Streak Freeze (`❄️`), and 1-tap text + **PNG Score Card** sharing (`navigator.share` / download).
- **Offline-First Leaderboard & Milestones (`🏆`)** — Persistent local high scores ranked against seeded Endless & Daily rivals, plus 6 milestones that unlock bonus themes.
- **Installable Android PWA** — Fullscreen standalone `manifest.json` + offline Service Worker caching (`sw.js`).
- **5 Themes** — *Midnight Neon*, *Zen Wood*, *Solar Paper*, plus unlockable *Cyber Glass* and *Sakura Ink*.

## Build Native Android App (Capacitor)
```bash
npm install
npm run android:sync
npm run android:open   # Opens android/ in Android Studio to build signed .aab / .apk
```

- **App ID:** `com.micmuz.snapring`
- **Play Store Kit & Assets:** See `PLAY_STORE_KIT.md`, `privacy.html`, and `store-assets/`.

## Run Locally
Serve the directory with any static file server, for example:

```bash
python -m http.server 4173
```

Then open http://localhost:4173 in your browser.
