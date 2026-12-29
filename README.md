# Liftlog

Local-only workout tracker. Phone-first PWA (Pixel 8 Pro). No account, no cloud.

## Run

```bash
npm install
npm run dev
```

Chrome → Install app / Add to Home screen. Keep the app open during rest; the screen stays awake while a session is live.

## What it does

- Profile: height, weight, units, weight history, optional experience, goal, equipment, and body measurements
- Exercise library with equipment markers, custom exercises, movement pattern, form cues, suggested rep ranges, and your own offline image/GIF demos
- Reusable plans with estimated duration, including beginner Full body A/B templates
- Create, edit, reorder, and delete plans, with rep ranges and optional target weights
- Live session: sets/reps/weight or timed holds, optional set notes and pain, setup notes, pain / went well / poorly, rest timer (start/pause/resume/stop/reset/skip, ±15s), next, progress, time remaining
- Current exercise and rest countdown survive leaving the page or reloading
- Only one workout can be in progress; resume or discard it before starting another
- Optional RIR (reps left), previous completed performance, first-time starting-weight guidance, and editable previous-load defaults
- Personal machine/setup settings remembered for new workouts, with separate historical snapshots
- Reorder or remove exercises and sets; delete a workout from history after confirmation
- Per-exercise history, records, restrained trends, and a pain-notes overview
- Conservative progression suggestions that you must accept; templates and loads never change on their own
- Duration estimates include setup, transitions, and your actual pacing
- Log ad-hoc or a past date with a date picker
- Export / import `liftlog-backup.json`, persistent-storage request, and a reminder when the last backup is missing or stale

## Backup

Profile → Export backup. Import merge or replace-all (asks first).

Exports use readable JSON schema version 2 and include all local tables and media. Version 1 backups remain importable; invalid files are rejected before changing data. Version 2 exports require the current app.

## Development

```bash
npm test
npm run build
npm run lint
```

Tests require Node 22.18+ (or Node 24+) for native TypeScript support. They use an isolated in-memory IndexedDB and do not touch browser data.

See [repository assessment and phased plan](docs/development-plan.md) for the feature audit, data model, compatibility notes, and delivered slices.

The [visual direction](docs/design-direction.md) covers the current responsive design, locally bundled Manrope font, and equipment artwork. The bundled font license is in `public/fonts/Manrope-LICENSE.txt`.

Interface and fitness icons use [Phosphor Icons](https://github.com/phosphor-icons/react), bundled with the app for offline use. The static icon license is in `public/Phosphor-LICENSE.txt`.
