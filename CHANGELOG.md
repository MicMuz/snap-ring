# Changelog

All notable changes to **SNAP RING** are documented here. Every `.1` release ships a concrete feature or platform upgrade.

## [1.0.0] — 2026-12-31 (Official Public Release)
- **Production Release Version:** Rebased public `versionName` to **`1.0.0`** (keeping Android `versionCode` strictly monotonic at **`32`** for seamless in-place updates and Google Play Console compliance).
- Includes all features from internal milestones `v1.0`–`v10.8.0`: 10 game modes (Endless, Basic Classic, Journey, Rhythm Sweeper, Daily, Weekly, Blitz 60s, Connected Boss Rush, 30 Puzzles, Zen), Ring Zone & Supernova, Rank Grades (`S+`–`C`), 8 themes, 25-iteration studio audio with 6 stereo WAV stems, visual SVG tutorial, Match Preview toggle, zero-bounce crisp snaps, and fixed debug signing keystore.
- Synced `package.json`, `android/app/build.gradle` (`versionCode 32`, `1.0.0`), `sw.js` (`snap-ring-v46`), `exportSave()`, and `store/LISTING.md`.

## [10.8.0] — 2026-12-31
- **Visual Tutorial — How Rings Clear (`#help-dialog`):**
  - Added a 3-card SVG visual diagram showing all 3 valid clear types: **BESIDE** (3+ side-by-side around the same ring), **STACKED** (3+ overlapping in the same slice), and **BOTH / L-SHAPE** (any connected touching group).
  - Added a concise 3-step guide (Spin & Tap, Pop & Collapse, Danger Line at Layer 9) plus an updated first-tap hint (`TAP TO SNAP • 3+ BESIDE OR STACKED`).
  - Auto-shows once on first launch (`snapring_seen_tutorial`) and remains accessible anytime via `?` or `H`.
- Bumped `package.json`, `build.gradle` (`versionCode 31`), `sw.js` (`snap-ring-v45`), and `exportSave()` to **`10.8.0`**.

## [10.7.2] — 2026-12-31
- **Removed Annoying Snap Bounce:** Replaced the heavily underdamped radial spring physics (`curLayerVel`, damping ratio `ζ ≈ 0.087` that caused arcs to overshoot and wobble on every tap) with a crisp, frame-rate-independent exponential ease-out landing (`1 - Math.exp(-22 * dt)`) — **zero overshoot, zero wobble**. Also toned down initial landed arc scale from `1.14` to a subtle `1.03`.
- Bumped `package.json`, `build.gradle` (`versionCode 30`), `sw.js` (`snap-ring-v44`), and `exportSave()` to **`10.7.2`**.

## [10.7.1] — 2026-12-31
- **Fixed Debug Signing Keystore (`android/app/debug.keystore`):** Wired `signingConfigs.debug` to a consistent repository debug keystore so GitHub Actions and local debug APKs always share the same signing certificate. After one clean install, all future debug APK updates install **in-place without uninstalling**. (Release AAB signing remains strictly isolated via `SNAPRING_KEYSTORE_PATH` env secrets.)
- **Basic Mode Share Card Label:** Updated `shareScoreCardImage()` to label Basic mode PNG cards as `"BASIC CLASSIC"` instead of `"ENDLESS RUN"`.
- Bumped `package.json`, `build.gradle` (`versionCode 29`), `sw.js` (`snap-ring-v43`), and `exportSave()` to **`10.7.1`**.

## [10.7.0] — 2026-12-31
- **Basic Mode (Original Classic Prototype):** Added a new **`Basic`** mode pill (`#mode-basic`) and dedicated **`Basic`** leaderboard tab (`#lb-tab-basic`, `snapring_lb_basic`, `BASIC-RIVALS-V1`, `snapring_best_basic`). Plays like the very first pure SNAP RING prototype — concentric color-arc stacking & 3+ cascades up to the 9-layer Danger Line with **no Locks, Bombs, Boss Rings, Reverse/Ghost twists, Golden Speed Zone, Perks, or Ring Zone**.
- Bumped `package.json`, `build.gradle` (`versionCode 28`), `sw.js` (`snap-ring-v42`), and `exportSave()` to **`10.7.0`**.

## [10.6.0] — 2026-12-31
- **Match Preview Toggle (`Settings`):** Added a persistent **Match Preview** ON/OFF toggle (`#btn-match-preview`, `snapring_match_preview`, default `ON`) in Settings so players can disable the pulsing white 3+ match preview outlines on the inner board if preferred. Skipping `previewMatchingSectors()` when OFF also saves per-frame work.
- Bumped `package.json`, `build.gradle` (`versionCode 27`), `sw.js` (`snap-ring-v41`), and `exportSave()` to **`10.6.0`**.

