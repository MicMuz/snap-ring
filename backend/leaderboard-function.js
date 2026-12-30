// Firebase Cloud Functions (v2 HTTPS) endpoint template for SNAP RING Global Leaderboard.
// Deploy after setting up your Firebase project (see backend/README.md).
//
// Collection: leaderboards/{mode}_{period}/scores/{autoId}
// GET  ?mode=daily&period=2026-12-30  -> top 20 scores
// POST { mode, name, score, combo, rings, periodKey } -> stores validated score

import { onRequest } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

initializeApp();
const db = getFirestore();

const ALLOWED_MODES = new Set(["endless", "daily", "weekly"]);
const MAX_SCORE = 500000;

export const snapRingScores = onRequest({ cors: true }, async (req, res) => {
  try {
    if (req.method === "GET") {
      const mode = String(req.query.mode || "endless");
      const period = String(req.query.period || "all").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20);
      if (!ALLOWED_MODES.has(mode)) {
        res.status(400).json({ error: "Invalid mode" });
        return;
      }

      const snap = await db
        .collection("leaderboards")
        .doc(`${mode}_${period}`)
        .collection("scores")
        .orderBy("score", "desc")
        .limit(20)
        .get();

      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          name: data.name,
          score: data.score,
          combo: data.combo,
          rings: data.rings,
          ts: data.ts
        };
      });
      res.status(200).json(rows);
      return;
    }

    if (req.method === "POST") {
      const { mode, name, score, combo, rings, periodKey } = req.body || {};
      if (!ALLOWED_MODES.has(mode)) {
        res.status(400).json({ error: "Invalid mode" });
        return;
      }
      const cleanScore = Math.floor(Number(score));
      const cleanCombo = Math.floor(Number(combo));
      const cleanRings = Math.floor(Number(rings));
      if (!Number.isFinite(cleanScore) || cleanScore <= 0 || cleanScore > MAX_SCORE) {
        res.status(400).json({ error: "Invalid score" });
        return;
      }
      const cleanName = String(name || "YOU")
        .toUpperCase()
        .replace(/[^A-Z0-9_ -]/g, "")
        .trim()
        .slice(0, 12) || "YOU";
      const period = String(periodKey || "all").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20);

      await db
        .collection("leaderboards")
        .doc(`${mode}_${period}`)
        .collection("scores")
        .add({
          name: cleanName,
          score: cleanScore,
          combo: Math.max(1, Math.min(99, cleanCombo || 1)),
          rings: Math.max(1, Math.min(5000, cleanRings || 1)),
          ts: Date.now(),
          createdAt: FieldValue.serverTimestamp()
        });

      res.status(201).json({ ok: true });
      return;
    }

    res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("snapRingScores error:", err);
    res.status(500).json({ error: "Internal error" });
  }
});
