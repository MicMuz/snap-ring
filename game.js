import { sound } from "./audio.js";
import { showRewardedAd } from "./ads-bridge.js";
import { submitRemoteScore } from "./leaderboard-sync.js";
import {
  SECTORS,
  WILD,
  hashString,
  mulberry32,
  findMatchingClusters as findMatchingClustersCore,
  expandBombBlast,
  collapseBoard,
  getSnapPrecision,
  previewMatchingSectors,
  JOURNEY_CHAPTERS,
  getJourneyChapter,
  getZodiacBoss,
  evaluateBeatTiming,
  computeSweepScore,
  computeBeatBonus,
  computeRunRank
} from "./game-core.js";
import { PUZZLE_STAGES, clonePuzzleBoard, getDailyPuzzleIndex } from "./puzzles.js";
import { ReplayRecorder } from "./replay-recorder.js";
import { SPEED_PRESETS, getDailyQuests, getLevelFromXp } from "./progression.js";

/* =========================================================
   SNAP RING — Concentric One-Tap Cascade Puzzle Prototype
   ========================================================= */

const SECTOR_ANGLE = (Math.PI * 2) / SECTORS;
const MAX_LAYERS = 9; // Danger line at layer 9
const DAILY_TOTAL_RINGS = 25;
const WEEKLY_TOTAL_RINGS = 50;
const BLITZ_SECONDS = 60;

const CORE_SKINS = [
  { id: "classic", name: "Classic Core", icon: "◯", reqStreak: 0 },
  { id: "star", name: "Pulsing Star", icon: "✦", reqStreak: 3 },
  { id: "compass", name: "Compass Ring", icon: "🧭", reqStreak: 7 },
  { id: "lotus", name: "Lotus Bloom", icon: "❀", reqStreak: 14 }
];

const THEMES = {
  neon: {
    name: "Midnight Neon",
    colors: ["#FF5E6C", "#2EE59D", "#FFD166", "#4EA8DE", "#C77DFF"],
    emojis: ["🔴", "🟢", "🟡", "🔵", "🟣"],
    core: "#1E2942",
    coreStroke: "#4EA8DE",
    gridLine: "rgba(255, 255, 255, 0.06)",
    danger: "#FF4D6D"
  },
  wood: {
    name: "Zen Wood",
    colors: ["#E07A5F", "#81B29A", "#F2CC8F", "#5E8C9A", "#B5838D"],
    emojis: ["🟠", "🟢", "🟡", "🔵", "🟣"],
    core: "#3E2D22",
    coreStroke: "#E09F3E",
    gridLine: "rgba(255, 236, 209, 0.08)",
    danger: "#E63946"
  },
  paper: {
    name: "Solar Paper",
    colors: ["#F43F5E", "#10B981", "#F59E0B", "#3B82F6", "#8B5CF6"],
    emojis: ["🔴", "🟢", "🟡", "🔵", "🟣"],
    core: "#E2E8F0",
    coreStroke: "#2563EB",
    gridLine: "rgba(15, 23, 42, 0.08)",
    danger: "#E11D48"
  },
  cyber: {
    name: "Cyber Glass",
    colors: ["#FF2A85", "#00F5D4", "#FFE66D", "#3A86FF", "#B5179E"],
    emojis: ["🩷", "🩵", "💛", "💙", "💜"],
    core: "#140E2E",
    coreStroke: "#00F5D4",
    gridLine: "rgba(0, 245, 212, 0.09)",
    danger: "#FF2A85",
    unlockBy: "fever_ignite"
  },
  sakura: {
    name: "Sakura Ink",
    colors: ["#FF8FAB", "#74C69D", "#FFD166", "#8ECAE6", "#CDB4DB"],
    emojis: ["🌸", "🌿", "🌕", "💧", "🪻"],
    core: "#2C1824",
    coreStroke: "#FF8FAB",
    gridLine: "rgba(255, 194, 212, 0.09)",
    danger: "#FF4D6D",
    unlockBy: "mega_score"
  },
  ocean: {
    name: "Ocean Glass",
    colors: ["#38BDF8", "#2DD4BF", "#FDE047", "#818CF8", "#FB7185"],
    emojis: ["💧", "🩵", "🌕", "🔮", "🪸"],
    core: "#0E2238",
    coreStroke: "#38BDF8",
    gridLine: "rgba(56, 189, 248, 0.09)",
    danger: "#FB7185",
    unlockBy: "core_clear"
  },
  ember: {
    name: "Ember Gold",
    colors: ["#FB923C", "#FACC15", "#F87171", "#A78BFA", "#34D399"],
    emojis: ["🔥", "⭐", "❤️", "🟣", "💚"],
    core: "#2A1811",
    coreStroke: "#FB923C",
    gridLine: "rgba(251, 146, 60, 0.09)",
    danger: "#EF4444",
    unlockBy: "daily_win"
  },
  aurora: {
    name: "Aurora Prism",
    colors: ["#2DD4BF", "#C77DFF", "#FFD166", "#38BDF8", "#FB7185"],
    emojis: ["🩵", "🟣", "⭐", "💎", "🌸"],
    core: "#151230",
    coreStroke: "#2DD4BF",
    gridLine: "rgba(45, 212, 191, 0.1)",
    danger: "#FB7185"
  }
};

const THEME_ORDER = ["neon", "aurora", "wood", "paper", "cyber", "sakura", "ocean", "ember"];

const MILESTONES = [
  { id: "first_cascade", icon: "✨", title: "Chain Spark", desc: "Trigger a 2×+ cascade in one snap" },
  { id: "zone_sniper", icon: "⚡", title: "Speed Sniper", desc: "Snap inside a Golden 2× Speed Zone" },
  { id: "core_clear", icon: "💎", title: "Core Architect", desc: "Clear the board • Unlocks Ocean Glass" },
  { id: "fever_ignite", icon: "🔥", title: "Fever Rider", desc: "Ignite Fever Mode • Unlocks Cyber Glass" },
  { id: "mega_score", icon: "👑", title: "Ring Master", desc: "Score 2,500+ in one run • Unlocks Sakura Ink" },
  { id: "daily_win", icon: "📅", title: "Daily Champion", desc: "Beat Daily Ring • Unlocks Ember Gold" },
  { id: "boss_wave_3", icon: "🛡️", title: "Boss Slayer", desc: "Reach Wave 3 in Boss Rush" },
  { id: "streak_10", icon: "🚀", title: "Chain Master", desc: "Hit a 10× consecutive scoring streak" },
  { id: "puzzle_10", icon: "🧩", title: "Puzzle Adept", desc: "Clear 10 stages in Puzzle mode" },
  { id: "puzzle_master", icon: "⭐", title: "Star Collector", desc: "Earn 30+ total stars in Puzzle mode" }
];

const PERK_POOL = [
  {
    id: "prism",
    icon: "🌈",
    name: "Prism Arc",
    desc: "Every 4th ring spawns with a rainbow Wild arc."
  },
  {
    id: "shockwave",
    icon: "💥",
    name: "Cascade Shockwave",
    desc: "Any 3×+ cascade vaporizes the outermost ring layer."
  },
  {
    id: "slow",
    icon: "🐢",
    name: "Zen Orbit",
    desc: "Slows ring spin speed by 22% for pinpoint timing."
  },
  {
    id: "surge",
    icon: "⚡",
    name: "Combo Surge",
    desc: "+50% bonus points on every cascade multiplier."
  },
  {
    id: "shield",
    icon: "🛡️",
    name: "Core Shield",
    desc: "Auto-clears the outer 2 layers once if you hit Danger."
  },
  {
    id: "pairs",
    icon: "🧲",
    name: "Twin Harmony",
    desc: "Incoming rings form cleaner matching color pairs."
  },
  {
    id: "shatter",
    icon: "🔓",
    name: "Shatter Master",
    desc: "Locked segments break & pop instantly on first match."
  }
];

function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* === DOM Elements === */
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const canvasWrap = document.getElementById("canvas-wrap");
const tapHint = document.getElementById("tap-hint");

const scoreEl = document.getElementById("score-value");
const bestEl = document.getElementById("best-value");
const ringStatusEl = document.getElementById("ring-status");
const nextPerkEl = document.getElementById("next-perk-status");
const activePerksEl = document.getElementById("active-perks");
const maxComboEl = document.getElementById("max-combo-val");
const feverChipEl = document.getElementById("fever-chip");
const feverPipsEl = document.getElementById("fever-pips");
const feverLabelEl = document.getElementById("fever-label");

function getWeekKey() {
  const d = new Date();
  const oneJan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - oneJan) / 86400000 + oneJan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

const modeEndlessBtn = document.getElementById("mode-endless");
const modeBasicBtn = document.getElementById("mode-basic");
const modeJourneyBtn = document.getElementById("mode-journey");
const modeRhythmBtn = document.getElementById("mode-rhythm");
const modeDailyBtn = document.getElementById("mode-daily");
const modeWeeklyBtn = document.getElementById("mode-weekly");
const modeBlitzBtn = document.getElementById("mode-blitz");
const modeRushBtn = document.getElementById("mode-rush");
const modePuzzleBtn = document.getElementById("mode-puzzle");
const modeZenBtn = document.getElementById("mode-zen");
const btnZone = document.getElementById("btn-zone");
const bossBarWrap = document.getElementById("boss-bar-wrap");
const bossBarLabel = document.getElementById("boss-bar-label");
const bossBarFill = document.getElementById("boss-bar-fill");
const bossHpText = document.getElementById("boss-hp-text");
const btnHelp = document.getElementById("btn-help");
const btnTheme = document.getElementById("btn-theme");
const btnSound = document.getElementById("btn-sound");
const btnMusic = document.getElementById("btn-music");
const btnShapes = document.getElementById("btn-shapes");
const btnHint = document.getElementById("btn-hint");
const btnSettings = document.getElementById("btn-settings");
const btnRestart = document.getElementById("btn-restart");
const btnLeaderboard = document.getElementById("btn-leaderboard");

const helpDialog = document.getElementById("help-dialog");
const btnCloseHelp = document.getElementById("btn-close-help");
const btnHelpGotit = document.getElementById("btn-help-gotit");

const leaderboardDialog = document.getElementById("leaderboard-dialog");
const btnCloseLb = document.getElementById("btn-close-lb");
const lbTabEndless = document.getElementById("lb-tab-endless");
const lbTabDaily = document.getElementById("lb-tab-daily");
const lbTabWeekly = document.getElementById("lb-tab-weekly");
const lbTabRush = document.getElementById("lb-tab-rush");
const lbTabBasic = document.getElementById("lb-tab-basic");
const lbTabJourney = document.getElementById("lb-tab-journey");
const lbTabRhythm = document.getElementById("lb-tab-rhythm");
const lbTabBlitz = document.getElementById("lb-tab-blitz");
const lbTabZen = document.getElementById("lb-tab-zen");
const lbTabMilestones = document.getElementById("lb-tab-milestones");
const lbTabStats = document.getElementById("lb-tab-stats");
const lbTabPuzzles = document.getElementById("lb-tab-puzzles");
const nameInputWrap = document.getElementById("name-input-wrap");
const streakBannerEl = document.getElementById("streak-banner");
const streakBannerText = document.getElementById("streak-banner-text");
const streakFreezeBadge = document.getElementById("streak-freeze-badge");
const playerNameInput = document.getElementById("player-name-input");
const lbListEl = document.getElementById("lb-list");
const lbFooterNote = document.getElementById("lb-footer-note");

const settingsDialog = document.getElementById("settings-dialog");
const btnCloseSettings = document.getElementById("btn-close-settings");
const sfxVolumeInput = document.getElementById("sfx-volume");
const sfxVolumeVal = document.getElementById("sfx-volume-val");
const musicVolumeInput = document.getElementById("music-volume");
const musicVolumeVal = document.getElementById("music-volume-val");
const coreSkinChoicesEl = document.getElementById("core-skin-choices");

const perkDialog = document.getElementById("perk-dialog");
const perkChoicesEl = document.getElementById("perk-choices");
const btnRerollPerk = document.getElementById("btn-reroll-perk");

const gameoverDialog = document.getElementById("gameover-dialog");
const gameoverEyebrow = document.getElementById("gameover-eyebrow");
const gameoverTitle = document.getElementById("gameover-title");
const finalRankBadge = document.getElementById("final-rank-badge");
const finalRankTitle = document.getElementById("final-rank-title");
const finalTelemetry = document.getElementById("final-telemetry");
const finalScoreEl = document.getElementById("final-score");
const finalComboEl = document.getElementById("final-combo");
const finalRingsEl = document.getElementById("final-rings");
const sharePreviewEl = document.getElementById("share-preview");
const btnSaveRun = document.getElementById("btn-save-run");
const btnShareResult = document.getElementById("btn-share-result");
const btnShareImage = document.getElementById("btn-share-image");
const btnChallengeLink = document.getElementById("btn-challenge-link");
const btnShareClip = document.getElementById("btn-share-clip");
const btnReplay = document.getElementById("btn-replay");
const btnPlayAgain = document.getElementById("btn-play-again");
const milestoneBannerEl = document.getElementById("milestone-banner");
const milestoneBannerIcon = document.getElementById("milestone-banner-icon");
const milestoneBannerTitle = document.getElementById("milestone-banner-title");
const milestoneBannerDesc = document.getElementById("milestone-banner-desc");
const toastEl = document.getElementById("toast");

/* === Game State === */
let themeIdx = 0;
let mode = "endless"; // "endless" | "daily" | "weekly" | "blitz" | "puzzle" | "zen"
let rng = Math.random;

// Cached CSS color (avoids calling getComputedStyle every frame in render!)
let cachedTextColor = "#F4F7FF";
function refreshThemeColors() {
  cachedTextColor = getComputedStyle(document.body).getPropertyValue("--text").trim() || "#FFFFFF";
}
refreshThemeColors();

// Replay clip recorder (.webm)
const replay = new ReplayRecorder(canvas);
replay.enabled = localStorage.getItem("snapring_replay") === "1";

// Puzzle Stages state
let puzzleStageIdx = 0;
let puzzleHistory = [];
let puzzleStars = {};
try {
  puzzleStars = JSON.parse(localStorage.getItem("snapring_puzzle_stars") || "{}") || {};
} catch {
  puzzleStars = {};
}
function savePuzzleStars() {
  localStorage.setItem("snapring_puzzle_stars", JSON.stringify(puzzleStars));
}

// v2.1 UI refs
const btnUndo = document.getElementById("btn-undo");
const paceBarWrap = document.getElementById("pace-bar-wrap");
const paceFill = document.getElementById("pace-fill");
const paceLabel = document.getElementById("pace-label");
const themeChoicesEl = document.getElementById("theme-choices");

let board = []; // Array of 6 columns: board[sector] = [{ color, curLayer, scale, flash, locked, bomb }]
let incoming = null; // { colors: [6], locks: [6], angle, omega, radiusLayer, twist, bombSector, isBoss }
let state = "playing"; // "playing" | "animating" | "perk" | "gameover"

let score = 0;
let bestEndless = Number(localStorage.getItem("snapring_best_endless") || 0);
let bestBasic = Number(localStorage.getItem("snapring_best_basic") || 0);
let bestDaily = Number(localStorage.getItem("snapring_best_daily_" + getTodayKey()) || 0);
let bestWeekly = Number(localStorage.getItem("snapring_best_weekly_" + getWeekKey()) || 0);
let bestBlitz = Number(localStorage.getItem("snapring_best_blitz") || 0);
let bestRush = Number(localStorage.getItem("snapring_best_rush") || 0);
let bestJourney = Number(localStorage.getItem("snapring_best_journey") || 0);
let bestRhythm = Number(localStorage.getItem("snapring_best_rhythm") || 0);
let blitzTimer = BLITZ_SECONDS;

// Friend Challenge Link state (?challenge=SEED&score=2450)
let challengeSeed = "";
let challengeTarget = 0;
let challengeBeaten = false;

// Hold-to-Aim / Slow-Aim (one-thumb precision)
let pointerIsDown = false;
let pointerDownAt = 0;
let aimSlowActive = false;
let aimCharge = 1; // 0..1 focus meter

let ringsSnapped = 0;
let maxCascade = 1;
let currentCascade = 0;
let usedSave = false;
let hasTappedOnce = false;
let activePerks = new Set();
let shieldAvailable = false;
let dailyEmojiHistory = [];

// New ring mechanics state
let speedZoneSector = -1; // -1 = none, 0..5 = active golden 2x speed sector
let zoneBoostActive = false; // 2x score multiplier for current turn
let zoneStreak = 0; // Consecutive Golden Speed Zone hits
let wasBossTurn = false; // True when current resolving ring was a Golden Boss Ring
let popStreak = 0; // Consecutive scoring snaps (3 ignites Fever Mode!)
let feverTimer = 0; // Seconds remaining in Fever Mode (max 10)
const FEVER_DURATION = 10;
let scoredThisTurn = false;
let slowMoTimer = 0; // Brief slow-mo pop on Clutch Save
let clutchArmed = false; // True if player snapped while 1 ring from Danger Line
let clutchAwardedThisTurn = false;
let adrenalineArmed = false; // True if player snapped while stacked high (layers 7-8)
let adrenalineAwardedThisTurn = false;
const ZONE_DURATION = 7;
let zoneMeter = 0; // 0..100 Ring Zone charge
let zoneTimer = 0; // > 0 while Ring Zone bullet-time is active
let zoneFrozenCount = 0; // Count of cells frozen during current Ring Zone
let grooveStreak = 0; // Consecutive On-Beat snaps
let journeyChapterIdx = 0; // Active Journey Mode chapter (0..4)
let sweepPrevSector = -1; // Previous sector crossed by Rhythm Sweeper arm
let sweepWaveCombo = 0; // Consecutive sectors sliced by the Rhythm Sweeper arm
let zoneLastTickSec = 0; // Tracks final-2s Ring Zone countdown heartbeat
let supernovaTimer = 0; // 16-ray radial starburst on Ring Zone detonation
let runPerfectSnaps = 0; // v10.0 Perfect Snap telemetry for Run Rank
let runOnBeatSnaps = 0; // v10.0 On-Beat snap telemetry for Run Rank
let runSupernovas = 0; // v10.0 Ring Zone Supernova count
let nextIncomingColors = null; // v10.0 Tactical NEXT ring lookahead queue
const worldParticles = Array.from({ length: 26 }, () => ({
  x: Math.random() * 420,
  y: Math.random() * 680,
  r: 30 + Math.random() * 220,
  a: Math.random() * Math.PI * 2,
  sp: 0.35 + Math.random() * 0.65,
  phase: Math.random() * Math.PI * 2
}));
let currentBoss = null; // Active Zodiac Boss in Connected Boss Rush
let selectedCoreSkin = localStorage.getItem("snapring_core_skin") || "classic";
let lbViewMode = "endless";
let playerName = (localStorage.getItem("snapring_player_name") || "YOU").slice(0, 12);
playerNameInput.value = playerName;

// v2.6 Custom Player Badge for Leaderboards
const PLAYER_BADGES = [
  { id: "none", icon: "✦", label: "Classic" },
  { id: "rocket", icon: "🚀", label: "Rocket" },
  { id: "crown", icon: "👑", label: "Crown" },
  { id: "bolt", icon: "⚡", label: "Volt" },
  { id: "gem", icon: "💎", label: "Prism" },
  { id: "fire", icon: "🔥", label: "Blaze" }
];
let selectedBadge = localStorage.getItem("snapring_player_badge") || "none";
const badgeChoicesEl = document.getElementById("badge-choices");
function displayPlayerName(rawName) {
  const b = PLAYER_BADGES.find((x) => x.id === selectedBadge);
  return b && b.id !== "none" ? `${b.icon} ${rawName}` : rawName;
}

// v2.5 Consecutive Scoring Streak Tracker
let currentRunStreak = 0;
let bestRunStreak = Number(localStorage.getItem("snapring_best_streak") || 0);

// v5.0: Pause modal, Speed Presets, Player XP/Level, Daily Quests
const btnPause = document.getElementById("btn-pause");
const pauseDialog = document.getElementById("pause-dialog");
const btnClosePause = document.getElementById("btn-close-pause");
const btnPauseResume = document.getElementById("btn-pause-resume");
const btnPauseRestart = document.getElementById("btn-pause-restart");
const btnPauseSettings = document.getElementById("btn-pause-settings");
const lbTabQuests = document.getElementById("lb-tab-quests");
const speedChoicesEl = document.getElementById("speed-choices");
const xpLevelText = document.getElementById("xp-level-text");
const xpProgressText = document.getElementById("xp-progress-text");
const xpFill = document.getElementById("xp-fill");

let speedPreset = localStorage.getItem("snapring_speed_preset") || "normal";
if (!SPEED_PRESETS[speedPreset]) speedPreset = "normal";
if (sound.setSpeedPreset) sound.setSpeedPreset(speedPreset);
let totalXp = Number(localStorage.getItem("snapring_total_xp") || 0);
let prevLevel = getLevelFromXp(totalXp).level;
let pausedPrevState = "playing";

function loadDailyQuestState() {
  const key = `snapring_quests_${getTodayKey()}`;
  try {
    return (
      JSON.parse(localStorage.getItem(key) || "null") || {
        rings: 0,
        maxCascade: 0,
        bestRunScore: 0,
        puzzlesCleared: 0,
        fevers: 0,
        rushWave: 0,
        claimed: []
      }
    );
  } catch {
    return { rings: 0, maxCascade: 0, bestRunScore: 0, puzzlesCleared: 0, fevers: 0, rushWave: 0, claimed: [] };
  }
}
let dailyQuestState = loadDailyQuestState();
function saveDailyQuestState() {
  localStorage.setItem(`snapring_quests_${getTodayKey()}`, JSON.stringify(dailyQuestState));
}

function awardXp(amount, label = "") {
  const add = Math.max(0, Math.floor(Number(amount) || 0));
  if (add <= 0) return;
  totalXp += add;
  localStorage.setItem("snapring_total_xp", String(totalXp));
  const info = getLevelFromXp(totalXp);
  if (info.level > prevLevel) {
    prevLevel = info.level;
    if (sound.playLevelUp) sound.playLevelUp();
    showMilestoneBanner("⭐", `LEVEL ${info.level}!`, label || "Keep chaining cascades!");
  }
}

function trackQuestMetric(metric, value, isMax = false) {
  if (isMax) {
    dailyQuestState[metric] = Math.max(Number(dailyQuestState[metric] || 0), value);
  } else {
    dailyQuestState[metric] = Number(dailyQuestState[metric] || 0) + value;
  }
  const quests = getDailyQuests(getTodayKey());
  if (!Array.isArray(dailyQuestState.claimed)) dailyQuestState.claimed = [];
  for (const q of quests) {
    const cur = Number(dailyQuestState[q.metric] || 0);
    if (cur >= q.target && !dailyQuestState.claimed.includes(q.id)) {
      dailyQuestState.claimed.push(q.id);
      if (sound.playLevelUp) sound.playLevelUp();
      showMilestoneBanner(q.icon, `QUEST DONE: ${q.title}`, `+${q.xp} XP earned!`);
      awardXp(q.xp, "Daily Quest Bonus!");
    }
  }
  saveDailyQuestState();
}

function renderXpBanner() {
  const info = getLevelFromXp(totalXp);
  if (xpLevelText) xpLevelText.textContent = `⭐ LV ${info.level}`;
  if (xpProgressText) xpProgressText.textContent = `${info.currentXp} / ${info.nextLevelXp} XP`;
  if (xpFill) xpFill.style.width = `${info.pct}%`;
}

function pauseGame() {
  if (state === "paused" || state === "gameover" || !pauseDialog) return;
  pausedPrevState = state;
  state = "paused";
  if (sound.playPause) sound.playPause();
  sound.setMusicState({ paused: true });
  pauseDialog.showModal();
}

