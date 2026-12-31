import test from "node:test";
import assert from "node:assert/strict";
import {
  SECTORS,
  WILD,
  hashString,
  mulberry32,
  findMatchingClusters,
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
} from "../game-core.js";

const emptyBoard = () => Array.from({ length: SECTORS }, () => []);
const c = (color, extra = {}) => ({ color, locked: false, bomb: false, ...extra });

test("deterministic Daily/Weekly RNG produces identical sequences for same seed", () => {
  const r1 = mulberry32(hashString("SNAPRING-2026-12-30"));
  const r2 = mulberry32(hashString("SNAPRING-2026-12-30"));
  const r3 = mulberry32(hashString("SNAPRING-2026-12-31"));

  const seq1 = Array.from({ length: 10 }, () => r1());
  const seq2 = Array.from({ length: 10 }, () => r2());
  const seq3 = Array.from({ length: 10 }, () => r3());

  assert.deepEqual(seq1, seq2);
  assert.notDeepEqual(seq1, seq3);
});

test("findMatchingClusters detects wrap-around horizontal matches (sector 5 -> 0 -> 1)", () => {
  const b = emptyBoard();
  b[5].push(c(0));
  b[0].push(c(0));
  b[1].push(c(0));
  b[2].push(c(1));

  const clusters = findMatchingClusters(b);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].color, 0);
  assert.equal(clusters[0].cells.length, 3);
});

test("findMatchingClusters detects radial vertical matches and ignores 2-cell pairs", () => {
  const b = emptyBoard();
  b[0].push(c(2), c(2), c(2));
  b[3].push(c(1), c(1));

  const clusters = findMatchingClusters(b);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].color, 2);
  assert.equal(clusters[0].cells.length, 3);
});

test("WILD arc bridges matching colors across sectors", () => {
  const b = emptyBoard();
  b[0].push(c(3));
  b[1].push(c(WILD));
  b[2].push(c(3));

  const clusters = findMatchingClusters(b);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].color, 3);
  assert.equal(clusters[0].cells.length, 3);
});

test("expandBombBlast covers 3x3 cylindrical neighborhood across sector seam", () => {
  const b = emptyBoard();
  for (let s = 0; s < SECTORS; s++) {
    b[s].push(c(s % 3), c((s + 1) % 3));
  }

  const blasted = expandBombBlast(b, [[0, 0]]);
  // Should hit sectors 5, 0, 1 at layers 0 and 1 => 6 cells total
  assert.equal(blasted.size, 6);
  assert.ok(blasted.has("5,0"));
  assert.ok(blasted.has("5,1"));
  assert.ok(blasted.has("0,0"));
  assert.ok(blasted.has("0,1"));
  assert.ok(blasted.has("1,0"));
  assert.ok(blasted.has("1,1"));
  assert.ok(!blasted.has("3,0"));
});

test("collapseBoard pulls outer arcs inward and triggers secondary cascade", () => {
  const b = emptyBoard();
  // Sector 0: red, green, red, red
  // Removing [0,1] (green) should collapse the 3 reds together!
  b[0].push(c(0), c(1), c(0), c(0));

  const collapsed = collapseBoard(b, new Set(["0,1"]));
  assert.equal(collapsed[0].length, 3);
  const clusters = findMatchingClusters(collapsed);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].color, 0);
  assert.equal(clusters[0].cells.length, 3);
});

import { PUZZLE_STAGES, clonePuzzleBoard, getDailyPuzzleIndex } from "../puzzles.js";

test("PUZZLE_STAGES defines 30 valid, self-contained puzzle boards", () => {
  assert.equal(PUZZLE_STAGES.length, 30);
  const ids = new Set();
  for (const stage of PUZZLE_STAGES) {
    assert.ok(!ids.has(stage.id), `duplicate stage id ${stage.id}`);
    ids.add(stage.id);
    assert.ok(stage.parMoves >= 1 && stage.parMoves <= stage.maxMoves, `stage ${stage.id} parMoves <= maxMoves`);
    assert.ok(Array.isArray(stage.rings) && stage.rings.length >= stage.maxMoves, `stage ${stage.id} has enough rings`);
    for (const r of stage.rings) {
      assert.equal(r.colors.length, SECTORS);
      for (const col of r.colors) {
        assert.ok(col >= -1 && col <= 4, `invalid ring color ${col} in stage ${stage.id}`);
      }
    }
    const cloned = clonePuzzleBoard(stage);
    assert.equal(cloned.length, SECTORS);
    for (let s = 0; s < SECTORS; s++) {
      for (const cell of cloned[s]) {
        assert.ok(cell.color >= -1 && cell.color <= 4, `invalid board color ${cell.color} in stage ${stage.id}`);
      }
    }
  }
});

test("getDailyPuzzleIndex returns deterministic valid stage index for each date", () => {
  const a = getDailyPuzzleIndex("2026-12-30");
  const b = getDailyPuzzleIndex("2026-12-30");
  const cIdx = getDailyPuzzleIndex("2026-12-31");
  assert.equal(a, b);
  assert.ok(a >= 0 && a < PUZZLE_STAGES.length);
  assert.ok(cIdx >= 0 && cIdx < PUZZLE_STAGES.length);
});

import { SPEED_PRESETS, getDailyQuests, getLevelFromXp } from "../progression.js";

test("getDailyQuests returns 3 distinct deterministic quests for a date", () => {
  const q1 = getDailyQuests("2026-12-31");
  const q2 = getDailyQuests("2026-12-31");
  assert.equal(q1.length, 3);
  assert.deepEqual(q1.map((x) => x.id), q2.map((x) => x.id));
  assert.equal(new Set(q1.map((x) => x.id)).size, 3);
});

