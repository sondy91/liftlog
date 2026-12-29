# LiftLog: repository assessment and phased plan

Inspected 2026-10-15 before implementation. This describes the baseline and the first delivered slice separately.

## Current application and architecture

A phone-first, local-only React 19 / TypeScript app built with Vite 8. React Router owns page navigation; `vite-plugin-pwa` precaches the application for offline use. Dexie / IndexedDB is the sole data store. There is no server, authentication, or cloud service.

- `src/types.ts`: profile, weigh-ins, exercise/media library, templates, sessions and portable backup types. Weights are stored in kilograms and converted for display.
- `src/db.ts`: one `liftlog` database; six tables (`profile`, `weighIns`, `exercises`, `templates`, `sessions`, `media`). `ensureSeed` adds defaults only when the relevant table is empty.
- `src/seed.ts`: 41 exercises and three ordinary data-driven Push/Pull/Legs templates. Templates are not hard-coded into session logic.
- `src/useLive.ts`: a small React subscription wrapper over Dexie `liveQuery`.
- `src/session.ts`: session creation and persistence. Sessions embed ordered exercise snapshots, sets, rest intervals, setup text, and exercise-level qualitative notes.
- `src/SessionPage.tsx` / `src/RestTimer.tsx`: active workouts and historical editing; local component state owns exercise selection and rest countdown. The timer uses a deadline rather than decrementing a counter. Wake lock is requested during live workouts.
- `src/duration.ts`: independently callable set-duration estimates and workout progress calculations. Estimates currently add work and rest per set; they do not learn pacing or include explicit transitions.
- `src/ExerciseVisual.tsx`: bundled animated SVG drawings, with optional GIF/WebP/image blobs in a separate media table. Media is replaceable without changing workout records. Drawings are schematic, not exercise-specific instructional demonstrations.
- `src/backup.ts`: portable JSON with local media encoded as base64; merge uses record modification timestamps; replace runs in a transaction.
- `src/index.css`: existing narrow phone layout, large controls, dark/chalk/yellow visual style. `App.css` and some assets are unused Vite scaffolding.

## Already implemented at baseline

| Workflow | Existing state |
| --- | --- |
| Profile | Height, current weight, units, freeform notes; weight entries stored separately |
| Exercise browsing | Searchable library, muscles/equipment, editable setup text, offline visuals and user-supplied media |
| Planned workouts | Start seeded templates; configurable model exists but no template editor |
| Active workout | Weight/reps, completed sets, automatic rest, pause/resume/reset, progress and approximate remaining time |
| Flexible logging | Blank live workout, adding library exercises/sets, skipping exercises, past-date workouts |
| Notes | Exercise-level pain, went well, went poorly; stored in the session |
| History | Chronological list and editing through the session page |
| Data ownership | JSON export; merge and transactional replace import; all six tables and media included |
| Offline | Installable PWA and application cache; IndexedDB stores workout edits |

## Major gaps and technical debt

- No create/edit/reorder template flow, rep ranges, target loads, or A/B routine builder.
- No RIR, previous-performance display/default loads, or dedicated personal setup memory. Seeded general instructions and personal setup edits share one field.
- Profile lacks experience, goals, equipment, measurements, and a view of weight history. Weight blur can create duplicate entries even without a change.
- Exercise metadata lacks explicit movement patterns, primary versus secondary muscles, structured form/setup guidance, rep ranges, and custom-exercise creation UI.
- Historical sets cannot be marked completed at baseline; historical navigation only exposes the first exercise. Saving old history overwrites its completion timestamp.
- Whole-session saves use potentially stale render snapshots. Rapid independent edits or skip-then-finish can overwrite earlier changes.
- Concurrent first-run initialization can race between the empty-table check and seed insertion (observed as a `BulkError` in React development mode).
- Sets and notes persist, but the current exercise and timer state do not survive leaving the page. Missing timer controls include skip and +/- time. Workout duration lacks setup/transitions and actual pacing.
- No set-level pain/notes, pain-history overview, exercise progress view, records, volume summaries, or progression suggestions.
- Baseline backup parser checks only the version and sessions array, leaving other records unchecked.
- No automated tests at baseline. TypeScript has useful unused-variable checks but not strict null checking. `useLive` suppresses query errors; startup has no actionable database-error UI. Avoid a global strictness or error-handling rewrite in the first slice.
- The checkout initially has no commits and all application files are untracked; preserve that working state.

