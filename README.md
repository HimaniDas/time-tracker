# ⏱️ Time Tracker

A personal time tracker for working across several projects.

**Live app:** https://himanidas.github.io/time-tracker/

## Features

- One-click start/stop timer for each project, plus manual entry and editing
- Notes on every entry
- Reports for this week, this month, 6 months, 12 months or a custom range
- Charts of hours per project and over time
- CSV export
- Optional sync across devices with Google sign-in (Firebase free tier)
- Keeps 12 months of history; older entries are deleted automatically

## Turn on sync

Out of the box, data is saved only in the browser you use. To get the same data on your phone and laptop, set up a free Firebase project (the free "Spark" plan needs no credit card).

1. Open the [Firebase console](https://console.firebase.google.com/) and create a project. You can turn Google Analytics off.
2. **Authentication:** go to *Build → Authentication → Get started*, choose **Google**, enable it and save.
3. Still in Authentication, open *Settings → Authorized domains* and add `himanidas.github.io`.
4. **Database:** go to *Build → Firestore Database → Create database*. Pick a location near you and start in **production mode**.
5. Open the **Rules** tab, replace the contents with [`firestore.rules`](firestore.rules) and click **Publish**.
6. **Config:** go to *Project settings → General → Your apps*, click the web icon `</>`, register an app, and copy the `firebaseConfig` values.
7. Paste them into [`src/firebase-config.ts`](src/firebase-config.ts):

   ```ts
   export const firebaseConfig = {
     apiKey: '...',
     authDomain: '...',
     projectId: '...',
     storageBucket: '...',
     messagingSenderId: '...',
     appId: '...',
   } as FirebaseOptions | null;
   ```

8. Commit and push. The pipeline redeploys the app in a minute or two.

After you sign in, the app offers to upload anything you had already recorded in that browser.

### Is it safe in a public repo?

Yes. The Firebase config identifies your project; it is not a password. The security rules let each signed-in user read and write only their own data. Other people could sign in and use their own empty tracker, which counts against your free quota, but they cannot see your data. To block new sign-ups after your first sign-in, turn off *Authentication → Settings → User actions → Enable create*.

## Development

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev     # local server
npm test        # unit tests
npm run build   # production build in dist/
```

## CI/CD

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs the tests and build on every push and pull request. Pushes to `main` are also deployed to GitHub Pages.

## Tech

React, TypeScript, Vite, Vitest and Firebase (Auth and Firestore).
