# ⏱️ Time Tracker

A personal time tracker for working across several projects.

**Live app:** https://himanidas.github.io/time-tracker/

## Features

- One-click start/stop timer for each project, plus manual entry and editing
- Notes on every entry
- Reports for this week, this month, 6 months, 12 months or a custom range
- Charts of hours per project and over time
- CSV export
- No account or setup: data is saved in your browser
- Keeps 12 months of history; older entries are deleted automatically

## Your data

Everything is stored in the browser you use. It is not synced between devices, and clearing the browser's site data deletes it. Export a CSV from Reports to keep a copy.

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

React, TypeScript, Vite and Vitest.