## Phased implementation

1. **Workout continuity (first slice).** Optional RIR, last completed exercise performance, previous loads as editable defaults, personal setup memory and historical snapshots. Use atomic latest-record updates; make retrospective completion and navigation work. Prove database upgrade and backup compatibility.
2. **Beginner routine building.** Create/edit/reorder/delete reusable templates, including user-authored A/B routines; rep ranges, optional targets, instructions distinct from personal setup. Extend profile and exercise metadata, add custom exercises, remove/reorder workout exercises and sets. Add explicit beginner load-discovery guidance.
3. **Reliability and progress.** Persist active exercise and timer deadlines/paused state; full rest controls, better duration estimates, and visible persistence errors throughout the app. Make pain/discomfort history discoverable and add exercise history, duration, and useful volume/records. Then conservative, independently tested progression suggestions requiring user action, followed by restrained trends.

Phases describe priority, not a requirement to implement every feature together. No cloud, accounts, social features, subscriptions, YouTube, or native wrapper.

## Recommended data model evolution

**Delivered now:** additive optional `SessionSet.rir` (`null` = not recorded; 0–4 exact, 5 = at least five), `Exercise.personalSetupNotes` (remembered settings), and `SessionItem.personalSetupNotes` (settings snapshot). Existing `setupNotes` remains intact and is presented as exercise/session instructions. Old mixed general/personal text cannot be classified automatically and is retained verbatim. No existing results are inferred as completed.

**Later, with the relevant workflow:** profile goal/experience/equipment and optional measurements; explicit movement pattern, primary/secondary muscles and structured exercise guidance; template rep minimum/maximum, optional weight and per-item instructions; stable session-item/set IDs before reordering/removal; optional set notes/pain/skipped status; session name snapshot, active-item ID, and persisted timer state. Keep weigh-ins appendable, weights canonical in kg, and media independent. Recommendations should be computed suggestions, never mutations to templates or prescriptions.

## First slice: acceptance and compatibility

- Record optional RIR with plain-language choices on live and historical sets; do not infer RIR from older workouts or copy effort into a new session.
- Show the most recent earlier completed exercise's saved weights/reps/RIR. Ignore future workouts, in-progress workouts, skipped exercises, and unfinished sets; sort by workout date and original time rather than last edit time.
- Planned and ad hoc sessions use prior per-set loads, retaining prescribed reps. Additional prescribed sets reuse the final previous load. Unknown/bodyweight loads stay empty and zero stays zero. The user can edit any load; nothing increases automatically.
- Remember live personal setup edits for new workouts and snapshot them with the workout. Historical setup edits change that historical snapshot only. Library setup edits affect new workouts.
- Apply session edits in read/write transactions against the latest stored record. Failed writes remain visible. Save completion before starting rest. Preserve historical completion times on edits.
- Seed initialization also uses a single transaction so repeated/concurrent startup cannot insert duplicate defaults.
- Keep past workout navigation, completion toggles, exercise notes, and existing automatic timers usable.
- Database version 2 adds defaults in place. Existing instructions, pain notes, weights, media, timestamps, and completion flags remain unchanged. No tables/indexes are removed. Upgrade functions are idempotent.
- Backup version 2 includes the new fields and all existing tables/media. Version 1 and 2 imports are validated and normalized before writes. Invalid records cannot clear local data. Export reads one consistent database snapshot.
- Old app builds cannot open a version 2 database or import version 2 exports. A rollback uses an original version 1 backup with the previous app on a clean browser profile/origin; do not delete the upgraded database to roll back. Retain the upgraded database and exported version 2 data. No destructive down-migration is provided.

## Verification

