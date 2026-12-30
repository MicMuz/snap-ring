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
- **Daily Ring Mode** — Deterministic 25-ring daily seed with 1-tap spoiler-free emoji share cards.
- **Offline-First Leaderboard (`🏆`)** — Persistent local high scores ranked against seeded Endless & Daily rivals with custom player tags.
- **Installable Android PWA** — Fullscreen standalone `manifest.json` + offline Service Worker caching (`sw.js`).
- **3 Switchable Themes** — *Midnight Neon*, *Zen Wood*, and *Solar Paper*.

## Run Locally
Serve the directory with any static file server, for example:

```bash
python -m http.server 4173
```

Then open http://localhost:4173 in your browser.
