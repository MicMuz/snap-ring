// Clean Rewarded Ad Bridge — Ready for @capacitor-community/admob on Android
// On web/PWA or before AdMob keys are configured, resolves immediately so gameplay is never blocked.

export const ADMOB_CONFIG = {
  enabled: false, // Flip to true after installing @capacitor-community/admob and adding your AdMob IDs
  rewardedSaveUnitId: "ca-app-pub-3940256099942544/5224354917", // Google Test Rewarded ID
  rewardedRerollUnitId: "ca-app-pub-3940256099942544/5224354917"
};

export async function showRewardedAd(placement = "save") {
  const admob = window.Capacitor?.Plugins?.AdMob;
  if (!ADMOB_CONFIG.enabled || !admob) {
    return { rewarded: true, source: "stub" };
  }

  try {
    const adId =
      placement === "reroll"
        ? ADMOB_CONFIG.rewardedRerollUnitId
        : ADMOB_CONFIG.rewardedSaveUnitId;
    await admob.prepareRewardVideoAd({ adId });
    await admob.showRewardVideoAd();
    return { rewarded: true, source: "admob" };
  } catch {
    return { rewarded: false, source: "error" };
  }
}