function resumeGame() {
  if (pauseDialog && pauseDialog.open) pauseDialog.close("resume");
  if (state === "paused") {
    state = pausedPrevState || "playing";
    if (sound.playResume) sound.playResume();
    sound.setMusicState({ paused: false });
  }
}

function loadStats() {
  try {
    return (
      JSON.parse(localStorage.getItem("snapring_stats") || "null") || {
        totalRings: 0,
        biggestCascade: 1,
        coreClears: 0,
        clutchSaves: 0,
        dailyWins: 0,
        weeklyWins: 0
      }
    );
  } catch {
    return {
      totalRings: 0,
      biggestCascade: 1,
      coreClears: 0,
      clutchSaves: 0,
      dailyWins: 0,
      weeklyWins: 0
    };
  }
}
let stats = loadStats();
function saveStats() {
  localStorage.setItem("snapring_stats", JSON.stringify(stats));
}

// Persistent Milestones & Daily Streak
let unlockedMilestones = new Set(
  JSON.parse(localStorage.getItem("snapring_milestones") || "[]")
);

function loadDailyStreak() {
  try {
    return (
      JSON.parse(localStorage.getItem("snapring_daily_streak") || "null") || {
        count: 0,
        lastDate: "",
        freezeAvailable: true
      }
    );
  } catch {
    return { count: 0, lastDate: "", freezeAvailable: true };
  }
}

let dailyStreak = loadDailyStreak();

function saveDailyStreak() {
  localStorage.setItem("snapring_daily_streak", JSON.stringify(dailyStreak));
}

function dayDiff(dateA, dateB) {
  const a = new Date(dateA + "T00:00:00Z");
  const b = new Date(dateB + "T00:00:00Z");
  return Math.round((b - a) / 86400000);
}

function recordDailyWinStreak() {
  const today = getTodayKey();
  if (dailyStreak.lastDate === today) return;
  if (!dailyStreak.lastDate) {
    dailyStreak.count = 1;
  } else {
    const diff = dayDiff(dailyStreak.lastDate, today);
    if (diff === 1) {
      dailyStreak.count += 1;
    } else if (diff === 2 && dailyStreak.freezeAvailable) {
      dailyStreak.count += 1;
      dailyStreak.freezeAvailable = false;
      showToast("❄️ Streak Freeze saved your Daily Streak!");
    } else {
      dailyStreak.count = 1;
      dailyStreak.freezeAvailable = true;
    }
  }
  dailyStreak.lastDate = today;
  saveDailyStreak();
}

function showMilestoneBanner(icon, title, desc = "") {
  if (!milestoneBannerEl) {
    showToast(`${icon} ${title}`);
    return;
  }
  milestoneBannerIcon.textContent = icon;
  milestoneBannerTitle.textContent = title;
  milestoneBannerDesc.textContent = desc;
  milestoneBannerEl.classList.add("show");
  clearTimeout(showMilestoneBanner._t);
  showMilestoneBanner._t = setTimeout(() => {
    milestoneBannerEl.classList.remove("show");
  }, 2900);
}

function unlockMilestone(id) {
  if (unlockedMilestones.has(id)) return;
  unlockedMilestones.add(id);
  localStorage.setItem("snapring_milestones", JSON.stringify([...unlockedMilestones]));
  const m = MILESTONES.find((x) => x.id === id);
  if (m) {
    sound.playMilestoneUnlock();
    showMilestoneBanner(m.icon, m.title, m.desc);
  }
}

function getUnlockedThemeKeys() {
  return THEME_ORDER.filter((k) => {
    const req = THEMES[k].unlockBy;
    return !req || unlockedMilestones.has(req);
  });
}

const SHAPE_GLYPHS = ["●", "▲", "■", "◆", "★"];
let showShapes = localStorage.getItem("snapring_shapes") === "1";
let showMatchPreview = localStorage.getItem("snapring_match_preview") !== "0";
btnShapes.classList.toggle("active", showShapes);
btnShapes.setAttribute("aria-pressed", String(showShapes));

// Sync persisted audio preferences with HUD buttons
btnSound.textContent = sound.enabled ? "🔊" : "🔇";
btnSound.setAttribute("aria-pressed", String(sound.enabled));
btnMusic.classList.toggle("active", sound.musicEnabled);
btnMusic.setAttribute("aria-pressed", String(sound.musicEnabled));
btnMusic.textContent = sound.musicEnabled ? "♪ Music" : "♪ Off";
sound.setTheme(THEME_ORDER[themeIdx]);

// Visual Juice
let particles = [];
let floaters = [];
let beatPulses = []; // Expanding radial shockwaves on cascade pops
let flashAlpha = 0;
let flashColor = "#FFD166";
let sectorFlash = new Array(SECTORS).fill(0);
let motes = Array.from({ length: 22 }, (_, i) => ({
  angle: (i / 22) * Math.PI * 2,
  dist: 0.42 + (i % 5) * 0.14,
  speed: (i % 2 === 0 ? 1 : -1) * (0.04 + (i % 4) * 0.018),
  size: 1.2 + (i % 3) * 0.75,
  alpha: 0.12 + (i % 4) * 0.06
}));
let shakeTime = 0;
let shakeMag = 0;
let hitStopUntil = 0;
let corePulse = 0;
let animTimer = 0;
let pendingStep = null;

// Layout metrics (computed on resize)
let cx = 0;
let cy = 0;
let coreRadius = 32;
let ringWidth = 22;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

/* === Helpers === */
function currentTheme() {
  return THEMES[THEME_ORDER[themeIdx]];
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

function getActiveColorCount() {
  if (mode === "daily") {
    if (ringsSnapped < 6) return 3;
    if (ringsSnapped < 15) return 4;
    return 5;
  }
  if (mode === "weekly") {
    if (ringsSnapped < 8) return 4;
    return 5;
  }
  if (score < 450) return 3;
  if (score < 1400) return 4;
  return 5;
}

function getSpinSpeed() {
  const modeBoost = mode === "weekly" ? 1.18 : 1;
  const base = (0.85 + Math.min(ringsSnapped * 0.028, 1.35)) * modeBoost;
  return activePerks.has("slow") ? base * 0.78 : base;
}

function generateRingColors(isFirstOnboarding = false) {
  if (isFirstOnboarding) {
    // 2-second instant-win onboarding ring matching the starter core!
    return [0, 0, 1, 1, 2, 2];
  }

  const numColors = getActiveColorCount();
  const colors = new Array(SECTORS);
  const pairBias = activePerks.has("pairs") ? 0.8 : 0.55;

  // Build readable 2-arc pairs or mixed single/pair patterns (never 3+ identical in a row)
  let i = 0;
  let lastColor = -1;
  while (i < SECTORS) {
    let c = Math.floor(rng() * numColors);
    if (c === lastColor) c = (c + 1) % numColors;
    const makePair = i <= SECTORS - 2 && rng() < pairBias;
    colors[i] = c;
    if (makePair) {
      colors[i + 1] = c;
      i += 2;
    } else {
      i += 1;
    }
    lastColor = c;
  }

  // Ensure wrap-around doesn't create 3 identical arcs on the incoming ring itself
  if (colors[0] === colors[5] && (colors[1] === colors[0] || colors[4] === colors[5])) {
    colors[5] = (colors[5] + 1) % numColors;
  }

  // Prism Arc perk: every 4th ring gets a Wild arc
  if (activePerks.has("prism") && (ringsSnapped + 1) % 4 === 0) {
    const slot = Math.floor(rng() * SECTORS);
    colors[slot] = WILD;
  }

  return colors;
}

function spawnIncoming(isFirst = false) {
  if (mode === "puzzle") {
    const stage = PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0];
    const def = stage.rings[ringsSnapped] || stage.rings[stage.rings.length - 1];
    speedZoneSector = -1;
    incoming = {
      colors: [...def.colors],
      locks: new Array(SECTORS).fill(false),
      twist: def.twist || null,
      bombSector: typeof def.bombSector === "number" ? def.bombSector : -1,
      isBoss: Boolean(def.isBoss),
      angle: SECTOR_ANGLE * 1.5,
      omega: 0.72 * (ringsSnapped % 2 === 0 ? 1 : -1) * (def.twist === "reverse" ? -1 : 1),
      radiusLayer: isFirst ? MAX_LAYERS + 1.15 : MAX_LAYERS + 1.9,
      targetRadiusLayer: MAX_LAYERS + 1.15
    };
    return;
  }

  let dir = ringsSnapped % 2 === 0 ? 1 : -1;
  const colors = !isFirst && Array.isArray(nextIncomingColors) ? nextIncomingColors : generateRingColors(isFirst);
  nextIncomingColors = generateRingColors(false);
  const locks = new Array(SECTORS).fill(false);

  // Locked segments: start appearing from Ring 5+ (extra frequent in Weekly Challenge; disabled in Basic!)
  const lockEvery = mode === "weekly" ? 1 : 2;
  if (!isFirst && mode !== "basic" && ringsSnapped >= 4 && ringsSnapped % lockEvery === 0) {
    const lockCount = mode === "weekly" && ringsSnapped >= 10 ? 2 : ringsSnapped >= 14 ? 2 : 1;
    for (let k = 0; k < lockCount; k++) {
      const slot = Math.floor(rng() * SECTORS);
      if (colors[slot] !== WILD) locks[slot] = true;
    }
  }

  // Boss Rush mode: back-to-back Bomb & Golden Boss rings!
  let twist = null;
  let bombSector = -1;
  let isBoss = false;
  if (mode === "rush") {
    bombSector = Math.floor(rng() * SECTORS);
    locks[bombSector] = false;
    twist = "bomb";
    if (currentBoss && !isFirst) {
      currentBoss.turnsUntilAttack -= 1;
      if (currentBoss.turnsUntilAttack <= 0) {
        currentBoss.turnsUntilAttack = 4;
        if (currentBoss.attack === "reverse") {
          dir = -dir;
          twist = "reverse";
          sound.playReverseFlip?.();
        } else if (currentBoss.attack === "ghost") {
          twist = "ghost";
          sound.playGhostPhase?.();
        } else if (currentBoss.attack === "lock") {
          for (let k = 0; k < 2; k++) {
            const slot = (bombSector + 1 + k * 2) % SECTORS;
            if (colors[slot] !== WILD) locks[slot] = true;
          }
        }
        spawnFloater(cx, cy - coreRadius - 56, currentBoss.attackLabel, "#FF5E6C", 19);
      }
    }
    if ((ringsSnapped + 1) % 3 === 0 || isFirst) {
      isBoss = true;
      for (let k = 0; k < 2; k++) {
        const slot = (bombSector + 2 + k * 2) % SECTORS;
        if (colors[slot] !== WILD) locks[slot] = true;
      }
      if (!isFirst) {
        const bName = currentBoss ? `${currentBoss.icon} ${currentBoss.name.toUpperCase()}` : `BOSS WAVE ${Math.floor((ringsSnapped + 1) / 3) + 1}`;
        showMilestoneBanner("👑", bName, "Bomb + Double Locks • Charge Zone!");
        if (sound.playBossAppear) sound.playBossAppear();
        flashColor = "#FFD166";
        flashAlpha = 0.24;
      }
    } else if (ringsSnapped % 2 === 1) {
      dir = -dir;
    }
  } else if (!isFirst && (mode === "endless" || mode === "weekly") && ringsSnapped >= 6) {
    if ((ringsSnapped + 1) % 25 === 0) {
      isBoss = true;
      twist = "bomb";
      bombSector = Math.floor(rng() * SECTORS);
      locks[bombSector] = false;
      for (let k = 0; k < 2; k++) {
        const slot = (bombSector + 2 + k * 2) % SECTORS;
        if (colors[slot] !== WILD) locks[slot] = true;
      }
      showMilestoneBanner("👑", "BOSS RING!", "Bomb Arc + Double Locks • Bonus Fever!");
      if (sound.playBossAppear) sound.playBossAppear();
      flashColor = "#FFD166";
      flashAlpha = 0.26;
    } else {
      const roll = rng();
      if ((ringsSnapped + 1) % 10 === 0 || roll < 0.08) {
        twist = "bomb";
        bombSector = Math.floor(rng() * SECTORS);
        locks[bombSector] = false;
        showToast("💣 Bomb Arc Ring!");
      } else if ((ringsSnapped + 1) % 12 === 0) {
        twist = "reverse";
        dir = -dir;
        if (sound.playReverseFlip) sound.playReverseFlip();
        showToast("⇄ Reverse Spin!");
      } else if ((ringsSnapped + 1) % 15 === 0) {
        twist = "ghost";
        if (sound.playGhostPhase) sound.playGhostPhase();
        showToast("👻 Ghost Ring!");
      }
    }
  }

  // Speed Zone: golden 2x overdrive sector every 3rd ring starting Ring 3+ (disabled in Basic!)
  if (!isFirst && mode !== "basic" && ringsSnapped >= 2 && (ringsSnapped + 1) % 3 === 0) {
    speedZoneSector = Math.floor(rng() * SECTORS);
  } else {
    speedZoneSector = -1;
  }

  incoming = {
    colors,
    locks,
    twist,
    bombSector,
    isBoss,
    angle: isFirst ? SECTOR_ANGLE * 1.5 : rng() * Math.PI * 2,
    omega: getSpinSpeed() * (SPEED_PRESETS[speedPreset]?.mult || 1) * dir * (isBoss ? 1.12 : 1),
    radiusLayer: MAX_LAYERS + 1.15
  };
}

function getPointerSector(angle) {
  const pointerAngle = (((angle + SECTOR_ANGLE / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(pointerAngle / SECTOR_ANGLE) % SECTORS;
}

function maxOccupiedLayer() {
  let max = 0;
  for (let s = 0; s < SECTORS; s++) {
    if (board[s].length > max) max = board[s].length;
  }
  return max;
}

function updateHUD() {
  const nextScoreStr = score.toLocaleString();
  if (scoreEl.textContent !== nextScoreStr) {
    scoreEl.textContent = nextScoreStr;
    if (score > 0) {
      scoreEl.classList.remove("bump");
      void scoreEl.offsetWidth;
      scoreEl.classList.add("bump");
      clearTimeout(updateHUD._bt);
      updateHUD._bt = setTimeout(() => scoreEl.classList.remove("bump"), 250);
    }
  }
  const best =
    mode === "basic"
      ? bestBasic
      : mode === "daily"
        ? bestDaily
        : mode === "weekly"
          ? bestWeekly
          : mode === "blitz"
            ? bestBlitz
            : mode === "rush"
              ? bestRush
              : mode === "journey"
                ? bestJourney
                : mode === "rhythm"
                  ? bestRhythm
                  : bestEndless;
  bestEl.textContent = best.toLocaleString();
  maxComboEl.textContent = `${maxCascade}×`;

  if (mode === "basic") {
    ringStatusEl.textContent = `BASIC • RING ${ringsSnapped + 1}`;
    nextPerkEl.textContent = "CLASSIC PURE";
  } else if (mode === "daily") {
    ringStatusEl.textContent = `DAILY ${Math.min(ringsSnapped + 1, DAILY_TOTAL_RINGS)}/${DAILY_TOTAL_RINGS}`;
    nextPerkEl.textContent = dailyStreak.count > 0 ? `🔥 ${dailyStreak.count}D` : getTodayKey().slice(5);
  } else if (mode === "weekly") {
    ringStatusEl.textContent = `WEEKLY ${Math.min(ringsSnapped + 1, WEEKLY_TOTAL_RINGS)}/${WEEKLY_TOTAL_RINGS}`;
    nextPerkEl.textContent = `${getWeekKey().slice(5)} • 2×🔒`;
  } else if (mode === "blitz") {
    ringStatusEl.textContent = `⏱ ${Math.ceil(blitzTimer)}s`;
    nextPerkEl.textContent = `RING ${ringsSnapped + 1}`;
  } else if (mode === "journey") {
    const ch = getJourneyChapter(ringsSnapped);
    ringStatusEl.textContent = `${ch.icon} ${ch.name.toUpperCase()}`;
    nextPerkEl.textContent = `RING ${Math.min(ringsSnapped + 1, 50)}/50 • ${ch.bpm} BPM`;
  } else if (mode === "rhythm") {
    ringStatusEl.textContent = `🎵 RHYTHM ${ringsSnapped + 1}`;
    nextPerkEl.textContent = grooveStreak >= 2 ? `♪ GROOVE ×${grooveStreak}` : "SWEEP ON BEAT";
  } else if (mode === "rush") {
    ringStatusEl.textContent = currentBoss
      ? `${currentBoss.icon} WAVE ${currentBoss.wave}`
      : `👑 RUSH ${ringsSnapped + 1}`;
    nextPerkEl.textContent = currentBoss ? `ATK IN ${currentBoss.turnsUntilAttack}` : `WAVE ${Math.floor(ringsSnapped / 3) + 1}`;
  } else if (mode === "puzzle") {
    const stage = PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0];
    const left = Math.max(0, stage.maxMoves - ringsSnapped);
    ringStatusEl.textContent = `PUZZLE ${stage.id}/${PUZZLE_STAGES.length}`;
    nextPerkEl.textContent = `${left} ${left === 1 ? "TAP" : "TAPS"} LEFT`;
  } else if (mode === "zen") {
    ringStatusEl.textContent = `ZEN RING ${ringsSnapped + 1}`;
    nextPerkEl.textContent = "NO FAIL ∞";
  } else {
    ringStatusEl.textContent = `RING ${ringsSnapped + 1}`;
    if (challengeTarget > 0) {
      nextPerkEl.textContent = score >= challengeTarget ? "🏆 BEATEN!" : `BEAT ${challengeTarget.toLocaleString()}`;
    } else {
      const toPerk = 10 - (ringsSnapped % 10);
      nextPerkEl.textContent = `PERK IN ${toPerk}`;
    }
  }
  modeDailyBtn.textContent = dailyStreak.count > 0 ? `Daily 🔥${dailyStreak.count}` : "Daily";

  // v7.0 Connected Boss HP Bar
  if (bossBarWrap && bossBarLabel && bossBarFill && bossHpText) {
    const showBoss = mode === "rush" && Boolean(currentBoss);
    bossBarWrap.hidden = !showBoss;
    if (showBoss) {
      const pct = Math.max(0, Math.min(100, Math.round((currentBoss.hp / currentBoss.maxHp) * 100)));
      bossBarLabel.textContent = `${currentBoss.icon} ${currentBoss.name.toUpperCase()}`;
      bossBarFill.style.width = `${pct}%`;
      bossHpText.textContent = String(currentBoss.hp);
    }
  }

  // v7.0 Ring Zone Button (hidden in Puzzle & Basic classic mode)
  if (btnZone) {
    btnZone.hidden = mode === "puzzle" || mode === "basic";
    const isZoneOn = zoneTimer > 0;
    const isZoneReady = !isZoneOn && zoneMeter >= 100;
    btnZone.classList.toggle("active", isZoneOn);
    btnZone.classList.toggle("ready", isZoneReady);
    btnZone.textContent = isZoneOn
      ? `⚡ ZONE ${Math.ceil(zoneTimer)}s`
      : isZoneReady
        ? "⚡ ZONE READY!"
        : `⚡ ZONE ${Math.floor(zoneMeter)}%`;
  }

  // Live Ghost Rival / Personal Best Pace Bar
  if (paceBarWrap && paceFill && paceLabel) {
    const target = challengeTarget > 0 && mode === "endless" ? challengeTarget : best;
    const showPace = (mode === "endless" || mode === "blitz" || mode === "rush" || mode === "journey" || mode === "rhythm") && target > 0;
    paceBarWrap.hidden = !showPace;
    if (showPace) {
      const pct = Math.min(100, Math.round((score / target) * 100));
      paceFill.style.width = `${pct}%`;
      const beaten = score >= target;
      paceFill.classList.toggle("beaten", beaten);
      const prefix = challengeTarget > 0 && mode === "endless" ? "RIVAL" : "PB";
      paceLabel.textContent = beaten ? `🏆 ${prefix} BEATEN!` : `${prefix} ${target.toLocaleString()} (${pct}%)`;
    }
  }
  if (btnHint) {
    btnHint.hidden = mode !== "puzzle" || state !== "playing";
  }
  if (btnUndo) {
    btnUndo.hidden = mode !== "puzzle" || puzzleHistory.length === 0 || state !== "playing";
  }

  activePerksEl.innerHTML = "";
  for (const id of activePerks) {
    const p = PERK_POOL.find((x) => x.id === id);
    if (!p) continue;
    const badge = document.createElement("span");
    badge.className = "perk-badge";
    badge.textContent = p.icon;
    badge.title = `${p.name}: ${p.desc}`;
    activePerksEl.appendChild(badge);
  }

  // Fever streak pips & active state
  const isFever = feverTimer > 0;
  feverChipEl.classList.toggle("active", isFever);
  document.body.classList.toggle("fever-active", isFever);
  const pips = feverPipsEl.querySelectorAll(".pip");
  pips.forEach((pip, idx) => {
    pip.classList.toggle("lit", isFever || idx < popStreak);
  });
  feverLabelEl.textContent = isFever ? `🔥 2× ${Math.ceil(feverTimer)}s` : "FEVER";

  // Keep adaptive music locked to game mode, fever, danger, zone, Journey BPM, and dialogs
  const highest = maxOccupiedLayer();
  const inDanger = mode !== "zen" && mode !== "blitz" && highest >= MAX_LAYERS - 1;
  sound.setMusicState({
    mode: mode === "blitz" ? "weekly" : mode,
    fever: isFever,
    danger: inDanger,
    paused: state === "paused" || state === "perk" || state === "gameover",
    zone: zoneTimer > 0,
    bpm: mode === "journey" ? getJourneyChapter(ringsSnapped).bpm : 0
  });
}

/* === Initialization === */
function resetGame(newMode = mode) {
  mode = newMode;
  rng =
    challengeSeed && mode === "endless"
      ? mulberry32(hashString("CHALLENGE-" + challengeSeed))
      : mode === "daily"
        ? mulberry32(hashString("SNAPRING-" + getTodayKey()))
        : mode === "weekly"
          ? mulberry32(hashString("SNAPRING-WEEKLY-" + getWeekKey()))
          : Math.random;

  if (perkDialog.open) perkDialog.close();
  if (gameoverDialog.open) gameoverDialog.close();
  clearSavedRun();

  board = Array.from({ length: SECTORS }, () => []);
  score = 0;
  ringsSnapped = 0;
  maxCascade = 1;
  currentCascade = 0;
  usedSave = false;
  activePerks = new Set();
  shieldAvailable = false;
  dailyEmojiHistory = [];
  speedZoneSector = -1;
  zoneBoostActive = false;
  zoneStreak = 0;
  wasBossTurn = false;
  zoneMeter = 0;
  zoneTimer = 0;
  zoneFrozenCount = 0;
  grooveStreak = 0;
  journeyChapterIdx = 0;
  sweepPrevSector = -1;
  sweepWaveCombo = 0;
  zoneLastTickSec = 0;
  supernovaTimer = 0;
  runPerfectSnaps = 0;
  runOnBeatSnaps = 0;
  runSupernovas = 0;
  nextIncomingColors = null;
  document.body.classList.remove("zone-active");
  currentBoss = mode === "rush" ? { ...getZodiacBoss(1), hp: getZodiacBoss(1).maxHp, turnsUntilAttack: 4 } : null;
  if (mode === "journey") {
    applyThemeByKey(JOURNEY_CHAPTERS[0].theme);
  }
  popStreak = 0;
  currentRunStreak = 0;
  feverTimer = 0;
  blitzTimer = BLITZ_SECONDS;
  challengeBeaten = false;
  aimCharge = 1;
  aimSlowActive = false;
  pointerIsDown = false;
  scoredThisTurn = false;
  slowMoTimer = 0;
  clutchArmed = false;
  clutchAwardedThisTurn = false;
  adrenalineArmed = false;
  adrenalineAwardedThisTurn = false;
  particles = [];
  floaters = [];
  beatPulses = [];
  state = "playing";
  pendingStep = null;

  if (mode === "puzzle") {
    puzzleHistory = [];
    const stage = PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0];
    board = clonePuzzleBoard(stage);
  } else {
    puzzleHistory = [];
    // Seed initial starter layer so player immediately sees what to match!
    const starter = [0, 0, 1, 1, 2, 2];
    for (let s = 0; s < SECTORS; s++) {
      board[s].push({ color: starter[s], locked: false, bomb: false, curLayer: 0, scale: 1, flash: 0 });
    }
  }

  if (!hasTappedOnce) {
    tapHint.classList.remove("hidden");
  }

  replay.start();
  spawnIncoming(true);
  updateHUD();
}

/* === Core Snap Action === */
function handleSnap() {
  if (state !== "playing" || !incoming) return;

  if (mode === "puzzle") {
    puzzleHistory.push({
      board: board.map((col) => col.map((cell) => ({ ...cell }))),
      ringsSnapped,
      score,
      maxCascade
    });
  }

  sound.unlock();
  sound.playSnap();

  if (!hasTappedOnce) {
    hasTappedOnce = true;
    tapHint.classList.add("hidden");
  }

  // Arm Clutch Save (layer 8) & Danger Adrenaline 1.5x (layers 7-8) when stacked high!
  const topBeforeSnap = maxOccupiedLayer();
  clutchArmed = mode !== "zen" && mode !== "blitz" && topBeforeSnap >= MAX_LAYERS - 1;
  clutchAwardedThisTurn = false;
  adrenalineArmed = mode !== "zen" && mode !== "blitz" && topBeforeSnap >= MAX_LAYERS - 2;
  adrenalineAwardedThisTurn = false;

  // Check if snapped inside the Golden Speed Zone!
  zoneBoostActive =
    speedZoneSector !== -1 && getPointerSector(incoming.angle) === speedZoneSector;
  if (speedZoneSector !== -1) {
    zoneStreak = zoneBoostActive ? zoneStreak + 1 : 0;
  }
  if (zoneBoostActive) {
    sound.playZoneBoost();
    unlockMilestone("zone_sniper");
    if (zoneStreak >= 2) {
      const streakBonus = 100 * zoneStreak;
      score += streakBonus;
      spawnFloater(cx, cy - coreRadius - 56, `⚡ ZONE STREAK ×${zoneStreak}! +${streakBonus}`, "#FFD166", 20);
    } else {
      spawnFloater(cx, cy - coreRadius - 56, "⚡ SPEED ZONE 2×!", "#FFD166", 20);
    }
    corePulse = 0.8;
  }

  // Normalize angle to nearest sector offset & evaluate Perfect Snap precision
  const { sectorShift, isPerfect } = getSnapPrecision(incoming.angle, SECTORS);
  if (isPerfect && mode !== "puzzle") {
    runPerfectSnaps += 1;
    const perfectPts = Math.round(75 * (feverTimer > 0 ? 2 : 1));
    score += perfectPts;
    aimCharge = Math.min(1, aimCharge + 0.2);
    zoneMeter = Math.min(100, zoneMeter + 10);
    sound.playPerfectSnap?.();
    spawnFloater(cx, cy - coreRadius - 30, `✨ PERFECT! +${perfectPts}`, "#FFD166", 16);
    beatPulses.push({
      radius: coreRadius + 0.35 * ringWidth,
      maxRadius: coreRadius + 3.2 * ringWidth,
      color: "#FFD166",
      alpha: 0.72,
      width: 2.2
    });
  }

  // v7.0 & v7.9 On-Beat Snapping & Musical Synaesthesia (PERFECT BEAT! vs ON BEAT! + Groove Milestones)
  if (mode !== "puzzle") {
    const beat = sound.getBeatPhase();
    const timing = evaluateBeatTiming(beat.phase, beat.bpm, 115);
    if (timing.isOnBeat) {
      runOnBeatSnaps += 1;
      grooveStreak += 1;
      const { pts: groovePts, zoneGain } = computeBeatBonus(timing.grade, grooveStreak, feverTimer > 0);
      score += groovePts;
      zoneMeter = Math.min(100, zoneMeter + zoneGain + (mode === "rhythm" ? 4 : 0));
      if (grooveStreak === 3 || grooveStreak === 5 || grooveStreak === 8) {
        sound.playGrooveMilestone?.(grooveStreak);
        showToast(`♪ GROOVE FLOW ×${grooveStreak}!`);
      } else {
        sound.playBeatSnap?.(grooveStreak);
      }
      const isPerfBeat = timing.grade === "PERFECT";
      const beatLabel = isPerfBeat
        ? grooveStreak >= 2
          ? `♪ PERFECT BEAT ×${grooveStreak}! +${groovePts}`
          : `♪ PERFECT BEAT! +${groovePts}`
        : grooveStreak >= 2
          ? `♪ ON BEAT ×${grooveStreak}! +${groovePts}`
          : `♪ ON BEAT! +${groovePts}`;
      spawnFloater(cx, cy + coreRadius + 24, beatLabel, isPerfBeat ? "#FFD166" : "#38BDF8", isPerfBeat ? 16 : 15);
    } else {
      grooveStreak = 0;
    }
  }

  // Drop each incoming arc radially inward into its aligned sector column
  for (let i = 0; i < SECTORS; i++) {
    const targetSector = (i + sectorShift) % SECTORS;
    const col = board[targetSector];
    col.push({
      color: incoming.colors[i],
      locked: Boolean(incoming.locks && incoming.locks[i]),
      bomb: i === incoming.bombSector,
      curLayer: incoming.radiusLayer,
      scale: 1.03,
      flash: 0.42 + (i % 2) * 0.1
    });
  }

  beatPulses.push({
    radius: coreRadius + 0.5 * ringWidth,
    maxRadius: coreRadius + (MAX_LAYERS + 0.6) * ringWidth,
    color: zoneBoostActive || incoming.isBoss ? "#FFD166" : currentTheme().coreStroke,
    alpha: zoneBoostActive || incoming.isBoss ? 0.62 : 0.28,
    width: zoneBoostActive || incoming.isBoss ? 3.5 : 1.6
  });

  wasBossTurn = Boolean(incoming.isBoss);
  ringsSnapped += 1;
  stats.totalRings += 1;
  saveStats();
  currentCascade = 0;
  scoredThisTurn = false;
  incoming = null;
  state = "animating";
  animTimer = 0.13; // Crisp 130ms radial drop before checking matches
  pendingStep = checkMatchesAndCascade;
  updateHUD();
}

/* === Cluster Matching (BFS on Cylindrical Grid) === */
function findMatchingClusters() {
  return findMatchingClustersCore(board, SECTORS);
}

function cellCenter(sector, layer) {
  const angle = sector * SECTOR_ANGLE + SECTOR_ANGLE / 2 - Math.PI / 2;
  const r = coreRadius + (layer + 0.5) * ringWidth;
  return {
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r
  };
}

const MAX_PARTICLES = 140;
const PARTICLE_SHAPES = ["dot", "shard", "diamond"];
function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    const a = Math.random() * Math.PI * 2;
    const sp = 68 + Math.random() * 210;
    const shape = PARTICLE_SHAPES[i % PARTICLE_SHAPES.length];
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.42 + Math.random() * 0.28,
      maxLife: 0.7,
      size: shape === "dot" ? 2.5 + Math.random() * 3.5 : 3.2 + Math.random() * 3.8,
      color,
      shape,
      rot: Math.random() * Math.PI * 2,
      vr: shape === "dot" ? 0 : (Math.random() - 0.5) * 14
    });
  }
}

