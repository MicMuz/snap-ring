// Optional Remote Leaderboard Bridge — Ready for Firebase Firestore REST or Play Games Services.
// Offline-first by default: when enabled is false, local high scores and seeded rivals are used.

export const LEADERBOARD_CONFIG = {
  enabled: false, // Flip to true after adding your backend endpoint (e.g. Firebase Cloud Function / REST URL)
  endpoint: ""    // e.g. "https://us-central1-your-project.cloudfunctions.net/snapRingScores"
};

export async function submitRemoteScore({ mode, name, score, combo, rings, periodKey }) {
  if (!LEADERBOARD_CONFIG.enabled || !LEADERBOARD_CONFIG.endpoint || score <= 0) {
    return { synced: false, source: "local" };
  }
  try {
    const res = await fetch(LEADERBOARD_CONFIG.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, name, score, combo, rings, periodKey, ts: Date.now() })
    });
    return { synced: res.ok, source: res.ok ? "remote" : "local" };
  } catch {
    return { synced: false, source: "offline" };
  }
}

export async function fetchRemoteLeaderboard(mode, periodKey) {
  if (!LEADERBOARD_CONFIG.enabled || !LEADERBOARD_CONFIG.endpoint) {
    return null;
  }
  try {
    const url = `${LEADERBOARD_CONFIG.endpoint}?mode=${encodeURIComponent(mode)}&period=${encodeURIComponent(periodKey || "")}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}
