# Andon ’99

A small, 90s-inspired Andon board for recording factory safety hazards, quality defects, and Kaizen ideas. Signals are stored in the current browser so they remain available after a refresh.

## What it does

- Record an issue with a title, details, category, and severity.
- Resolve or reopen signals as the line responds.
- Filter by category and status, search titles and details, and sort by age or severity.
- Export all recorded signals as a CSV handover file.
- Review live counts for open signals and open high-priority issues.

## Run locally

Requires Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Vite prints the local address after the development server starts.

## Quality checks

```sh
npm run lint
npm test
npm run test:coverage
npm run build
```

## Data and privacy

Issues are saved in `localStorage` in the browser profile being used. They are not sent to a server and do not automatically appear on another device or browser. The CSV export includes all saved issues, including resolved signals.

## Project structure

- `src/App.tsx` contains the Andon board and issue intake interface.
- `src/domain/issue.ts` defines issue types and validates new issue drafts.
- `src/domain/issue-storage.ts` validates, loads, and saves browser-stored issues.
- `src/domain/issue-export.ts` serializes issues into CSV.