const MAX_FLOATERS = 24;
function spawnFloater(x, y, text, color = "#FFFFFF", size = 18) {
  if (floaters.length >= MAX_FLOATERS) floaters.shift();
  floaters.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
}

function applyThemeByKey(key) {
  const idx = THEME_ORDER.indexOf(key);
  if (idx === -1) return;
  themeIdx = idx;
  document.body.dataset.theme = key;
  refreshThemeColors();
  sound.setTheme(key);
}

function damageCurrentBoss(dmg, isBarrage = false) {
  if (mode !== "rush" || !currentBoss || dmg <= 0) return;
  currentBoss.hp = Math.max(0, currentBoss.hp - dmg);
  sound.playBossHit?.(isBarrage);
  if (isBarrage) {
    spawnFloater(cx, cy - coreRadius - 72, `💥 CONNECTED BARRAGE -${dmg}!`, "#FFD166", 21);
  }
  if (currentBoss.hp <= 0) {
    const nextWave = currentBoss.wave + 1;
    score += 500;
    clearOuterLayers(1);
    sound.playCoreClear();
    flashColor = "#FFD166";
    flashAlpha = 0.36;
    showMilestoneBanner("👑", `${currentBoss.name.toUpperCase()} DEFEATED!`, "+500 Bonus • Next Zodiac Boss Incoming");
    const nextBoss = getZodiacBoss(nextWave);
    currentBoss = { ...nextBoss, hp: nextBoss.maxHp, turnsUntilAttack: 4 };
  }
  updateHUD();
}

function activateRingZone() {
  if (state !== "playing" || mode === "basic") return;
  if (zoneTimer > 0) {
    detonateRingZone();
    return;
  }
  if (zoneMeter < 100) {
    showToast(`⚡ Zone at ${Math.floor(zoneMeter)}% — Chain cascades or hit On-Beat!`);
    return;
  }
  zoneMeter = 0;
  zoneTimer = ZONE_DURATION;
  zoneFrozenCount = 0;
  document.body.classList.add("zone-active");
  sound.playZoneEnter?.();
  flashColor = "#C77DFF";
  flashAlpha = 0.3;
  spawnFloater(cx, cy - coreRadius - 44, "⚡ RING ZONE!", "#C77DFF", 24);
  updateHUD();
}

function detonateRingZone() {
  zoneTimer = 0;
  document.body.classList.remove("zone-active");
  const toRemove = new Set();
  const theme = currentTheme();
  let frozenPopped = 0;
  for (let s = 0; s < SECTORS; s++) {
    for (let l = 0; l < board[s].length; l++) {
      const cell = board[s][l];
      if (cell.zoneFrozen) {
        toRemove.add(`${s},${l}`);
        frozenPopped += 1;
        sectorFlash[s] = 1;
        const pos = cellCenter(s, l);
        spawnParticles(pos.x, pos.y, "#FFD166", 12);
        spawnParticles(pos.x, pos.y, "#C77DFF", 6);
      }
    }
  }
  zoneFrozenCount = 0;
  if (frozenPopped > 0) {
    runSupernovas += 1;
    board = collapseBoard(board, toRemove);
    const feverMult = feverTimer > 0 ? 2 : 1;
    const bonus = Math.round(frozenPopped * 95 * (1 + frozenPopped * 0.08) * feverMult);
    score += bonus;
    scoredThisTurn = true;
    saveBest();
    sound.playZoneDetonate?.(frozenPopped);
    supernovaTimer = 0.55;
    hitStopUntil = performance.now() + 85;
    flashColor = "#FFD166";
    flashAlpha = 0.42;
    shakeTime = 0.32;
    shakeMag = 10;
    beatPulses.push({
      radius: coreRadius,
      maxRadius: coreRadius + (MAX_LAYERS + 1.6) * ringWidth,
      color: "#FFD166",
      alpha: 0.95,
      width: 6
    });
    spawnFloater(cx, cy - 16, `✨ SUPERNOVA ×${frozenPopped}! +${bonus}`, "#FFD166", 24);
    if (mode === "rush") {
      damageCurrentBoss(Math.round(bonus * 0.65), true);
    }
  } else {
    showToast("⚡ Ring Zone Ended");
  }
  updateHUD();
}

function sweepRhythmSector(sector) {
  if (mode !== "rhythm" || !board[sector] || board[sector].length === 0) {
    sweepWaveCombo = 0;
    return;
  }
  const toRemove = new Set();
  let sliced = 0;
  const theme = currentTheme();
  for (let l = 0; l < board[sector].length; l++) {
    const cell = board[sector][l];
    if (cell.sweepMarked) {
      toRemove.add(`${sector},${l}`);
      sliced += 1;
      const pos = cellCenter(sector, l);
      spawnParticles(pos.x, pos.y, theme.colors[cell.color] || "#38BDF8", 10);
    }
  }
  if (sliced === 0) {
    sweepWaveCombo = 0;
    return;
  }
  sweepWaveCombo += 1;
  board = collapseBoard(board, toRemove);
  // Auto-mark any newly formed 3+ clusters after column collapse so sweeper chains seamlessly
  const postClusters = findMatchingClusters();
  for (const cluster of postClusters) {
    for (const [cs, cl] of cluster.cells) {
      const c = board[cs]?.[cl];
      if (c && !c.sweepMarked) {
        c.sweepMarked = true;
        c.flash = 0.65;
      }
    }
  }
  sectorFlash[sector] = 1;
  const pts = computeSweepScore(sliced, grooveStreak, sweepWaveCombo, feverTimer > 0);
  score += pts;
  zoneMeter = Math.min(100, zoneMeter + sliced * 5 + sweepWaveCombo * 3);
  saveBest();
  sound.playSweepSlice?.(Math.min(8, sliced + sweepWaveCombo + grooveStreak));
  const p = cellCenter(sector, Math.max(0, board[sector].length));
  const label = sweepWaveCombo >= 2 ? `🎵 WAVE ×${sweepWaveCombo}! +${pts}` : `🎵 SLICE +${pts}`;
  spawnFloater(p.x, p.y - 10, label, sweepWaveCombo >= 2 ? "#FFD166" : "#38BDF8", sweepWaveCombo >= 2 ? 19 : 17);
  updateHUD();
}

function checkMatchesAndCascade() {
  const clusters = findMatchingClusters();

  if (clusters.length > 0) {
    // v7.0 Ring Zone: freeze matched clusters in gold until Supernova detonation!
    if (zoneTimer > 0) {
      let newlyFrozen = 0;
      for (const cluster of clusters) {
        for (const [s, l] of cluster.cells) {
          const cell = board[s][l];
          if (cell && !cell.zoneFrozen) {
            cell.zoneFrozen = true;
            cell.locked = false;
            cell.flash = 0.95;
            newlyFrozen += 1;
            const pos = cellCenter(s, l);
            spawnParticles(pos.x, pos.y, "#FFD166", 6);
          }
        }
      }
      if (newlyFrozen > 0) {
        zoneFrozenCount += newlyFrozen;
        scoredThisTurn = true;
        sound.playBeatSnap?.(zoneFrozenCount);
        spawnFloater(cx, cy - coreRadius - 24, `⚡ ZONE LOCKED ×${zoneFrozenCount}`, "#FFD166", 19);
      }
      finishTurn();
      return;
    }

    // v7.0 Rhythm Sweeper Mode: mark clusters for the rotating beat-sweeper arm!
    if (mode === "rhythm") {
      let newlyMarked = 0;
      for (const cluster of clusters) {
        for (const [s, l] of cluster.cells) {
          const cell = board[s][l];
          if (cell && !cell.sweepMarked) {
            cell.sweepMarked = true;
            cell.locked = false;
            cell.flash = 0.85;
            newlyMarked += 1;
          }
        }
      }
      if (newlyMarked > 0) {
        scoredThisTurn = true;
        sound.playBeatSnap?.(grooveStreak + 2);
        spawnFloater(cx, cy - coreRadius - 22, `🎵 SWEEP LOCKED (${newlyMarked})`, "#38BDF8", 17);
      }
      finishTurn();
      return;
    }

    currentCascade += 1;
    if (currentCascade > maxCascade) maxCascade = currentCascade;
    if (currentCascade > stats.biggestCascade) {
      stats.biggestCascade = currentCascade;
      saveStats();
    }

    const toRemove = new Set();
    const toUnlock = new Set();
    const bombCenters = [];
    let totalPopped = 0;
    let totalUnlocked = 0;
    const theme = currentTheme();
    const instantShatter = activePerks.has("shatter");

    for (const cluster of clusters) {
      const colHex = theme.colors[cluster.color] || "#FFFFFF";
      for (const [s, l] of cluster.cells) {
        const k = `${s},${l}`;
        const cell = board[s][l];
        if (cell.locked && !instantShatter) {
          if (!toUnlock.has(k)) {
            toUnlock.add(k);
            cell.locked = false;
            cell.flash = 0.85;
            totalUnlocked += 1;
            const pos = cellCenter(s, l);
            sectorFlash[s] = Math.max(sectorFlash[s], 0.55);
            spawnParticles(pos.x, pos.y, "#E2E8F0", 10);
          }
        } else if (!toRemove.has(k)) {
          toRemove.add(k);
          totalPopped += 1;
          sectorFlash[s] = Math.max(sectorFlash[s], 0.72);
          if (cell.bomb) bombCenters.push([s, l]);
          const pos = cellCenter(s, l);
          spawnParticles(pos.x, pos.y, colHex, 8);
        }
      }
    }

    // Detonate Bomb Arcs: blast adjacent cells in a 3x3 ring neighborhood!
    if (bombCenters.length > 0) {
      sound.playBombBlast();
      flashColor = "#FF5E6C";
      flashAlpha = Math.max(flashAlpha, 0.34);
      beatPulses.push({
        radius: coreRadius + ringWidth,
        maxRadius: coreRadius + (MAX_LAYERS + 1.2) * ringWidth,
        color: "#FF5E6C",
        alpha: 0.9,
        width: 5.5
      });
      const blasted = expandBombBlast(board, bombCenters, SECTORS);
      for (const nk of blasted) {
        if (!toRemove.has(nk)) {
          toRemove.add(nk);
          totalPopped += 1;
          const [ns, nl] = nk.split(",").map(Number);
          sectorFlash[ns] = 1;
          const pos = cellCenter(ns, nl);
          spawnParticles(pos.x, pos.y, "#FF5E6C", 10);
        }
      }
      spawnFloater(cx, cy - coreRadius - 66, "💣 BOOM!", "#FF5E6C", 22);
    }

    if (totalUnlocked > 0) {
      sound.playLockCrack();
    }

    // Track emoji for Daily Share Card
    if (dailyEmojiHistory.length < 10) {
      const firstColor = clusters[0].color;
      dailyEmojiHistory.push(theme.emojis[firstColor] || "✨");
    }

    // Remove matched cells from each column (gravity collapses remaining inward!)
    board = collapseBoard(board, toRemove);

    // Cascade Shockwave perk: 3x+ clears outermost layer
    if (activePerks.has("shockwave") && currentCascade === 3) {
      const top = maxOccupiedLayer();
      if (top > 0) {
        for (let s = 0; s < SECTORS; s++) {
          if (board[s].length === top) {
            board[s].pop();
            const pos = cellCenter(s, top - 1);
            spawnParticles(pos.x, pos.y, "#FFD166", 12);
            totalPopped += 1;
          }
        }
        spawnFloater(cx, cy - coreRadius - 40, "💥 SHOCKWAVE!", "#FFD166", 20);
      }
    }

    // Score calculation (including Speed Zone 2x + Fever 2x + Danger Adrenaline 1.5x + unlock bonus)
    scoredThisTurn = true;
    const perkMult = activePerks.has("surge") && currentCascade >= 2 ? 1.5 : 1;
    const zoneMult = zoneBoostActive ? 2 : 1;
    const feverMult = feverTimer > 0 ? 2 : 1;
    const adrenalineMult = adrenalineArmed && totalPopped > 0 ? 1.5 : 1;
    const gained = Math.round(
      (totalPopped * 25 + totalUnlocked * 40) * currentCascade * perkMult * zoneMult * feverMult * adrenalineMult
    );
    score += gained;
    if (mode !== "puzzle") {
      zoneMeter = Math.min(100, zoneMeter + totalPopped * 3.5 + currentCascade * 8);
    }
    if (mode === "rush" && totalPopped > 0) {
      damageCurrentBoss(Math.round(gained * 0.35), false);
    }

    if (adrenalineArmed && !adrenalineAwardedThisTurn && totalPopped > 0) {
      adrenalineAwardedThisTurn = true;
      spawnFloater(cx, cy + 30, "⚡ ADRENALINE 1.5×!", "#FF6B6B", 17);
    }

    // v5.9 Boss Ring Clear Reward: +350 bonus, ignite/extend Fever, +4s in Blitz
    if (wasBossTurn && currentCascade === 1 && totalPopped > 0) {
      wasBossTurn = false;
      score += 350;
      feverTimer = Math.min(FEVER_DURATION, Math.max(feverTimer + 3.5, 5.5));
      if (mode === "blitz") {
        blitzTimer = Math.min(99, blitzTimer + 4);
      }
      flashColor = "#FFD166";
      flashAlpha = Math.max(flashAlpha, 0.28);
      spawnFloater(
        cx,
        cy - coreRadius - 48,
        mode === "blitz" ? "👑 BOSS CLEAR +350 & +4s!" : "👑 BOSS BONUS +350!",
        "#FFD166",
        20
      );
    }

    // Blitz 60s Mode: reward matches & cascades with extra seconds!
    if (mode === "blitz" && totalPopped > 0) {
      const addSec = currentCascade >= 2 ? 2 : 1;
      blitzTimer = Math.min(99, blitzTimer + addSec);
      spawnFloater(cx, cy - coreRadius - 24, `+${addSec}s`, "#2EE59D", 16);
    }

    // Friend Challenge target celebration
    if (challengeTarget > 0 && !challengeBeaten && score >= challengeTarget) {
      challengeBeaten = true;
      sound.playHighScore();
      showMilestoneBanner("🏆", "CHALLENGE BEATEN!", `You topped ${challengeTarget.toLocaleString()} pts!`);
    }

    // Clutch Save bonus when snapping 1 ring from Danger Line!
    if (clutchArmed && !clutchAwardedThisTurn && totalPopped > 0) {
      clutchAwardedThisTurn = true;
      score += 150;
      stats.clutchSaves += 1;
      saveStats();
      slowMoTimer = 0.28;
      sound.playClutchSave();
      flashColor = "#4EA8DE";
      flashAlpha = 0.28;
      spawnFloater(cx, cy + 52, "⚡ CLUTCH SAVE! +150", "#4EA8DE", 20);
    }

    saveBest();
    if (currentCascade >= 2) unlockMilestone("first_cascade");
    if (score >= 2500) unlockMilestone("mega_score");

    // Extra rainbow burst during Fever Mode
    if (feverTimer > 0) {
      for (let i = 0; i < 14; i++) {
        spawnParticles(cx, cy, theme.colors[i % theme.colors.length], 1);
      }
    }

    // Iter 11: Compute stereo pan from popped cluster sector angle (-0.75..+0.75)
    let panSum = 0;
    let panCount = 0;
    for (const cluster of clusters) {
      for (const [cs] of cluster.cells) {
        const a = cs * SECTOR_ANGLE + SECTOR_ANGLE / 2 - Math.PI / 2;
        panSum += Math.cos(a) * 0.72;
        panCount += 1;
      }
    }
    const popPan = panCount > 0 ? panSum / panCount : 0;

    // Juice: audio, hit-stop, screen shake, beat pulse, floater
    if (totalPopped > 0) sound.playPop(currentCascade - 1, totalPopped, popPan);
    corePulse = Math.min(1.35, 0.72 + totalPopped * 0.08 + currentCascade * 0.1);
    beatPulses.push({
      radius: coreRadius,
      maxRadius: coreRadius + (MAX_LAYERS + 1.4) * ringWidth,
      color: currentCascade >= 2 || feverTimer > 0 ? "#FFD166" : theme.coreStroke,
      alpha: Math.min(0.88, 0.45 + currentCascade * 0.12),
      width: 2.5 + Math.min(currentCascade * 1.5, 6)
    });
    // Iter 8: Double-ring expanding shockwave on 3x+ cascades
    if (currentCascade >= 3) {
      beatPulses.push({
        radius: Math.max(4, coreRadius * 0.55),
        maxRadius: coreRadius + (MAX_LAYERS + 0.8) * ringWidth,
        color: "#FFFFFF",
        alpha: 0.6,
        width: 2
      });
    }
    // Iter 9: Crisp white spark glints at core center on big clusters
    if (totalPopped >= 4) {
      spawnParticles(cx, cy, "#FFFFFF", Math.min(12, totalPopped + 2));
    }
    hitStopUntil = performance.now() + (currentCascade >= 2 ? 42 : 24);
    shakeTime = 0.14 + Math.min(currentCascade * 0.04, 0.18);
    shakeMag = 3 + Math.min(currentCascade * 2.5, 11);

    const totalBoost = zoneMult * feverMult;
    const boostTag = totalBoost >= 4 ? " 🔥4×" : zoneBoostActive ? " ⚡2×" : feverTimer > 0 ? " 🔥2×" : "";
    const label =
      totalPopped === 0 && totalUnlocked > 0
        ? `🔓 UNLOCKED! +${gained}`
        : currentCascade >= 4
          ? `${currentCascade}× MEGA! +${gained}${boostTag}`
          : currentCascade >= 2
            ? `${currentCascade}× CASCADE! +${gained}${boostTag}`
            : `+${gained}${boostTag}`;
    spawnFloater(cx, cy - 10, label, currentCascade >= 2 || totalBoost > 1 ? "#FFD166" : "#FFFFFF", currentCascade >= 2 ? 22 : 17);

    // Core Clear Bonus!
    if (maxOccupiedLayer() === 0) {
      score += 500;
      stats.coreClears += 1;
      saveStats();
      saveBest();
      unlockMilestone("core_clear");
      sound.playCoreClear();
      flashColor = "#2EE59D";
      flashAlpha = 0.34;
      spawnFloater(cx, cy + 28, "✨ CORE CLEAR! +500", "#2EE59D", 22);
      for (let i = 0; i < 36; i++) {
        spawnParticles(cx, cy, theme.colors[i % theme.colors.length], 1);
      }
    }

    // If only locks cracked (nothing popped), don't loop endlessly—settle turn!
    if (totalPopped === 0) {
      animTimer = 0.16;
      pendingStep = finishTurn;
      return;
    }

    updateHUD();
    animTimer = 0.18; // Let collapsed outer arcs fall inward before checking next chain
    pendingStep = checkMatchesAndCascade;
    return;
  }

  // Cascade settled — check Danger Line (Ring Zone auto-detonates as bailout; Zen/Blitz auto-trim!)
  if (maxOccupiedLayer() >= MAX_LAYERS) {
    if (zoneTimer > 0) {
      detonateRingZone();
      if (maxOccupiedLayer() < MAX_LAYERS) {
        animTimer = 0.22;
        pendingStep = checkMatchesAndCascade;
        return;
      }
    }
    if (mode === "blitz") {
      clearOuterLayers(1);
      animTimer = 0.14;
      pendingStep = finishTurn;
      return;
    }
    if (mode === "zen") {
      clearOuterLayers(1);
      spawnFloater(cx, cy - coreRadius - 24, "🌿 ZEN FLOW", "#2EE59D", 16);
      animTimer = 0.18;
      pendingStep = finishTurn;
      return;
    }
    if (shieldAvailable) {
      shieldAvailable = false;
      clearOuterLayers(2);
      sound.playCoreClear();
      spawnFloater(cx, cy, "🛡️ CORE SHIELD SAVED YOU!", "#4EA8DE", 19);
      animTimer = 0.25;
      pendingStep = finishTurn;
      return;
    }
    triggerGameOver(false);
    return;
  }

  finishTurn();
}

