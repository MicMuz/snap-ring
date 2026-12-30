import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = process.cwd();
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const gameJs = fs.readFileSync(path.join(root, "game.js"), "utf8");

// 1. Verify all JSON configs parse cleanly
for (const cfg of ["package.json", "manifest.json", "capacitor.config.json"]) {
  const raw = fs.readFileSync(path.join(root, cfg), "utf8");
  const parsed = JSON.parse(raw);
  assert.ok(parsed && typeof parsed === "object", `${cfg} must be valid JSON object`);
}

// 2. Verify every getElementById("...") in game.js exists in index.html
const idMatches = [...gameJs.matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1]);
const uniqueIds = [...new Set(idMatches)];
const missingIds = uniqueIds.filter((id) => !html.includes(`id="${id}"`));
assert.deepEqual(missingIds, [], `Missing HTML element IDs referenced by game.js: ${missingIds.join(", ")}`);

// 3. Verify core web files referenced by sw.js exist on disk
const swSrc = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const assetBlock = swSrc.match(/ASSETS\s*=\s*\[([\s\S]*?)\]/);
assert.ok(assetBlock, "sw.js must define ASSETS array");
const swAssets = [...assetBlock[1].matchAll(/"\.\/([^"]+)"/g)].map((m) => m[1]);
for (const rel of swAssets) {
  assert.ok(fs.existsSync(path.join(root, rel)), `sw.js asset missing: ${rel}`);
}

// 4. Verify all 6 studio ambient WAV stems exist
const expectedWavs = [
  "ambient-neon.wav",
  "ambient-solar.wav",
  "ambient-zen.wav",
  "ambient-ocean.wav",
  "ambient-ember.wav",
  "ambient-puzzle.wav"
];
for (const wav of expectedWavs) {
  const p = path.join(root, "assets", "audio", wav);
  assert.ok(fs.existsSync(p), `Missing ambient stem: ${p}`);
  assert.ok(fs.statSync(p).size > 1_000_000, `Ambient stem too small: ${wav}`);
}

console.log(`Smoke check passed: ${uniqueIds.length} DOM IDs verified, ${swAssets.length} SW assets verified, ${expectedWavs.length} audio stems verified.`);
