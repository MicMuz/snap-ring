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