function clearOuterLayers(count = 2) {
  const theme = currentTheme();
  for (let c = 0; c < count; c++) {
    const top = maxOccupiedLayer();
    if (top <= 0) break;
    for (let s = 0; s < SECTORS; s++) {
      if (board[s].length === top) {
        const cell = board[s].pop();
        const pos = cellCenter(s, top - 1);
        spawnParticles(pos.x, pos.y, theme.colors[cell.color] || "#FFD166", 9);
      }
    }
  }
}

function finishTurn() {
  // v5.0 Daily Quests & XP progress
  trackQuestMetric("rings", 1, false);
  if (maxCascade >= 2) trackQuestMetric("maxCascade", maxCascade, true);
  if (score > 0) trackQuestMetric("bestRunScore", score, true);
  if (mode === "rush") trackQuestMetric("rushWave", Math.floor(ringsSnapped / 3) + 1, true);
  awardXp(12 + (scoredThisTurn ? 10 : 0), "Nice snap!");

  // Update Fever Streak & v2.5 Run Streak Milestones
  if (scoredThisTurn) {
    currentRunStreak += 1;
    if (currentRunStreak > bestRunStreak) {
      bestRunStreak = currentRunStreak;
      localStorage.setItem("snapring_best_streak", String(bestRunStreak));
    }
    if (currentRunStreak === 5 || currentRunStreak === 10 || currentRunStreak === 25) {
      const bonus = currentRunStreak * 100;
      score += bonus;
      spawnFloater(cx, cy - coreRadius - 56, `⚡ ${currentRunStreak}× STREAK +${bonus}`, "#38BDF8", 19);
      showToast(`⚡ ${currentRunStreak}-Ring Scoring Streak! +${bonus} bonus`);
    }
    if (currentRunStreak >= 10) unlockMilestone("streak_10");
    if (mode === "rush" && ringsSnapped >= 6) unlockMilestone("boss_wave_3");
    if (feverTimer > 0) {
      feverTimer = Math.min(FEVER_DURATION, feverTimer + 2.5);
    } else {
      popStreak += 1;
      if (popStreak >= 3) {
        popStreak = 0;
        feverTimer = FEVER_DURATION;
        unlockMilestone("fever_ignite");
        trackQuestMetric("fevers", 1, false);
        awardXp(35, "Fever Mode Bonus!");
        sound.playFeverIgnite();
        spawnFloater(cx, cy - coreRadius - 32, "🔥 FEVER MODE! 2×", "#FFD166", 23);
        const theme = currentTheme();
        for (let i = 0; i < 28; i++) {
          spawnParticles(cx, cy, theme.colors[i % theme.colors.length], 1);
        }
      }
    }
  } else {
    currentRunStreak = 0;
    popStreak = 0;
  }

  // Daily mode victory check
  if (mode === "daily" && ringsSnapped >= DAILY_TOTAL_RINGS) {
    recordDailyWinStreak();
    stats.dailyWins += 1;
    saveStats();
    unlockMilestone("daily_win");
    sound.playCoreClear();
    triggerGameOver(true);
    return;
  }

  // Weekly Challenge victory check
  if (mode === "weekly" && ringsSnapped >= WEEKLY_TOTAL_RINGS) {
    stats.weeklyWins += 1;
    saveStats();
    sound.playCoreClear();
    triggerGameOver(true);
    return;
  }

  // v7.0 Journey Mode: 5 seamless evolving chapters (50 rings total)
  if (mode === "journey") {
    if (ringsSnapped >= 50) {
      sound.playCoreClear();
      showMilestoneBanner("🌌", "JOURNEY COMPLETE!", "All 5 Worlds Harmonized!");
      triggerGameOver(true);
      return;
    }
    const ch = getJourneyChapter(ringsSnapped);
    if (ch.index !== journeyChapterIdx) {
      journeyChapterIdx = ch.index;
      applyThemeByKey(ch.theme);
      flashColor = "#C77DFF";
      flashAlpha = 0.28;
      sound.playChapterMorph?.();
      showMilestoneBanner(ch.icon, `CHAPTER ${ch.index + 1}: ${ch.name.toUpperCase()}`, `${ch.bpm} BPM • World Evolved`);
    }
  }

  // Puzzle Stage victory / out-of-moves check
  if (mode === "puzzle") {
    const stage = PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0];
    if (maxOccupiedLayer() === 0) {
      const stars = ringsSnapped <= stage.parMoves ? 3 : ringsSnapped === stage.maxMoves ? 2 : 1;
      const prev = Number(puzzleStars[stage.id] || 0);
      if (stars > prev) {
        puzzleStars[stage.id] = stars;
        savePuzzleStars();
      }
      const clearedVals = Object.values(puzzleStars).map((v) => Number(v) || 0);
      if (clearedVals.filter((v) => v > 0).length >= 10) unlockMilestone("puzzle_10");
      if (clearedVals.reduce((a, b) => a + b, 0) >= 30) unlockMilestone("puzzle_master");
      trackQuestMetric("puzzlesCleared", 1, false);
      awardXp(45 + stars * 15, `Stage ${stage.id} Cleared!`);
      sound.playHighScore();
      showMilestoneBanner("⭐".repeat(stars), `STAGE ${stage.id} CLEARED`, `${stage.title} • ${ringsSnapped}/${stage.maxMoves} taps`);
      triggerGameOver(true);
      return;
    }
    if (ringsSnapped >= stage.maxMoves) {
      triggerGameOver(false);
      return;
    }
  }

  // Endless mode: Perk Picker every 10 rings (while unowned perks remain)
  if (mode === "endless" && ringsSnapped > 0 && ringsSnapped % 10 === 0 && activePerks.size < PERK_POOL.length) {
    openPerkPicker();
    return;
  }

  spawnIncoming(false);
  state = "playing";
  updateHUD();
  saveCurrentRun();
}

function saveBest() {
  if (mode === "daily") {
    if (score > bestDaily) {
      bestDaily = score;
      localStorage.setItem("snapring_best_daily_" + getTodayKey(), String(bestDaily));
    }
  } else if (mode === "weekly") {
    if (score > bestWeekly) {
      bestWeekly = score;
      localStorage.setItem("snapring_best_weekly_" + getWeekKey(), String(bestWeekly));
    }
  } else if (mode === "blitz") {
    if (score > bestBlitz) {
      bestBlitz = score;
      localStorage.setItem("snapring_best_blitz", String(bestBlitz));
    }
  } else if (mode === "rush") {
    if (score > bestRush) {
      bestRush = score;
      localStorage.setItem("snapring_best_rush", String(bestRush));
    }
  } else if (mode === "journey") {
    if (score > bestJourney) {
      bestJourney = score;
      localStorage.setItem("snapring_best_journey", String(bestJourney));
    }
  } else if (mode === "rhythm") {
    if (score > bestRhythm) {
      bestRhythm = score;
      localStorage.setItem("snapring_best_rhythm", String(bestRhythm));
    }
  } else if (mode === "basic") {
    if (score > bestBasic) {
      bestBasic = score;
      localStorage.setItem("snapring_best_basic", String(bestBasic));
    }
  } else if (mode === "endless" && score > bestEndless) {
    bestEndless = score;
    localStorage.setItem("snapring_best_endless", String(bestEndless));
  }
}

/* === Perk Picker Modal === */
function populatePerkChoices() {
  const available = PERK_POOL.filter((p) => !activePerks.has(p.id));
  const shuffled = [...available].sort(() => Math.random() - 0.5).slice(0, 3);

  perkChoicesEl.innerHTML = "";
  shuffled.forEach((perk, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "perk-card";
    if (idx === 0) btn.autofocus = true;
    btn.innerHTML = `
      <span class="perk-card-icon">${perk.icon}</span>
      <span class="perk-card-body">
        <strong>${perk.name}</strong>
        <span>${perk.desc}</span>
      </span>
    `;
    btn.addEventListener("click", () => {
      activePerks.add(perk.id);
      if (perk.id === "shield") shieldAvailable = true;
      sound.playPerkSelect();
      perkDialog.close("picked");
      sound.setMusicState({ paused: false });
      spawnIncoming(false);
      state = "playing";
      updateHUD();
      showToast(`${perk.icon} ${perk.name} activated!`);
    });
    perkChoicesEl.appendChild(btn);
  });
}

function openPerkPicker() {
  state = "perk";
  sound.setMusicState({ paused: true });
  populatePerkChoices();
  perkDialog.showModal();
}

/* === Game Over / Daily Share Modal === */
function buildShareText(wonDaily) {
  const emojis =
    dailyEmojiHistory.length > 0
      ? dailyEmojiHistory.slice(0, 8).join("")
      : "🔴🟢🟡";
  const stage = PUZZLE_STAGES[Math.max(0, Math.min(PUZZLE_STAGES.length - 1, puzzleStageIdx))] || PUZZLE_STAGES[0];
  const header =
    mode === "basic"
      ? "SNAP RING — Basic"
      : mode === "daily"
        ? `SNAP RING #${getTodayKey()}`
      : mode === "weekly"
        ? `SNAP RING Weekly ${getWeekKey()}`
        : mode === "journey"
          ? "SNAP RING — Journey"
          : mode === "rhythm"
            ? "SNAP RING — Rhythm Sweeper"
            : mode === "blitz"
              ? "SNAP RING — Blitz 60s"
              : mode === "rush"
                ? "SNAP RING — Connected Boss Rush"
                : mode === "puzzle"
                  ? `SNAP RING — Puzzle #${stage.id}: ${stage.title}`
                  : "SNAP RING — Endless";
  const status =
    mode === "daily"
      ? wonDaily
        ? `Cleared ${DAILY_TOTAL_RINGS}/${DAILY_TOTAL_RINGS} ✨`
        : `Reached ${ringsSnapped}/${DAILY_TOTAL_RINGS}`
      : mode === "weekly"
        ? wonDaily
          ? `Cleared ${WEEKLY_TOTAL_RINGS}/${WEEKLY_TOTAL_RINGS} 🏆`
          : `Reached ${ringsSnapped}/${WEEKLY_TOTAL_RINGS}`
        : mode === "journey"
          ? wonDaily
            ? `Journey Complete 50/50 🌌`
            : `Chapter ${getJourneyChapter(ringsSnapped).index + 1}/5 • Rings: ${ringsSnapped}/50`
          : mode === "rush"
            ? `Wave ${currentBoss ? currentBoss.wave : Math.floor(ringsSnapped / 3) + 1} • Rings: ${ringsSnapped}`
            : mode === "puzzle"
              ? wonDaily
                ? `Cleared in ${ringsSnapped}/${stage.maxMoves} taps ⭐`
                : `Out of taps (${ringsSnapped}/${stage.maxMoves})`
              : `Rings: ${ringsSnapped}`;
  const { rank: runRank } = computeRunRank(score, maxCascade, runPerfectSnaps, runOnBeatSnaps, ringsSnapped);
  return `${header} [Rank ${runRank}]\n${emojis}\nScore: ${score.toLocaleString()} | Max: ${maxCascade}×\n${status}`;
}

/* === Leaderboard (Offline-First Personal + Weekly Rivals) === */
const RIVAL_NAMES = ["KAI_99", "NOVA", "PIXELFOX", "ZED_TAP", "LUNA", "ORBITER", "MINTY", "BLITZ"];

function getRivals(targetMode) {
  const seedKey =
    targetMode === "basic"
      ? "BASIC-RIVALS-V1"
      : targetMode === "daily"
        ? `DAILY-RIVALS-${getTodayKey()}`
        : targetMode === "weekly"
          ? `WEEKLY-RIVALS-${getWeekKey()}`
          : targetMode === "rush"
            ? "RUSH-RIVALS-V3"
            : targetMode === "journey"
              ? "JOURNEY-RIVALS-V1"
              : targetMode === "rhythm"
                ? "RHYTHM-RIVALS-V1"
                : targetMode === "blitz"
                  ? "BLITZ-RIVALS-V1"
                  : targetMode === "zen"
                    ? "ZEN-RIVALS-V1"
                    : "ENDLESS-RIVALS-W1";
  const r = mulberry32(hashString(seedKey));
  const baseScores =
    targetMode === "basic"
      ? [9200, 7100, 5300, 3900, 2600, 1600, 850]
      : targetMode === "daily"
        ? [6400, 5100, 4200, 3300, 2450, 1750, 1100]
        : targetMode === "weekly"
          ? [16500, 13200, 10400, 8100, 5900, 4100, 2400]
          : targetMode === "rush"
            ? [18000, 14500, 11200, 8500, 6200, 4100, 2300]
            : targetMode === "journey"
              ? [19500, 15200, 11800, 8600, 6100, 3900, 2100]
              : targetMode === "rhythm"
                ? [15800, 12400, 9400, 6900, 4800, 3100, 1600]
                : targetMode === "blitz"
                  ? [9800, 7900, 6200, 4700, 3400, 2200, 1200]
                  : targetMode === "zen"
                    ? [11000, 8400, 6300, 4600, 3100, 1900, 1000]
                    : [12500, 9200, 6800, 4900, 3200, 1900, 950];

  return baseScores.map((base, idx) => {
    const jitter = Math.round((r() - 0.5) * 450);
    return {
      name: RIVAL_NAMES[idx % RIVAL_NAMES.length],
      score: Math.max(300, base + jitter),
      combo: Math.min(8, Math.max(2, Math.round(6 - idx * 0.6 + r()))),
      rings:
        targetMode === "daily"
          ? DAILY_TOTAL_RINGS
          : targetMode === "weekly"
            ? WEEKLY_TOTAL_RINGS
            : targetMode === "journey"
              ? 50
              : Math.max(8, Math.round(42 - idx * 5)),
      isYou: false
    };
  });
}

function getLbStorageKey(targetMode) {
  if (targetMode === "basic") return "snapring_lb_basic";
  if (targetMode === "daily") return `snapring_lb_daily_${getTodayKey()}`;
  if (targetMode === "weekly") return `snapring_lb_weekly_${getWeekKey()}`;
  if (targetMode === "rush") return "snapring_lb_rush";
  if (targetMode === "journey") return "snapring_lb_journey";
  if (targetMode === "rhythm") return "snapring_lb_rhythm";
  if (targetMode === "blitz") return "snapring_lb_blitz";
  if (targetMode === "zen") return "snapring_lb_zen";
  return "snapring_lb_endless";
}

