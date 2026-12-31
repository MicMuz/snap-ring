// Zero-asset synthesized ASMR audio engine, adaptive procedural music & Android haptics

const PENTATONIC = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98 // G6
];

// Scale frequencies per theme (base octave C4/D4 region for music + arp)
const THEME_KITS = {
  neon: {
    wave: "sine",
    overWave: "triangle",
    snapFreq: 340,
    filterHz: 3200,
    decay: 0.24,
    padWave: "triangle",
    notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99], // C major pent
    bass: [130.81, 146.83, 110.0, 98.0] // C - D - A - G
  },
  wood: {
    wave: "triangle",
    overWave: "sine",
    snapFreq: 270,
    filterHz: 1750,
    decay: 0.19,
    padWave: "sine",
    notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [130.81, 110.0, 146.83, 98.0]
  },
  paper: {
    wave: "sine",
    overWave: "sine",
    snapFreq: 400,
    filterHz: 2600,
    decay: 0.22,
    padWave: "sine",
    notes: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99], // D major pent
    bass: [146.83, 123.47, 110.0, 146.83]
  },
  cyber: {
    wave: "triangle",
    overWave: "sawtooth",
    snapFreq: 460,
    filterHz: 4200,
    decay: 0.28,
    padWave: "triangle",
    notes: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25], // A minor pent
    bass: [110.0, 87.31, 98.0, 82.41] // Am - F - G - E
  },
  sakura: {
    wave: "sine",
    overWave: "triangle",
    snapFreq: 380,
    filterHz: 2800,
    decay: 0.3,
    padWave: "sine",
    // Hirajoshi-inspired gentle scale (C - D - Eb - G - Ab)
    notes: [261.63, 293.66, 311.13, 392.0, 415.3, 523.25, 587.33, 622.25],
    bass: [130.81, 103.83, 98.0, 130.81]
  },
  ocean: {
    wave: "sine",
    overWave: "sine",
    snapFreq: 310,
    filterHz: 2400,
    decay: 0.34,
    padWave: "sine",
    notes: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25], // B minor pent
    bass: [123.47, 98.0, 110.0, 82.41]
  },
  ember: {
    wave: "triangle",
    overWave: "triangle",
    snapFreq: 295,
    filterHz: 2100,
    decay: 0.25,
    padWave: "triangle",
    notes: [261.63, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46], // F/C warm pent
    bass: [130.81, 87.31, 98.0, 110.0]
  },
  aurora: {
    wave: "sine",
    overWave: "triangle",
    snapFreq: 420,
    filterHz: 4600,
    decay: 0.32,
    padWave: "sine",
    // Lush C Lydian-inspired cosmic scale (C - D - E - F# - G - B - C5 - E5)
    notes: [261.63, 293.66, 329.63, 369.99, 392.0, 493.88, 523.25, 659.25],
    bass: [130.81, 146.83, 123.47, 98.0]
  }
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = localStorage.getItem("snapring_sfx") !== "0";
    this.musicEnabled = localStorage.getItem("snapring_music") !== "0";
    this.sfxVolume = Math.max(0, Math.min(1, parseFloat(localStorage.getItem("snapring_sfx_vol") ?? "0.92")));
    this.musicVolume = Math.max(0, Math.min(1, parseFloat(localStorage.getItem("snapring_music_vol") ?? "0.85")));
    this.hapticsEnabled = localStorage.getItem("snapring_haptics") !== "0";
    this.beatHapticsEnabled = localStorage.getItem("snapring_beat_haptics") === "1";
    this.themeKey = "neon";

    // Mix buses
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicFilter = null;
    this.shimmerSend = null;
    this.noiseBuffer = null;

    // Adaptive music scheduler state
    this.musicMode = "endless"; // "endless" | "daily" | "weekly" | "zen" | "journey" | "rhythm" | "rush"
    this.musicFever = false;
    this.musicDanger = false;
    this.musicPaused = false;
    this.zoneActive = false;
    this.customBpm = 0;
    this._schedulerId = null;
    this._nextStepTime = 0;
    this._step = 0;
    this._beatOriginTime = 0;
    this._beatIndex = 0;
    this._fallbackStartMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    this._hidden = false;

    this._ambientEl = null;
    this._ambientSrc = "";
    this._ambientFadeTimer = null;
    this._introPlayed = false;
    this.speedPreset = "normal";

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        this._hidden = document.hidden;
        if (this._hidden) {
          this.stopMusicLoop();
          this._syncAmbientStem();
        } else if (this.ctx && this.musicEnabled) {
          this.startMusicLoop();
          this._syncAmbientStem();
        }
      });
    }
  }

  setSpeedPreset(preset) {
    if (preset === "chill" || preset === "normal" || preset === "turbo") {
      this.speedPreset = preset;
      this._syncAmbientStem();
    }
  }

  _rampAmbientVolume(target) {
    if (!this._ambientEl) return;
    if (this._ambientFadeTimer) {
      clearInterval(this._ambientFadeTimer);
      this._ambientFadeTimer = null;
    }
    const clamped = Math.max(0, Math.min(1, target));
    const start = this._ambientEl.volume;
    if (Math.abs(clamped - start) < 0.015) {
      this._ambientEl.volume = clamped;
      return;
    }
    let step = 0;
    const steps = 8;
    this._ambientFadeTimer = setInterval(() => {
      if (!this._ambientEl) {
        clearInterval(this._ambientFadeTimer);
        this._ambientFadeTimer = null;
        return;
      }
      step += 1;
      const t = step / steps;
      this._ambientEl.volume = Math.max(0, Math.min(1, start + (clamped - start) * t));
      if (step >= steps) {
        clearInterval(this._ambientFadeTimer);
        this._ambientFadeTimer = null;
      }
    }, 30);
  }

  _pickAmbientStem() {
    if (this.musicMode === "puzzle") return "assets/audio/ambient-puzzle.wav";
    if (this.musicMode === "zen") return "assets/audio/ambient-zen.wav";
    const map = {
      neon: "assets/audio/ambient-neon.wav",
      cyber: "assets/audio/ambient-neon.wav",
      wood: "assets/audio/ambient-solar.wav",
      paper: "assets/audio/ambient-solar.wav",
      sakura: "assets/audio/ambient-zen.wav",
      ocean: "assets/audio/ambient-ocean.wav",
      aurora: "assets/audio/ambient-ocean.wav",
      ember: "assets/audio/ambient-ember.wav"
    };
    return map[this.themeKey] || "assets/audio/ambient-neon.wav";
  }

  _syncAmbientStem() {
    if (typeof Audio === "undefined") return;
    if (!this.musicEnabled || this._hidden || this.musicVolume <= 0.001) {
      if (this._ambientEl) {
        try { this._ambientEl.pause(); } catch {}
      }
      return;
    }
    const desired = this._pickAmbientStem();
    if (!this._ambientEl) {
      this._ambientEl = new Audio();
      this._ambientEl.loop = true;
      this._ambientEl.preload = "auto";
    }
    if (this._ambientSrc !== desired) {
      this._ambientSrc = desired;
      this._ambientEl.src = desired;
    }
    // SD-20: Ring Zone slow-motion ambient WAV time-warp (0.86x playbackRate)
    const rate = this.zoneActive
      ? 0.86
      : this.speedPreset === "chill"
        ? 0.94
        : this.speedPreset === "turbo"
          ? 1.08
          : 1.0;
    if (Math.abs((this._ambientEl.playbackRate || 1) - rate) > 0.005) {
      try { this._ambientEl.playbackRate = rate; } catch {}
    }
    const targetVol = Math.max(0, Math.min(1, (this.musicPaused ? 0.18 : 0.48) * this.musicVolume));
    this._rampAmbientVolume(targetVol);
    if (this._ambientEl.paused) {
      this._ambientEl.play().catch(() => {});
    }
  }

  get kit() {
    return THEME_KITS[this.themeKey] || THEME_KITS.neon;
  }

  setTheme(key) {
    if (THEME_KITS[key]) {
      this.themeKey = key;
      this._syncAmbientStem();
    }
  }

  setSfxEnabled(on) {
    this.enabled = Boolean(on);
    localStorage.setItem("snapring_sfx", this.enabled ? "1" : "0");
    if (this.sfxGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.enabled ? Math.max(0.0001, this.sfxVolume) : 0.0001, now, 0.02);
    }
  }

  setSfxVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(vol)));
    localStorage.setItem("snapring_sfx_vol", String(this.sfxVolume));
    if (this.sfxGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.enabled ? Math.max(0.0001, this.sfxVolume) : 0.0001, now, 0.02);
    }
  }

  setMusicVolume(vol) {
    this.musicVolume = Math.max(0, Math.min(1, Number(vol)));
    localStorage.setItem("snapring_music_vol", String(this.musicVolume));
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), now, 0.05);
    }
    this._syncAmbientStem();
  }

  setMusicEnabled(on) {
    this.musicEnabled = Boolean(on);
    localStorage.setItem("snapring_music", this.musicEnabled ? "1" : "0");
    if (!this.musicEnabled) {
      if (this.musicGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
      this.stopMusicLoop();
      this._syncAmbientStem();
      return;
    }
    this.unlock();
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), now, 0.15);
    }
    this.startMusicLoop();
    this._syncAmbientStem();
  }

  _targetMusicGain() {
    if (!this.musicEnabled || this.musicVolume <= 0.001) return 0.0001;
    const base = this.musicPaused
      ? 0.22
      : this.musicFever
        ? 0.64
        : this.musicMode === "rush"
          ? 0.58
          : this.musicMode === "zen"
            ? 0.44
            : this.musicMode === "weekly"
              ? 0.56
              : 0.52;
    return Math.max(0.0001, base * this.musicVolume);
  }

  setBeatHapticsEnabled(on) {
    this.beatHapticsEnabled = Boolean(on);
    localStorage.setItem("snapring_beat_haptics", this.beatHapticsEnabled ? "1" : "0");
  }

  getCurrentBpm() {
    if (this.customBpm > 0) return this.customBpm;
    return this.musicFever
      ? 126
      : this.musicMode === "zen"
        ? 74
        : this.musicMode === "puzzle"
          ? 86
          : this.musicMode === "rhythm"
            ? 112
            : this.musicMode === "weekly" || this.musicMode === "rush" || this.musicMode === "blitz"
              ? 114
              : 100;
  }

  getBeatPhase() {
    const bpm = this.getCurrentBpm();
    const beatDur = 60 / bpm;
    if (this.ctx && this.ctx.state === "running" && this._beatOriginTime > 0) {
      const elapsed = Math.max(0, this.ctx.currentTime - this._beatOriginTime);
      const beats = elapsed / beatDur;
      const phase = ((beats % 1) + 1) % 1;
      const beatIndex = Math.floor(beats);
      const barPhase = ((beats / 4) % 1 + 1) % 1;
      return { phase, beatIndex, barPhase, bpm };
    }
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const elapsedSec = Math.max(0, (nowMs - this._fallbackStartMs) / 1000);
    const beats = elapsedSec / beatDur;
    return {
      phase: ((beats % 1) + 1) % 1,
      beatIndex: Math.floor(beats),
      barPhase: ((beats / 4) % 1 + 1) % 1,
      bpm
    };
  }

  setMusicState({ mode, fever, danger, paused, zone, bpm } = {}) {
    if (mode !== undefined) this.musicMode = mode;
    if (fever !== undefined) this.musicFever = Boolean(fever);
    if (danger !== undefined) this.musicDanger = Boolean(danger);
    if (paused !== undefined) this.musicPaused = Boolean(paused);
    if (zone !== undefined) this.zoneActive = Boolean(zone);
    if (bpm !== undefined) this.customBpm = Number(bpm) || 0;

    if (this.ctx && this.musicGain && this.musicFilter) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this._targetMusicGain(), now, 0.18);
      const cutoff = this.zoneActive
        ? 780
        : this.musicPaused
          ? 1100
          : this.musicFever
            ? 6800
            : this.musicMode === "rush" || this.musicMode === "rhythm"
              ? 5400
              : this.musicMode === "zen"
                ? 2800
                : 4400;
      this.musicFilter.frequency.cancelScheduledValues(now);
      this.musicFilter.frequency.setTargetAtTime(cutoff, now, 0.22);
      // SD-3: Tempo-sync stereo ping-pong shimmer delay to live BPM
      const bpm = this.getCurrentBpm();
      if (this.delayL && this.delayR) {
        const dL = Math.max(0.11, Math.min(0.55, (60 / bpm) * 0.375));
        const dR = Math.max(0.15, Math.min(0.58, (60 / bpm) * 0.5));
        this.delayL.delayTime.cancelScheduledValues(now);
        this.delayR.delayTime.cancelScheduledValues(now);
        this.delayL.delayTime.setTargetAtTime(dL, now, 0.15);
        this.delayR.delayTime.setTargetAtTime(dR, now, 0.15);
      }
    }
    this._syncAmbientStem();
  }

  _initGraph() {
    if (this.masterGain || !this.ctx) return;

    // SD-2: Warm +2.5 dB 5.5 kHz master air high-shelf EQ before dynamics compressor
    const airEq = this.ctx.createBiquadFilter();
    airEq.type = "highshelf";
    airEq.frequency.value = 5500;
    airEq.gain.value = 2.5;

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.9;
    this.masterGain.connect(airEq);
    airEq.connect(compressor);
    compressor.connect(this.ctx.destination);

    // SFX Bus
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.enabled ? Math.max(0.0001, this.sfxVolume) : 0.0001;
    this.sfxGain.connect(this.masterGain);

    // Music Bus with open warmth filter
    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = "lowpass";
    this.musicFilter.frequency.value = this.musicMode === "zen" ? 2800 : 4400;
    this.musicFilter.Q.value = 0.7;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this._targetMusicGain();
    this.musicFilter.connect(this.musicGain);
    this.musicGain.connect(this.masterGain);

    // SD-1: Stereo ping-pong tempo-synced shimmer delay send for lush spatial depth
    this.delayL = this.ctx.createDelay(0.65);
    this.delayR = this.ctx.createDelay(0.65);
    this.delayL.delayTime.value = 0.19;
    this.delayR.delayTime.value = 0.28;
    const fbL = this.ctx.createGain();
    const fbR = this.ctx.createGain();
    fbL.gain.value = 0.26;
    fbR.gain.value = 0.26;
    const wetFilter = this.ctx.createBiquadFilter();
    wetFilter.type = "lowpass";
    wetFilter.frequency.value = 3600;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.28;

    this.shimmerSend = this.ctx.createGain();
    this.shimmerSend.gain.value = 1.0;
    this.shimmerSend.connect(wetFilter);
    wetFilter.connect(this.delayL);
    this.delayL.connect(fbL);
    fbL.connect(this.delayR);
    this.delayR.connect(fbR);
    fbR.connect(this.delayL);

    if (typeof this.ctx.createStereoPanner === "function") {
      const panL = this.ctx.createStereoPanner();
      const panR = this.ctx.createStereoPanner();
      panL.pan.value = -0.58;
      panR.pan.value = 0.58;
      this.delayL.connect(panL);
      this.delayR.connect(panR);
      panL.connect(wetGain);
      panR.connect(wetGain);
    } else {
      this.delayL.connect(wetGain);
      this.delayR.connect(wetGain);
    }
    wetGain.connect(this.masterGain);

    // Reusable white noise buffer (0.25s) for crisp glass cracks, snares & brushed hats
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 0.25);
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  unlock(playIntro = false) {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this._initGraph();
      }
    }
    const maybePlayIntro = () => {
      if (playIntro && !this._introPlayed && this.ctx && this.ctx.state === "running") {
        this._introPlayed = true;
        setTimeout(() => this.playStartupChime(), 40);
      }
    };
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().then(() => {
        if (this.musicEnabled && !this._hidden) this.startMusicLoop();
        maybePlayIntro();
      }).catch(() => {});
    } else {
      maybePlayIntro();
    }
    if (this.ctx && this.musicEnabled && !this._hidden) {
      this.startMusicLoop();
    }
    this._syncAmbientStem();
  }

  playStartupChime() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-21: Theme-scale quantized stereo opening fanfare with warm sub-root anchor
    const scale = this.kit.notes || PENTATONIC;
    const chord = [scale[0], scale[2], scale[4], scale[5], scale[7] || scale[4] * 2];
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(chord[0] * 0.5, now);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.12, now + 0.04);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.75);

    chord.forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx < 2 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 4 ? 0.12 : 0.095, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.68);
      osc.connect(g);
      g.connect(this._panNode((idx - 2) * 0.22));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.72);
    });
  }

  startMusicLoop() {
    if (this._schedulerId || !this.ctx || !this.musicEnabled || this._hidden) return;
    this._nextStepTime = Math.max(this.ctx.currentTime + 0.08, this._nextStepTime || 0);
    this._schedulerId = setInterval(() => this._scheduleMusic(), 120);
  }

  stopMusicLoop() {
    if (this._schedulerId) {
      clearInterval(this._schedulerId);
      this._schedulerId = null;
    }
  }

  _stepDuration() {
    // Eighth-note step length based on live BPM (supports Journey chapters & Fever)
    return 60 / this.getCurrentBpm() / 2;
  }

  _duckMusic(depth = 0.5, holdSec = 0.35) {
    if (!this.ctx || !this.musicGain || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    const target = this._targetMusicGain();
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(Math.max(0.0001, target * depth), now, 0.03);
    this.musicGain.gain.setTargetAtTime(target, now + holdSec, 0.25);
  }

  _scheduleMusic() {
    if (!this.ctx || !this.musicEnabled || this.ctx.state !== "running") return;
    const horizon = this.ctx.currentTime + 0.28;
    if (this._nextStepTime < this.ctx.currentTime - 0.1) {
      this._nextStepTime = this.ctx.currentTime + 0.05;
    }

    while (this._nextStepTime < horizon) {
      const stepDur = this._stepDuration();
      // Sync live beat clock on every quarter-note (even eighth-note steps)
      if (this._step % 2 === 0) {
        if (this._beatOriginTime === 0) {
          this._beatOriginTime = this._nextStepTime;
        }
        this._beatIndex += 1;
        // Optional PS5 DualSense-inspired Beat Haptics on downbeats (beats 1 & 3)
        if (this.beatHapticsEnabled && !this.musicPaused && this._step % 4 === 0) {
          const delayMs = Math.max(0, Math.round((this._nextStepTime - this.ctx.currentTime) * 1000));
          setTimeout(() => {
            if (!this._hidden && !this.musicPaused) {
              this.vibrate(this.zoneActive ? 14 : 6);
            }
          }, delayMs);
        }
      }
      // Iter 22: Subtle swing micro-timing on odd eighth-note steps (skip in Zen)
      const swingOffset = this.musicMode !== "zen" && this._step % 2 === 1 ? stepDur * 0.08 : 0;
      this._playMusicStep(this._step, this._nextStepTime + swingOffset);
      this._nextStepTime += stepDur;
      this._step = (this._step + 1) % 128;
    }
  }

  _playMusicStep(step, t) {
    const kit = this.kit;
    const isMacroB = step >= 64; // Bars 8..15 introduce gentle counter-melody bell
    const localStep = step % 64;
    const sectionB = localStep >= 32; // Bars 4..7 bring evolving melody + lush ninth
    const bar = Math.floor(localStep / 8) % 4; // 0..3 within section
    const beatInBar = localStep % 8;
    const baseBass = kit.bass[bar];
    const bassFreq = sectionB && bar === 2 ? baseBass * 1.122 : baseBass;

    // SD-4: Chorus-detuned stereo 3-voice chord pad every bar (lush wide harmonic bed)
    if (beatInBar === 0) {
      const dur = this._stepDuration() * 8.4;
      const root = bassFreq * 2;
      const third = root * 1.189;
      const fifth = root * 1.498;
      const tones = sectionB ? [root, third, fifth, root * 2.245] : [root, third, fifth];
      tones.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx >= 2 ? "sine" : kit.padWave;
        osc.frequency.setValueAtTime(f, t);
        osc.detune.setValueAtTime(idx % 2 === 0 ? -5 : 5, t);
        const peak = idx === 0 ? 0.13 : idx === 1 ? 0.08 : idx === 2 ? 0.075 : 0.045;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.24);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        if (typeof this.ctx.createStereoPanner === "function" && idx > 0) {
          const p = this.ctx.createStereoPanner();
          p.pan.value = idx % 2 === 1 ? -0.26 : 0.26;
          g.connect(p);
          p.connect(this.musicFilter);
        } else {
          g.connect(this.musicFilter);
        }
        osc.start(t);
        osc.stop(t + dur + 0.05);
      });
    }

    // Delicate high-register counter-melody bell in macro bars 8..15
    if (isMacroB && !this.musicPaused && (beatInBar === 1 || beatInBar === 5)) {
      const bellFreq = kit.notes[(bar * 2 + (beatInBar === 5 ? 3 : 1)) % kit.notes.length] * 2;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(bellFreq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(this.musicFever ? 0.055 : 0.04, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g);
      g.connect(this.musicFilter);
      if (this.shimmerSend) {
        const send = this.ctx.createGain();
        send.gain.value = 0.48;
        g.connect(send);
        send.connect(this.shimmerSend);
      }
      osc.start(t);
      osc.stop(t + 0.48);
    }

    // Punchy sub + warm second-harmonic bass groove (audible on phone speakers!)
    if (this.musicMode !== "zen" && !this.musicPaused && (beatInBar === 0 || beatInBar === 3 || (beatInBar === 6 && sectionB))) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const subF = beatInBar === 6 ? bassFreq * 1.498 : beatInBar === 3 ? bassFreq * 1.189 : bassFreq;
      osc.frequency.setValueAtTime(subF, t);
      const bPeak = beatInBar === 0 ? (this.musicFever ? 0.24 : 0.18) : (this.musicFever ? 0.16 : 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(bPeak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + this._stepDuration() * 2.4);
      osc.connect(g);
      g.connect(this.musicFilter);
      osc.start(t);
      osc.stop(t + this._stepDuration() * 2.6);

      const warm = this.ctx.createOscillator();
      const wg = this.ctx.createGain();
      warm.type = "triangle";
      warm.frequency.setValueAtTime(subF * 2, t);
      wg.gain.setValueAtTime(0.0001, t);
      wg.gain.linearRampToValueAtTime(0.055, t + 0.012);
      wg.gain.exponentialRampToValueAtTime(0.0001, t + this._stepDuration() * 1.6);
      warm.connect(wg);
      wg.connect(this.musicFilter);
      warm.start(t);
      warm.stop(t + this._stepDuration() * 1.8);
    }

    // Organic stereo wind-chime micro-droplets in Zen Mode Section B
    if (this.musicMode === "zen" && sectionB && !this.musicPaused && beatInBar === 3) {
      const chimeFreq = kit.notes[(bar * 3 + 4) % kit.notes.length] * 2;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(chimeFreq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(g);
      if (this.shimmerSend) g.connect(this.shimmerSend);
      if (typeof this.ctx.createStereoPanner === "function") {
        const p = this.ctx.createStereoPanner();
        p.pan.value = bar % 2 === 0 ? -0.45 : 0.45;
        g.connect(p);
        p.connect(this.musicFilter);
      } else {
        g.connect(this.musicFilter);
      }
      osc.start(t);
      osc.stop(t + 0.9);
    }

    // Punchy rhythmic kick
    if (this.musicFever && beatInBar % 2 === 0) {
      this._playSoftKick(t, beatInBar === 0 ? 0.28 : 0.22, this.musicGain);
    } else if (this.musicMode !== "zen" && (beatInBar === 0 || beatInBar === 4)) {
      this._playSoftKick(t, this.musicDanger ? 0.24 : 0.18, this.musicGain);
    }

    // SD-6: Tone + noise hybrid backbeat snare/clap on beats 2 & 6
    if (this.musicMode !== "zen" && !this.musicPaused && (beatInBar === 2 || beatInBar === 6) && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = this.musicFever ? 2200 : 1750;
      bp.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(this.musicFever ? 0.12 : 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.musicGain);
      src.start(t);
      src.stop(t + 0.11);

      const body = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      body.type = "triangle";
      body.frequency.setValueAtTime(190, t);
      body.frequency.exponentialRampToValueAtTime(115, t + 0.055);
      bg.gain.setValueAtTime(this.musicFever ? 0.085 : 0.055, t);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      body.connect(bg);
      bg.connect(this.musicGain);
      body.start(t);
      body.stop(t + 0.075);
    }

    // SD-7: Bright brushed hi-hat groove with open hi-hat turnaround on bar 3 beat 7
    if (this.musicMode !== "zen" && !this.musicPaused) {
      const isOpenHat = bar === 3 && beatInBar === 7;
      const hitHat = this.musicFever
        ? true
        : isOpenHat || beatInBar % 2 === 1 || beatInBar === 2 || beatInBar === 6;
      if (hitHat && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = isOpenHat ? 5600 : this.musicFever ? 7200 : 6000;
        const g = this.ctx.createGain();
        const accent = isOpenHat ? 1.35 : beatInBar === 2 || beatInBar === 6 ? 1.25 : 0.72;
        const hatDecay = isOpenHat ? 0.14 : 0.045;
        g.gain.setValueAtTime((this.musicFever ? 0.055 : 0.036) * accent, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + hatDecay);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.musicGain);
        src.start(t);
        src.stop(t + hatDecay + 0.015);
      }
    }

    // Gentle Fever sidechain pump on beat-heads for grooving energy
    if (this.musicFever && !this.musicPaused && !this.zoneActive && (beatInBar === 0 || beatInBar === 2 || beatInBar === 4 || beatInBar === 6)) {
      this.musicFilter.frequency.setValueAtTime(3200, t);
      this.musicFilter.frequency.exponentialRampToValueAtTime(6800, t + this._stepDuration() * 1.4);
    } else if (!this.musicPaused && !this.zoneActive && (this.musicMode === "rhythm" || this.musicMode === "journey") && (beatInBar === 0 || beatInBar === 4)) {
      // SD-25: Subtle downbeat filter breathing in Rhythm & Journey modes
      this.musicFilter.frequency.setValueAtTime(3600, t);
      this.musicFilter.frequency.exponentialRampToValueAtTime(5200, t + this._stepDuration() * 1.6);
    }

    // Evolving melodic arpeggio / droplets (fuller presence + stereo pan)
    const arpPattern = this.musicFever
      ? sectionB
        ? [2, 4, 5, 7, 5, 4, 6, 3]
        : [0, 2, 4, 5, 4, 7, 5, 3]
      : this.musicMode === "zen"
        ? sectionB
          ? [2, -1, 5, -1, 3, -1, 6, -1]
          : [0, -1, 3, -1, -1, 5, -1, 2]
        : sectionB
          ? [0, 3, 5, 4, 2, 5, 7, 3]
          : [0, -1, 2, 4, 3, 5, 4, -1];
    const deg = arpPattern[beatInBar];
    if (deg >= 0 && !this.musicPaused) {
      const noteFreq = kit.notes[(deg + bar) % kit.notes.length] * (this.musicFever ? 1.5 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kit.wave;
      osc.frequency.setValueAtTime(noteFreq, t);
      const peak = this.musicFever ? 0.125 : this.musicMode === "zen" ? 0.08 : 0.095;
      const tail = this.musicMode === "zen" ? 0.72 : 0.34;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + tail);
      osc.connect(g);
      if (typeof this.ctx.createStereoPanner === "function") {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = (beatInBar % 2 === 0 ? -1 : 1) * (this.musicMode === "zen" ? 0.38 : 0.28);
        g.connect(pan);
        pan.connect(this.musicFilter);
      } else {
        g.connect(this.musicFilter);
      }
      if (this.shimmerSend) {
        const send = this.ctx.createGain();
        send.gain.value = this.musicMode === "zen" ? 0.42 : 0.28;
        g.connect(send);
        send.connect(this.shimmerSend);
      }
      osc.start(t);
      osc.stop(t + tail + 0.04);
    }

    // Subtle danger tension sub-note on off-beats when stacked high
    if (this.musicDanger && this.musicMode !== "zen" && !this.musicPaused && beatInBar === 6) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(bassFreq * 1.06, t);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(g);
      g.connect(this.musicFilter);
      osc.start(t);
      osc.stop(t + 0.22);
    }
  }

  _playSoftKick(t, peak, dest) {
    // SD-5: Punchy layered kick (sub-sine body + 22ms transient click for phone speakers)
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.11);
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.18);

    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = "triangle";
    click.frequency.setValueAtTime(240, t);
    click.frequency.exponentialRampToValueAtTime(88, t + 0.022);
    cg.gain.setValueAtTime(peak * 0.45, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
    click.connect(cg);
    cg.connect(dest);
    click.start(t);
    click.stop(t + 0.032);
  }

  setHapticsEnabled(on) {
    this.hapticsEnabled = Boolean(on);
    localStorage.setItem("snapring_haptics", this.hapticsEnabled ? "1" : "0");
  }

  vibrate(pattern) {
    if (!this.hapticsEnabled) return;
    const capHaptics = window.Capacitor?.Plugins?.Haptics;
    if (capHaptics) {
      try {
        const heavy = Array.isArray(pattern) || pattern >= 25;
        capHaptics.impact({ style: heavy ? "MEDIUM" : "LIGHT" });
        return;
      } catch {
        // Fallback to web Vibration API
      }
    }
    if (navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  _ready() {
    if (!this.enabled) return false;
    this.unlock();
    return Boolean(this.ctx && this.sfxGain);
  }

  _panNode(pan = 0) {
    if (this.ctx && typeof this.ctx.createStereoPanner === "function") {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      p.connect(this.sfxGain);
      return p;
    }
    return this.sfxGain;
  }

  playSnap() {
    this.vibrate(14);
    if (!this._ready()) return;

    const now = this.ctx.currentTime;
    const kit = this.kit;
    const jitter = 0.985 + Math.random() * 0.03;

    // SD-8: Layered sub-thump (110 -> 52Hz) + theme-matched resonant body
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(112 * jitter, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.055);
    subG.gain.setValueAtTime(0.14, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    sub.connect(subG);
    subG.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.07);

    const bodyFilter = this.ctx.createBiquadFilter();
    bodyFilter.type = "lowpass";
    bodyFilter.frequency.value =
      this.themeKey === "wood" || this.themeKey === "ember" ? 980 : 1850;
    bodyFilter.Q.value = this.themeKey === "cyber" || this.themeKey === "ocean" ? 3.2 : 1.4;
    bodyFilter.connect(this.sfxGain);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(kit.snapFreq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(kit.snapFreq * 0.42 * jitter, now + 0.068);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(bodyFilter);
    osc.start(now);
    osc.stop(now + 0.08);

    // Subtle crisp click transient
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = (this.themeKey === "wood" ? 1300 : 2800) * jitter;
      bp.Q.value = 2.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.062, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.03);
    }
  }

  playPop(comboIndex = 0, clusterSize = 3, sectorPan = null) {
    this.vibrate(comboIndex >= 2 ? [20, 18, 30] : 22);
    if (!this._ready()) return;

    const now = this.ctx.currentTime;
    const kit = this.kit;
    const jitter = 0.99 + Math.random() * 0.02;
    // SD-9: Theme-scale quantized cascade pitches (Hirajoshi in Sakura, A-minor in Cyber, etc.)
    const themeScale = kit.notes || PENTATONIC;
    const baseNote = themeScale[Math.min(comboIndex, themeScale.length - 1)];
    const freq = baseNote * (comboIndex >= themeScale.length ? 4 : 2) * jitter;
    // Iter 11: Use real spatial sector pan if supplied, else alternate wide on combos
    const pan =
      typeof sectorPan === "number" && Number.isFinite(sectorPan)
        ? Math.max(-0.75, Math.min(0.75, sectorPan))
        : comboIndex === 0
          ? 0
          : (comboIndex % 2 === 0 ? 1 : -1) * Math.min(0.65, 0.22 + comboIndex * 0.08);
    if (comboIndex >= 2) this._duckMusic(0.55, 0.28);

    // Filtered marimba/bell fundamental with subtle stereo spread
    const out = this._panNode(pan);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = kit.filterHz;
    filter.connect(out);
    if (this.shimmerSend) {
      const send = this.ctx.createGain();
      send.gain.value = Math.min(0.48, 0.22 + comboIndex * 0.045);
      filter.connect(send);
      send.connect(this.shimmerSend);
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kit.wave;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.022, now + 0.14);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + kit.decay);

    osc.connect(gain);
    gain.connect(filter);
    osc.start(now);
    osc.stop(now + kit.decay + 0.02);

    // SD-10: Warm sub-octave bloom on 5+ big cluster pops
    if (clusterSize >= 5) {
      const bloom = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bloom.type = "sine";
      bloom.frequency.setValueAtTime(freq * 0.5, now);
      bg.gain.setValueAtTime(0.14, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      bloom.connect(bg);
      bg.connect(out);
      bloom.start(now);
      bloom.stop(now + 0.28);
    }

    // Sparkle overtone for bigger clusters or combos
    if (comboIndex >= 1 || clusterSize >= 4) {
      const over = this.ctx.createOscillator();
      const overGain = this.ctx.createGain();
      over.type = kit.overWave;
      over.frequency.setValueAtTime(freq * 2, now + 0.018);
      overGain.gain.setValueAtTime(0.11, now + 0.018);
      overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      over.connect(overGain);
      overGain.connect(filter);
      over.start(now + 0.018);
      over.stop(now + 0.2);
    }

    // Extra fifth shimmer on 3x+ cascades
    if (comboIndex >= 2) {
      const fifth = this.ctx.createOscillator();
      const fg = this.ctx.createGain();
      fifth.type = "sine";
      fifth.frequency.setValueAtTime(freq * 1.498, now + 0.032);
      fg.gain.setValueAtTime(0.09, now + 0.032);
      fg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      fifth.connect(fg);
      fg.connect(filter);
      fifth.start(now + 0.032);
      fifth.stop(now + 0.28);
    }
  }

  playCoreClear() {
    this.vibrate([30, 25, 45, 25, 60]);
    if (!this._ready()) return;

    // SD-13: Stereo-fanned 5-note victory arpeggio with octave shimmer
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    this._playSoftKick(this.ctx.currentTime, 0.24, this.sfxGain);
    notes.forEach((f, idx) => {
      const t = this.ctx.currentTime + idx * 0.058;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.19, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this._panNode((idx - 2) * 0.25));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playLockCrack() {
    this.vibrate([12, 14, 18]);
    if (!this._ready()) return;

    const now = this.ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;
    const out = this._panNode((Math.random() - 0.5) * 0.5);
    // Glassy crystalline shatter noise burst
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(3600 * jitter, now);
      hp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      n.start(now);
      n.stop(now + 0.09);
    }

    // SD-11: Dual-harmonic crystalline pings (fundamental + shimmering fifth)
    [1650, 2475].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.46 * jitter, now + 0.085);
      gain.gain.setValueAtTime(idx === 0 ? 0.13 : 0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(out);
      if (this.shimmerSend) gain.connect(this.shimmerSend);
      osc.start(now);
      osc.stop(now + 0.13);
    });
  }

  playZoneBoost() {
    this.vibrate([16, 12, 24]);
    if (!this._ready()) return;
    this._duckMusic(0.65, 0.25);

    const now = this.ctx.currentTime;
    [659.25, 987.77, 1318.51, 1975.53].forEach((f, idx) => {
      const t = now + idx * 0.036;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 3 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(idx === 3 ? 0.09 : 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g);
      g.connect(this._panNode((idx - 1.5) * 0.22));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  playFeverIgnite() {
    this.vibrate([25, 20, 35, 20, 50]);
    if (!this._ready()) return;
    this._duckMusic(0.35, 0.55);

    const now = this.ctx.currentTime;
    // Iter 13: Crisp rising noise whoosh before golden chord hits
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(3400, now + 0.16);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.14, now + 0.12);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.23);
    }

    this._playSoftKick(now, 0.28, this.sfxGain);
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.038;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.17, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(this._panNode((idx - 2) * 0.22));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  playFeverTick(secondsLeft = 3) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Iter 20: Subtle stereo urgency on final countdown ticks
    const pitch = secondsLeft <= 1 ? 1240 : secondsLeft === 2 ? 1040 : 920;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.72, now + 0.045);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this._panNode(secondsLeft % 2 === 0 ? -0.25 : 0.25));
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playDangerPulse() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Soft double-thump heartbeat with gentle warmth filter
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 260;
    lp.connect(this.sfxGain);
    [0, 0.16].forEach((offset, idx) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(idx === 0 ? 96 : 82, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(idx === 0 ? 0.14 : 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(lp);
      osc.start(t);
      osc.stop(t + 0.15);
    });
    // SD-23c: Subtle 880 Hz warning sonar ping so danger cuts through phone speakers
    const ping = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    ping.type = "sine";
    ping.frequency.setValueAtTime(880, now);
    pg.gain.setValueAtTime(0.0001, now);
    pg.gain.linearRampToValueAtTime(0.036, now + 0.015);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    ping.connect(pg);
    pg.connect(this.sfxGain);
    ping.start(now);
    ping.stop(now + 0.2);
  }

  playUiClick() {
    this.vibrate(8);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const base = this.kit.snapFreq * 1.9;
    // SD-14: Micro-filtered 8ms tactile tick + theme-pitched sine chirp
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 3400;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.045, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.01);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.014);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.035);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playPerkSelect() {
    this.vibrate([15, 12, 22]);
    if (!this._ready()) return;
    this._duckMusic(0.55, 0.35);
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const t = now + idx * 0.048;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g);
      g.connect(this._panNode((idx - 1.5) * 0.24));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  playMilestoneUnlock() {
    this.vibrate([18, 16, 28, 16, 36]);
    if (!this._ready()) return;
    this._duckMusic(0.45, 0.45);
    const now = this.ctx.currentTime;
    [659.25, 783.99, 987.77, 1318.51, 1567.98].forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(this._panNode((idx - 2) * 0.22));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  playHighScore() {
    this.vibrate([22, 18, 30, 18, 45]);
    if (!this._ready()) return;
    this._duckMusic(0.28, 0.75);
    const now = this.ctx.currentTime;
    this._playSoftKick(now, 0.26, this.sfxGain);
    [523.25, 659.25, 783.99, 1046.5, 1174.66, 1567.98, 2093.0].forEach((f, idx) => {
      const t = now + idx * 0.064;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx >= 3 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(idx === 6 ? 0.12 : 0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      osc.connect(g);
      g.connect(this._panNode((idx - 3) * 0.18));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playBombBlast() {
    this.vibrate([30, 20, 45]);
    if (!this._ready()) return;
    this._duckMusic(0.32, 0.45);
    const now = this.ctx.currentTime;
    this._playSoftKick(now, 0.36, this.sfxGain);
    // SD-12: Deep 58Hz -> 26Hz shockwave sub-drop + wide stereo debris crackle
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.34);
    sg.gain.setValueAtTime(0.24, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.38);

    if (this.noiseBuffer) {
      // Iter 17: Dual stereo crackle bursts for wide bomb impact
      [-0.45, 0.45].forEach((panVal, idx) => {
        const t = now + idx * 0.025;
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1750, t);
        lp.frequency.exponentialRampToValueAtTime(160, t + 0.26);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.22, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
        n.connect(lp);
        lp.connect(ng);
        ng.connect(this._panNode(panVal));
        n.start(t);
        n.stop(t + 0.28);
      });
    }
  }

  playBossAppear() {
    this.vibrate([35, 22, 55]);
    if (!this._ready()) return;
    this._duckMusic(0.35, 0.7);
    const now = this.ctx.currentTime;
    // Deep brass-like low swell with sub-octave punch
    [65.41, 130.81, 196.0, 261.63].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(f * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.25);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(1600, now + 0.28);
      lp.frequency.exponentialRampToValueAtTime(360, now + 0.72);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.09, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(now);
      osc.stop(now + 0.78);
    });
  }

  playClutchSave() {
    this.vibrate([22, 16, 36, 16, 52]);
    if (!this._ready()) return;
    this._duckMusic(0.4, 0.55);
    const now = this.ctx.currentTime;
    // Dramatic rising shimmer chord
    [392.0, 523.25, 659.25, 1046.5].forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f * 0.96, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.09);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playAimStart() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-22: Glassy bullet-time focus lock (fundamental + shimmering octave + soft breath)
    [420, 840].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.8, now + 0.14);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.032, now + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      osc.connect(g);
      g.connect(this._panNode(idx === 0 ? -0.18 : 0.18));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  playReverseFlip() {
    this.vibrate(12);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-23a: Directional L->R stereo whoosh + tape-rewind pitch chirp
    const out = this._panNode(-0.55);
    if (out.pan) {
      out.pan.setValueAtTime(-0.55, now);
      out.pan.linearRampToValueAtTime(0.55, now + 0.18);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.18);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(g);
    g.connect(out);
    if (this.shimmerSend) g.connect(this.shimmerSend);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playGhostPhase() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-23b: Ethereal detuned stereo sine shimmer (±7 cents, wide pan)
    [880, 1174.66].forEach((f, idx) => {
      const t = now + idx * 0.055;
      [-7, 7].forEach((cents, vIdx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        osc.detune.setValueAtTime(cents, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.048, t + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        osc.connect(g);
        g.connect(this._panNode(vIdx === 0 ? -0.42 : 0.42));
        if (this.shimmerSend) g.connect(this.shimmerSend);
        osc.start(t);
        osc.stop(t + 0.4);
      });
    });
  }

  playGameOver() {
    this.vibrate([60, 40, 90]);
    if (!this._ready()) return;
    this._duckMusic(0.25, 0.78);

    const now = this.ctx.currentTime;
    // SD-24b: Lush 3-voice descending minor-9th synth pad through sweeping lowpass
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1280, now);
    filter.frequency.exponentialRampToValueAtTime(150, now + 0.68);
    filter.connect(this.sfxGain);
    if (this.shimmerSend) {
      const send = this.ctx.createGain();
      send.gain.value = 0.28;
      filter.connect(send);
      send.connect(this.shimmerSend);
    }

    [
      [246.94, 73.42, 0.17, "triangle"],
      [293.66, 110.0, 0.1, "sine"],
      [369.99, 146.83, 0.08, "sine"]
    ].forEach(([f0, f1, peak, type], idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.66);
      gain.gain.setValueAtTime(peak, now + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.72);
    });
  }

  playLevelUp() {
    this.vibrate([25, 30, 45]);
    if (!this._ready()) return;
    this._duckMusic(0.5, 0.55);
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playPause() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.12);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playResume() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.12);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playHint() {
    this.vibrate(10);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [659.25, 987.77].forEach((f, idx) => {
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  playPerfectSnap() {
    this.vibrate(8);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-24a: Theme-scale quantized Perfect Snap chime + 14ms glass sparkle transient
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 5400;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.055, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.02);
    }
    const scale = this.kit.notes || PENTATONIC;
    const pair = [scale[5] * 2, (scale[7] || scale[5] * 1.5) * 2];
    pair.forEach((f, idx) => {
      const t = now + idx * 0.036;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g);
      g.connect(this._panNode(idx === 0 ? -0.22 : 0.22));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playZoneEnter() {
    this.vibrate([18, 25, 30]);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-15: Descending stereo filtered noise sweep + cosmic sub-drop + shimmering fifth
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "bandpass";
      lp.frequency.setValueAtTime(2400, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.24);
      lp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.14, now + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.26);
    }

    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.48);
    subG.gain.setValueAtTime(0.24, now);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
    sub.connect(subG);
    subG.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.56);

    [392.0, 587.33, 783.99].forEach((f, idx) => {
      const t = now + idx * 0.048;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.64);
      osc.connect(g);
      g.connect(this._panNode((idx - 1) * 0.35));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.66);
    });
  }

  playZoneDetonate(count = 6) {
    this.vibrate([25, 30, 50]);
    if (!this._ready()) return;
    this._duckMusic(0.28, 0.65);
    const now = this.ctx.currentTime;
    // SD-16: Crisp 90ms riser into deep sub-boom + stereo-fanned 7-voice Supernova chord
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(4200, now + 0.09);
      bp.Q.value = 1.5;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.16, now + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.15);
    }
    this._playSoftKick(now + 0.06, 0.34, this.sfxGain);

    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    const voices = Math.min(chord.length, Math.max(4, Math.ceil(count / 2)));
    for (let i = 0; i < voices; i++) {
      const t = now + 0.05 + i * 0.036;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i < 3 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(chord[i], t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.105, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.88);
      osc.connect(g);
      const pan = voices > 1 ? ((i / (voices - 1)) * 1.2 - 0.6) : 0;
      g.connect(this._panNode(pan));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.92);
    }
  }

  playBeatSnap(groove = 1) {
    this.vibrate(10);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const scale = this.kit.notes || PENTATONIC;
    const note = scale[Math.min(scale.length - 1, Math.max(0, groove % scale.length))];
    // SD-17: Stereo-alternating musical synaesthesia chime + soft octave overtone
    const out = this._panNode(groove % 2 === 0 ? -0.3 : 0.3);
    [2, 4].forEach((mult, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(note * mult, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : 0.042, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (idx === 0 ? 0.24 : 0.14));
      osc.connect(g);
      g.connect(out);
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  playSweepSlice(combo = 1) {
    this.vibrate(12);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-18: Lumines-style high-passed synth transient + theme-scale quantized rising slice
    const scale = this.kit.notes || PENTATONIC;
    const freq = scale[Math.min(scale.length - 1, Math.max(0, combo % scale.length))] * 2;
    const out = this._panNode(((combo % 5) - 2) * 0.22);
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 4800;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.08, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      n.start(now);
      n.stop(now + 0.03);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.13, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
    osc.connect(g);
    g.connect(out);
    if (this.shimmerSend) g.connect(this.shimmerSend);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playBossHit(isBarrage = false) {
    this.vibrate(isBarrage ? [20, 20, 35] : 16);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // SD-19: Resonant metallic shield clang + sub-punch (dual-osc shield shatter on Zone Barrage)
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isBarrage ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(isBarrage ? 240 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(isBarrage ? 64 : 82, now + 0.24);
    g.gain.setValueAtTime(isBarrage ? 0.19 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);

    const clangFreqs = isBarrage ? [440, 659.25, 987.77] : [440, 659.25];
    clangFreqs.forEach((f, idx) => {
      const m = this.ctx.createOscillator();
      const mg = this.ctx.createGain();
      m.type = "triangle";
      m.frequency.setValueAtTime(f, now);
      m.frequency.exponentialRampToValueAtTime(f * (isBarrage ? 0.72 : 0.88), now + 0.18);
      mg.gain.setValueAtTime(0.0001, now);
      mg.gain.linearRampToValueAtTime(isBarrage ? 0.085 : 0.05, now + 0.008);
      mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      m.connect(mg);
      mg.connect(this._panNode((idx - 0.5) * 0.35));
      if (this.shimmerSend) mg.connect(this.shimmerSend);
      m.start(now);
      m.stop(now + 0.22);
    });
  }

  playZoneTick(secsLeft = 2) {
    this.vibrate(12);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const freq = secsLeft <= 1 ? 1046.5 : 783.99;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    if (this.shimmerSend) g.connect(this.shimmerSend);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playChapterMorph() {
    this.vibrate([12, 20, 22]);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const notes = this.kit.notes || PENTATONIC;
    const arp = [notes[0], notes[2], notes[4], notes[5], notes[7] || notes[4] * 2];
    arp.forEach((f, idx) => {
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f * 1.5, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(g);
      g.connect(this._panNode((idx - 2) * 0.24));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  playGrooveMilestone(streak = 3) {
    this.vibrate([12, 16, 20]);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const scale = this.kit.notes || PENTATONIC;
    const rootIdx = streak >= 8 ? 4 : streak >= 5 ? 2 : 0;
    const chord = [scale[rootIdx], scale[(rootIdx + 2) % scale.length], scale[(rootIdx + 4) % scale.length] * 2];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.035;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 2 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g);
      g.connect(this._panNode((idx - 1) * 0.3));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  playRankFanfare(rank = "S") {
    this.vibrate(rank === "S+" ? [20, 20, 35, 20, 50] : [18, 18, 32]);
    if (!this._ready()) return;
    this._duckMusic(0.32, 0.75);
    const now = this.ctx.currentTime;
    const notes =
      rank === "S+"
        ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx >= 3 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      osc.connect(g);
      g.connect(this._panNode((idx - (notes.length - 1) / 2) * 0.24));
      if (this.shimmerSend) g.connect(this.shimmerSend);
      osc.start(t);
      osc.stop(t + 0.65);
    });
  }
}

export const sound = new SoundEngine();