## [10.5.2] — 2026-12-31
- **Audit Polish Fixes:**
  - Added `cancelScheduledValues(now)` before `delayL.delayTime` and `delayR.delayTime` `setTargetAtTime` calls in `audio.js` (`setMusicState`) for artifact-free tempo-synced delay transitions on quick BPM shifts.
  - Added dedicated Leaderboard UI tabs (`Journey`, `Rhythm`, `Blitz`, `Zen`) in `index.html` and wired them in `game.js` (`renderLeaderboard`, click handlers, and direct active-mode opening).
  - Added distinct deterministic rival seeds and calibrated score tables for `journey`, `rhythm`, `blitz`, and `zen` in `getRivals()`.
  - Bumped `package.json`, `build.gradle` (`versionCode 26`), `sw.js` (`snap-ring-v40`), and `exportSave()` to **`10.5.2`**.

## [10.5.1] — 2026-12-31
- **v10.5 Audit Fixes:**
  - Wired `sound.playAimStart()` (`SD-22`) to the `false → true` transition of Hold-to-Aim (`aimSlowActive`) in `game.js`.
  - Added `cancelScheduledValues(now)` before `setTargetAtTime` in `audio.js` (`setMusicState`, `setMusicEnabled`, `setMusicVolume`, `setSfxEnabled`, `setSfxVolume`) so lookahead filter breathing and ducking ramps never override Ring Zone (`780 Hz`), Pause (`1100 Hz`), or Music Mute.
  - Isolated per-mode personal leaderboard storage keys for `journey`, `rhythm`, `blitz`, and `zen` in `getLbStorageKey()` so they no longer mix into `snapring_lb_endless`.
  - Included `state === "paused"` in `updateFeverHud()`'s `setMusicState({ paused })` call, explicitly mapped `aurora` to `ambient-ocean.wav` in `_pickAmbientStem()`, and clamped `setSfxEnabled()`'s gain floor to `0.0001`.
  - Bumped `package.json`, `build.gradle` (`versionCode 25`), `sw.js` (`snap-ring-v39`), and `exportSave()` to **`10.5.1`**.

## [10.5.0] — 2026-12-31
- **5 Sound Design Iterations (`SD-21`–`SD-25` in `audio.js`):**
  - **`SD-21` — Theme-Scale Stereo Opening Fanfare (`playStartupChime`):** Quantized startup jingle to the active theme's scale with a warm sub-root anchor and `-0.45 → +0.45` stereo spread.
  - **`SD-22` — Bullet-Time Focus Lock (`playAimStart`):** Added dual-harmonic glassy octave shimmer when activating Hold-to-Aim.
  - **`SD-23` — Twist Foley & Danger Sonar (`playReverseFlip`, `playGhostPhase`, `playDangerPulse`):** Added L→R directional stereo sweep on Reverse Spin, detuned `±7 cents` stereo shimmer on Ghost Rings, and a crisp `880 Hz` sonar ping layered on Danger heartbeat thumps for phone-speaker clarity.
  - **`SD-24` — Scale-Quantized Perfect Snap & 3-Voice Game Over Pad (`playPerfectSnap`, `playGameOver`):** Quantized Perfect Snap chimes to the live theme scale with a `14ms` sparkle transient, and upgraded Game Over to a lush 3-voice descending minor-9th synth pad.
  - **`SD-25` — Rhythm/Journey Downbeat Filter Breathing (`_playMusicStep`):** Added gentle rhythmic downbeat filter breathing (`3600 → 5200 Hz`) in Rhythm and Journey modes; bumped Android `versionCode 24` (`10.5.0`) and `sw.js` (`snap-ring-v38`).

## [10.0.1] — 2026-12-31
- **v10.0 Audit Fixes:**
  - Fixed `worldKind` ambient particle theme matching in `render()` to use `THEME_ORDER[themeIdx]` (`ocean`, `sakura`, `ember`, `cyber`, `aurora`) so all 5 atmospheric themes display their custom bubbles, petals, embers, and starfields outside Journey Mode.
  - Persisted and restored `runPerfectSnaps`, `runOnBeatSnaps`, `runSupernovas`, and `nextIncomingColors` in `saveCurrentRun()` / `restoreSavedRun()`.
  - Synced `package.json`, `build.gradle` (`versionCode 23`), `sw.js` (`snap-ring-v37`), and `exportSave()` to **`10.0.1`**.

