import { sound } from "./audio.js";

/* =========================================================
   SNAP RING — Concentric One-Tap Cascade Puzzle Prototype
   ========================================================= */

const SECTORS = 6;
const SECTOR_ANGLE = (Math.PI * 2) / SECTORS;
const MAX_LAYERS = 7; // Danger line at layer 7
const DAILY_TOTAL_RINGS = 25;
const WILD = -1;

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
  }
};

const THEME_ORDER = ["neon", "wood", "paper"];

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
  }
];

// Deterministic PRNG (Mulberry32) for Daily Ring mode
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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

const modeEndlessBtn = document.getElementById("mode-endless");
const modeDailyBtn = document.getElementById("mode-daily");
const btnTheme = document.getElementById("btn-theme");
const btnSound = document.getElementById("btn-sound");
const btnRestart = document.getElementById("btn-restart");

const perkDialog = document.getElementById("perk-dialog");
const perkChoicesEl = document.getElementById("perk-choices");
const btnRerollPerk = document.getElementById("btn-reroll-perk");

const gameoverDialog = document.getElementById("gameover-dialog");
const gameoverEyebrow = document.getElementById("gameover-eyebrow");
const gameoverTitle = document.getElementById("gameover-title");
const finalScoreEl = document.getElementById("final-score");
const finalComboEl = document.getElementById("final-combo");
const finalRingsEl = document.getElementById("final-rings");
const sharePreviewEl = document.getElementById("share-preview");
const btnSaveRun = document.getElementById("btn-save-run");
const btnShareResult = document.getElementById("btn-share-result");
const btnPlayAgain = document.getElementById("btn-play-again");
const toastEl = document.getElementById("toast");

/* === Game State === */
let themeIdx = 0;
let mode = "endless"; // "endless" | "daily"
let rng = Math.random;

let board = []; // Array of 6 columns: board[sector] = [{ color, curLayer, scale, flash }]
let incoming = null; // { colors: [6], angle, omega, radiusLayer }
let state = "playing"; // "playing" | "animating" | "perk" | "gameover"

let score = 0;
let bestEndless = Number(localStorage.getItem("snapring_best_endless") || 0);
let bestDaily = Number(localStorage.getItem("snapring_best_daily_" + getTodayKey()) || 0);

let ringsSnapped = 0;
let maxCascade = 1;
let currentCascade = 0;
let usedSave = false;
let hasTappedOnce = false;
let activePerks = new Set();
let shieldAvailable = false;
let dailyEmojiHistory = [];

// Visual Juice
let particles = [];
let floaters = [];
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
  if (score < 450) return 3;
  if (score < 1400) return 4;
  return 5;
}

function getSpinSpeed() {
  const base = 0.85 + Math.min(ringsSnapped * 0.028, 1.35);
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
  const dir = ringsSnapped % 2 === 0 ? 1 : -1;
  incoming = {
    colors: generateRingColors(isFirst),
    angle: isFirst ? SECTOR_ANGLE * 1.5 : rng() * Math.PI * 2,
    omega: getSpinSpeed() * dir,
    radiusLayer: MAX_LAYERS + 1.15
  };
}

