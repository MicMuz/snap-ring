// Pure, DOM-free core puzzle logic for SNAP RING (shared by game.js and Node unit tests)

export const SECTORS = 6;
export const WILD = -1;

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function findMatchingClusters(board, sectors = SECTORS) {
  const visited = new Set();
  const clusters = [];
  const key = (s, l) => `${s},${l}`;

  for (let s = 0; s < sectors; s++) {
    const col = board[s] || [];
    for (let l = 0; l < col.length; l++) {
      const startCell = col[l];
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
          [(cs + 1) % sectors, cl],
          [(cs + sectors - 1) % sectors, cl],
          [cs, cl + 1],
          [cs, cl - 1]
        ];

        for (const [ns, nl] of neighbors) {
          if (nl < 0 || nl >= (board[ns]?.length || 0)) continue;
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

export function expandBombBlast(board, bombCenters, sectors = SECTORS) {
  const blasted = new Set();
  for (const [bs, bl] of bombCenters) {
    for (let ds = -1; ds <= 1; ds++) {
      const ns = (bs + ds + sectors) % sectors;
      for (let dl = -1; dl <= 1; dl++) {
        const nl = bl + dl;
        if (nl < 0 || nl >= (board[ns]?.length || 0)) continue;
        blasted.add(`${ns},${nl}`);
      }
    }
  }
  return blasted;
}

export function collapseBoard(board, toRemoveSet) {
  return board.map((col, s) => col.filter((_, l) => !toRemoveSet.has(`${s},${l}`)));
}

export function getSnapPrecision(angle, sectors = SECTORS) {
  const sectorAngle = (Math.PI * 2) / sectors;
  const twoPi = Math.PI * 2;
  const norm = ((angle % twoPi) + twoPi) % twoPi;
  const rawIdx = norm / sectorAngle;
  const rounded = Math.round(rawIdx);
  const sectorShift = rounded % sectors;
  const angleError = Math.abs(rawIdx - rounded) * sectorAngle;
  return {
    sectorShift,
    angleError,
    isPerfect: angleError < 0.14
  };
}

export function previewMatchingSectors(board, incomingColors, sectorShift, sectors = SECTORS) {
  const matched = new Set();
  if (!Array.isArray(board) || !Array.isArray(incomingColors) || incomingColors.length < sectors) {
    return matched;
  }
  const sim = Array.from({ length: sectors }, (_, s) => (board[s] ? board[s].slice() : []));
  for (let i = 0; i < sectors; i++) {
    const targetSector = (i + sectorShift) % sectors;
    sim[targetSector].push({ color: incomingColors[i] });
  }
  const clusters = findMatchingClusters(sim, sectors);
  for (const cluster of clusters) {
    for (const [s, l] of cluster.cells) {
      matched.add(`${s},${l}`);
    }
  }
  return matched;
}

export const JOURNEY_CHAPTERS = [
  { id: "ocean", name: "Deep Ocean", icon: "🌊", theme: "ocean", bpm: 82, particle: "bubble", startRing: 0 },
  { id: "sakura", name: "Sakura Drift", icon: "🌸", theme: "sakura", bpm: 94, particle: "petal", startRing: 10 },
  { id: "neon", name: "Neon City", icon: "⚡", theme: "neon", bpm: 108, particle: "grid", startRing: 20 },
  { id: "ember", name: "Solar Ember", icon: "🔥", theme: "ember", bpm: 118, particle: "ember", startRing: 30 },
  { id: "supernova", name: "Supernova", icon: "✨", theme: "cyber", bpm: 128, particle: "star", startRing: 40 }
];

export function getJourneyChapter(ringsSnapped) {
  const r = Math.max(0, Number(ringsSnapped) || 0);
  const idx = Math.min(JOURNEY_CHAPTERS.length - 1, Math.floor(r / 10));
  return { index: idx, ...JOURNEY_CHAPTERS[idx] };
}

export const ZODIAC_BOSSES = [
  { name: "Aries Core", icon: "♈", maxHp: 600, attack: "reverse", attackLabel: "🔄 SPIN REVERSAL!" },
  { name: "Taurus Titan", icon: "♉", maxHp: 850, attack: "lock", attackLabel: "❄️ ICE LOCK!" },
  { name: "Gemini Twin", icon: "♊", maxHp: 1100, attack: "ghost", attackLabel: "👻 GHOST SHROUD!" },
  { name: "Solar Leo", icon: "♌", maxHp: 1400, attack: "reverse", attackLabel: "☀️ SOLAR FLARE!" },
  { name: "Void Scorpio", icon: "♏", maxHp: 1750, attack: "lock", attackLabel: "🦂 VENOM LOCK!" },
  { name: "Cosmic Orion", icon: "🌌", maxHp: 2200, attack: "ghost", attackLabel: "🌌 ECLIPSE SHROUD!" }
];

export function getZodiacBoss(wave) {
  const w = Math.max(1, Math.floor(Number(wave) || 1));
  const base = ZODIAC_BOSSES[(w - 1) % ZODIAC_BOSSES.length];
  const loopMult = 1 + Math.floor((w - 1) / ZODIAC_BOSSES.length) * 0.55;
  return {
    wave: w,
    ...base,
    maxHp: Math.round(base.maxHp * loopMult)
  };
}

export function evaluateBeatTiming(beatPhase, bpm = 100, windowMs = 115) {
  const p = ((Number(beatPhase) || 0) % 1 + 1) % 1;
  const distNorm = Math.min(p, 1 - p);
  const beatMs = 60000 / Math.max(40, Number(bpm) || 100);
  const distMs = Math.round(distNorm * beatMs);
  const isOnBeat = distMs <= windowMs;
  const grade = distMs <= windowMs * 0.5 ? "PERFECT" : isOnBeat ? "GOOD" : "MISS";
  return { distMs, isOnBeat, grade };
}

export function computeSweepScore(sliced, grooveStreak = 0, waveCombo = 1, isFever = false) {
  if (sliced <= 0) return 0;
  const grooveMult = 1 + Math.min(Math.max(0, grooveStreak), 6) * 0.25;
  const waveMult = 1 + Math.min(Math.max(0, waveCombo - 1), 5) * 0.35;
  const feverMult = isFever ? 2 : 1;
  return Math.round(sliced * 45 * grooveMult * waveMult * feverMult);
}

export function computeBeatBonus(grade, grooveStreak = 1, isFever = false) {
  if (grade !== "PERFECT" && grade !== "GOOD") return { pts: 0, zoneGain: 0 };
  const base = grade === "PERFECT" ? 60 : 40;
  const streakMult = 1 + Math.min(Math.max(0, grooveStreak), 8) * 0.25;
  const feverMult = isFever ? 2 : 1;
  return {
    pts: Math.round(base * streakMult * feverMult),
    zoneGain: grade === "PERFECT" ? 12 : 8
  };
}

export function computeRunRank(score = 0, maxCascade = 1, perfectSnaps = 0, onBeatSnaps = 0, ringsSnapped = 0) {
  const s = Math.max(0, Number(score) || 0);
  const c = Math.max(1, Number(maxCascade) || 1);
  const p = Math.max(0, Number(perfectSnaps) || 0);
  const b = Math.max(0, Number(onBeatSnaps) || 0);
  const r = Math.max(0, Number(ringsSnapped) || 0);
  const rating = s + c * 320 + p * 120 + b * 95 + r * 30;
  if (rating >= 9000 || (s >= 6500 && c >= 4)) return { rank: "S+", color: "#FFD166", title: "COSMIC VIRTUOSO" };
  if (rating >= 5200 || s >= 4000) return { rank: "S", color: "#C77DFF", title: "RING MASTER" };
  if (rating >= 2600 || s >= 1800) return { rank: "A", color: "#38BDF8", title: "GROOVE ARCHITECT" };
  if (rating >= 1100 || s >= 700) return { rank: "B", color: "#2EE59D", title: "RISING SNAPPER" };
  return { rank: "C", color: "#94A3B8", title: "WARMING UP" };
}