## [10.0.0] — 2026-12-31
- **SNAP RING 10.0 Landmark Edition:**
  - **🏆 Post-Run Rank Grade (`S+ / S / A / B / C`) & Rhythm Telemetry:** Added pure `computeRunRank()` in `game-core.js`, live Perfect/On-Beat/Supernova counters, a glowing Rank Badge + telemetry bar in `#gameover-dialog`, stamped Rank badge on PNG Share Cards & Share Text, and a major-9th stereo `playRankFanfare()` for `S` / `S+` runs.
  - **⚡ Tactical `NEXT` Ring Preview:** Pre-generates the next incoming ring and renders a sleek mini concentric `NEXT` preview ring in the top-right corner of the canvas (*Tetris Effect*-style lookahead for 2-step cascades & Ring Zone setups).
  - **🌌 8th Flagship Theme — `Aurora Prism`:** Added iridescent cosmic teal/gold/violet `aurora` theme + C-Lydian synth kit in `audio.js`, completing a balanced 8-card 2×4 theme grid in Settings.
  - **🎯 Live Center Core Readout:** Displays `⚡ZONE`, `🔥2×`, or `♪×N` Groove right inside the center core orb so players never have to look away from the board.
  - **🐛 Journey Theme Transition Fix:** Fixed `applyThemeByKey()` to index `THEME_ORDER` cleanly so Journey chapters morph palettes without error.
  - Added `computeRunRank()` unit tests (`19/19` passing); bumped Android `versionCode 22` (`10.0.0`) and `sw.js` (`snap-ring-v36`).

## [9.0.1] — 2026-12-31
- **Full-Codebase Audit Fixes (All 8 Issues Resolved):**
  - Fixed Journey Mode 50/50 victory dialog copy (`"JOURNEY COMPLETE!"` / `"All 5 Worlds Harmonized!"` / `50/50`).
  - Added automatic Ring Zone detonation bailout if a snap hits layer `9` while `zoneTimer > 0`.
  - Cleared Ring Zone visual/audio state (`zoneTimer = 0`, `body.zone-active`, `zone: false, bpm: 0`) on Game Over.
  - Persisted & restored `zoneMeter`, `grooveStreak`, `currentBoss`, active Journey chapter theme, and Journey/Rhythm mode pills in `saveCurrentRun()` / `restoreSavedRun()`.
  - Added dedicated `bestJourney` (`snapring_best_journey`) and `bestRhythm` (`snapring_best_rhythm`) high scores in `saveBest()` and `updateHUD()`.
  - Added accurate Journey & Rhythm Sweeper labels in `buildShareText()` and `shareScoreCardImage()`, and mapped Leaderboard `🏆` tab fallback cleanly for Journey/Rhythm.
  - Auto-marked post-collapse 3+ clusters in `sweepRhythmSector()` so Rhythm Sweeper chains seamlessly.
  - Synced `package.json`, `build.gradle` (`versionCode 21`), `sw.js` (`snap-ring-v35`), and `exportSave()` to **`9.0.1`**.

## [9.0.0] — 2026-12-31
- **20-Iteration Studio Sound Design Overhaul (`audio.js`):**
  - **Master Bus & Spatial FX (SD-1..SD-3, SD-20):** Upgraded mono delay to a **tempo-synced stereo ping-pong shimmer delay**, added a **`+2.5 dB` 5.5 kHz master air high-shelf EQ** before the compressor, and added **Ring Zone `0.86×` WAV ambient pitch-drop** for true slow-motion time-warp audio.
  - **Adaptive Music Groove (SD-4..SD-7):** Added chorus-detuned stereo chord pads (`±5 cents`), layered transient click + sub-sine kick drum, tone+noise hybrid backbeat snare on beats 2 & 6, and bar-end open hi-hat turnaround accents.
  - **Core & Cascade SFX Craft (SD-8..SD-14):** Added sub-thump snap harmonics, **theme-scale quantized `playPop()` synaesthesia** (Hirajoshi in Sakura, A-minor in Cyber, B-minor in Ocean), `5+` cluster sub-octave bloom, dual-harmonic crystal lock cracks, `58 Hz → 26 Hz` cinematic bomb sub-drops, stereo Core Clear fanfares, and micro-transient tactile UI clicks.
  - **Rhythm, Ring Zone & Boss Audio (SD-15..SD-19):** Added descending filter sweep on Zone enter, 90ms riser + stereo-fanned 7-voice Supernova detonation chord, stereo-alternating `playBeatSnap()` chimes, *Lumines*-style scale-quantized `playSweepSlice()` riffs, and metallic shield clang/shatter layers on Connected Boss hits.
  - Synced `package.json`, `build.gradle` (`versionCode 20`), `sw.js` (`snap-ring-v34`), and `exportSave()` to **`9.0.0`**.

## [8.0.0] — 2026-12-31
- **Rhythm & Effects Iteration 10 — Connected Boss Telegraph Halo, Unit Tests & `v8.0.0` Release:**
  - Added a pulsing crimson **Boss Attack Telegraph Ring** around the Danger Line in Connected Boss Rush when `currentBoss.turnsUntilAttack === 1`, giving players a clear visual window to trigger Ring Zone or Hold-to-Aim.
  - Added unit tests for `computeBeatBonus()` (`18/18` passing) and synced `package.json`, `build.gradle` (`versionCode 19`), `sw.js` (`snap-ring-v33`), and `exportSave()` to **`8.0.0`**.