function maxOccupiedLayer() {
  let max = 0;
  for (let s = 0; s < SECTORS; s++) {
    if (board[s].length > max) max = board[s].length;
  }
  return max;
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  const best = mode === "daily" ? bestDaily : bestEndless;
  bestEl.textContent = best.toLocaleString();
  maxComboEl.textContent = `${maxCascade}×`;

  if (mode === "daily") {
    ringStatusEl.textContent = `DAILY ${Math.min(ringsSnapped + 1, DAILY_TOTAL_RINGS)}/${DAILY_TOTAL_RINGS}`;
    nextPerkEl.textContent = getTodayKey().slice(5);
  } else {
    ringStatusEl.textContent = `RING ${ringsSnapped + 1}`;
    const toPerk = 10 - (ringsSnapped % 10);
    nextPerkEl.textContent = `PERK IN ${toPerk}`;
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
}

/* === Initialization === */
function resetGame(newMode = mode) {
  mode = newMode;
  rng = mode === "daily" ? mulberry32(hashString("SNAPRING-" + getTodayKey())) : Math.random;

  if (perkDialog.open) perkDialog.close();
  if (gameoverDialog.open) gameoverDialog.close();

  board = Array.from({ length: SECTORS }, () => []);
  score = 0;
  ringsSnapped = 0;
  maxCascade = 1;
  currentCascade = 0;
  usedSave = false;
  activePerks = new Set();
  shieldAvailable = false;
  dailyEmojiHistory = [];
  particles = [];
  floaters = [];
  state = "playing";
  pendingStep = null;

  // Seed initial starter layer so player immediately sees what to match!
  const starter = [0, 0, 1, 1, 2, 2];
  for (let s = 0; s < SECTORS; s++) {
    board[s].push({ color: starter[s], curLayer: 0, scale: 1, flash: 0 });
  }

  if (!hasTappedOnce) {
    tapHint.classList.remove("hidden");
  }

  spawnIncoming(true);
  updateHUD();
}

/* === Core Snap Action === */
function handleSnap() {
  if (state !== "playing" || !incoming) return;

  sound.unlock();
  sound.playSnap();

  if (!hasTappedOnce) {
    hasTappedOnce = true;
    tapHint.classList.add("hidden");
  }

  // Normalize angle to nearest sector offset
  const norm = ((incoming.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const sectorShift = Math.round(norm / SECTOR_ANGLE) % SECTORS;

  // Drop each incoming arc radially inward into its aligned sector column
  for (let i = 0; i < SECTORS; i++) {
    const targetSector = (i + sectorShift) % SECTORS;
    const col = board[targetSector];
    col.push({
      color: incoming.colors[i],
      curLayer: incoming.radiusLayer,
      scale: 1,
      flash: 0.45
    });
  }

  ringsSnapped += 1;
  currentCascade = 0;
  incoming = null;
  state = "animating";
  animTimer = 0.13; // Crisp 130ms radial drop before checking matches
  pendingStep = checkMatchesAndCascade;
  updateHUD();
}

/* === Cluster Matching (BFS on Cylindrical Grid) === */
function findMatchingClusters() {
  const visited = new Set();
  const clusters = [];

  const key = (s, l) => `${s},${l}`;

  for (let s = 0; s < SECTORS; s++) {
    for (let l = 0; l < board[s].length; l++) {
      const startCell = board[s][l];
      if (!startCell || startCell.color === WILD) continue;
      const startK = key(s, l);
      if (visited.has(startK)) continue;

      const targetColor = startCell.color;
      const queue = [[s, l]];
      const group = [];
      const localSeen = new Set([startK]);

      while (queue.length > 0) {
        const [cs, cl] = queue.shift();
        group.push([cs, cl]);
        if (board[cs][cl].color === targetColor) {
          visited.add(key(cs, cl));
        }

        const neighbors = [
          [(cs + 1) % SECTORS, cl],
          [(cs + SECTORS - 1) % SECTORS, cl],
          [cs, cl + 1],
          [cs, cl - 1]
        ];

        for (const [ns, nl] of neighbors) {
          if (nl < 0 || nl >= board[ns].length) continue;
          const nk = key(ns, nl);
          if (localSeen.has(nk)) continue;
          const nc = board[ns][nl];
          if (nc && (nc.color === targetColor || nc.color === WILD)) {
            localSeen.add(nk);
            queue.push([ns, nl]);
          }
        }
      }

      if (group.length >= 3) {
        clusters.push({ color: targetColor, cells: group });
      }
    }
  }

  return clusters;
}

function cellCenter(sector, layer) {
  const angle = sector * SECTOR_ANGLE + SECTOR_ANGLE / 2 - Math.PI / 2;
  const r = coreRadius + (layer + 0.5) * ringWidth;
  return {
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r
  };
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 190;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
      size: 2.5 + Math.random() * 3.5,
      color
    });
  }
}

function spawnFloater(x, y, text, color = "#FFFFFF", size = 18) {
  floaters.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
}

