# Firebase Global Leaderboard Backend (Optional)

SNAP RING works 100% offline out of the box. When you're ready to enable a global online leaderboard using Firebase Firestore + Cloud Functions:

1. Create a Firebase project at https://console.firebase.google.com/ and enable **Firestore Database** and **Functions**.
2. Copy `backend/leaderboard-function.js` into your Functions codebase (exporting `snapRingScores`) with `firebase-admin` and `firebase-functions` installed.
3. Deploy:
   ```bash
   npx -y firebase-tools@latest deploy --only functions:snapRingScores --project YOUR_PROJECT_ID
   ```
4. Copy the deployed HTTPS endpoint URL into `leaderboard-sync.js`:
   ```js
   export const LEADERBOARD_CONFIG = {
     enabled: true,
     endpoint: "https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/snapRingScores"
   };
   ```
5. Update your Firestore Security Rules so direct client writes to `leaderboards/*` are denied (only the Admin SDK inside `snapRingScores` writes validated scores).
6. Run `npm run android:sync` and rebuild the APK/AAB.
