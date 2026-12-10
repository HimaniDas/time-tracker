# ⏱️ Time Tracker

A personal time tracker for working across several projects.

**Live app:** https://himanidas.github.io/time-tracker/

## Features

- One-click start/stop timer for each project, plus manual entry and editing
- Notes on every entry
- Reports for this week, this month, 6 months, 12 months or a custom range
- Charts of hours per project and over time
- CSV export
- Sign in with Google or email; your data follows you to any device
- Keeps 12 months of history; older entries are deleted automatically

## Your data

Accounts and data are stored in [Supabase](https://supabase.com). Everyone shares one database, and Row Level Security lets each person see only their own data. The project owner can see all of it in the Supabase dashboard.

## Database setup (owner, once)

1. Create a Supabase project.
2. In **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. In **Authentication → Sign In / Providers → Email**, turn off **Confirm email** and save.
4. Put the project URL and publishable key in [`src/supabase.ts`](src/supabase.ts).

### Google sign-in (optional)

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), create an OAuth client of type **Web application**. Add `https://himanidas.github.io` as a JavaScript origin and `https://gzqrltarswlnbtruplhk.supabase.co/auth/v1/callback` as a redirect URI.
2. In Supabase, **Authentication → Sign In / Providers → Google**: enable it and paste the client ID and secret.
3. In **Authentication → URL Configuration**, set the Site URL and a redirect URL to `https://himanidas.github.io/time-tracker/`.

The Google button appears once the provider is enabled.

Free Supabase projects pause after about a week without activity; restart them from the dashboard.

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

React, TypeScript, Vite, Vitest and Supabase.