function checkMatchesAndCascade() {
  const clusters = findMatchingClusters();

  if (clusters.length > 0) {
    currentCascade += 1;
    if (currentCascade > maxCascade) maxCascade = currentCascade;

    const toRemove = new Set();
    let totalPopped = 0;
    const theme = currentTheme();

    for (const cluster of clusters) {
      const colHex = theme.colors[cluster.color] || "#FFFFFF";
      for (const [s, l] of cluster.cells) {
        const k = `${s},${l}`;
        if (!toRemove.has(k)) {
          toRemove.add(k);
          totalPopped += 1;
          const pos = cellCenter(s, l);
          spawnParticles(pos.x, pos.y, colHex, 8);
        }
      }
    }

    // Track emoji for Daily Share Card
    if (dailyEmojiHistory.length < 10) {
      const firstColor = clusters[0].color;
      dailyEmojiHistory.push(theme.emojis[firstColor] || "✨");
    }

    // Remove matched cells from each column (gravity collapses remaining inward!)
    for (let s = 0; s < SECTORS; s++) {
      board[s] = board[s].filter((_, l) => !toRemove.has(`${s},${l}`));
    }

    // Cascade Shockwave perk: 3x+ clears outermost layer
    if (activePerks.has("shockwave") && currentCascade === 3) {
      const top = maxOccupiedLayer();
      if (top > 0) {
        for (let s = 0; s < SECTORS; s++) {
          if (board[s].length === top) {
            const popped = board[s].pop();
            const pos = cellCenter(s, top - 1);
            spawnParticles(pos.x, pos.y, "#FFD166", 12);
            totalPopped += 1;
          }
        }
        spawnFloater(cx, cy - coreRadius - 40, "💥 SHOCKWAVE!", "#FFD166", 20);
      }
    }

    // Score calculation
    const perkMult = activePerks.has("surge") && currentCascade >= 2 ? 1.5 : 1;
    const gained = Math.round(totalPopped * 25 * currentCascade * perkMult);
    score += gained;
    saveBest();

    // Juice: audio, hit-stop, screen shake, floater
    sound.playPop(currentCascade - 1, totalPopped);
    corePulse = 1;
    hitStopUntil = performance.now() + (currentCascade >= 2 ? 42 : 24);
    shakeTime = 0.14 + Math.min(currentCascade * 0.04, 0.18);
    shakeMag = 3 + Math.min(currentCascade * 2.5, 11);

    const label =
      currentCascade >= 4
        ? `${currentCascade}× MEGA! +${gained}`
        : currentCascade >= 2
          ? `${currentCascade}× CASCADE! +${gained}`
          : `+${gained}`;
    spawnFloater(cx, cy - 10, label, currentCascade >= 2 ? "#FFD166" : "#FFFFFF", currentCascade >= 2 ? 22 : 17);

    // Core Clear Bonus!
    if (maxOccupiedLayer() === 0) {
      score += 500;
      saveBest();
      sound.playCoreClear();
      spawnFloater(cx, cy + 28, "✨ CORE CLEAR! +500", "#2EE59D", 22);
      for (let i = 0; i < 36; i++) {
        spawnParticles(cx, cy, theme.colors[i % theme.colors.length], 1);
      }
    }

    updateHUD();
    animTimer = 0.18; // Let collapsed outer arcs fall inward before checking next chain
    pendingStep = checkMatchesAndCascade;
    return;
  }

  // Cascade settled — check Danger Line!
  if (maxOccupiedLayer() >= MAX_LAYERS) {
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
  // Daily mode victory check
  if (mode === "daily" && ringsSnapped >= DAILY_TOTAL_RINGS) {
    sound.playCoreClear();
    triggerGameOver(true);
    return;
  }

  // Endless mode: Perk Picker every 10 rings (while unowned perks remain)
  if (mode === "endless" && ringsSnapped > 0 && ringsSnapped % 10 === 0 && activePerks.size < PERK_POOL.length) {
    openPerkPicker();
    return;
  }

  spawnIncoming(false);
  state = "playing";
  updateHUD();
}

function saveBest() {
  if (mode === "daily") {
    if (score > bestDaily) {
      bestDaily = score;
      localStorage.setItem("snapring_best_daily_" + getTodayKey(), String(bestDaily));
    }
  } else if (score > bestEndless) {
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
      sound.playPop(3, 4);
      perkDialog.close("picked");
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
  populatePerkChoices();
  perkDialog.showModal();
}

/* === Game Over / Daily Share Modal === */
function buildShareText(wonDaily) {
  const emojis =
    dailyEmojiHistory.length > 0
      ? dailyEmojiHistory.slice(0, 8).join("")
      : "🔴🟢🟡";
  const header = mode === "daily" ? `SNAP RING #${getTodayKey()}` : `SNAP RING — Endless`;
  const status =
    mode === "daily"
      ? wonDaily
        ? `Cleared ${DAILY_TOTAL_RINGS}/${DAILY_TOTAL_RINGS} ✨`
        : `Reached ${ringsSnapped}/${DAILY_TOTAL_RINGS}`
      : `Rings: ${ringsSnapped}`;
  return `${header}\n${emojis}\nScore: ${score.toLocaleString()} | Max: ${maxCascade}×\n${status}`;
}

function triggerGameOver(wonDaily = false) {
  state = "gameover";
  if (!wonDaily) sound.playGameOver();

  gameoverEyebrow.textContent = wonDaily
    ? "DAILY RING CLEARED!"
    : "DANGER LINE REACHED";
  gameoverTitle.textContent = wonDaily ? "You Beat Today's Ring!" : "So Close!";

  finalScoreEl.textContent = score.toLocaleString();
  finalComboEl.textContent = `${maxCascade}×`;
  finalRingsEl.textContent =
    mode === "daily" ? `${ringsSnapped}/${DAILY_TOTAL_RINGS}` : String(ringsSnapped);

  // Show 1-time Save Run (Rewarded Video Hook) on failure
  btnSaveRun.hidden = wonDaily || usedSave;

  // Show spoiler-free share card
  const shareText = buildShareText(wonDaily);
  sharePreviewEl.textContent = shareText;
  sharePreviewEl.hidden = false;
  btnShareResult.hidden = false;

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

function drawArcSegment(sector, layer, colorIdx, scale = 1, flash = 0, angleOffset = 0, alpha = 1) {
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
    const grad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
    grad.addColorStop(0, "#FF5E6C");
    grad.addColorStop(0.35, "#FFD166");
    grad.addColorStop(0.7, "#2EE59D");
    grad.addColorStop(1, "#C77DFF");
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = theme.colors[colorIdx] || "#FFFFFF";
  }

  ctx.fill();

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

  // Subtle concentric guide rings + sector spokes
  ctx.strokeStyle = theme.gridLine;
  ctx.lineWidth = 1;
  for (let l = 1; l <= MAX_LAYERS; l++) {
    ctx.beginPath();
    ctx.arc(cx, cy, coreRadius + l * ringWidth, 0, Math.PI * 2);
    ctx.stroke();
  }
  const dangerR = coreRadius + MAX_LAYERS * ringWidth;
  for (let s = 0; s < SECTORS; s++) {
    const a = s * SECTOR_ANGLE - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * coreRadius, cy + Math.sin(a) * coreRadius);
    ctx.lineTo(cx + Math.cos(a) * dangerR, cy + Math.sin(a) * dangerR);
    ctx.stroke();
  }

  // Danger Line (pulses urgently on near-miss layers 5-6)
  const topLayer = maxOccupiedLayer();
  const nearDanger = topLayer >= MAX_LAYERS - 2;
  const pulse = nearDanger ? 0.55 + 0.45 * Math.sin(now * 0.012) : 0.32;
  ctx.save();
  ctx.strokeStyle = theme.danger;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = nearDanger ? 3 : 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.arc(cx, cy, dangerR + 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Draw stacked board segments (smooth spring interpolation)
  for (let s = 0; s < SECTORS; s++) {
    const col = board[s];
    for (let l = 0; l < col.length; l++) {
      const cell = col[l];
      cell.curLayer += (l - cell.curLayer) * Math.min(1, dt * 22);
      if (cell.flash > 0) cell.flash = Math.max(0, cell.flash - dt * 3.5);
      drawArcSegment(s, cell.curLayer, cell.color, cell.scale, cell.flash, 0, 1);
    }
  }

  // Draw spinning incoming outer ring
  if (incoming) {
    if (state === "playing") {
      incoming.angle += incoming.omega * dt;
    }
    for (let i = 0; i < SECTORS; i++) {
      drawArcSegment(i, incoming.radiusLayer, incoming.colors[i], 0.92, 0.08, incoming.angle, 0.96);
    }
  }

  // Draw Center Core
  corePulse = Math.max(0, corePulse - dt * 4);
  const coreR = coreRadius - 3 + corePulse * 5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fillStyle = theme.core;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = shieldAvailable ? "#4EA8DE" : theme.coreStroke;
  ctx.stroke();

  // Core center label (combo or shield icon)
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--text").trim() || "#fff";
  ctx.font = `800 ${Math.round(coreRadius * 0.56)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    currentCascade >= 2 ? `${currentCascade}×` : shieldAvailable ? "🛡️" : `${MAX_LAYERS - topLayer}`,
    cx,
    cy + 1
  );
  ctx.restore();

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.95;
    p.vy *= 0.95;

    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating score/cascade popups
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    if (f.life <= 0) {
      floaters.splice(i, 1);
      continue;
    }
    f.y -= 42 * dt;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
    ctx.font = `800 ${f.size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = f.color;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 8;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  ctx.restore();
}

/* === Main Loop === */
let lastTime = performance.now();

function loop(now) {
  const rawDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (now >= hitStopUntil) {
    if (state === "animating" && pendingStep) {
      animTimer -= rawDt;
      if (animTimer <= 0) {
        const fn = pendingStep;
        pendingStep = null;
        fn();
      }
    }
    render(now, rawDt);
  }

  requestAnimationFrame(loop);
}

/* === Input & UI Event Listeners === */
// Zero-lag touch-down input
canvasWrap.addEventListener("pointerdown", (e) => {
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();
  handleSnap();
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && state === "playing") {
    e.preventDefault();
    handleSnap();
  }
});

modeEndlessBtn.addEventListener("click", () => {
  if (mode === "endless") return;
  modeEndlessBtn.classList.add("active");
  modeEndlessBtn.setAttribute("aria-pressed", "true");
  modeDailyBtn.classList.remove("active");
  modeDailyBtn.setAttribute("aria-pressed", "false");
  resetGame("endless");
});

modeDailyBtn.addEventListener("click", () => {
  if (mode === "daily") return;
  modeDailyBtn.classList.add("active");
  modeDailyBtn.setAttribute("aria-pressed", "true");
  modeEndlessBtn.classList.remove("active");
  modeEndlessBtn.setAttribute("aria-pressed", "false");
  resetGame("daily");
  showToast(`📅 Daily Ring #${getTodayKey()}`);
});

btnTheme.addEventListener("click", () => {
  themeIdx = (themeIdx + 1) % THEME_ORDER.length;
  const key = THEME_ORDER[themeIdx];
  document.body.dataset.theme = key;
  showToast(`🎨 ${THEMES[key].name}`);
});

btnSound.addEventListener("click", () => {
  sound.enabled = !sound.enabled;
  btnSound.textContent = sound.enabled ? "🔊" : "🔇";
  btnSound.setAttribute("aria-pressed", String(sound.enabled));
});

btnRestart.addEventListener("click", () => resetGame(mode));

btnRerollPerk.addEventListener("click", () => {
  sound.playSnap();
  populatePerkChoices();
  showToast("🎬 Perks rerolled!");
});

btnSaveRun.addEventListener("click", () => {
  usedSave = true;
  gameoverDialog.close("save");
  clearOuterLayers(2);
  sound.playCoreClear();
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
for (const dlg of [perkDialog, gameoverDialog]) {
  dlg.addEventListener("close", () => {
    dlg.returnValue = "";
  });
}

window.addEventListener("resize", resizeCanvas);

// Boot immediately into gameplay (3-Second Rule!)
resizeCanvas();
resetGame("endless");
requestAnimationFrame(loop);
