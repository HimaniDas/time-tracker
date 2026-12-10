# <img src="public/favicon.svg" width="32" height="32" alt=""> Time Tracker

A free time tracker for working across several projects. Sign in and your hours follow you to any device.

**Live app:** https://himanidas.github.io/time-tracker/

## Features

- One-click sign-in with Google
- One-click start/stop timer for each project, plus manual entry and editing
- Continue a past entry with one click, or fix the start time when you forgot to press Start
- A reminder when a timer has been running for over 8 hours, with an easy way to stop it at the right time
- The running time shows in the browser tab
- Notes on every entry
- Weekly hour goals per project, with progress bars
- Today and this-week totals, compared with last week
- Reports for this week, this month, 6 months, 12 months or a custom range, compared with the period before
- Charts of hours per project and over time
- CSV export
- Light and dark mode, on desktop and phone

## How to use it

1. Open the [app](https://himanidas.github.io/time-tracker/) and sign in.
2. Add a project and press **Start**. Press **Stop** when you're done.
3. Open **Reports** to see where your time went, or to export a CSV.

Your data is kept until you delete it. **Delete my account** at the bottom of the app removes your account and everything in it.

## Your data

Accounts and data are stored in [Supabase](https://supabase.com). Database rules (Row Level Security) let each user read and change only their own data. The app owner manages the database and can technically see it. See the [privacy policy](https://himanidas.github.io/time-tracker/privacy.html).

## Run your own copy

You need free [Supabase](https://supabase.com) and GitHub accounts.

### 1. Database

1. Create a Supabase project.
2. In **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. Run it again after updating the app; it is safe to repeat.
3. In [`src/supabase.ts`](src/supabase.ts), replace the project URL and publishable key with yours.
4. In **Authentication → URL Configuration**, set the **Site URL** to your app's address and add it under **Redirect URLs**. For local development, also add `http://localhost:5173/`.
5. Under **Authentication → Sign In / Providers**, turn off the **Email** provider, since the app only uses Google.

### 2. Google sign-in

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), create an OAuth client of type **Web application**.
   - Authorised JavaScript origin: `https://<your-username>.github.io`
   - Authorised redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. In Supabase, open **Authentication → Sign In / Providers → Google**, enable it, and paste the client ID and secret.
3. To let anyone sign in, add your home page and privacy policy links under **Branding** in Google Cloud, then publish the app under **Audience**.

Edit [`public/privacy.html`](public/privacy.html) so it describes your copy.

### 3. Deploy

In your GitHub repository, set **Settings → Pages → Source** to **GitHub Actions**, then push to `main`.

> Free Supabase projects pause after about a week without activity. Restart them from the Supabase dashboard.

## Keeping secrets out of the repo

The project URL and publishable key in `src/supabase.ts` are meant to be public; the database rules protect the data.

Never commit the database password, the Supabase secret (`service_role`) key or the Google client secret. `.env` files are ignored by Git.

## Development

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev     # local server
npm test        # unit tests
npm run build   # production build in dist/
```

[GitHub Actions](.github/workflows/ci-cd.yml) runs the tests and build on every push and pull request, and deploys `main` to GitHub Pages.

## Tech

React, TypeScript, Vite, Vitest and Supabase.
