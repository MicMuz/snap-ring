import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "www");
const files = [
  "index.html",
  "style.css",
  "game-core.js",
  "progression.js",
  "puzzles.js",
  "replay-recorder.js",
  "game.js",
  "audio.js",
  "ads-bridge.js",
  "leaderboard-sync.js",
  "manifest.json",
  "icon.svg",
  "sw.js",
  "privacy.html"
];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const file of files) {
  const src = path.join(root, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(outDir, file));
  }
}

const audioSrcDir = path.join(root, "assets", "audio");
if (fs.existsSync(audioSrcDir)) {
  const audioOutDir = path.join(outDir, "assets", "audio");
  fs.mkdirSync(audioOutDir, { recursive: true });
  for (const name of fs.readdirSync(audioSrcDir)) {
    if (name.endsWith(".wav")) {
      fs.copyFileSync(path.join(audioSrcDir, name), path.join(audioOutDir, name));
    }
  }
}

console.log(`Synced ${files.length} web assets + audio stems into www/ for Capacitor.`);