function loadPersonalRuns(targetMode) {
  try {
    const raw = localStorage.getItem(getLbStorageKey(targetMode));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function recordRunToLeaderboard(targetMode, runScore, runCombo, runRings) {
  if (runScore <= 0) return null;
  if (targetMode === "rush" && runScore > bestRush) {
    bestRush = runScore;
    localStorage.setItem("snapring_best_rush", String(bestRush));
  }
  const runs = loadPersonalRuns(targetMode);
  const entry = {
    name: playerName || "YOU",
    score: runScore,
    combo: runCombo,
    rings: runRings,
    isYou: true,
    ts: Date.now()
  };
  runs.push(entry);
  runs.sort((a, b) => b.score - a.score);
  const trimmed = runs.slice(0, 5);
  localStorage.setItem(getLbStorageKey(targetMode), JSON.stringify(trimmed));

  // Optional remote sync (no-op when LEADERBOARD_CONFIG.enabled is false)
  submitRemoteScore({
    mode: targetMode,
    name: entry.name,
    score: entry.score,
    combo: entry.combo,
    rings: entry.rings,
    periodKey: targetMode === "daily" ? getTodayKey() : targetMode === "weekly" ? getWeekKey() : "all"
  }).catch(() => {});

  const combined = getCombinedLeaderboard(targetMode);
  const rankIdx = combined.findIndex((x) => x.ts === entry.ts);
  return rankIdx >= 0 ? rankIdx + 1 : null;
}

function getCombinedLeaderboard(targetMode) {
  const personal = loadPersonalRuns(targetMode).map((x) => ({
    ...x,
    name: displayPlayerName(playerName || x.name),
    isYou: true
  }));
  const rivals = getRivals(targetMode);
  return [...personal, ...rivals].sort((a, b) => b.score - a.score).slice(0, 10);
}

function renderLeaderboard(targetMode = lbViewMode) {
  lbViewMode = targetMode;
  const tabs = [
    [lbTabEndless, "endless"],
    [lbTabBasic, "basic"],
    [lbTabJourney, "journey"],
    [lbTabRhythm, "rhythm"],
    [lbTabDaily, "daily"],
    [lbTabWeekly, "weekly"],
    [lbTabBlitz, "blitz"],
    [lbTabRush, "rush"],
    [lbTabZen, "zen"],
    [lbTabQuests, "quests"],
    [lbTabPuzzles, "puzzles"],
    [lbTabMilestones, "milestones"],
    [lbTabStats, "stats"]
  ];
  for (const [el, key] of tabs) {
    if (!el) continue;
    el.classList.toggle("active", targetMode === key);
    el.setAttribute("aria-pressed", String(targetMode === key));
  }

  const isGoals = targetMode === "milestones";
  const isStats = targetMode === "stats";
  const isPuzzles = targetMode === "puzzles";
  const isQuests = targetMode === "quests";
  nameInputWrap.hidden = isGoals || isStats || isPuzzles || isQuests;
  streakBannerEl.hidden = targetMode === "endless" || isStats || isPuzzles || isQuests;
  streakBannerText.textContent = `🔥 ${dailyStreak.count} Day Daily Streak`;
  streakFreezeBadge.textContent = dailyStreak.freezeAvailable ? "❄️ Freeze Ready" : "❄️ Freeze Used";

  lbListEl.classList.toggle("stats-grid", isStats);
  lbListEl.innerHTML = "";

  if (isQuests) {
    const info = getLevelFromXp(totalXp);
    const quests = getDailyQuests(getTodayKey());
    const claimed = Array.isArray(dailyQuestState.claimed) ? dailyQuestState.claimed : [];
    let doneCount = 0;
    quests.forEach((q) => {
      const cur = Math.min(q.target, Number(dailyQuestState[q.metric] || 0));
      const done = claimed.includes(q.id) || cur >= q.target;
      if (done) doneCount += 1;
      const li = document.createElement("li");
      li.className = `milestone-row${done ? " done" : ""}`;
      li.innerHTML = `
        <span class="milestone-icon">${q.icon}</span>
        <span class="milestone-body">
          <strong>${q.title}</strong>
          <span>${q.desc} (${cur}/${q.target}) • +${q.xp} XP</span>
        </span>
        <span class="milestone-status">${done ? "DONE ✓" : `${Math.round((cur / q.target) * 100)}%`}</span>
      `;
      lbListEl.appendChild(li);
    });
    lbFooterNote.textContent = `⭐ LV ${info.level} (${info.currentXp}/${info.nextLevelXp} XP) • ${doneCount}/${quests.length} quests done today`;
    return;
  }

  if (isPuzzles) {
    let totalStars = 0;
    const dailyIdx = getDailyPuzzleIndex(getTodayKey());
    const dailyStage = PUZZLE_STAGES[dailyIdx] || PUZZLE_STAGES[0];
    const dailyLi = document.createElement("li");
    dailyLi.className = "lb-row is-you";
    dailyLi.style.cursor = "pointer";
    dailyLi.setAttribute("role", "button");
    dailyLi.setAttribute("tabindex", "0");
    const dailyDone = Number(puzzleStars[dailyStage.id] || 0) > 0;
    dailyLi.innerHTML = `
      <span class="lb-rank">📅</span>
      <span class="lb-name">Daily Puzzle: ${dailyStage.title}</span>
      <span class="lb-meta">#${dailyStage.id} • Par ${dailyStage.parMoves}</span>
      <span class="lb-score">${dailyDone ? "DONE ✓" : "PLAY"}</span>
    `;
    const launchDaily = () => {
      puzzleStageIdx = dailyIdx;
      if (leaderboardDialog.open) leaderboardDialog.close("puzzle");
      setActiveMode("puzzle", true);
      showToast(`📅 Daily Puzzle: ${dailyStage.title}`);
    };
    dailyLi.addEventListener("click", launchDaily);
    dailyLi.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        launchDaily();
      }
    });
    lbListEl.appendChild(dailyLi);

    PUZZLE_STAGES.forEach((stage, idx) => {
      const earned = Math.min(3, Math.max(0, Number(puzzleStars[stage.id] || 0)));
      totalStars += earned;
      const starText = "★".repeat(earned) + "☆".repeat(3 - earned);
      const li = document.createElement("li");
      li.className = `lb-row${idx === puzzleStageIdx && mode === "puzzle" ? " is-you" : ""}`;
      li.style.cursor = "pointer";
      li.setAttribute("role", "button");
      li.setAttribute("tabindex", "0");
      li.innerHTML = `
        <span class="lb-rank">#${stage.id}</span>
        <span class="lb-name">${stage.title}</span>
        <span class="lb-meta">Par ${stage.parMoves}/${stage.maxMoves}</span>
        <span class="lb-score">${starText}</span>
      `;
      const launch = () => {
        puzzleStageIdx = idx;
        if (leaderboardDialog.open) leaderboardDialog.close("puzzle");
        setActiveMode("puzzle", true);
        showToast(`🧩 Stage ${stage.id}: ${stage.title}`);
      };
      li.addEventListener("click", launch);
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          launch();
        }
      });
      lbListEl.appendChild(li);
    });
    lbFooterNote.textContent = `⭐ ${totalStars}/${PUZZLE_STAGES.length * 3} stars • Tap any stage to play!`;
    return;
  }

  if (isStats) {
    const items = [
      ["Total Rings", stats.totalRings.toLocaleString()],
      ["Biggest Cascade", `${stats.biggestCascade}×`],
      ["Core Clears", String(stats.coreClears)],
      ["Clutch Saves", String(stats.clutchSaves)],
      ["Best Streak", `${bestRunStreak}×`],
      ["Boss Rush Best", bestRush.toLocaleString()],
      ["Daily Wins", String(stats.dailyWins)],
      ["Weekly Wins", String(stats.weeklyWins)]
    ];
    items.forEach(([label, val]) => {
      const li = document.createElement("li");
      li.className = "stat-tile";
      li.innerHTML = `<strong>${val}</strong><span>${label}</span>`;
      lbListEl.appendChild(li);
    });
    lbFooterNote.textContent = `Daily Streak: ${dailyStreak.count}d • Saved locally on device`;
    return;
  }

  if (isGoals) {
    MILESTONES.forEach((m) => {
      const done = unlockedMilestones.has(m.id);
      const li = document.createElement("li");
      li.className = `milestone-row${done ? " done" : ""}`;
      li.innerHTML = `
        <span class="milestone-icon">${m.icon}</span>
        <span class="milestone-body">
          <strong>${m.title}</strong>
          <span>${m.desc}</span>
        </span>
        <span class="milestone-status">${done ? "DONE ✓" : "LOCKED"}</span>
      `;
      lbListEl.appendChild(li);
    });
    lbFooterNote.textContent = `${unlockedMilestones.size}/${MILESTONES.length} milestones • Unlock bonus themes!`;
    return;
  }

  const rows = getCombinedLeaderboard(targetMode);
  rows.forEach((row, idx) => {
    const li = document.createElement("li");
    const rank = idx + 1;
    li.className = `lb-row${row.isYou ? " is-you" : ""}${rank <= 3 ? ` top-${rank}` : ""}`;
    const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`;
    li.innerHTML = `
      <span class="lb-rank">${medal}</span>
      <span class="lb-name"></span>
      <span class="lb-meta">${row.combo}× • R${row.rings}</span>
      <span class="lb-score">${row.score.toLocaleString()}</span>
    `;
    const nameSpan = li.querySelector(".lb-name");
    if (nameSpan) nameSpan.textContent = `${row.name}${row.isYou ? " ★" : ""}`;
    lbListEl.appendChild(li);
  });

  lbFooterNote.textContent =
    targetMode === "daily"
      ? `Daily Ring #${getTodayKey()} • Saved locally`
      : targetMode === "weekly"
        ? `Weekly Challenge ${getWeekKey()} • 50 rings, 2× locks`
        : targetMode === "rush"
          ? "Boss Rush • Back-to-back Bomb & Boss Waves"
          : "Weekly Rivals & Personal Bests • Offline-ready";
}

/* === 1-Tap Shareable PNG Score Card === */
async function shareScoreCardImage() {
  const off = document.createElement("canvas");
  off.width = 600;
  off.height = 760;
  const octx = off.getContext("2d");
  const theme = currentTheme();
  const styles = getComputedStyle(document.body);
  const bg = styles.getPropertyValue("--bg").trim() || "#0B0F1A";
  const bgRad = styles.getPropertyValue("--bg-radial").trim() || "#151E34";
  const textCol = styles.getPropertyValue("--text").trim() || "#F4F7FF";
  const mutedCol = styles.getPropertyValue("--muted").trim() || "#92A0BD";
  const goldCol = styles.getPropertyValue("--gold").trim() || "#FFD166";

  const grad = octx.createRadialGradient(300, 340, 40, 300, 380, 460);
  grad.addColorStop(0, bgRad);
  grad.addColorStop(1, bg);
  octx.fillStyle = grad;
  octx.fillRect(0, 0, 600, 760);

  // Iter 4: Subtle rounded golden frame + ambient halo behind mini board
  octx.strokeStyle = "rgba(255, 209, 102, 0.28)";
  octx.lineWidth = 3;
  octx.strokeRect(20, 20, 560, 720);

  const cardHalo = octx.createRadialGradient(300, 325, 20, 300, 325, 205);
  cardHalo.addColorStop(0, "rgba(255, 209, 102, 0.14)");
  cardHalo.addColorStop(1, "rgba(0, 0, 0, 0)");
  octx.fillStyle = cardHalo;
  octx.fillRect(90, 115, 420, 420);

  // Header
  octx.textAlign = "center";
  octx.fillStyle = goldCol;
  octx.font = "800 18px system-ui, sans-serif";
  const cardLabel =
    mode === "basic"
      ? "BASIC CLASSIC"
      : mode === "daily"
        ? `DAILY RING #${getTodayKey()}`
      : mode === "weekly"
        ? `WEEKLY ${getWeekKey()}`
        : mode === "journey"
          ? "JOURNEY MODE"
          : mode === "rhythm"
            ? "RHYTHM SWEEPER"
            : mode === "blitz"
              ? "BLITZ 60s RUN"
              : mode === "rush"
                ? "CONNECTED BOSS RUSH"
                : mode === "puzzle"
                  ? `PUZZLE STAGE #${(PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0]).id}`
                  : "ENDLESS RUN";
  octx.fillText(cardLabel, 300, 58);

  octx.fillStyle = textCol;
  octx.font = "900 42px system-ui, sans-serif";
  octx.fillText("SNAP RING", 300, 104);

  // v10.0 Stamp Run Rank Badge in top-right of PNG Score Card
  const cardRank = computeRunRank(score, maxCascade, runPerfectSnaps, runOnBeatSnaps, ringsSnapped);
  octx.save();
  octx.fillStyle = "rgba(11, 15, 26, 0.72)";
  octx.strokeStyle = cardRank.color;
  octx.lineWidth = 3;
  octx.beginPath();
  octx.roundRect(496, 36, 68, 56, 14);
  octx.fill();
  octx.stroke();
  octx.fillStyle = cardRank.color;
  octx.font = "900 30px system-ui, sans-serif";
  octx.textAlign = "center";
  octx.textBaseline = "middle";
  octx.fillText(cardRank.rank, 530, 65);
  octx.restore();

  // Snapshot of the actual concentric ring board
  const snapCx = 300;
  const snapCy = 325;
  const snapCore = 30;
  const snapW = Math.floor(136 / MAX_LAYERS);
  octx.strokeStyle = theme.gridLine;
  octx.lineWidth = 1.5;
  for (let l = 1; l <= MAX_LAYERS; l++) {
    octx.beginPath();
    octx.arc(snapCx, snapCy, snapCore + l * snapW, 0, Math.PI * 2);
    octx.stroke();
  }
  for (let s = 0; s < SECTORS; s++) {
    for (let l = 0; l < board[s].length; l++) {
      const cell = board[s][l];
      const startA = s * SECTOR_ANGLE - Math.PI / 2 + 0.03;
      const endA = (s + 1) * SECTOR_ANGLE - Math.PI / 2 - 0.03;
      const innerR = snapCore + l * snapW + 2;
      const outerR = innerR + snapW - 4;
      octx.beginPath();
      octx.arc(snapCx, snapCy, outerR, startA, endA);
      octx.arc(snapCx, snapCy, innerR, endA, startA, true);
      octx.closePath();
      octx.fillStyle = cell.color === WILD ? goldCol : theme.colors[cell.color] || "#FFF";
      octx.fill();
    }
  }
  octx.beginPath();
  octx.arc(snapCx, snapCy, snapCore - 2, 0, Math.PI * 2);
  octx.fillStyle = theme.core;
  octx.fill();
  octx.strokeStyle = theme.coreStroke;
  octx.lineWidth = 3;
  octx.stroke();

  // Score & Stats
  octx.fillStyle = goldCol;
  octx.font = "900 64px system-ui, sans-serif";
  octx.fillText(score.toLocaleString(), 300, 565);

  octx.fillStyle = textCol;
  octx.font = "700 22px system-ui, sans-serif";
  const streakStr = dailyStreak.count > 0 ? `  •  🔥 ${dailyStreak.count}D` : "";
  octx.fillText(`MAX ${maxCascade}×  •  RINGS ${ringsSnapped}${streakStr}`, 300, 615);

  octx.fillStyle = mutedCol;
  octx.font = "700 18px system-ui, sans-serif";
  octx.fillText("Play free: micmuz.github.io/snap-ring", 300, 710);

  const blob = await new Promise((res) => off.toBlob(res, "image/png"));
  if (!blob) return;

  // Native Android Share Sheet via @capacitor/share + @capacitor/filesystem
  const capShare = window.Capacitor?.Plugins?.Share;
  const capFs = window.Capacitor?.Plugins?.Filesystem;
  if (capShare && capFs) {
    try {
      const dataUrl = off.toDataURL("image/png");
      const base64Data = dataUrl.split(",")[1];
      const fileName = `snap-ring-${Date.now()}.png`;
      const saved = await capFs.writeFile({
        path: fileName,
        data: base64Data,
        directory: "CACHE"
      });
      await capShare.share({
        title: "SNAP RING Score",
        text: sharePreviewEl.textContent,
        files: [saved.uri],
        dialogTitle: "Share your SNAP RING card"
      });
      return;
    } catch {
      // Fallback to web share / download if cancelled or unsupported
    }
  }

  const file = new File([blob], "snap-ring-score.png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: "SNAP RING Score",
        text: sharePreviewEl.textContent,
        files: [file]
      });
      return;
    } catch {
      // Fallback to download if user cancels or share fails
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "snap-ring-score.png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("🖼️ Score card PNG downloaded!");
}

function triggerGameOver(wonDaily = false) {
  state = "gameover";
  zoneTimer = 0;
  zoneLastTickSec = 0;
  document.body.classList.remove("zone-active");
  clearSavedRun();
  replay.stop();
  sound.setMusicState({ paused: true, fever: false, danger: false, zone: false, bpm: 0 });

  const rank = mode === "puzzle" ? null : recordRunToLeaderboard(mode, score, maxCascade, ringsSnapped);
  const rankInfo = computeRunRank(score, maxCascade, runPerfectSnaps, runOnBeatSnaps, ringsSnapped);
  if (finalRankBadge && finalRankTitle && finalTelemetry) {
    finalRankBadge.textContent = rankInfo.rank;
    finalRankBadge.style.color = rankInfo.color;
    finalRankBadge.style.borderColor = rankInfo.color;
    finalRankTitle.textContent = rankInfo.title;
    const superPart = runSupernovas > 0 ? ` • ⚡ ${runSupernovas} Zone` : "";
    finalTelemetry.textContent = `✨ ${runPerfectSnaps} Perfect • ♪ ${runOnBeatSnaps} On-Beat${superPart}`;
  }
  if (rankInfo.rank === "S+" || rankInfo.rank === "S") {
    sound.playRankFanfare?.(rankInfo.rank);
  } else if (wonDaily || rank === 1) {
    sound.playHighScore();
  } else {
    sound.playGameOver();
  }
  const rankNote = rank ? ` • RANK #${rank}` : "";

  gameoverEyebrow.textContent = wonDaily
    ? mode === "journey"
      ? `JOURNEY COMPLETE!${rankNote}`
      : mode === "weekly"
        ? `WEEKLY CHALLENGE CLEARED!${rankNote}`
        : `DAILY RING CLEARED!${rankNote}`
    : `DANGER LINE REACHED${rankNote}`;
  gameoverTitle.textContent = wonDaily
    ? mode === "journey"
      ? "All 5 Worlds Harmonized!"
      : mode === "weekly"
        ? "You Beat This Week's Ring!"
        : "You Beat Today's Ring!"
    : "So Close!";

  finalScoreEl.textContent = score.toLocaleString();
  finalComboEl.textContent = `${maxCascade}×`;
  finalRingsEl.textContent =
    mode === "daily"
      ? `${ringsSnapped}/${DAILY_TOTAL_RINGS}`
      : mode === "weekly"
        ? `${ringsSnapped}/${WEEKLY_TOTAL_RINGS}`
        : mode === "journey"
          ? `${ringsSnapped}/50`
          : mode === "puzzle"
            ? `${ringsSnapped}/${(PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0]).maxMoves}`
            : String(ringsSnapped);

  // Show 1-time Save Run (Rewarded Video Hook) on board-overflow failures only
  btnSaveRun.hidden = wonDaily || usedSave || mode === "puzzle" || mode === "blitz";

  // Build share text before advancing puzzleStageIdx on puzzle victory
  const shareText = buildShareText(wonDaily);

  if (mode === "blitz") {
    gameoverEyebrow.textContent = `BLITZ 60s COMPLETE!${rankNote}`;
    gameoverTitle.textContent = "Time's Up!";
  } else if (mode === "puzzle") {
    const stage = PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0];
    const stars = Number(puzzleStars[stage.id] || 0);
    gameoverEyebrow.textContent = wonDaily
      ? `PUZZLE ${stage.id}/${PUZZLE_STAGES.length} CLEARED • ${"★".repeat(stars)}${"☆".repeat(3 - stars)}`
      : `OUT OF TAPS • PUZZLE ${stage.id}/${PUZZLE_STAGES.length}`;
    gameoverTitle.textContent = wonDaily ? stage.title : "Try Again!";
    if (wonDaily && puzzleStageIdx < PUZZLE_STAGES.length - 1) {
      puzzleStageIdx += 1;
    }
  }

  // Show spoiler-free share card + PNG image card + Challenge link + Replay clip buttons
  sharePreviewEl.textContent = shareText;
  sharePreviewEl.hidden = false;
  btnShareResult.hidden = false;
  btnShareImage.hidden = false;
  if (btnShareClip) {
    btnShareClip.hidden = !(replay.hasClip() || (replay.enabled && replay.supported && replay.chunks.length > 0));
  }
  if (btnChallengeLink) btnChallengeLink.hidden = false;

  gameoverDialog.showModal();
}

/* === Canvas Rendering === */
function resizeCanvas() {
  const rect = canvasWrap.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cx = rect.width / 2;
  cy = rect.height / 2;
  const minDim = Math.min(rect.width, rect.height);
  const maxRadius = minDim * 0.45;
  coreRadius = maxRadius * 0.17;
  ringWidth = (maxRadius - coreRadius) / (MAX_LAYERS + 1.45);
}

function drawArcSegment(sector, layer, colorIdx, scale = 1, flash = 0, angleOffset = 0, alpha = 1, locked = false, bomb = false) {
  const theme = currentTheme();
  const gapAngle = 0.045;
  const startA = sector * SECTOR_ANGLE - Math.PI / 2 + angleOffset + gapAngle / 2;
  const endA = (sector + 1) * SECTOR_ANGLE - Math.PI / 2 + angleOffset - gapAngle / 2;

  const padR = 2.2;
  const innerR = Math.max(4, coreRadius + layer * ringWidth + padR);
  const outerR = innerR + (ringWidth - padR * 2) * scale;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, startA, endA);
  ctx.arc(cx, cy, innerR, endA, startA, true);
  ctx.closePath();

  if (colorIdx === WILD) {
    const wg = performance.now() * 0.0022;
    const gx = Math.cos(wg) * outerR;
    const gy = Math.sin(wg) * outerR;
    const grad = ctx.createLinearGradient(cx - gx, cy - gy, cx + gx, cy + gy);
    grad.addColorStop(0, "#FF5E6C");
    grad.addColorStop(0.35, "#FFD166");
    grad.addColorStop(0.7, "#2EE59D");
    grad.addColorStop(1, "#C77DFF");
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = theme.colors[colorIdx] || "#FFFFFF";
  }

  ctx.fill();

  // Subtle radial glass bevel (inner depth + bright outer rim sheen)
  const bevel = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  bevel.addColorStop(0, "rgba(0, 0, 0, 0.16)");
  bevel.addColorStop(0.45, "rgba(255, 255, 255, 0.06)");
  bevel.addColorStop(0.86, "rgba(255, 255, 255, 0.2)");
  bevel.addColorStop(1, "rgba(255, 255, 255, 0.05)");
  ctx.fillStyle = bevel;
  ctx.fill();

  // Crisp glossy top-edge arc stroke
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 0.8, startA + 0.02, endA - 0.02);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Re-trace arc path for subsequent overlays (bomb/lock/flash)
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, startA, endA);
  ctx.arc(cx, cy, innerR, endA, startA, true);
  ctx.closePath();

  // Bomb Arc highlight, pulsing ember halo & glyph
  if (bomb) {
    ctx.save();
    ctx.shadowColor = "#FF5E6C";
    ctx.shadowBlur = 10 + 6 * Math.sin(performance.now() * 0.012);
    ctx.strokeStyle = "#FF8FA3";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    const midA = (startA + endA) / 2;
    const midR = (innerR + outerR) / 2;
    ctx.fillStyle = "rgba(255, 94, 108, 0.34)";
    ctx.beginPath();
    ctx.arc(cx + Math.cos(midA) * midR, cy + Math.sin(midA) * midR, Math.max(7, ringWidth * 0.38), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.max(10, Math.round(ringWidth * 0.5))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("💣", cx + Math.cos(midA) * midR, cy + Math.sin(midA) * midR + 1);
  } else if (locked) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 2.3;
    ctx.stroke();

    // Subtle metallic armored inner bevel stripe
    ctx.beginPath();
    ctx.arc(cx, cy, (innerR + outerR) * 0.5, startA + 0.06, endA - 0.06);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = Math.max(1.5, ringWidth * 0.12);
    ctx.stroke();

    const midA = (startA + endA) / 2;
    const midR = (innerR + outerR) / 2;
    ctx.fillStyle = "rgba(11, 15, 26, 0.78)";
    ctx.beginPath();
    ctx.arc(cx + Math.cos(midA) * midR, cy + Math.sin(midA) * midR, Math.max(6, ringWidth * 0.35), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.max(9, Math.round(ringWidth * 0.46))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🔒", cx + Math.cos(midA) * midR, cy + Math.sin(midA) * midR + 0.5);
  } else if (showShapes) {
    const midA = (startA + endA) / 2;
    const midR = (innerR + outerR) / 2;
    const glyph = colorIdx === WILD ? "✦" : SHAPE_GLYPHS[colorIdx % SHAPE_GLYPHS.length];
    ctx.fillStyle = "rgba(11, 15, 26, 0.78)";
    ctx.font = `900 ${Math.max(10, Math.round(ringWidth * 0.5))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, cx + Math.cos(midA) * midR, cy + Math.sin(midA) * midR + 0.5);
  }

  if (flash > 0.01) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash})`;
    ctx.fill();
  }
  ctx.restore();
}