## [7.9.0] — 2026-12-31
- **Rhythm & Effects Iteration 9 — `PERFECT BEAT!` Timing Grades & `computeBeatBonus()`:**
  - Upgraded On-Beat snapping with pure `computeBeatBonus()` in `game-core.js`: tight `PERFECT` hits (`≤ 57ms`) award `1.5×` Groove points (`♪ PERFECT BEAT!`) and `+12%` Zone meter vs `GOOD` (`♪ ON BEAT!`, `+8%`).

## [7.8.0] — 2026-12-31
- **Rhythm & Effects Iteration 8 — Fever Prismatic Spectrum & Supernova 16-Ray Starburst:**
  - Upgraded the 12-bar circular spectrum ring to cycle prismatic HSL rainbow hues during Fever Mode.
  - Added a 16-ray radial **Supernova Starburst** + `85ms` dramatic hit-stop on Ring Zone detonation.

## [7.7.0] — 2026-12-31
- **Rhythm & Effects Iteration 7 — Groove Milestone Chord Swells & 4-Beat Sub-Bass Arena Pulse:**
  - Added `playGrooveMilestone()` harmonic 3-voice chord swells at `3×`, `5×`, and `8×` consecutive On-Beat snaps.
  - Added a soft outer-arena downbeat halo on beat 1 of every 4-beat bar in Rhythm, Journey, and Fever states.

## [7.6.0] — 2026-12-31
- **Rhythm & Effects Iteration 6 — Inward-Converging Beat Metronome Ring:**
  - Added a sleek inward-collapsing metronome timing ring around the core that flashes bright white-gold inside the `±115ms` On-Beat sweet spot for intuitive visual rhythm play.

## [7.5.0] — 2026-12-31
- **Rhythm & Effects Iteration 5 — Chapter Morph Harmonics, Unit Tests & `v7.5.0` Release:**
  - Added lush pentatonic `playChapterMorph()` arpeggio and `playZoneTick()` countdown heartbeat in `audio.js`.
  - Added unit test for `computeSweepScore()` (`17/17` passing) and synced `package.json`, `build.gradle` (`versionCode 18`), `sw.js` (`snap-ring-v32`), and `exportSave()` to **`7.5.0`**.

## [7.4.0] — 2026-12-31
- **Rhythm & Effects Iteration 4 — Ring Zone Overdrive Visuals & Countdown Heartbeat:**
  - Added a golden-violet circular **Zone Drain Arc** around the outer Danger Line during Ring Zone so remaining time is readable without looking away from the board.
  - Added shimmering **energy tether arcs** pulling frozen golden clusters toward the core, plus a rising **final-2s heartbeat tick** before Supernova detonation.

## [7.3.0] — 2026-12-31
- **Rhythm & Effects Iteration 3 — Rhythm Sweeper Wedge Trail & Wave-Combo Escalation:**
  - Added a luminous fading `0.42 rad` cyan wedge trail behind the Rhythm Sweeper arm (*Lumines*-style visual readability).
  - Added consecutive-sector **Wave Combo** escalation (`🎵 WAVE ×N!`) powered by pure `computeSweepScore()` in `game-core.js` with rising pentatonic slice chimes.

## [7.2.0] — 2026-12-31
- **Rhythm & Effects Iteration 2 — 12-Bar Beat-Reactive Spectrum Ring & Groove Aura:**
  - Added a 60fps 12-bar circular audio-reactive spectrum visualizer hugging the core, locked to the live BPM beat clock and Fever/Zone intensity.
  - Ignited a glowing cyan **Groove Flow Aura** halo around the core at `3+` consecutive On-Beat snaps.

## [7.1.0] — 2026-12-31
- **Rhythm & Effects Iteration 1 — Live Journey World Ambient Particles:**
  - Added a zero-GC pooled 26-particle beat-reactive ambient world renderer behind the board that adapts live to each Journey chapter (*Deep Ocean* bubbles, *Sakura Drift* petals, *Neon City* streaks, *Solar Ember* sparks, *Supernova* radial warp starfield).

