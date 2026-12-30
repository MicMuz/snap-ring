# SNAP RING — Google Play Release Checklist

## 1. Release Keystore & Signed `.aab`
Never commit your keystore (`.jks` / `.keystore`) to git. Generate it locally:

```bash
keytool -genkey -v -keystore snap-ring-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias snap-ring
```

Then either:
- Open `android/` via `npm run android:open` → **Build → Generate Signed Bundle / APK… → Android App Bundle (`.aab`)**, OR
- Pass signing properties via Gradle:
  ```bash
  ./gradlew bundleRelease \
    -Pandroid.injected.signing.store.file=/path/to/snap-ring-release.jks \
    -Pandroid.injected.signing.store.password=... \
    -Pandroid.injected.signing.key.alias=snap-ring \
    -Pandroid.injected.signing.key.password=...
  ```

Before each Play Store upload, bump `versionCode` and `versionName` in `android/app/build.gradle`.

## 2. Optional Rewarded Ads (AdMob)
1. Install `@capacitor-community/admob` and run `npm run android:sync`.
2. Add your AdMob `APPLICATION_ID` meta-data to `android/app/src/main/AndroidManifest.xml`.
3. Update `ADMOB_CONFIG` in `ads-bridge.js` with your production rewarded unit IDs and flip `enabled: true`.
4. Disclose advertising ID usage in the Google Play **Data Safety** form.

## 3. Privacy Policy URL (GitHub Pages)
1. In GitHub repo **Settings → Pages**, deploy from branch `main` / `/ (root)`.
2. Verify `https://micmuz.github.io/snap-ring/privacy.html` loads cleanly.
3. Paste that URL into Google Play Console → **App content → Privacy policy**.

## 4. Store Listing & Screenshots
See `PLAY_STORE_KIT.md` for ASO copy, icon (`store-assets/icon-512.png`), feature graphic (`store-assets/feature-graphic-1024x500.png`), and the 4–6 screenshot shots to capture.

## 5. Automated Debug Builds
Every push to `main` runs `.github/workflows/build-apk.yml` and uploads `snap-ring-debug-apk` under the **Actions** tab (kept for 30 days).