function render(now, dt) {
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  const theme = currentTheme();

  ctx.clearRect(0, 0, w, h);

  // Screen shake transform
  ctx.save();
  if (shakeTime > 0) {
    shakeTime = Math.max(0, shakeTime - dt);
    const sx = (Math.random() - 0.5) * 2 * shakeMag * (shakeTime / 0.25);
    const sy = (Math.random() - 0.5) * 2 * shakeMag * (shakeTime / 0.25);
    ctx.translate(sx, sy);
  }

  // Mode-adaptive soft atmospheric radial backdrop glow (Passes 1-7)
  ctx.save();
  const bgGlow = ctx.createRadialGradient(cx, cy, coreRadius * 0.35, cx, cy, Math.min(w, h) * 0.58);
  const activeThemeKey = THEME_ORDER[themeIdx];
  const worldKind =
    mode === "journey"
      ? getJourneyChapter(ringsSnapped).particle
      : activeThemeKey === "ocean"
        ? "bubble"
        : activeThemeKey === "sakura"
          ? "petal"
          : activeThemeKey === "ember"
            ? "ember"
            : activeThemeKey === "cyber" || activeThemeKey === "aurora"
              ? "star"
              : "grid";
  const beatKick = 1 + Math.max(0, 1 - sound.getBeatPhase().phase * 2) * 0.45;
  for (let i = 0; i < worldParticles.length; i++) {
    const p = worldParticles[i];
    if (worldKind === "star") {
      p.r += (36 + p.sp * 42) * beatKick * dt;
      const maxR = Math.max(w, h) * 0.62;
      if (p.r > maxR) {
        p.r = coreRadius * 0.6;
        p.a = Math.random() * Math.PI * 2;
      }
      const x1 = cx + Math.cos(p.a) * p.r;
      const y1 = cy + Math.sin(p.a) * p.r;
      const x2 = cx + Math.cos(p.a) * (p.r + 7 + p.sp * 8);
      const y2 = cy + Math.sin(p.a) * (p.r + 7 + p.sp * 8);
      ctx.strokeStyle = "rgba(199, 125, 255, 0.34)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else {
      const dirY = worldKind === "petal" ? 1 : -1;
      p.y += dirY * (16 + p.sp * 24) * beatKick * dt;
      p.x += Math.sin(now * 0.0016 + p.phase) * (worldKind === "petal" ? 22 : 8) * dt;
      if (p.y < -12) { p.y = h + 12; p.x = Math.random() * w; }
      if (p.y > h + 12) { p.y = -12; p.x = Math.random() * w; }
      if (p.x < -12) p.x = w + 12;
      if (p.x > w + 12) p.x = -12;
      ctx.save();
      ctx.globalAlpha = worldKind === "grid" ? 0.14 : 0.28;
      if (worldKind === "bubble") {
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5 + p.sp * 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (worldKind === "petal") {
        ctx.translate(p.x, p.y);
        ctx.rotate(now * 0.0015 + p.phase);
        ctx.fillStyle = "#FDA4AF";
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (worldKind === "ember") {
        ctx.fillStyle = p.sp > 0.5 ? "#FFD166" : "#FF5E6C";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8 + p.sp * 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = theme.coreStroke;
        ctx.fillRect(p.x, p.y, 1.5, 8 + p.sp * 10);
      }
      ctx.restore();
    }
  }
  const bgTint =
    feverTimer > 0
      ? "rgba(255, 209, 102, 0.16)"
      : mode === "rush"
        ? "rgba(255, 94, 108, 0.14)"
        : mode === "zen"
          ? "rgba(46, 229, 157, 0.11)"
          : mode === "blitz"
            ? "rgba(56, 189, 248, 0.13)"
            : mode === "puzzle"
              ? "rgba(167, 139, 250, 0.12)"
              : `${theme.coreStroke}1A`;
  bgGlow.addColorStop(0, bgTint);
  bgGlow.addColorStop(0.65, "rgba(0, 0, 0, 0.04)");
  bgGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Ambient drifting stardust motes (speed up & glow gold during Fever Mode)
  const moteBoost = feverTimer > 0 ? 2.4 : mode === "rush" ? 1.55 : mode === "zen" ? 0.65 : 1;
  ctx.save();
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    m.angle += m.speed * moteBoost * dt;
    const r = Math.min(w, h) * 0.48 * m.dist + Math.sin(now * 0.001 + i) * 6;
    const twinkle = 0.65 + 0.35 * Math.sin(now * 0.003 + i * 2.1);
    ctx.globalAlpha = m.alpha * twinkle * (feverTimer > 0 ? 1.7 : 1);
    ctx.fillStyle = feverTimer > 0 ? "#FFD166" : mode === "rush" ? "#FF5E6C" : theme.coreStroke;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(m.angle) * r, cy + Math.sin(m.angle) * r, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle concentric guide rings + dashed precision ring + Boss orbital sparks
  ctx.strokeStyle = theme.gridLine;
  ctx.lineWidth = 1;
  for (let l = 1; l <= MAX_LAYERS; l++) {
    ctx.save();
    if (l === MAX_LAYERS - 1) {
      ctx.setLineDash([4, 6]);
    }
    ctx.beginPath();
    ctx.arc(cx, cy, coreRadius + l * ringWidth, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (incoming && incoming.isBoss) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const orbitR = coreRadius + (incoming.radiusLayer || MAX_LAYERS + 1.15) * ringWidth + 8;
    for (let k = 0; k < 6; k++) {
      const a = now * 0.0024 + (k * Math.PI) / 3;
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.008 + k);
      ctx.globalAlpha = 0.55 * pulse;
      ctx.fillStyle = "#FFD166";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * orbitR, cy + Math.sin(a) * orbitR, 2.2 + pulse * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  const dangerR = coreRadius + MAX_LAYERS * ringWidth;
  for (let s = 0; s < SECTORS; s++) {
    const a = s * SECTOR_ANGLE - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * coreRadius, cy + Math.sin(a) * coreRadius);
    ctx.lineTo(cx + Math.cos(a) * dangerR, cy + Math.sin(a) * dangerR);
    ctx.stroke();
  }

  // Subtle recessed inner-rim ring + pulsing Danger Line warning glow
  ctx.save();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, dangerR + 3, 0, Math.PI * 2);
  ctx.stroke();
  if (mode !== "zen" && mode !== "blitz" && maxOccupiedLayer() >= MAX_LAYERS - 1) {
    const dp = 0.28 + 0.26 * Math.sin(now * 0.0085);
    ctx.strokeStyle = `rgba(255, 77, 109, ${dp.toFixed(3)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, dangerR + 1, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Iter 7: Sector highlight flashes when segments pop or unlock
  for (let s = 0; s < SECTORS; s++) {
    if (sectorFlash[s] > 0.01) {
      sectorFlash[s] = Math.max(0, sectorFlash[s] - dt * 2.8);
      const sa = s * SECTOR_ANGLE - Math.PI / 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, dangerR, sa, sa + SECTOR_ANGLE);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 255, 255, ${sectorFlash[s] * 0.14})`;
      ctx.fill();
      ctx.restore();
    }
  }

  // Expanding Combo Beat Pulse rings (capped at 18)
  if (beatPulses.length > 18) beatPulses.splice(0, beatPulses.length - 18);
  for (let i = beatPulses.length - 1; i >= 0; i--) {
    const bp = beatPulses[i];
    bp.radius += (bp.maxRadius - bp.radius) * Math.min(1, dt * 7.5) + 85 * dt;
    bp.alpha -= dt * 1.65;
    if (bp.alpha <= 0 || bp.radius >= bp.maxRadius) {
      beatPulses.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.strokeStyle = bp.color;
    ctx.globalAlpha = Math.max(0, bp.alpha);
    ctx.lineWidth = bp.width;
    ctx.beginPath();
    ctx.arc(cx, cy, bp.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Danger Line (hidden in Zen/Blitz; pulses with caution halo on near-miss layers 5-6)
  const topLayer = maxOccupiedLayer();
  if (mode !== "zen" && mode !== "blitz") {
    const nearDanger = topLayer >= MAX_LAYERS - 2;
    const critical = topLayer >= MAX_LAYERS - 1;
    const pulse = nearDanger ? 0.55 + 0.45 * Math.sin(now * (critical ? 0.016 : 0.011)) : 0.32;
    ctx.save();
    if (critical) {
      ctx.shadowColor = theme.danger;
      ctx.shadowBlur = 12 + 8 * Math.sin(now * 0.016);
    }
    ctx.strokeStyle = theme.danger;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = critical ? 3.4 : nearDanger ? 2.8 : 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, dangerR + 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Golden Speed Zone (2x overdrive sector radiant gradient beam + outer arc)
  const pointerInZone =
    incoming && speedZoneSector !== -1 && getPointerSector(incoming.angle) === speedZoneSector;

  if (speedZoneSector !== -1) {
    const zs = speedZoneSector * SECTOR_ANGLE - Math.PI / 2;
    const ze = zs + SECTOR_ANGLE;
    ctx.save();
    const beamGrad = ctx.createRadialGradient(cx, cy, coreRadius, cx, cy, dangerR + ringWidth * 0.9);
    beamGrad.addColorStop(0, "rgba(255, 209, 102, 0.02)");
    beamGrad.addColorStop(0.65, pointerInZone ? "rgba(255, 209, 102, 0.24)" : "rgba(255, 209, 102, 0.1)");
    beamGrad.addColorStop(1, pointerInZone ? "rgba(255, 209, 102, 0.36)" : "rgba(255, 209, 102, 0.16)");
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, dangerR + ringWidth * 0.9, zs, ze);
    ctx.closePath();
    ctx.fillStyle = beamGrad;
    ctx.fill();

    ctx.shadowColor = "#FFD166";
    ctx.shadowBlur = pointerInZone ? 14 : 6;
    ctx.strokeStyle = "#FFD166";
    ctx.lineWidth = pointerInZone ? 5 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, dangerR + 4, zs + 0.03, ze - 0.03);
    ctx.stroke();
    ctx.shadowBlur = 0;

    const midA = (zs + ze) / 2;
    const labelR = dangerR - ringWidth * 0.55;
    ctx.fillStyle = "#FFD166";
    ctx.font = `800 ${Math.max(10, Math.round(ringWidth * 0.52))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("2×", cx + Math.cos(midA) * labelR, cy + Math.sin(midA) * labelR);
    ctx.restore();
  }

  // Compute live 3+ match preview for current incoming ring orientation (skip on Ghost twist)
  let previewSet = null;
  let previewShift = 0;
  if (incoming && state === "playing") {
    const snapInfo = getSnapPrecision(incoming.angle, SECTORS);
    previewShift = snapInfo.sectorShift;
    if (showMatchPreview && incoming.twist !== "ghost") {
      previewSet = previewMatchingSectors(board, incoming.colors, previewShift, SECTORS);
    }
  }

  // Iter 6: Draw stacked board segments (damped magnetic spring physics)
  for (let s = 0; s < SECTORS; s++) {
    const col = board[s];
    for (let l = 0; l < col.length; l++) {
      const cell = col[l];
      const disp = l - cell.curLayer;
      if (Math.abs(disp) < 0.004) {
        cell.curLayer = l;
        cell.curLayerVel = 0;
      } else {
        // Crisp zero-bounce magnetic ease-out landing (no spring overshoot or wobble)
        cell.curLayer += disp * (1 - Math.exp(-22 * dt));
        cell.curLayerVel = 0;
      }
      cell.scale += (1 - cell.scale) * Math.min(1, dt * 16);
      if (cell.flash > 0) cell.flash = Math.max(0, cell.flash - dt * 3.5);
      drawArcSegment(s, cell.curLayer, cell.color, cell.scale, cell.flash, 0, 1, cell.locked, cell.bomb);

      // v5.7 Live Match Preview: soft pulsing gold/white highlight on board cells that will pop
      if (previewSet && previewSet.has(`${s},${l}`)) {
        const gapAngle = 0.055;
        const startA = s * SECTOR_ANGLE - Math.PI / 2 + gapAngle / 2;
        const endA = (s + 1) * SECTOR_ANGLE - Math.PI / 2 - gapAngle / 2;
        const innerR = Math.max(4, coreRadius + cell.curLayer * ringWidth + 2.5);
        const outerR = innerR + ringWidth - 5;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, startA, endA);
        ctx.arc(cx, cy, innerR, endA, startA, true);
        ctx.closePath();
        ctx.strokeStyle = "#FFFFFF";
        ctx.globalAlpha = 0.48 + 0.34 * Math.sin(now * 0.015);
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.restore();
      }

      // v7.0 & v7.4 Ring Zone frozen cells (gold/violet lock + energy tether to core) & Rhythm Sweeper marked cells
      if (cell.zoneFrozen || cell.sweepMarked) {
        const gapAngle = 0.055;
        const startA = s * SECTOR_ANGLE - Math.PI / 2 + gapAngle / 2;
        const endA = (s + 1) * SECTOR_ANGLE - Math.PI / 2 - gapAngle / 2;
        const innerR = Math.max(4, coreRadius + cell.curLayer * ringWidth + 2);
        const outerR = innerR + ringWidth - 4;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, startA, endA);
        ctx.arc(cx, cy, innerR, endA, startA, true);
        ctx.closePath();
        ctx.fillStyle = cell.zoneFrozen ? "rgba(255, 209, 102, 0.38)" : "rgba(56, 189, 248, 0.32)";
        ctx.fill();
        ctx.strokeStyle = cell.zoneFrozen ? "#FFD166" : "#38BDF8";
        ctx.globalAlpha = 0.72 + 0.25 * Math.sin(now * 0.018);
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // v7.4 Energy tether arc pulling frozen gold cells toward the core
        if (cell.zoneFrozen) {
          const midA = (startA + endA) / 2;
          const midR = (innerR + outerR) / 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(midA) * coreRadius, cy + Math.sin(midA) * coreRadius);
          ctx.lineTo(cx + Math.cos(midA) * midR, cy + Math.sin(midA) * midR);
          ctx.strokeStyle = "#C77DFF";
          ctx.globalAlpha = 0.32 + 0.22 * Math.sin(now * 0.02 + s);
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // v7.0, v7.2, v7.6–v8.0 Live BPM Beat-Pulse, Inward Metronome Ring, Prismatic Spectrum & Boss Telegraph
  const beatInfo = sound.getBeatPhase();
  {
    const beatPulseAlpha = Math.max(0, 1 - beatInfo.phase * 1.45);
    if (beatPulseAlpha > 0.02) {
      const pulseR = coreRadius + beatInfo.phase * ringWidth * 1.5;
      ctx.save();
      ctx.strokeStyle = zoneTimer > 0 ? "#C77DFF" : mode === "rhythm" ? "#38BDF8" : theme.coreStroke;
      ctx.globalAlpha = beatPulseAlpha * (mode === "rhythm" ? 0.55 : 0.34);
      ctx.lineWidth = mode === "rhythm" ? 2.8 : 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // v7.6 Inward-converging Beat Metronome Ring (flashes white-gold inside the ±115ms sweet spot)
    if (mode !== "puzzle" && state === "playing") {
      const inSweetSpot = beatInfo.phase < 0.16 || beatInfo.phase > 0.84;
      const metroR = coreRadius + (1 - beatInfo.phase) * ringWidth * 1.15;
      ctx.save();
      ctx.strokeStyle = inSweetSpot ? "#FFD166" : mode === "rhythm" ? "#38BDF8" : theme.coreStroke;
      ctx.globalAlpha = inSweetSpot ? 0.85 : mode === "rhythm" || mode === "journey" ? 0.32 : 0.16;
      ctx.lineWidth = inSweetSpot ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, metroR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // v7.7 4-Beat Bar Sub-Bass Downbeat Halo around the outer arena
    if (beatInfo.barPhase < 0.14 && (mode === "rhythm" || mode === "journey" || feverTimer > 0)) {
      const barAlpha = (1 - beatInfo.barPhase / 0.14) * 0.24;
      ctx.save();
      ctx.strokeStyle = feverTimer > 0 ? "#FFD166" : "#38BDF8";
      ctx.globalAlpha = barAlpha;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, dangerR + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // v7.2 & v7.8: 12-bar circular spectrum visualizer (prismatic rainbow in Fever Mode!)
    const energy = 0.45 + (1 - beatInfo.phase) * 0.55 + (feverTimer > 0 ? 0.35 : 0) + (zoneTimer > 0 ? 0.4 : 0);
    ctx.save();
    ctx.globalAlpha = feverTimer > 0 ? 0.82 : zoneTimer > 0 ? 0.72 : grooveStreak >= 3 ? 0.62 : 0.34;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2 - Math.PI / 2;
      const wave = 0.45 + 0.55 * Math.abs(Math.sin(now * 0.0045 + b * 0.9 + beatInfo.phase * Math.PI));
      const barLen = 3.5 + wave * 7.5 * energy;
      const r0 = coreRadius + 2;
      ctx.strokeStyle =
        feverTimer > 0
          ? `hsl(${(now * 0.14 + b * 30) % 360}, 95%, 65%)`
          : zoneTimer > 0
            ? "#FFD166"
            : grooveStreak >= 3
              ? "#38BDF8"
              : theme.coreStroke;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r0 + barLen), cy + Math.sin(a) * (r0 + barLen));
      ctx.stroke();
    }

    // Groove Flow Aura halo at 3+ consecutive On-Beat snaps
    if (grooveStreak >= 3) {
      ctx.strokeStyle = "#38BDF8";
      ctx.shadowColor = "#38BDF8";
      ctx.shadowBlur = 12;
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(now * 0.012);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // v7.8 Supernova 16-Ray Starburst on Ring Zone detonation
  if (supernovaTimer > 0) {
    supernovaTimer = Math.max(0, supernovaTimer - dt);
    const t = supernovaTimer / 0.55;
    ctx.save();
    ctx.strokeStyle = "#FFD166";
    ctx.shadowColor = "#C77DFF";
    ctx.shadowBlur = 12;
    ctx.globalAlpha = t * 0.85;
    ctx.lineWidth = 2.5 * t;
    const innerRay = coreRadius + (1 - t) * ringWidth * 1.4;
    const outerRay = dangerR + ringWidth * (1.2 - t * 0.4);
    for (let r = 0; r < 16; r++) {
      const a = (r / 16) * Math.PI * 2 + (1 - t) * 0.25;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerRay, cy + Math.sin(a) * innerRay);
      ctx.lineTo(cx + Math.cos(a) * outerRay, cy + Math.sin(a) * outerRay);
      ctx.stroke();
    }
    ctx.restore();
  }

  // v8.0 Connected Boss Attack Telegraph Crimson Halo (when attack is 1 ring away)
  if (mode === "rush" && currentBoss && currentBoss.turnsUntilAttack === 1 && state === "playing") {
    ctx.save();
    ctx.strokeStyle = "#FF4D6D";
    ctx.shadowColor = "#FF4D6D";
    ctx.shadowBlur = 14;
    ctx.globalAlpha = 0.4 + 0.35 * Math.sin(now * 0.016);
    ctx.lineWidth = 3.2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, dangerR + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // v7.0 & v7.3 Rhythm Sweeper Mode: luminous fading cyan wedge trail + radial beat-sweeper arm (1 bar = 360°)
  if (mode === "rhythm") {
    const sweepAngle = beatInfo.barPhase * Math.PI * 2 - Math.PI / 2;
    const sweepSector = Math.floor(beatInfo.barPhase * SECTORS) % SECTORS;
    if (state === "playing" && sweepSector !== sweepPrevSector) {
      sweepPrevSector = sweepSector;
      sweepRhythmSector(sweepSector);
    }
    const sweepOuter = dangerR + ringWidth * 0.65;
    ctx.save();
    // Fading 0.42 rad wedge trail behind the sweeper beam
    for (let k = 0; k < 4; k++) {
      const trailEnd = sweepAngle - k * 0.1;
      const trailStart = trailEnd - 0.11;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, sweepOuter, trailStart, trailEnd);
      ctx.closePath();
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.16 - k * 0.036).toFixed(3)})`;
      ctx.fill();
    }
    ctx.strokeStyle = "#38BDF8";
    ctx.shadowColor = "#38BDF8";
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(sweepAngle) * coreRadius, cy + Math.sin(sweepAngle) * coreRadius);
    ctx.lineTo(cx + Math.cos(sweepAngle) * sweepOuter, cy + Math.sin(sweepAngle) * sweepOuter);
    ctx.stroke();
    ctx.restore();
  }

  // Iter 7 & v5.7: Ghost Drop Preview (true 3+ cluster pulse + caution tint when near Danger Line)
  if (incoming && state === "playing") {
    const sectorShift = previewShift;

    for (let i = 0; i < SECTORS; i++) {
      const targetSector = (i + sectorShift) % SECTORS;
      const col = board[targetSector];
      const landingLayer = col.length;
      if (landingLayer >= MAX_LAYERS) continue;

      const colorIdx = incoming.colors[i];
      const below = landingLayer > 0 ? col[landingLayer - 1] : null;
      const isClusterMatch = Boolean(previewSet && previewSet.has(`${targetSector},${landingLayer}`));
      const isDirectMatch =
        isClusterMatch ||
        (below && (below.color === colorIdx || colorIdx === WILD || below.color === WILD));
      const isDangerDrop = mode !== "zen" && mode !== "blitz" && landingLayer >= MAX_LAYERS - 1;

      const gapAngle = 0.055;
      const startA = targetSector * SECTOR_ANGLE - Math.PI / 2 + gapAngle / 2;
      const endA = (targetSector + 1) * SECTOR_ANGLE - Math.PI / 2 - gapAngle / 2;
      const innerR = Math.max(4, coreRadius + landingLayer * ringWidth + 3);
      const outerR = innerR + ringWidth - 6;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, startA, endA);
      ctx.arc(cx, cy, innerR, endA, startA, true);
      ctx.closePath();

      const colHex = colorIdx === WILD ? "#FFD166" : theme.colors[colorIdx] || "#FFFFFF";
      ctx.fillStyle = isDangerDrop && !isDirectMatch ? theme.danger : colHex;
      ctx.globalAlpha = isClusterMatch
        ? 0.36 + 0.16 * Math.sin(now * 0.018)
        : isDirectMatch
          ? 0.24 + 0.1 * Math.sin(now * 0.014)
          : isDangerDrop
            ? 0.24 + 0.08 * Math.sin(now * 0.02)
            : 0.1;
      ctx.fill();

      if (isClusterMatch || isDirectMatch || isDangerDrop) {
        ctx.strokeStyle = isClusterMatch ? "#FFFFFF" : isDirectMatch ? colHex : theme.danger;
        ctx.globalAlpha = isClusterMatch ? 0.92 : isDirectMatch ? 0.72 : 0.65;
        ctx.lineWidth = isClusterMatch ? 2.2 : isDirectMatch ? 1.7 : 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // v7.0 & v7.4 Ring Zone countdown timer + outer drain arc + final-2s heartbeat
  if (zoneTimer > 0) {
    const zoneRatio = Math.max(0, Math.min(1, zoneTimer / ZONE_DURATION));
    ctx.save();
    ctx.strokeStyle = "#FFD166";
    ctx.shadowColor = "#C77DFF";
    ctx.shadowBlur = 14;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, dangerR + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * zoneRatio);
    ctx.stroke();
    ctx.restore();

    if (state === "playing") {
      zoneTimer = Math.max(0, zoneTimer - dt);
      const secsLeft = Math.ceil(zoneTimer);
      if (btnZone) btnZone.textContent = `⚡ ZONE ${secsLeft}s`;
      if (secsLeft <= 2 && secsLeft > 0 && secsLeft !== zoneLastTickSec) {
        zoneLastTickSec = secsLeft;
        sound.playZoneTick?.(secsLeft);
        corePulse = Math.max(corePulse, 0.75);
      }
      if (zoneTimer <= 0) {
        zoneLastTickSec = 0;
        detonateRingZone();
      }
    }
  }

  // Draw spinning incoming outer ring (accelerates 1.45x in Speed Zone, slows 0.38x in Hold-to-Aim, 0.45x in Ring Zone)
  if (incoming) {
    if (state === "playing") {
      const targetR = incoming.targetRadiusLayer ?? MAX_LAYERS + 1.15;
      incoming.radiusLayer += (targetR - incoming.radiusLayer) * Math.min(1, dt * 12);
      const zoneAccel = pointerInZone ? 1.45 : 1;
      const aimMult = aimSlowActive ? 0.38 : 1;
      const zoneSlow = zoneTimer > 0 ? 0.45 : 1;
      incoming.angle += incoming.omega * zoneAccel * aimMult * zoneSlow * dt;
    }

    // Iter 1: Golden Boss Ring pulsing outer halo
    if (incoming.isBoss) {
      const bossR = coreRadius + (incoming.radiusLayer + 0.5) * ringWidth;
      ctx.save();
      ctx.strokeStyle = "#FFD166";
      ctx.shadowColor = "#FFD166";
      ctx.shadowBlur = 16 + 8 * Math.sin(now * 0.012);
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(now * 0.01);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, bossR + ringWidth * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ghost Ring subtle opacity pulse
    const ghostAlpha =
      incoming.twist === "ghost"
        ? 0.38 + 0.58 * (0.5 + 0.5 * Math.sin(now * 0.0065))
        : 0.96;

    // Iter 8: Additive motion-trail smears during Fever Mode, Speed Zone, or 3x+ cascade
    if (feverTimer > 0 || pointerInZone || currentCascade >= 3) {
      const trailDir = incoming.omega >= 0 ? -1 : 1;
      ctx.save();
      if (feverTimer > 0 || currentCascade >= 4) {
        ctx.globalCompositeOperation = "lighter";
      }
      [0.075, 0.155, 0.23].forEach((lag, idx) => {
        if (idx === 2 && feverTimer <= 0 && currentCascade < 4) return;
        const tAngle = incoming.angle + trailDir * lag;
        const tAlpha = idx === 0 ? 0.24 : idx === 1 ? 0.13 : 0.06;
        for (let i = 0; i < SECTORS; i++) {
          drawArcSegment(i, incoming.radiusLayer, incoming.colors[i], 0.9, 0, tAngle, tAlpha, false, false);
        }
      });
      ctx.restore();
    }

    for (let i = 0; i < SECTORS; i++) {
      const isLocked = Boolean(incoming.locks && incoming.locks[i]);
      const isBomb = i === incoming.bombSector;
      drawArcSegment(
        i,
        incoming.radiusLayer,
        incoming.colors[i],
        0.92,
        pointerInZone ? 0.24 : incoming.isBoss ? 0.16 : 0.08,
        incoming.angle,
        ghostAlpha,
        isLocked,
        isBomb
      );
    }

    // Iter 1: Reverse-spin directional indicator badge above incoming ring
    if (incoming.twist === "reverse") {
      const revR = coreRadius + (incoming.radiusLayer + 1.15) * ringWidth;
      ctx.save();
      ctx.fillStyle = "#38BDF8";
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = 0.85;
      ctx.fillText("⇄", cx, cy - revR);
      ctx.restore();
    }

    // Iter 5: Glowing Speed Zone pointer marker with trailing sparkle dot
    if (speedZoneSector !== -1) {
      const pAngle = incoming.angle + SECTOR_ANGLE / 2 - Math.PI / 2;
      const trailA = pAngle - (incoming.omega >= 0 ? 0.14 : -0.14);
      const pRadius = coreRadius + (incoming.radiusLayer + 0.5) * ringWidth;
      ctx.save();
      ctx.fillStyle = pointerInZone ? "#FFD166" : "rgba(255,255,255,0.5)";
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(trailA) * pRadius, cy + Math.sin(trailA) * pRadius, pointerInZone ? 3.2 : 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = pointerInZone ? "#FFD166" : "#FFFFFF";
      ctx.shadowColor = pointerInZone ? "#FFD166" : "#FFFFFF";
      ctx.shadowBlur = pointerInZone ? 16 : 8;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pAngle) * pRadius, cy + Math.sin(pAngle) * pRadius, pointerInZone ? 6.2 : 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pAngle) * pRadius, cy + Math.sin(pAngle) * pRadius, pointerInZone ? 2.4 : 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Iter 10: Subtle inward-drifting blue focus lines during Hold-to-Aim
  if (aimSlowActive) {
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.34)";
    ctx.lineWidth = 1.6;
    const outerMax = Math.min(w, h) * 0.49;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + now * 0.0005;
      const phase = ((now * 0.0018 + k * 0.17) % 1);
      const r1 = outerMax - phase * (outerMax - coreRadius * 2.2);
      const r2 = r1 - 14;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw Fever hue-shifting radial aura behind the core
  if (feverTimer > 0) {
    ctx.save();
    const hue = (now * 0.08) % 360;
    const aura = ctx.createRadialGradient(cx, cy, coreRadius * 0.5, cx, cy, coreRadius + 3.8 * ringWidth);
    aura.addColorStop(0, `hsla(${hue}, 95%, 65%, 0.22)`);
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, coreRadius + 3.8 * ringWidth, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw Center Core + Unlockable Daily Streak Core Skins
  corePulse = Math.max(0, corePulse - dt * 4);
  const coreR = coreRadius - 3 + corePulse * 5;
  ctx.save();
  ctx.shadowColor = feverTimer > 0 ? "rgba(255, 209, 102, 0.55)" : theme.coreStroke;
  ctx.shadowBlur = feverTimer > 0 ? 18 : 10;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fillStyle = theme.core;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Machined glass top-left specular sheen inside core
  const coreSheen = ctx.createRadialGradient(
    cx - coreR * 0.28,
    cy - coreR * 0.32,
    coreR * 0.08,
    cx,
    cy,
    coreR
  );
  coreSheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  coreSheen.addColorStop(0.55, "rgba(255, 255, 255, 0.03)");
  coreSheen.addColorStop(1, "rgba(0, 0, 0, 0.24)");
  ctx.fillStyle = coreSheen;
  ctx.fill();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = feverTimer > 0 ? "#FFD166" : shieldAvailable ? "#4EA8DE" : theme.coreStroke;
  ctx.stroke();

  // Iter 2: Precision 6-sector compass ticks around outer core rim
  ctx.save();
  ctx.strokeStyle = feverTimer > 0 ? "rgba(255, 209, 102, 0.7)" : theme.coreStroke;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.4;
  for (let s = 0; s < SECTORS; s++) {
    const a = s * SECTOR_ANGLE - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (coreR - 4), cy + Math.sin(a) * (coreR - 4));
    ctx.lineTo(cx + Math.cos(a) * (coreR + 0.5), cy + Math.sin(a) * (coreR + 0.5));
    ctx.stroke();
  }
  ctx.restore();

  // Iter 4: Subtle pulsing inner ring on unlocked Core Skins
  if (selectedCoreSkin !== "classic") {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * (0.62 + 0.04 * Math.sin(now * 0.004)), 0, Math.PI * 2);
    ctx.strokeStyle = feverTimer > 0 ? "#FFD166" : theme.coreStroke;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  if (selectedCoreSkin === "star") {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(now * 0.0012);
    ctx.strokeStyle = feverTimer > 0 ? "#FFD166" : theme.coreStroke;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 === 0 ? coreR * 0.82 : coreR * 0.42;
      const a = (k * Math.PI) / 4;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  } else if (selectedCoreSkin === "compass") {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-now * 0.0008);
    ctx.strokeStyle = theme.coreStroke;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * coreR * 0.55, Math.sin(a) * coreR * 0.55);
      ctx.lineTo(Math.cos(a) * coreR * 0.9, Math.sin(a) * coreR * 0.9);
      ctx.stroke();
    }
    ctx.restore();
  } else if (selectedCoreSkin === "lotus") {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(now * 0.0006);
    ctx.strokeStyle = "#FF8FAB";
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * coreR * 0.48, Math.sin(a) * coreR * 0.48, coreR * 0.32, coreR * 0.14, a, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Golden Fever countdown ring around the core
  if (feverTimer > 0) {
    const ratio = Math.max(0, Math.min(1, feverTimer / FEVER_DURATION));
    ctx.beginPath();
    ctx.arc(cx, cy, coreR + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.strokeStyle = "#FFD166";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  // Cyan Hold-to-Aim focus meter ring around core
  if (aimSlowActive || aimCharge < 0.99) {
    ctx.beginPath();
    ctx.arc(cx, cy, coreR + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, aimCharge));
    ctx.strokeStyle = aimSlowActive ? "#38BDF8" : "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  // v10.0 Live Center Core Readout (Zone / Fever / Groove / Cascade / Layers Left)
  const coreLabel =
    zoneTimer > 0
      ? "⚡ZONE"
      : currentCascade >= 2
        ? `${currentCascade}×`
        : grooveStreak >= 2
          ? `♪×${grooveStreak}`
          : feverTimer > 0
            ? "🔥2×"
            : mode === "zen"
              ? "∞"
              : shieldAvailable
                ? "🛡️"
                : `${MAX_LAYERS - topLayer}`;
  ctx.fillStyle =
    zoneTimer > 0 ? "#FFD166" : grooveStreak >= 2 ? "#38BDF8" : feverTimer > 0 ? "#FFD166" : cachedTextColor;
  const labelScale = coreLabel.length >= 4 ? 0.36 : coreLabel.length === 3 ? 0.44 : 0.56;
  ctx.font = `800 ${Math.max(10, Math.round(coreRadius * labelScale))}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(coreLabel, cx, cy + 1);
  ctx.restore();

  // v10.0 Tactical NEXT Ring Preview (top-right mini concentric lookahead)
  const previewColors =
    mode === "puzzle"
      ? (PUZZLE_STAGES[puzzleStageIdx]?.rings?.[ringsSnapped + 1]?.colors || null)
      : nextIncomingColors;
  if (previewColors && state !== "gameover") {
    const nx = w - 32;
    const ny = 32;
    const nOuter = 19;
    const nInner = 11;
    ctx.save();
    ctx.fillStyle = "rgba(11, 15, 26, 0.58)";
    ctx.beginPath();
    ctx.arc(nx, ny, nOuter + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let s = 0; s < SECTORS; s++) {
      const sa = s * SECTOR_ANGLE - Math.PI / 2 + 0.06;
      const ea = (s + 1) * SECTOR_ANGLE - Math.PI / 2 - 0.06;
      const cIdx = previewColors[s];
      ctx.beginPath();
      ctx.arc(nx, ny, nOuter, sa, ea);
      ctx.arc(nx, ny, nInner, ea, sa, true);
      ctx.closePath();
      ctx.fillStyle = cIdx === WILD ? "#FFD166" : theme.colors[cIdx] || "#FFFFFF";
      ctx.fill();
    }
    ctx.fillStyle = cachedTextColor;
    ctx.globalAlpha = 0.85;
    ctx.font = "800 7.5px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("NEXT", nx, ny + 0.5);
    ctx.restore();
  }

  // Particles (varied glowing dots, shards, and diamond glints)
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    if (p.vr) p.rot = (p.rot || 0) + p.vr * dt;

    const lifeRatio = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = lifeRatio;
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot || 0);
    if (p.shape === "shard") {
      ctx.fillRect(-p.size * 1.4, -p.size * 0.42, p.size * 2.8, p.size * 0.84);
    } else if (p.shape === "diamond") {
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.35);
      ctx.lineTo(p.size * 0.9, 0);
      ctx.lineTo(0, p.size * 1.35);
      ctx.lineTo(-p.size * 0.9, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (0.5 + 0.5 * lifeRatio), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating score/cascade popups (easeOutBack pop-in)
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    if (f.life <= 0) {
      floaters.splice(i, 1);
      continue;
    }
    const progress = 1 - f.life / f.maxLife;
    const popT = Math.min(1, progress / 0.22);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const popScale = progress < 0.22 ? 1 + c3 * Math.pow(popT - 1, 3) + c1 * Math.pow(popT - 1, 2) : 1;
    f.y -= (36 + 24 * (1 - progress)) * dt;
    const sway = Math.sin(progress * Math.PI * 2) * 3;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.5);
    ctx.translate(f.x + sway, f.y);
    ctx.scale(Math.max(0.2, popScale), Math.max(0.2, popScale));
    ctx.font = `800 ${f.size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = f.color;
    ctx.strokeStyle = "rgba(8, 12, 24, 0.78)";
    ctx.lineWidth = Math.max(2.5, f.size * 0.16);
    ctx.lineJoin = "round";
    ctx.strokeText(f.text, 0, 0);
    ctx.shadowColor = f.color === "#FFFFFF" ? "rgba(0,0,0,0.65)" : f.color;
    ctx.shadowBlur = f.color === "#FFFFFF" ? 10 : 16;
    ctx.fillText(f.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();

  // Subtle screen edge flash vignette on Fever, Clutch Save, Boss, or Core Clear
  if (flashAlpha > 0.005) {
    flashAlpha = Math.max(0, flashAlpha - dt * 2.2);
    ctx.save();
    const vig = ctx.createRadialGradient(cx, cy, coreRadius * 1.5, cx, cy, Math.max(w, h) * 0.68);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, flashColor);
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Iter 11 & 13: Peripheral warning vignette on Danger Line or final 5s of Blitz
  const dangerWarn = mode !== "zen" && mode !== "blitz" && topLayer >= MAX_LAYERS - 1 && state === "playing";
  const blitzWarn = mode === "blitz" && blitzTimer <= 5 && blitzTimer > 0 && state === "playing";
  if (dangerWarn || blitzWarn) {
    const warnAlpha = (0.08 + 0.09 * Math.sin(now * (blitzWarn ? 0.022 : 0.014)));
    ctx.save();
    const wVig = ctx.createRadialGradient(cx, cy, coreRadius * 2.5, cx, cy, Math.max(w, h) * 0.66);
    wVig.addColorStop(0, "rgba(0,0,0,0)");
    wVig.addColorStop(1, theme.danger);
    ctx.globalAlpha = Math.max(0, warnAlpha);
    ctx.fillStyle = wVig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/* === Main Loop === */
let lastTime = performance.now();
let lastDangerPulseTime = 0;

function loop(now) {
  const rawDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (now >= hitStopUntil) {
    let dt = rawDt;
    if (slowMoTimer > 0) {
      slowMoTimer = Math.max(0, slowMoTimer - rawDt);
      dt = rawDt * 0.42;
    }

    if (feverTimer > 0 && state === "playing") {
      const prevSec = Math.ceil(feverTimer);
      feverTimer = Math.max(0, feverTimer - dt);
      const nextSec = Math.ceil(feverTimer);
      if (nextSec !== prevSec || feverTimer === 0) {
        if (nextSec > 0 && nextSec <= 3) sound.playFeverTick(nextSec);
        updateHUD();
      }
    }

    if (state === "playing") {
      // Hold-to-Aim focus charge / drain (engages after 120ms hold)
      if (pointerIsDown && performance.now() - pointerDownAt > 120 && aimCharge > 0.04) {
        if (!aimSlowActive) {
          aimSlowActive = true;
          sound.playAimStart?.();
        }
        aimCharge = Math.max(0, aimCharge - rawDt * 0.55);
      } else {
        aimSlowActive = false;
        aimCharge = Math.min(1, aimCharge + rawDt * 0.35);
      }

      // Blitz 60s countdown
      if (mode === "blitz") {
        const prevSec = Math.ceil(blitzTimer);
        blitzTimer = Math.max(0, blitzTimer - rawDt);
        const nextSec = Math.ceil(blitzTimer);
        if (nextSec !== prevSec) {
          if (nextSec > 0 && nextSec <= 5) sound.playFeverTick(nextSec);
          updateHUD();
        }
        if (blitzTimer <= 0) {
          triggerGameOver(false);
        }
      }
    } else {
      aimSlowActive = false;
      pointerIsDown = false;
    }

    if (state === "playing" && mode !== "zen" && mode !== "blitz") {
      if (maxOccupiedLayer() >= MAX_LAYERS - 1 && now - lastDangerPulseTime > 1250) {
        lastDangerPulseTime = now;
        sound.playDangerPulse();
      }
    }

    if (state === "animating" && pendingStep) {
      animTimer -= dt;
      if (animTimer <= 0) {
        const fn = pendingStep;
        pendingStep = null;
        fn();
      }
    }
    render(now, dt);
  }

  requestAnimationFrame(loop);
}

/* === Input & UI Event Listeners === */
// Tap snaps instantly; holding >120ms activates one-thumb Slow-Aim before snapping on release
canvasWrap.addEventListener("pointerdown", (e) => {
  if (e.button !== undefined && e.button !== 0) return;
  if (state !== "playing") return;
  e.preventDefault();
  sound.unlock();
  pointerIsDown = true;
  pointerDownAt = performance.now();
});

const releaseSnap = (e) => {
  if (!pointerIsDown) return;
  if (e && e.button !== undefined && e.button !== 0) return;
  pointerIsDown = false;
  aimSlowActive = false;
  if (state === "playing") handleSnap();
};
window.addEventListener("pointerup", releaseSnap);
window.addEventListener("pointercancel", () => {
  pointerIsDown = false;
  aimSlowActive = false;
});

window.addEventListener("keydown", (e) => {
  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (e.code === "Space" && state === "playing") {
    e.preventDefault();
    handleSnap();
  } else if (e.key === "r" || e.key === "R") {
    resetGame(mode);
    showToast("↻ Restarted");
  } else if ((e.key === "z" || e.key === "Z") && mode === "puzzle" && btnUndo && !btnUndo.hidden) {
    btnUndo.click();
  } else if ((e.key === "h" || e.key === "H" || e.key === "?") && helpDialog && !helpDialog.open) {
    helpDialog.showModal();
  } else if (e.key === "p" || e.key === "P") {
    if (state === "paused") resumeGame();
    else pauseGame();
  } else if ((e.key === "i" || e.key === "I") && mode === "puzzle" && btnHint && !btnHint.hidden) {
    btnHint.click();
  } else if (e.key === "x" || e.key === "X") {
    activateRingZone();
  }
});

function setActiveMode(nextMode, force = false) {
  if (!force && mode === nextMode) return;
  if (toastEl) toastEl.classList.remove("show");
  challengeSeed = "";
  challengeTarget = 0;
  const buttons = [
    [modeEndlessBtn, "endless"],
    [modeBasicBtn, "basic"],
    [modeJourneyBtn, "journey"],
    [modeRhythmBtn, "rhythm"],
    [modeDailyBtn, "daily"],
    [modeWeeklyBtn, "weekly"],
    [modeBlitzBtn, "blitz"],
    [modeRushBtn, "rush"],
    [modePuzzleBtn, "puzzle"],
    [modeZenBtn, "zen"]
  ];
  for (const [btn, key] of buttons) {
    if (!btn) continue;
    const active = key === nextMode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
  resetGame(nextMode);
  sound.playUiClick();
  if (nextMode === "basic") showToast("🟢 Basic Mode — Pure Classic Prototype (No Twists/Bombs/Perks)");
  if (nextMode === "journey") showToast("🌌 Journey Mode — 5 Evolving Worlds (50 Rings)");
  if (nextMode === "rhythm") showToast("🎵 Rhythm Sweeper — Beat Arm Slices Matches!");
  if (nextMode === "daily") showToast(`📅 Daily Ring #${getTodayKey()}`);
  if (nextMode === "weekly") showToast(`🏆 Weekly Challenge ${getWeekKey()} — 50 Rings!`);
  if (nextMode === "blitz") showToast("⏱ Blitz 60s — Cascades add +2s!");
  if (nextMode === "rush") showToast("👑 Connected Boss Rush — Break Zodiac Bosses with Zone!");
  if (nextMode === "puzzle") {
    const stage = PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0];
    showToast(`🧩 Stage ${stage.id}: ${stage.title} — ${stage.hint}`);
  }
  if (nextMode === "zen") showToast("🌿 Zen Mode — No Danger Line");
}

modeEndlessBtn.addEventListener("click", () => setActiveMode("endless"));
if (modeBasicBtn) modeBasicBtn.addEventListener("click", () => setActiveMode("basic"));
if (modeJourneyBtn) modeJourneyBtn.addEventListener("click", () => setActiveMode("journey"));
if (modeRhythmBtn) modeRhythmBtn.addEventListener("click", () => setActiveMode("rhythm"));
modeDailyBtn.addEventListener("click", () => setActiveMode("daily"));
modeWeeklyBtn.addEventListener("click", () => setActiveMode("weekly"));
modeBlitzBtn.addEventListener("click", () => setActiveMode("blitz"));
if (modeRushBtn) modeRushBtn.addEventListener("click", () => setActiveMode("rush"));
if (modePuzzleBtn) modePuzzleBtn.addEventListener("click", () => setActiveMode("puzzle"));
modeZenBtn.addEventListener("click", () => setActiveMode("zen"));
if (btnZone) btnZone.addEventListener("click", () => activateRingZone());

if (btnHint) {
  btnHint.addEventListener("click", () => {
    if (mode !== "puzzle") return;
    const stage = PUZZLE_STAGES[puzzleStageIdx] || PUZZLE_STAGES[0];
    if (sound.playHint) sound.playHint();
    else sound.playUiClick();
    // Pulse the sector that matches the bottom-most target color for quick visual guidance
    if (typeof sectorFlash !== "undefined" && Array.isArray(sectorFlash)) {
      const targetColor = board[0]?.[0]?.color ?? 0;
      let hit = 0;
      for (let s = 0; s < SECTORS; s++) {
        if (board[s]?.[0]?.color === targetColor) {
          sectorFlash[s] = 1.0;
          hit = s;
        }
      }
      if (hit === 0) sectorFlash[0] = 1.0;
    }
    showToast(`💡 ${stage.hint}`);
  });
}

if (btnHelp && helpDialog) {
  btnHelp.addEventListener("click", () => {
    sound.playUiClick();
    helpDialog.showModal();
  });
}
if (btnCloseHelp && helpDialog) {
  btnCloseHelp.addEventListener("click", () => {
    localStorage.setItem("snapring_seen_tutorial", "1");
    helpDialog.close("close");
  });
}
if (btnHelpGotit && helpDialog) {
  btnHelpGotit.addEventListener("click", () => {
    localStorage.setItem("snapring_seen_tutorial", "1");
    helpDialog.close("ok");
  });
}
if (helpDialog) {
  helpDialog.addEventListener("close", () => {
    localStorage.setItem("snapring_seen_tutorial", "1");
  });
}

btnShapes.addEventListener("click", () => {
  showShapes = !showShapes;
  localStorage.setItem("snapring_shapes", showShapes ? "1" : "0");
  btnShapes.classList.toggle("active", showShapes);
  btnShapes.setAttribute("aria-pressed", String(showShapes));
  sound.playUiClick();
  showToast(showShapes ? "◆ Colorblind shapes ON" : "◆ Colorblind shapes OFF");
});

btnTheme.addEventListener("click", () => {
  const unlocked = getUnlockedThemeKeys();
  const curKey = THEME_ORDER[themeIdx];
  const nextPos = (unlocked.indexOf(curKey) + 1) % unlocked.length;
  const nextKey = unlocked[nextPos];
  themeIdx = THEME_ORDER.indexOf(nextKey);
  document.body.dataset.theme = nextKey;
  refreshThemeColors();
  sound.setTheme(nextKey);
  sound.playUiClick();
  const lockedCount = THEME_ORDER.length - unlocked.length;
  const hint = lockedCount > 0 ? ` (${lockedCount} more in 🏆 Goals)` : "";
  showToast(`🎨 ${THEMES[nextKey].name}${hint}`);
});

btnSound.addEventListener("click", () => {
  sound.setSfxEnabled(!sound.enabled);
  btnSound.textContent = sound.enabled ? "🔊" : "🔇";
  btnSound.setAttribute("aria-pressed", String(sound.enabled));
  if (sound.enabled) sound.playUiClick();
});

btnMusic.addEventListener("click", () => {
  sound.setMusicEnabled(!sound.musicEnabled);
  btnMusic.classList.toggle("active", sound.musicEnabled);
  btnMusic.setAttribute("aria-pressed", String(sound.musicEnabled));
  btnMusic.textContent = sound.musicEnabled ? "♪ Music" : "♪ Off";
  sound.playUiClick();
  showToast(sound.musicEnabled ? "♪ Music ON" : "♪ Music OFF");
});

btnRestart.addEventListener("click", () => {
  sound.playUiClick();
  resetGame(mode);
});

btnLeaderboard.addEventListener("click", () => {
  sound.playUiClick();
  const initialTab = mode === "puzzle" ? "puzzles" : mode;
  renderLeaderboard(initialTab);
  leaderboardDialog.showModal();
});

btnCloseLb.addEventListener("click", () => leaderboardDialog.close("close"));

lbTabEndless.addEventListener("click", () => renderLeaderboard("endless"));
if (lbTabBasic) lbTabBasic.addEventListener("click", () => renderLeaderboard("basic"));
if (lbTabJourney) lbTabJourney.addEventListener("click", () => renderLeaderboard("journey"));
if (lbTabRhythm) lbTabRhythm.addEventListener("click", () => renderLeaderboard("rhythm"));
lbTabDaily.addEventListener("click", () => renderLeaderboard("daily"));
lbTabWeekly.addEventListener("click", () => renderLeaderboard("weekly"));
if (lbTabBlitz) lbTabBlitz.addEventListener("click", () => renderLeaderboard("blitz"));
if (lbTabRush) lbTabRush.addEventListener("click", () => renderLeaderboard("rush"));
if (lbTabZen) lbTabZen.addEventListener("click", () => renderLeaderboard("zen"));
if (lbTabQuests) lbTabQuests.addEventListener("click", () => renderLeaderboard("quests"));
if (btnPause) btnPause.addEventListener("click", () => { sound.playUiClick(); pauseGame(); });
if (btnClosePause) btnClosePause.addEventListener("click", () => resumeGame());
if (btnPauseResume) btnPauseResume.addEventListener("click", () => resumeGame());
if (btnPauseRestart) {
  btnPauseRestart.addEventListener("click", () => {
    if (pauseDialog && pauseDialog.open) pauseDialog.close("restart");
    sound.playUiClick();
    resetGame(mode);
  });
}
if (btnPauseSettings) {
  btnPauseSettings.addEventListener("click", () => {
    if (pauseDialog && pauseDialog.open) pauseDialog.close("settings");
    if (btnSettings) btnSettings.click();
  });
}
if (pauseDialog) {
  pauseDialog.addEventListener("close", () => {
    if (state === "paused") {
      state = pausedPrevState || "playing";
      sound.setMusicState({ paused: false });
    }
  });
}
if (lbTabPuzzles) lbTabPuzzles.addEventListener("click", () => renderLeaderboard("puzzles"));
lbTabMilestones.addEventListener("click", () => renderLeaderboard("milestones"));
lbTabStats.addEventListener("click", () => renderLeaderboard("stats"));
btnShareImage.addEventListener("click", () => shareScoreCardImage());

replay.onClipReady = () => {
  if (btnShareClip) btnShareClip.hidden = !replay.hasClip();
};
if (btnShareClip) {
  btnShareClip.addEventListener("click", async () => {
    const ok = await replay.shareOrDownload();
    showToast(ok ? "🎥 Replay clip saved!" : "No clip recorded for this run");
  });
}
if (btnReplay) {
  const syncReplayBtn = () => {
    if (!replay.supported) {
      btnReplay.disabled = true;
      btnReplay.classList.remove("active");
      btnReplay.textContent = "N/A";
      btnReplay.setAttribute("aria-pressed", "false");
      return;
    }
    btnReplay.classList.toggle("active", replay.enabled);
    btnReplay.setAttribute("aria-pressed", String(replay.enabled));
    btnReplay.textContent = replay.enabled ? "ON" : "OFF";
  };
  syncReplayBtn();
  btnReplay.addEventListener("click", () => {
    if (!replay.supported) return;
    replay.enabled = !replay.enabled;
    localStorage.setItem("snapring_replay", replay.enabled ? "1" : "0");
    if (replay.enabled) {
      replay.start();
    } else {
      replay.stop();
    }
    syncReplayBtn();
    sound.playUiClick();
    showToast(replay.enabled ? "🎥 Replay clip recording ON" : "🎥 Replay clip recording OFF");
  });
}

// Settings dialog: SFX & Music volume sliders + Daily Streak Core Skins
function renderCoreSkinChoices() {
  coreSkinChoicesEl.innerHTML = "";
  CORE_SKINS.forEach((skin) => {
    const unlocked = dailyStreak.count >= skin.reqStreak;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `skin-card${selectedCoreSkin === skin.id ? " active" : ""}`;
    btn.disabled = !unlocked;
    const sub = unlocked
      ? selectedCoreSkin === skin.id
        ? "Equipped"
        : "Tap to equip"
      : `${skin.reqStreak}-day streak`;
    btn.innerHTML = `<strong>${skin.icon} ${skin.name}</strong><span>${sub}</span>`;
    btn.addEventListener("click", () => {
      selectedCoreSkin = skin.id;
      localStorage.setItem("snapring_core_skin", skin.id);
      sound.playUiClick();
      renderCoreSkinChoices();
      showToast(`${skin.icon} ${skin.name} equipped!`);
    });
    coreSkinChoicesEl.appendChild(btn);
  });
}

sfxVolumeInput.value = String(Math.round(sound.sfxVolume * 100));
sfxVolumeVal.textContent = `${sfxVolumeInput.value}%`;
musicVolumeInput.value = String(Math.round(sound.musicVolume * 100));
musicVolumeVal.textContent = `${musicVolumeInput.value}%`;

sfxVolumeInput.addEventListener("input", () => {
  const pct = Number(sfxVolumeInput.value);
  sfxVolumeVal.textContent = `${pct}%`;
  sound.setSfxVolume(pct / 100);
});
musicVolumeInput.addEventListener("input", () => {
  const pct = Number(musicVolumeInput.value);
  musicVolumeVal.textContent = `${pct}%`;
  sound.setMusicVolume(pct / 100);
});

function renderThemeChoices() {
  if (!themeChoicesEl) return;
  themeChoicesEl.innerHTML = "";
  const unlocked = new Set(getUnlockedThemeKeys());
  THEME_ORDER.forEach((key) => {
    const t = THEMES[key];
    const isUnlocked = unlocked.has(key);
    const active = THEME_ORDER[themeIdx] === key;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `skin-card${active ? " active" : ""}`;
    btn.disabled = !isUnlocked;
    const dots = t.colors.map((hex) => `<i style="background:${hex}"></i>`).join("");
    btn.innerHTML = `<strong>${t.name}</strong><span>${isUnlocked ? (active ? "Active" : "Tap to apply") : "Locked"}</span><div class="theme-swatches">${dots}</div>`;
    btn.addEventListener("click", () => {
      themeIdx = THEME_ORDER.indexOf(key);
      document.body.dataset.theme = key;
      refreshThemeColors();
      sound.setTheme(key);
      sound.playUiClick();
      renderThemeChoices();
      showToast(`🎨 ${t.name}`);
    });
    themeChoicesEl.appendChild(btn);
  });
}

if (btnUndo) {
  btnUndo.addEventListener("click", () => {
    if (mode !== "puzzle" || state !== "playing" || puzzleHistory.length === 0) return;
    const prev = puzzleHistory.pop();
    board = prev.board;
    ringsSnapped = prev.ringsSnapped;
    score = prev.score;
    maxCascade = prev.maxCascade;
    pendingStep = null;
    spawnIncoming(true);
    sound.playUiClick();
    updateHUD();
    showToast("↶ Undid last tap");
  });
}

function renderBadgeChoices() {
  if (!badgeChoicesEl) return;
  badgeChoicesEl.innerHTML = "";
  PLAYER_BADGES.forEach((b) => {
    const active = selectedBadge === b.id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `skin-card${active ? " active" : ""}`;
    btn.innerHTML = `<strong>${b.icon} ${b.label}</strong><span>${active ? "Equipped" : "Tap to equip"}</span>`;
    btn.addEventListener("click", () => {
      selectedBadge = b.id;
      localStorage.setItem("snapring_player_badge", b.id);
      sound.playUiClick();
      renderBadgeChoices();
      showToast(`${b.icon} Badge: ${b.label}`);
    });
    badgeChoicesEl.appendChild(btn);
  });
}

function renderSpeedChoices() {
  if (!speedChoicesEl) return;
  speedChoicesEl.innerHTML = "";
  Object.values(SPEED_PRESETS).forEach((p) => {
    const active = speedPreset === p.id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `skin-card${active ? " active" : ""}`;
    btn.innerHTML = `<strong>${p.icon} ${p.label}</strong><span>${p.mult}×</span>`;
    btn.addEventListener("click", () => {
      speedPreset = p.id;
      localStorage.setItem("snapring_speed_preset", p.id);
      if (sound.setSpeedPreset) sound.setSpeedPreset(p.id);
      sound.playUiClick();
      renderSpeedChoices();
      if (incoming && mode !== "puzzle") {
        const dir = incoming.omega >= 0 ? 1 : -1;
        incoming.omega = getSpinSpeed() * p.mult * dir * (incoming.isBoss ? 1.12 : 1);
      }
      showToast(`${p.icon} Speed: ${p.label} (${p.mult}×)`);
    });
    speedChoicesEl.appendChild(btn);
  });
}

btnSettings.addEventListener("click", () => {
  sound.playUiClick();
  renderXpBanner();
  renderSpeedChoices();
  renderThemeChoices();
  renderBadgeChoices();
  renderCoreSkinChoices();
  settingsDialog.showModal();
});
btnCloseSettings.addEventListener("click", () => settingsDialog.close("close"));

const btnExportSave = document.getElementById("btn-export-save");
const btnImportSave = document.getElementById("btn-import-save");
const importSaveInput = document.getElementById("import-save-input");

if (btnExportSave) {
  btnExportSave.addEventListener("click", () => {
    const dump = { app: "snap-ring", version: "10.8.0", exportedAt: new Date().toISOString(), data: {} };
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("snapring_")) dump.data[k] = localStorage.getItem(k);
    }
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `snap-ring-save-${getTodayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    sound.playUiClick();
    showToast("💾 Save backup exported!");
  });
}

if (btnImportSave && importSaveInput) {
  btnImportSave.addEventListener("click", () => importSaveInput.click());
  importSaveInput.addEventListener("change", async () => {
    const file = importSaveInput.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || parsed.app !== "snap-ring" || typeof parsed.data !== "object") {
        showToast("⚠️ Invalid save file");
        return;
      }
      let count = 0;
      for (const [k, v] of Object.entries(parsed.data)) {
        if (k.startsWith("snapring_") && typeof v === "string") {
          localStorage.setItem(k, v);
          count += 1;
        }
      }
      sound.playHighScore();
      showToast(`✅ Restored ${count} entries — reloading...`);
      setTimeout(() => location.reload(), 650);
    } catch {
      showToast("⚠️ Could not read save JSON");
    } finally {
      importSaveInput.value = "";
    }
  });
}

playerNameInput.addEventListener("input", () => {
  const cleaned = playerNameInput.value.trim().toUpperCase().slice(0, 12);
  playerName = cleaned || "YOU";
  localStorage.setItem("snapring_player_name", playerName);
  renderLeaderboard(lbViewMode);
});

// Fallback light-dismiss for browsers without native dialog closedby="any"
if (!("closedBy" in HTMLDialogElement.prototype)) {
  const outside = (e, dlg) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  leaderboardDialog.addEventListener("pointerdown", (e) => {
    pressedOutside = outside(e, leaderboardDialog);
  });
  leaderboardDialog.addEventListener("pointerup", (e) => {
    if (pressedOutside && outside(e, leaderboardDialog)) leaderboardDialog.close();
  });
}

btnRerollPerk.addEventListener("click", async () => {
  const res = await showRewardedAd("reroll");
  if (!res.rewarded) {
    showToast("Ad unavailable — try again");
    return;
  }
  sound.playSnap();
  populatePerkChoices();
  showToast("🎬 Perks rerolled!");
});

btnSaveRun.addEventListener("click", async () => {
  const res = await showRewardedAd("save");
  if (!res.rewarded) {
    showToast("Ad unavailable — try again");
    return;
  }
  usedSave = true;
  gameoverDialog.close("save");
  clearOuterLayers(2);
  sound.playCoreClear();
  sound.setMusicState({ paused: false });
  replay.start();
  spawnFloater(cx, cy, "⚡ RUN SAVED!", "#FFD166", 22);
  spawnIncoming(false);
  state = "playing";
  updateHUD();
});

btnShareResult.addEventListener("click", async () => {
  const text = sharePreviewEl.textContent;
  try {
    await navigator.clipboard.writeText(text);
    showToast("📋 Share card copied!");
  } catch {
    showToast("Copy ready in box above!");
  }
});

btnPlayAgain.addEventListener("click", () => {
  gameoverDialog.close("replay");
  resetGame(mode);
});

// Reset dialog returnValue per Modern Web Guidance
for (const dlg of [perkDialog, gameoverDialog, leaderboardDialog, settingsDialog, helpDialog, pauseDialog]) {
  if (!dlg) continue;
  dlg.addEventListener("close", () => {
    dlg.returnValue = "";
  });
}

// Haptics / Vibration toggle inside Settings dialog
const btnHaptics = document.getElementById("btn-haptics");
function syncHapticsBtn() {
  if (!btnHaptics) return;
  btnHaptics.classList.toggle("active", sound.hapticsEnabled);
  btnHaptics.setAttribute("aria-pressed", String(sound.hapticsEnabled));
  btnHaptics.textContent = sound.hapticsEnabled ? "ON" : "OFF";
}
syncHapticsBtn();
if (btnHaptics) {
  btnHaptics.addEventListener("click", () => {
    sound.setHapticsEnabled(!sound.hapticsEnabled);
    syncHapticsBtn();
    sound.playUiClick();
    showToast(sound.hapticsEnabled ? "📳 Haptics ON" : "📳 Haptics OFF");
  });
}

// v7.0 DualSense-style Beat Haptics toggle inside Settings dialog
const btnBeatHaptics = document.getElementById("btn-beat-haptics");
function syncBeatHapticsBtn() {
  if (!btnBeatHaptics) return;
  btnBeatHaptics.classList.toggle("active", sound.beatHapticsEnabled);
  btnBeatHaptics.setAttribute("aria-pressed", String(sound.beatHapticsEnabled));
  btnBeatHaptics.textContent = sound.beatHapticsEnabled ? "ON" : "OFF";
}
syncBeatHapticsBtn();
if (btnBeatHaptics) {
  btnBeatHaptics.addEventListener("click", () => {
    sound.setBeatHapticsEnabled(!sound.beatHapticsEnabled);
    syncBeatHapticsBtn();
    sound.playUiClick();
    showToast(sound.beatHapticsEnabled ? "💓 Beat Haptics ON" : "💓 Beat Haptics OFF");
  });
}

// Live 3+ Match Preview white-outline toggle inside Settings dialog
const btnMatchPreview = document.getElementById("btn-match-preview");
function syncMatchPreviewBtn() {
  if (!btnMatchPreview) return;
  btnMatchPreview.classList.toggle("active", showMatchPreview);
  btnMatchPreview.setAttribute("aria-pressed", String(showMatchPreview));
  btnMatchPreview.textContent = showMatchPreview ? "ON" : "OFF";
}
syncMatchPreviewBtn();
if (btnMatchPreview) {
  btnMatchPreview.addEventListener("click", () => {
    showMatchPreview = !showMatchPreview;
    localStorage.setItem("snapring_match_preview", showMatchPreview ? "1" : "0");
    syncMatchPreviewBtn();
    sound.playUiClick();
    showToast(showMatchPreview ? "✨ Match Preview ON" : "✨ Match Preview OFF");
  });
}

// Daily Streak Local Notification Reminder (@capacitor/local-notifications)
const btnReminder = document.getElementById("btn-reminder");
let reminderEnabled = localStorage.getItem("snapring_reminder") === "1";
function syncReminderBtn() {
  if (!btnReminder) return;
  btnReminder.classList.toggle("active", reminderEnabled);
  btnReminder.setAttribute("aria-pressed", String(reminderEnabled));
  btnReminder.textContent = reminderEnabled ? "ON" : "OFF";
}
async function applyReminderSchedule(enable) {
  const capNotif = window.Capacitor?.Plugins?.LocalNotifications;
  if (!capNotif) return true; // Graceful no-op on web/PWA
  try {
    if (!enable) {
      await capNotif.cancel({ notifications: [{ id: 1001 }] });
      return true;
    }
    const perm = await capNotif.requestPermissions();
    if (perm.display !== "granted") {
      showToast("Enable notifications in Android Settings");
      return false;
    }
    await capNotif.schedule({
      notifications: [
        {
          id: 1001,
          title: "SNAP RING Daily Ring 🔥",
          body: "Your Daily Ring is waiting — keep your streak alive!",
          schedule: { on: { hour: 19, minute: 0 }, repeats: true, allowWhileIdle: true }
        }
      ]
    });
    return true;
  } catch {
    return true;
  }
}
syncReminderBtn();
if (btnReminder) {
  btnReminder.addEventListener("click", async () => {
    const next = !reminderEnabled;
    const ok = await applyReminderSchedule(next);
    if (!ok) return;
    reminderEnabled = next;
    localStorage.setItem("snapring_reminder", reminderEnabled ? "1" : "0");
    syncReminderBtn();
    sound.playUiClick();
    showToast(reminderEnabled ? "🔔 Daily 7 PM reminder ON" : "🔕 Daily reminder OFF");
  });
}

/* === Mid-Run Auto-Save & Resume === */
const SAVED_RUN_KEY = "snapring_saved_run";

function saveCurrentRun() {
  if (state !== "playing" || ringsSnapped <= 0 || !incoming) return;
  try {
    const payload = {
      mode,
      board,
      incoming,
      score,
      ringsSnapped,
      maxCascade,
      usedSave,
      activePerks: [...activePerks],
      shieldAvailable,
      speedZoneSector,
      popStreak,
      currentRunStreak,
      feverTimer,
      blitzTimer,
      puzzleStageIdx,
      dailyEmojiHistory,
      zoneMeter,
      grooveStreak,
      currentBoss,
      runPerfectSnaps,
      runOnBeatSnaps,
      runSupernovas,
      nextIncomingColors,
      dayKey: getTodayKey(),
      weekKey: getWeekKey()
    };
    localStorage.setItem(SAVED_RUN_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function clearSavedRun() {
  localStorage.removeItem(SAVED_RUN_KEY);
}

function restoreSavedRun() {
  try {
    const raw = localStorage.getItem(SAVED_RUN_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.board) || data.board.length !== SECTORS || !data.incoming) {
      clearSavedRun();
      return false;
    }
    // Discard stale Daily/Weekly saves from a previous day/week
    if (data.mode === "daily" && data.dayKey !== getTodayKey()) {
      clearSavedRun();
      return false;
    }
    if (data.mode === "weekly" && data.weekKey !== getWeekKey()) {
      clearSavedRun();
      return false;
    }
    mode = data.mode || "endless";
    rng =
      mode === "daily"
        ? mulberry32(hashString("SNAPRING-" + getTodayKey()))
        : mode === "weekly"
          ? mulberry32(hashString("SNAPRING-WEEKLY-" + getWeekKey()))
          : Math.random;
    board = data.board;
    incoming = data.incoming;
    score = Number(data.score) || 0;
    ringsSnapped = Number(data.ringsSnapped) || 0;
    maxCascade = Number(data.maxCascade) || 1;
    usedSave = Boolean(data.usedSave);
    activePerks = new Set(Array.isArray(data.activePerks) ? data.activePerks : []);
    shieldAvailable = Boolean(data.shieldAvailable);
    speedZoneSector = typeof data.speedZoneSector === "number" ? data.speedZoneSector : -1;
    popStreak = Number(data.popStreak) || 0;
    currentRunStreak = Number(data.currentRunStreak) || 0;
    feverTimer = Number(data.feverTimer) || 0;
    zoneMeter = Math.max(0, Math.min(100, Number(data.zoneMeter) || 0));
    grooveStreak = Math.max(0, Number(data.grooveStreak) || 0);
    runPerfectSnaps = Math.max(0, Number(data.runPerfectSnaps) || 0);
    runOnBeatSnaps = Math.max(0, Number(data.runOnBeatSnaps) || 0);
    runSupernovas = Math.max(0, Number(data.runSupernovas) || 0);
    nextIncomingColors = Array.isArray(data.nextIncomingColors) ? data.nextIncomingColors : null;
    zoneTimer = 0;
    document.body.classList.remove("zone-active");
    if (mode === "rush") {
      currentBoss =
        data.currentBoss && typeof data.currentBoss.hp === "number"
          ? data.currentBoss
          : { ...getZodiacBoss(1), hp: getZodiacBoss(1).maxHp, turnsUntilAttack: 4 };
    } else {
      currentBoss = null;
    }
    if (mode === "journey") {
      const ch = getJourneyChapter(ringsSnapped);
      journeyChapterIdx = ch.index;
      applyThemeByKey(ch.theme);
    }
    blitzTimer =
      typeof data.blitzTimer === "number" && data.blitzTimer > 0
        ? Math.min(BLITZ_SECONDS, data.blitzTimer)
        : BLITZ_SECONDS;
    if (typeof data.puzzleStageIdx === "number" && Number.isInteger(data.puzzleStageIdx)) {
      puzzleStageIdx = Math.max(0, Math.min(PUZZLE_STAGES.length - 1, data.puzzleStageIdx));
    }
    dailyEmojiHistory = Array.isArray(data.dailyEmojiHistory) ? data.dailyEmojiHistory : [];
    state = "playing";
    pendingStep = null;

    // Sync top mode pill active state
    const modeButtons = [
      [modeEndlessBtn, "endless"],
      [modeBasicBtn, "basic"],
      [modeJourneyBtn, "journey"],
      [modeRhythmBtn, "rhythm"],
      [modeDailyBtn, "daily"],
      [modeWeeklyBtn, "weekly"],
      [modeBlitzBtn, "blitz"],
      [modeRushBtn, "rush"],
      [modePuzzleBtn, "puzzle"],
      [modeZenBtn, "zen"]
    ];
    for (const [btn, key] of modeButtons) {
      if (!btn) continue;
      const active = key === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    }

    hasTappedOnce = true;
    tapHint.classList.add("hidden");
    updateHUD();
    showToast("↻ Resumed saved run");
    return true;
  } catch {
    clearSavedRun();
    return false;
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    saveCurrentRun();
    replay.stop();
  }
});
window.addEventListener("pagehide", saveCurrentRun);

/* === Friend Challenge Link Share === */
if (btnChallengeLink) {
  btnChallengeLink.addEventListener("click", async () => {
    const seed = challengeSeed || `${getTodayKey()}-${ringsSnapped}-${score}`;
    const url = `https://micmuz.github.io/snap-ring/?challenge=${encodeURIComponent(seed)}&score=${score}`;
    const text = `Can you beat my SNAP RING score of ${score.toLocaleString()}? ${url}`;
    const capShare = window.Capacitor?.Plugins?.Share;
    if (capShare) {
      try {
        await capShare.share({ title: "SNAP RING Challenge", text, url });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("🔗 Challenge link copied!");
    } catch {
      showToast("Share link ready!");
    }
  });
}

/* === Left-Handed Layout & High-Contrast Accessibility Toggles === */
const btnLefthand = document.getElementById("btn-lefthand");
const btnContrast = document.getElementById("btn-contrast");
let leftHanded = localStorage.getItem("snapring_lefthand") === "1";
let highContrast = localStorage.getItem("snapring_contrast") === "1";

function syncAccessibilityUi() {
  document.body.classList.toggle("left-handed", leftHanded);
  document.body.classList.toggle("high-contrast", highContrast);
  refreshThemeColors();
  if (btnLefthand) {
    btnLefthand.classList.toggle("active", leftHanded);
    btnLefthand.setAttribute("aria-pressed", String(leftHanded));
    btnLefthand.textContent = leftHanded ? "ON" : "OFF";
  }
  if (btnContrast) {
    btnContrast.classList.toggle("active", highContrast);
    btnContrast.setAttribute("aria-pressed", String(highContrast));
    btnContrast.textContent = highContrast ? "ON" : "OFF";
  }
}
syncAccessibilityUi();
if (btnLefthand) {
  btnLefthand.addEventListener("click", () => {
    leftHanded = !leftHanded;
    localStorage.setItem("snapring_lefthand", leftHanded ? "1" : "0");
    syncAccessibilityUi();
    sound.playUiClick();
    showToast(leftHanded ? "✋ Left-handed layout ON" : "✋ Left-handed layout OFF");
  });
}
if (btnContrast) {
  btnContrast.addEventListener("click", () => {
    highContrast = !highContrast;
    localStorage.setItem("snapring_contrast", highContrast ? "1" : "0");
    syncAccessibilityUi();
    sound.playUiClick();
    showToast(highContrast ? "◐ High contrast ON" : "◐ High contrast OFF");
  });
}

/* === Android Hardware Back Button (@capacitor/app) === */
let lastBackPress = 0;
const capApp = window.Capacitor?.Plugins?.App;
if (capApp && typeof capApp.addListener === "function") {
  capApp.addListener("backButton", () => {
    if (pauseDialog && pauseDialog.open) {
      resumeGame();
      return;
    }
    if (helpDialog && helpDialog.open) {
      helpDialog.close("back");
      return;
    }
    if (settingsDialog.open) {
      settingsDialog.close("back");
      return;
    }
    if (leaderboardDialog.open) {
      leaderboardDialog.close("back");
      return;
    }
    if (gameoverDialog.open) {
      gameoverDialog.close("replay");
      resetGame(mode);
      return;
    }
    if (perkDialog.open) {
      showToast("Pick a perk to continue!");
      return;
    }
    const now = Date.now();
    if (now - lastBackPress < 2000) {
      saveCurrentRun();
      capApp.exitApp();
    } else {
      lastBackPress = now;
      showToast("Press back again to exit");
    }
  });
}

window.addEventListener("resize", resizeCanvas);

// Boot immediately into gameplay (supports ?challenge=SEED&score=TARGET or resumes mid-run save)
resizeCanvas();
const params = new URLSearchParams(window.location.search);
const urlChallenge = params.get("challenge");
const urlScore = Number(params.get("score") || 0);
if (urlChallenge) {
  challengeSeed = urlChallenge.slice(0, 40);
  challengeTarget = Number.isFinite(urlScore) && urlScore > 0 ? Math.floor(urlScore) : 0;
  resetGame("endless");
  showMilestoneBanner("🔗", "FRIEND CHALLENGE", challengeTarget > 0 ? `Beat ${challengeTarget.toLocaleString()} pts!` : "Same exact ring sequence!");
} else if (!restoreSavedRun()) {
  resetGame("endless");
}
requestAnimationFrame(loop);

// Auto-show visual tutorial once on first launch so new players immediately see how rings clear
if (helpDialog && localStorage.getItem("snapring_seen_tutorial") !== "1" && !challengeSeed) {
  setTimeout(() => {
    if (helpDialog && !helpDialog.open && !gameoverDialog.open) {
      helpDialog.showModal();
    }
  }, 350);
}

// Auto-start music + opening startup chime (works immediately on Android APK; unlocks on first touch on Web)
const unlockOpeningAudio = () => sound.unlock(true);
unlockOpeningAudio();
window.addEventListener("pointerdown", unlockOpeningAudio, { once: true, capture: true });
window.addEventListener("touchstart", unlockOpeningAudio, { once: true, capture: true });
window.addEventListener("keydown", unlockOpeningAudio, { once: true, capture: true });

// Register offline PWA Service Worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