## [7.0.0] — 2026-12-31
- **Rhythm & Effect Update (Inspired by *Tetris Effect: Connected* & *Lumines*):**
  - **⚡ RING ZONE (Bullet-Time Freeze & Supernova Detonation):** Cascades, Perfect Snaps, and On-Beat Snaps charge a `0–100%` Zone meter (`#btn-zone` / `X`). Activating Ring Zone slows spin to `0.45×`, sweeps music into a cosmic low-pass filter, and freezes matched clusters in gold until detonation (`✨ SUPERNOVA ×N!`).
  - **♪ On-Beat Snapping & Musical Synaesthesia:** Live BPM beat-pulse ring around the core synced to `audio.js`. Snapping within `±115ms` of the quarter-note triggers `♪ ON BEAT!`, builds a Groove streak, plays scale-quantized harmonic chimes (`playBeatSnap()`), and charges extra Zone meter.
  - **🌌 Journey Mode (`#mode-journey`):** 5 seamless audio-visual chapters in one 50-ring run (*Deep Ocean 82 BPM → Sakura Drift 94 BPM → Neon City 108 BPM → Solar Ember 118 BPM → Supernova 128 BPM*) that live-morph themes, BPM, ambient stems, and chapter particles mid-run.
  - **🎵 Rhythm Sweeper Mode (`#mode-rhythm`):** Matched clusters lock and pulse instead of popping instantly; a glowing radial beat-sweeper arm rotates `1 bar = 360°`, slicing marked clusters on the beat with percussive synth stabs (`playSweepSlice()`).
  - **👑 Connected Boss Battles + 💓 Beat Haptics:** Upgraded Boss Rush with 6 Zodiac Bosses (*Aries Core* → *Cosmic Orion*), live Boss HP bar, telegraphed rhythmic attacks every 4 rings, `2.5×` Zone Barrage damage, and a PS5 DualSense-inspired **Beat Haptics** toggle in Settings.
  - Added unit tests for `getJourneyChapter()`, `getZodiacBoss()`, and `evaluateBeatTiming()` (`16/16` passing); bumped Android `versionCode 17` (`7.0.0`) and `sw.js` (`snap-ring-v31`).

## [6.0.0] — 2026-12-31
- **Game Design Iteration 5 — Audio Polish, Unit Tests & v6.0.0 Release:**
  - Fixed Web Audio startup chime resume race in `audio.js`: `_introPlayed` now triggers only once `ctx.state === "running"` or after `ctx.resume()` resolves.
  - Restored `setSpeedPreset()` and smooth `_rampAmbientVolume()` transitions in `audio.js`, syncing ambient WAV `playbackRate` (`0.94×` Chill / `1.0×` Normal / `1.08×` Turbo).
  - Added harmonic `playPerfectSnap()` chime in `audio.js`.
  - Added unit tests for `getSnapPrecision()` and `previewMatchingSectors()` in `tests/game-core.test.mjs` (`13/13` passing).
  - Synced `package.json`, `android/app/build.gradle` (`versionCode 16`), `sw.js` (`snap-ring-v30`), and `exportSave()` to **`6.0.0`**.

## [5.9.0] — 2026-12-31
- **Game Design Iteration 4 — Boss Ring Clear Rewards & Speed Zone Streak:**
  - Clearing a **Golden Boss Ring** now awards `+350 BOSS BONUS`, ignites/extends Fever (`+3.5s`, minimum `5.5s`), and adds `+4s` in Blitz 60s.
  - Hitting consecutive **Golden Speed Zones** builds `zoneStreak`, awarding `+100 × streak` bonus points and `⚡ ZONE STREAK ×N!` floaters (resets on miss or new run).

## [5.8.0] — 2026-12-31
- **Game Design Iteration 3 — Danger Adrenaline 1.5× Risk-Reward:**
  - Scoring while stacked high (`layers 7–8` of `9`) in Endless, Daily, Weekly, or Boss Rush activates an `⚡ ADRENALINE 1.5×!` score multiplier, rewarding bold high-stack play alongside Clutch Saves.

## [5.7.0] — 2026-12-31
- **Game Design Iteration 2 — Live 3+ Match Preview Highlight:**
  - Added pure `previewMatchingSectors()` in `game-core.js` to project exact 3+ cluster pops for the incoming ring's live orientation (disabled during Ghost twist).
  - Softly pulse-outlines existing board cells that will pop and highlights true 3+ cluster landing slots in bright white in the Ghost Drop Preview.

## [5.6.0] — 2026-12-31
- **Game Design Iteration 1 — Perfect Snap Alignment Bonus:**
  - Added `getSnapPrecision()` in `game-core.js`; snapping within `< 0.14 rad` of exact sector center awards `✨ PERFECT! +75` (doubled in Fever), refills `+20%` Hold-to-Aim `aimCharge`, spawns a gold micro-ripple, and plays a crisp `playPerfectSnap()` chime.

## [5.5.0] — 2026-12-31
- **Opening Sound & Full Soundtrack Overhaul:**
  - Enabled `setMediaPlaybackRequiresUserGesture(false)` in `MainActivity.java` so Android launches immediately with audio + added global first-gesture unlock on web.
  - Added lush 5-note `playStartupChime()` opening jingle triggered on game open.
  - Significantly upgraded music fullness in `audio.js`: boosted overall music & WAV ambient bed levels, opened `musicFilter` cutoff (`4400–6800 Hz`), added crisp backbeat snare/clap on beats 2 & 6, routed kicks/snares/hi-hats past the lowpass filter for sparkle, added 3-voice chord pads, punchier bass groove, and stronger stereo melody.

