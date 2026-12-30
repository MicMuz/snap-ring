// Pure, testable progression helpers for SNAP RING v5.0
// Powers Daily Quests (v4.2), Player Level/XP (v4.3), and Speed Presets (v4.5).

export const SPEED_PRESETS = {
  chill: { id: "chill", label: "Chill", mult: 0.8, icon: "🐢" },
  normal: { id: "normal", label: "Normal", mult: 1.0, icon: "⚡" },
  turbo: { id: "turbo", label: "Turbo", mult: 1.28, icon: "🔥" }
};

export const DAILY_QUEST_POOL = [
  { id: "snap_15", icon: "🎯", title: "Ring Runner", desc: "Snap 15 rings today", target: 15, xp: 120, metric: "rings" },
  { id: "snap_30", icon: "🌀", title: "Orbit Master", desc: "Snap 30 rings today", target: 30, xp: 200, metric: "rings" },
  { id: "cascade_3", icon: "💥", title: "Triple Chain", desc: "Hit a 3× cascade in one snap", target: 3, xp: 160, metric: "maxCascade" },
  { id: "score_1500", icon: "👑", title: "Point Hunter", desc: "Score 1,500+ in a single run", target: 1500, xp: 180, metric: "bestRunScore" },
  { id: "puzzle_1", icon: "🧩", title: "Daily Tactician", desc: "Clear any Puzzle stage", target: 1, xp: 140, metric: "puzzlesCleared" },
  { id: "fever_1", icon: "🔥", title: "Fever Spark", desc: "Ignite Fever Mode once", target: 1, xp: 150, metric: "fevers" },
  { id: "rush_1", icon: "🛡️", title: "Boss Challenger", desc: "Reach Wave 2 in Boss Rush", target: 2, xp: 170, metric: "rushWave" }
];

function hashDate(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyQuests(dateKey) {
  const pool = [...DAILY_QUEST_POOL];
  let seed = hashDate(`QUESTS-${dateKey}`);
  const picked = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    const idx = seed % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function getLevelFromXp(totalXp = 0) {
  let xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 1;
  let req = 250;
  while (xp >= req) {
    xp -= req;
    level += 1;
    req = Math.round(250 + (level - 1) * 110);
  }
  return {
    level,
    currentXp: xp,
    nextLevelXp: req,
    pct: Math.min(100, Math.round((xp / req) * 100))
  };
}