`npm test` uses Node's test runner, Vite's TypeScript module loader, and development-only `fake-indexeddb` to exercise the real Dexie persistence and backup code. All 13 tests pass. They cover upgrading a populated version 1 database, chronological history selection, blank/zero loads, independent set defaults, overlapping edits, setup memory, planned/ad hoc starts, complete JSON/media round trips, old backup replace/merge, invalid-import preservation, and concurrent startup.

`npm run build` checks TypeScript and generates the offline PWA. `npm run lint` reports pre-existing warnings in the picker, library, visual loader and timer; the first slice adds no warnings.

Browser verification completed a three-set exercise with a decimal pound load, reps, optional RIR, personal setup notes, general notes and automatic rest. The finished workout appeared in history. A new workout displayed the correct previous sets, retained prescribed reps, prefilled previous weights with empty RIR, and remembered the setup after reload. Persistent timer state, exercise selection on reload, and device installation/offline lifecycle remain later work.

## Delivered after the first slice

These slices keep Dexie as the only store. New session and template fields are optional and additive. Backup validation accepts the new optional fields. Database version remains 2 because no tables or indexes changed.

1. **Gym-session continuity.** `Session.activeItemIndex` and `Session.restTimer` persist the current exercise and rest deadline, including paused or stopped state. Rest controls include skip and ±15 seconds. Only one workout can be in progress; starting another offers to resume it. An in-progress workout can be discarded after confirmation. Skipping the last exercise no longer finishes the workout while earlier exercises are unfinished.
2. **Must-fix bugs.** Historical logs use a date input. Backing out of a blank completed log deletes it. Profile weight blur appends a weigh-in only when the displayed weight changed. Startup, live queries, and profile saves show visible errors. Foodlog prompts before applying a waiting service worker.
3. **Routine builder.** Plans can be created, edited, reordered, and deleted, with rep ranges and optional target weight. Existing databases receive Full body A/B seed templates without overwriting saved plans.
4. **Workout editing.** Exercises and sets can be reordered or removed. History can delete a workout after confirmation. Same-day history sorts by start time.
5. **Custom exercises.** The library can create exercises with the existing `userCreated` field.
6. **Beginner load discovery.** First-time lifts show plain-language steps for finding a starting weight.
7. **Exercise history.** Each exercise page lists completed past sets. History includes a pain-notes overview.

Still out of scope: progression suggestions, volume dashboards, Foodlog Pixel camera testing, and unrelated polish. Device installation and offline lifecycle remain later work.

## Delivered remaining slices

These slices keep Dexie as the only store. New fields are optional and additive. Backup validation accepts the new optional fields. Database version remains 2.

8. **Input and layout reliability.** Invalid or incomplete set keystrokes no longer wipe saved weight, reps, or RIR. Phones at 412px and narrower use a two-row set grid.
9. **Timed holds.** Plank and custom holds log seconds. Older plank sets stored as reps still display as holds.
10. **Profile.** Weight history, optional experience, goal, available equipment, and body measurements.
11. **Exercise metadata.** Seeded exercises gain movement pattern, primary/secondary muscles, form cues, and suggested ranges without overwriting user-edited cues or notes.
12. **Set-level notes and pain.** Optional per-set notes and pain; set pain appears in the history overview.
13. **Data safety.** Persistent-storage request and a last-export reminder.
14. **Progress.** Workout duration, volume, personal records, and a short per-exercise trend.
15. **Duration estimates.** Setup, transitions, and a learned pace factor from finished workouts.
16. **Progression suggestions.** Conservative suggestions from rep ranges and recorded RIR. The user must accept them. Templates and loads never change automatically.
17. **Cleanup.** Unused `src/App.css` and `public/icons.svg` removed. TypeScript strict mode enabled.
18. **Foodlog polish.** Apple touch icon, Prototype label removed, in-place recipe edits, confirmed custom-food delete, remembered diary date, merge restore, and a relative README path.

Still out of scope: cloud, auth, YouTube, native wrapper, OCR, CookUnity ordering, full USDA catalog, exercise-specific instructional media, and physical Pixel camera testing.