## [5.4.1] — 2026-12-31
- **Danger Line Raised to 9 Layers (`MAX_LAYERS = 9`):**
  - Increased board capacity from `7` to `9` stacked layers before Game Over (warning glow triggers at layer `8`).
  - Scaled PNG score card ring width dynamically (`Math.floor(136 / MAX_LAYERS)`) so all 9 rings frame cleanly.
  - Synced `package.json`, `build.gradle` (`versionCode 14`), `sw.js` (`snap-ring-v28`), and `exportSave()` to **`5.4.1`**.

## [5.4.0] — 2026-12-31
- **Full-Codebase Audit Fixes (All 7 Remaining Edge Cases Resolved):**
  - Started studio WAV ambient stems on first user tap inside `SoundEngine.unlock()` (`audio.js`) for reliable mobile/Android WebView autoplay unlock.
  - Added dedicated adaptive BPM curves for `rush`/`blitz` (`114 BPM`) and `puzzle` (`86 BPM`) in `audio.js`.
  - Enabled Puzzle Boss Rings (`isBoss: Boolean(def.isBoss)`) for stages `#15`, `#21`, `#24`, `#26`, `#29`, and `#30` in `game.js`.
  - Unpaused music cleanly after choosing a Perk (`populatePerkChoices`) and after clicking `"⚡ Save Run"` (`btnSaveRun`, which also restarts `replay.start()`).
  - Synced persisted `speedPreset` into `sound.setSpeedPreset()` on startup.
  - Added `helpDialog` and `pauseDialog` to the dialog `returnValue` reset loop.
  - Synced `package.json`, `build.gradle` (`versionCode 13`), `sw.js` (`snap-ring-v27`), and `exportSave()` to **`5.4.0`**.

## [5.3.3] — 2026-12-31
- **Mode Scoring, Game Over Copy & Share Card Fixes:**
  - Fixed `saveBest()` to persist `bestBlitz` (`snapring_best_blitz`) and `bestRush` (`snapring_best_rush`) separately and prevent Blitz/Rush/Zen/Puzzle runs from overwriting `bestEndless`.
  - Fixed Weekly Challenge victory dialog to show `"WEEKLY CHALLENGE CLEARED!"`, `"You Beat This Week's Ring!"`, and `50/50` rings.
  - Hidden the `"⚡ Save Run"` button on Blitz 60s timeout.
  - Added accurate Blitz, Boss Rush, and Puzzle labels to `buildShareText()` and `shareScoreCardImage()`, and generated `shareText` before advancing `puzzleStageIdx`.
  - Synced `package.json`, `build.gradle` (`versionCode 12`), `sw.js` (`snap-ring-v26`), and `exportSave()` to **`5.3.3`**.

## [5.3.2] — 2026-12-31
- **State Persistence & Streak Reset Fixes:**
  - Reset `currentRunStreak = 0` inside `resetGame()` so scoring streaks never leak across retries.
  - Persisted and restored `blitzTimer`, `puzzleStageIdx` (clamped to valid range), and `currentRunStreak` inside `saveCurrentRun()` / `restoreSavedRun()`.
  - Added dedicated `"Boss Rush • Back-to-back Bomb & Boss Waves"` footer text in `renderLeaderboard()`.
  - Synced `exportSave()`, `package.json`, `build.gradle` (`versionCode 11`), and `sw.js` (`snap-ring-v25`) to **`5.3.2`**.

## [5.3.1] — 2026-12-31
- **5-Pass Code Review Fixes & Hardening:**
  - **Animation Timing:** Increased score `.bump` removal timeout from `170ms` → `250ms` so the `240ms` `scoreElastic` spring completes cleanly.
  - **Memory Caps:** Added `MAX_FLOATERS = 24` and `MAX_BEAT_PULSES = 18` bounds alongside `MAX_PARTICLES = 140`.
  - **Security:** Assigned leaderboard `row.name` via `textContent` instead of raw `innerHTML` interpolation.
  - **Version Sync:** Updated `exportSave()` backup metadata version to `5.3.1` (matching `package.json`, `build.gradle` `versionCode 10`, and `snap-ring-v24`).