test("getLevelFromXp scales monotonically and caps pct within 0..100", () => {
  const l1 = getLevelFromXp(0);
  const l2 = getLevelFromXp(250);
  const lHigh = getLevelFromXp(5000);
  assert.equal(l1.level, 1);
  assert.equal(l1.pct, 0);
  assert.equal(l2.level, 2);
  assert.ok(lHigh.level > l2.level);
  assert.ok(lHigh.pct >= 0 && lHigh.pct <= 100);
});

test("SPEED_PRESETS exposes Chill, Normal, and Turbo multipliers in ascending order", () => {
  assert.ok(SPEED_PRESETS.chill.mult < SPEED_PRESETS.normal.mult);
  assert.ok(SPEED_PRESETS.normal.mult < SPEED_PRESETS.turbo.mult);
});

test("getSnapPrecision detects exact sector alignment vs mid-sector misalignment", () => {
  const sectorAngle = (Math.PI * 2) / SECTORS;
  const exact = getSnapPrecision(sectorAngle * 2 + 0.03, SECTORS);
  assert.equal(exact.sectorShift, 2);
  assert.equal(exact.isPerfect, true);
  assert.ok(exact.angleError < 0.05);

  const off = getSnapPrecision(sectorAngle * 2 + sectorAngle * 0.45, SECTORS);
  assert.equal(off.isPerfect, false);
  assert.ok(off.angleError > 0.4);

  const negWrap = getSnapPrecision(-0.02, SECTORS);
  assert.equal(negWrap.sectorShift, 0);
  assert.equal(negWrap.isPerfect, true);
});

test("previewMatchingSectors highlights existing and landing cells for 3+ cluster drops", () => {
  const b = emptyBoard();
  b[0].push(c(0), c(0));
  b[1].push(c(1));

  // Dropping color 0 onto sector 0 (shift 0) forms a 3-cell vertical match on sector 0
  const hit = previewMatchingSectors(b, [0, 2, 2, 3, 3, 4], 0, SECTORS);
  assert.ok(hit.has("0,0"));
  assert.ok(hit.has("0,1"));
  assert.ok(hit.has("0,2"));
  assert.ok(!hit.has("1,0"));

  // Shifting by 2 moves color 0 to sector 2 => no 3+ match
  const miss = previewMatchingSectors(b, [0, 2, 2, 3, 3, 4], 2, SECTORS);
  assert.equal(miss.size, 0);
});

test("getJourneyChapter advances across 5 evolving chapters every 10 rings", () => {
  assert.equal(JOURNEY_CHAPTERS.length, 5);
  assert.equal(getJourneyChapter(0).id, "ocean");
  assert.equal(getJourneyChapter(10).id, "sakura");
  assert.equal(getJourneyChapter(20).id, "neon");
  assert.equal(getJourneyChapter(30).id, "ember");
  assert.equal(getJourneyChapter(45).id, "supernova");
  assert.ok(getJourneyChapter(40).bpm > getJourneyChapter(0).bpm);
});

test("getZodiacBoss scales HP across waves and cycles cleanly", () => {
  const b1 = getZodiacBoss(1);
  const b7 = getZodiacBoss(7);
  assert.equal(b1.name, "Aries Core");
  assert.equal(b7.name, "Aries Core");
  assert.ok(b7.maxHp > b1.maxHp);
});

test("evaluateBeatTiming grades on-beat and off-beat taps accurately", () => {
  const onBeat = evaluateBeatTiming(0.02, 120, 115);
  assert.equal(onBeat.isOnBeat, true);
  assert.equal(onBeat.grade, "PERFECT");

  const wrapBeat = evaluateBeatTiming(0.96, 120, 115);
  assert.equal(wrapBeat.isOnBeat, true);

  const offBeat = evaluateBeatTiming(0.5, 120, 115);
  assert.equal(offBeat.isOnBeat, false);
  assert.equal(offBeat.grade, "MISS");
});

test("computeSweepScore scales with sliced count, grooveStreak, waveCombo, and Fever", () => {
  assert.equal(computeSweepScore(0, 3, 2, true), 0);
  const base = computeSweepScore(3, 0, 1, false);
  const grooved = computeSweepScore(3, 4, 1, false);
  const waved = computeSweepScore(3, 4, 3, false);
  const fevered = computeSweepScore(3, 4, 3, true);
  assert.equal(base, 135);
  assert.ok(grooved > base);
  assert.ok(waved > grooved);
  assert.equal(fevered, waved * 2);
});

test("computeBeatBonus differentiates PERFECT vs GOOD beat grades and scales with Fever", () => {
  const miss = computeBeatBonus("MISS", 3, false);
  assert.equal(miss.pts, 0);
  assert.equal(miss.zoneGain, 0);

  const good = computeBeatBonus("GOOD", 2, false);
  const perf = computeBeatBonus("PERFECT", 2, false);
  const perfFever = computeBeatBonus("PERFECT", 2, true);
  assert.ok(perf.pts > good.pts);
  assert.equal(perf.zoneGain, 12);
  assert.equal(good.zoneGain, 8);
  assert.equal(perfFever.pts, perf.pts * 2);
});

test("computeRunRank awards ascending C -> B -> A -> S -> S+ grades", () => {
  assert.equal(computeRunRank(200, 1, 0, 0, 3).rank, "C");
  assert.equal(computeRunRank(900, 2, 1, 1, 8).rank, "B");
  assert.equal(computeRunRank(2100, 3, 2, 3, 15).rank, "A");
  assert.equal(computeRunRank(4500, 4, 4, 6, 25).rank, "S");
  assert.equal(computeRunRank(7200, 5, 8, 10, 40).rank, "S+");
});