## [5.3.0] — 2026-12-31
- **Danger Line Glow, Hint Chime & Reduced-Motion Accessibility:**
  - **Graphics (`game.js`):** Pulsing crimson Danger Line warning halo around `dangerR` whenever any sector reaches `MAX_LAYERS - 1` (excluded in Zen/Blitz).
  - **Audio (`audio.js`, `game.js`):** Added crystalline two-note `playHint()` sparkle chime for Puzzle Hint feedback.
  - **Accessibility & Polish (`style.css`):** Added `@media (prefers-reduced-motion: reduce)` support disabling intense looping animations/transitions for motion-sensitive players.

## [5.2.0] — 2026-12-31
- **Deep Graphics, Sound, Animation & FX Polish Pass:**
  - **Floating Score Popups (`game.js`):** Added crisp dark halo outline (`strokeText`) + boosted glow blur so score popups pop cleanly over bright rings.
  - **Pause / Resume Audio Cues (`audio.js`, `game.js`):** Added soft descending `playPause()` and ascending `playResume()` glass tones wired to Pause modal transitions.
  - **Fever Stage Vignette & Bar Shimmer (`style.css`):** Added pulsing golden inner stage vignette during Fever Mode, animated sheen across `#xp-fill` and `.pace-fill.beaten`, and unified tactile `:active` scale feedback on pills, skin cards, and buttons.

## [5.1.0] — 2026-12-31
- **25-Pass Graphics, Sound, Animation, Music & FX Polish:**
  - **Graphics & Arena:** Mode-adaptive radial backdrop glows (`rush`, `zen`, `blitz`, `puzzle`, `fever`), dashed precision warning lane ring, rotating golden orbital sparks on active Boss Rings, and faster crimson/gold stardust motes.
  - **FX & Particles:** Activated spinning `shard` and `diamond` particle variety in `spawnParticles()` (within `MAX_PARTICLES = 140`).
  - **Animations & UI:** Elastic `.score-value.bump` spring with glow, breathing `.fever-chip` glow during Fever Mode, springy toast transition, dialog backdrop fade-in, and crisp `:focus-visible` outlines.
  - **Sounds & Music:** Smooth ambient stem volume crossfade (`_rampAmbientVolume`), speed-preset music `playbackRate` coupling (`0.94×` Chill / `1.0×` Normal / `1.08×` Turbo), and deeper `65.41 Hz` sub-octave brass harmonic on `playBossAppear()`.

## [5.0.0] — 2026-12-31
- Major progression & UX milestone (`versionCode 6`, `versionName "5.0.0"`, `snap-ring-v20`).
- Verified `11/11` unit tests, smoke checks, Android sync, fresh **29 MB** APK build, and live CI.

## [4.9.0] — 2026-12-31
- Live mobile browser QA verification (`390×844`) for Pause modal, Quests tab, Level/XP banner, and Speed Presets.

## [4.8.0] — 2026-12-31
- Added unit tests for `progression.js` (`getDailyQuests`, `getLevelFromXp`, `SPEED_PRESETS`) — **11/11 passing**.

## [4.7.0] — 2026-12-31
- Added `playLevelUp()` celebratory arpeggio fanfare in `audio.js` with music ducking and haptics.

## [4.6.0] — 2026-12-31
- Added clean simulation pause freeze in `loop()` keeping the canvas sharp behind the Pause dialog.

## [4.5.0] — 2026-12-31
- Added **Spin Speed Presets** (`Chill 0.8×`, `Normal 1.0×`, `Turbo 1.28×`) in Settings, applied live to ring rotation.

## [4.4.0] — 2026-12-31
- Added **In-Game Pause Button (`⏸`) & Pause Menu Modal** (`Resume`, `Restart`, `Settings`, `P` shortcut, Android back button support).

## [4.3.0] — 2026-12-31
- Added **Player Level & XP Progression** (`LV X`, animated XP progress bar in Settings & Quests footer, persistent `snapring_total_xp`).

## [4.2.0] — 2026-12-31
- Added **Daily Quests System** (`progression.js`, **Quests** tab `#lb-tab-quests`) — 3 rotating deterministic quests/day with live progress bars and XP rewards.

## [4.1.0] — 2026-12-31
- Verified all three `v4.0.0` GitHub Actions workflows green (`AAB` `2m30s`, `APK` `2m55s`, `Pages` `1m37s`).

## [4.0.0] — 2026-12-31
- Flagship QA-verified release (`versionCode 5`, `versionName "4.0.0"`, `snap-ring-v19`).
- Re-verified mobile `390×844` layout, unit tests, smoke checks, Android sync, fresh **29 MB** APK build, and live CI.

## [3.9.0] — 2026-12-31
- **Mobile Portrait QA Fixes:** Eliminated all horizontal overflows at `390×844` (two-row `.hud` with scrollable mode strip & pinned icon buttons, wrapping Puzzle footer so `Hint`/`Undo`/`Retry`/`Settings` never clip, stacked scrollable Leaderboard tabs, full-width 7th Theme card, left-aligned Help rows, sleek dark modal scrollbars, and non-overlapping dark-glass toasts that clear immediately on mode switch).

## [3.8.0] — 2026-12-31
- **Boss Rush Audio Mix:** Brighter adaptive filter cutoff (`2850 Hz`) and boosted target gain during Boss Rush waves (`audio.js`).

## [3.7.0] — 2026-12-31
- **Visual & Polish Pass:** Refined dialog scrollbars, toast backdrop blur, and clean mobile touch target spacing (`style.css`).

## [3.6.0] — 2026-12-31
- **Expanded Milestones (10 total):** Added *Boss Slayer* (`boss_wave_3`), *Chain Master* (`streak_10`), *Puzzle Adept* (`puzzle_10`), and *Star Collector* (`puzzle_master`).

## [3.5.0] — 2026-12-31
- Full QA pass: unit tests (`30` puzzle stages), smoke checks (`90` DOM IDs), Android sync, fresh 29 MB APK build, and live CI verification.

## [3.4.0] — 2026-12-31
- Added **Puzzle Pack #3 (Stages 25–30)** bringing total hand-crafted puzzles to **30 stages**, plus `DONE ✓` completion badge on the rotating **Daily Puzzle** card.

## [3.3.0] — 2026-12-31
- Added **Save Data Backup (Export & Import JSON)** inside Settings to back up and restore all `snapring_*` scores, streaks, stars, themes, and stats.

## [3.2.0] — 2026-12-31
- Added pulsing golden-crimson **Boss Rush Core Aura** and desktop/web keyboard shortcuts (`R` restart, `H`/`?` guide, `Z` puzzle undo, `I` puzzle hint).

## [3.1.0] — 2026-12-31
- Verified all three `v3.0.0` GitHub Actions workflows green (`Build Android Release AAB`, `Build Android Debug APK`, `pages-build-deployment`).

## [3.0.0] — 2026-12-30
- Flagship release bumping package, PWA manifest, Service Worker (`snap-ring-v17`), and Android `versionCode 3` / `versionName "3.0.0"`.
- Full automated verification pass (unit tests, smoke checks, headless browser check, and 29 MB APK build).

## [2.9.0] — 2026-12-30
- Added tagged release Android App Bundle (`.aab`) CI workflow ([build-aab.yml](.github/workflows/build-aab.yml)) with env-var signing support for Google Play.

## [2.8.0] — 2026-12-30
- Added automated smoke test suite (`tests/smoke-check.mjs`) validating JSON configs, DOM ID references, Service Worker assets, and studio WAV stems; wired `npm run test:all` into CI.

## [2.7.0] — 2026-12-30
- Added Play Store Launch Kit ([store/LISTING.md](store/LISTING.md)), 1024×500 feature graphic, and real mobile UI screenshots under `store/screenshots/`.

## [2.6.0] — 2026-12-30
- Added **Custom Player Badge / Avatar Picker** in Settings (Classic, Rocket, Crown, Volt, Prism, Blaze) displayed alongside your tag on leaderboards.

## [2.5.0] — 2026-12-30
- Added **Consecutive Scoring Streak Tracker & Milestone Bonuses** (bonus points + floaters at 5×, 10×, and 25× streaks) plus **Best Streak** and **Boss Rush Best** tiles in Stats.

## [2.4.0] — 2026-12-30
- Added **How-to-Play Visual Guide Modal** (`#btn-help` / `#help-dialog`) explaining controls, Wild Prism, Bomb Arc, Lock Ice, Boss Rings, and Fever Mode.

## [2.3.0] — 2026-12-30
- Added **Interactive Puzzle Hint** (`#btn-hint`) in Puzzle mode to pulse the matching target sector and display the stage clue.

## [2.2.0] — 2026-12-30
- Added **Boss Rush Mode** (`#mode-rush`) with back-to-back Bomb & Golden Boss waves, persistent high score, and dedicated **Rush** leaderboard tab.

## [2.1.0] — 2026-12-30
- Added Puzzle Pack #2 (**24 stages total**), rotating **Daily Puzzle**, 1-tap **Puzzle Undo**, live **PB/Rival Pace Bar**, **Quick Theme Picker grid**, and **6 seamless stereo WAV soundtrack stems** (25 MB real audio; 29 MB APK).

## [2.0.0] — 2026-12-30
- Added **12-stage Puzzle Pack**, **WebM Replay Clip Export**, cached theme colors for steady 60 FPS, and `MAX_PARTICLES = 140` cap.

## [1.x] — 2026-12-30
- Core 6-sector concentric ring cascade gameplay, Endless / Daily / Weekly / Blitz 60s / Zen modes, adaptive procedural music & SFX, 7 themes, Core Skins, Friend Challenges, accessibility toggles, mid-run auto-save, Capacitor plugins, unit tests, and automated CI builds.
