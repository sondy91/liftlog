import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import Dexie from 'dexie'
import { createServer } from 'vite'
import type { BackupFile, Exercise, Session } from '../src/types.ts'

const runner = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
})
const { previousPerformance } = await runner.ssrLoadModule('/src/performance.ts') as typeof import('../src/performance.ts')
const { itemFromExercise } = await runner.ssrLoadModule('/src/workout.ts') as typeof import('../src/workout.ts')
const { readBackup } = await runner.ssrLoadModule('/src/backupSchema.ts') as typeof import('../src/backupSchema.ts')

const exercise: Exercise = {
  id: 'row', name: 'Row', muscles: ['back'], equipment: 'cable',
  setupNotes: 'Brace and pull.', visual: 'row', mediaKind: 'builtin',
  defaultSets: 3, defaultReps: 8, defaultRestSec: 90, secPerSetEstimate: null, updatedAt: 1,
}
function workout(id: string, date = '2026-10-10', overrides: Partial<Session> = {}): Session {
  return {
    id, date, kind: 'ad_hoc', status: 'done', startedAt: 100, completedAt: 200, updatedAt: 200,
    items: [{ exerciseId: 'row', setupNotes: 'Old session setup', restSec: 90,
      sessionNotes: { pain: 'Left elbow', well: '', poorly: '' },
      sets: [{ weightKg: 20, reps: 8, done: true }] }],
    ...overrides,
  }
}
function backup(overrides: Partial<BackupFile> = {}): BackupFile {
  return { version: 1, exportedAt: 1, profile: null, weighIns: [], exercises: [exercise],
    templates: [], sessions: [workout('old')], media: [], ...overrides }
}

// Create a real version 1 database before the application's version 2 opens it.
const oldDB = new Dexie('liftlog')
oldDB.version(1).stores({ profile: 'id', weighIns: 'id, date', exercises: 'id, name',
  templates: 'id, name', sessions: 'id, date, status', media: 'id' })
await oldDB.table('exercises').put(exercise)
await oldDB.table('sessions').put(workout('legacy'))
oldDB.close()
const { db, ensureSeed } = await runner.ssrLoadModule('/src/db.ts') as typeof import('../src/db.ts')
const { updateSession, updateSessionItem, updatePersonalSetup, addSessionExercise, startFromTemplate,
  startEmpty, discardInProgress, discardBlankLog, nextIndexAfterSkip, saveSessionContinuity } =
  await runner.ssrLoadModule('/src/session.ts') as typeof import('../src/session.ts')
const { sameDisplayedWeight, displayToKg } =
  await runner.ssrLoadModule('/src/units.ts') as typeof import('../src/units.ts')
const { saveTemplate, moveItem } =
  await runner.ssrLoadModule('/src/templates.ts') as typeof import('../src/templates.ts')
const { removeSessionItem, moveSessionItem, deleteSession } =
  await runner.ssrLoadModule('/src/session.ts') as typeof import('../src/session.ts')
const { compareSessionsNewestFirst, exerciseHistory, painNotes } =
  await runner.ssrLoadModule('/src/performance.ts') as typeof import('../src/performance.ts')
const { createCustomExercise } =
  await runner.ssrLoadModule('/src/exercises.ts') as typeof import('../src/exercises.ts')
const { isTimedHold, setEffort } =
  await runner.ssrLoadModule('/src/holds.ts') as typeof import('../src/holds.ts')
const { missingSeedMeta, SEED_EXERCISE_META } =
  await runner.ssrLoadModule('/src/exerciseMeta.ts') as typeof import('../src/exerciseMeta.ts')
const { exportReminder } =
  await runner.ssrLoadModule('/src/storageSafety.ts') as typeof import('../src/storageSafety.ts')
const { exerciseRecords, sessionDurationMs, sessionVolume, trendDirection, exerciseTrend } =
  await runner.ssrLoadModule('/src/progress.ts') as typeof import('../src/progress.ts')
const { applyPace, nextPaceFactor, SETUP_SEC, TRANSITION_SEC, templateDurationSec } =
  await runner.ssrLoadModule('/src/duration.ts') as typeof import('../src/duration.ts')
const { suggestProgression } =
  await runner.ssrLoadModule('/src/progression.ts') as typeof import('../src/progression.ts')
const { buildBackup, importBackup, parseBackupFile } =
  await runner.ssrLoadModule('/src/backup.ts') as typeof import('../src/backup.ts')

after(async () => { await db.delete(); await runner.close() })

test('version 1 database upgrade preserves instructions, results and pain notes', async () => {
  await db.open()
  assert.equal(db.verno, 2)
  assert.deepEqual(await db.exercises.get('row'), { ...exercise, personalSetupNotes: '' })
  const migrated = (await db.sessions.get('legacy'))!
  assert.equal(migrated.items[0].setupNotes, 'Old session setup')
  assert.equal(migrated.items[0].personalSetupNotes, '')
  assert.equal(migrated.items[0].sessionNotes.pain, 'Left elbow')
  assert.deepEqual(migrated.items[0].sets[0], { reps: 8, weightKg: 20, done: true, rir: null })
})

test('last performance uses workout date, ignoring future, active, skipped and uncompleted records', () => {
  const reference = workout('current', '2026-10-15', { status: 'in_progress', startedAt: 500 })
  const actual = workout('actual', '2026-10-12')
  const editedOlder = workout('older', '2026-10-11', { updatedAt: 999999 })
  const future = workout('future', '2026-10-16')
  const active = workout('active', '2026-10-14', { status: 'in_progress' })
  const skipped = workout('skipped', '2026-10-14')
  skipped.items[0].skipped = true
  const incomplete = workout('incomplete', '2026-10-13')
  incomplete.items[0].sets[0].done = false
  const input = [editedOlder, actual, future, reference, active, skipped, incomplete]
  const order = input.map((session) => session.id)
  assert.equal(previousPerformance(input, 'row', reference)?.sessionId, 'actual')
  assert.deepEqual(input.map((session) => session.id), order)
  assert.equal(previousPerformance(input, 'unknown', reference), null)
})

test('same-day history uses original workout time rather than a later edit', () => {
  const reference = workout('current', '2026-10-15', { startedAt: 500 })
  const morning = workout('morning', reference.date, { startedAt: 100, updatedAt: 99999 })
  const midday = workout('midday', reference.date, { startedAt: 300 })
  const later = workout('later', reference.date, { startedAt: 600 })
  assert.equal(previousPerformance([morning, later, midday], 'row', reference)?.sessionId, 'midday')
})

test('only completed valid sets count; duplicate exercise entries and zero/unknown loads survive', () => {
  const previous = workout('previous')
  previous.items[0].sets = [
    { reps: 8, weightKg: 0, rir: 2, done: true },
    { reps: 0, weightKg: 20, done: true },
    { reps: 8, weightKg: 25, done: false },
  ]
  previous.items.push({ ...previous.items[0], sets: [{ reps: 6, weightKg: null, done: true }] })
  assert.deepEqual(previousPerformance([previous], 'row', workout('current', '2026-10-15'))?.sets,
    [{ reps: 8, weightKg: 0, rir: 2, done: true }, { reps: 6, weightKg: null, done: true }])
})

test('new workout repeats prior loads but keeps prescribed reps and clears completion, RIR and pain', () => {
  const previous = { sessionId: 'old', date: '2026-10-10', sets: [
    { reps: 7, weightKg: 10, rir: 1, done: true }, { reps: 6, weightKg: 12, rir: 0, done: true },
  ] }
  const item = itemFromExercise({ ...exercise, personalSetupNotes: 'Seat 4' },
    { sets: 3, targetReps: 10, setupNotes: 'Template cue' }, previous)
  assert.deepEqual(item.sets, [10, 12, 12].map((weightKg) => ({ reps: 10, weightKg, rir: null, done: false })))
  assert.equal(item.setupNotes, 'Template cue')
  assert.equal(item.personalSetupNotes, 'Seat 4')
  assert.deepEqual(item.sessionNotes, { pain: '', well: '', poorly: '' })
  assert.equal(itemFromExercise(exercise).sets[0].weightKg, null)
})

test('overlapping numeric, RIR, notes and Done writes preserve every field', async () => {
  const live = workout('fast', '2026-10-15', { status: 'in_progress' })
  live.items[0].sets[0].done = false
  await db.sessions.put(live)
  await Promise.all([
    updateSessionItem(live.id, 0, (item) => ({ ...item, sets: item.sets.map((set) => ({ ...set, weightKg: 25 })) })),
    updateSessionItem(live.id, 0, (item) => ({ ...item, sets: item.sets.map((set) => ({ ...set, reps: 10 })) })),
    updateSessionItem(live.id, 0, (item) => ({ ...item, sets: item.sets.map((set) => ({ ...set, rir: 2 })) })),
    updatePersonalSetup(live.id, 0, 'Seat 4'),
    updateSessionItem(live.id, 0, (item) => ({ ...item, sets: item.sets.map((set) => ({ ...set, done: true })) })),
  ])
  const saved = (await db.sessions.get(live.id))!
  assert.deepEqual(saved.items[0].sets[0], { reps: 10, weightKg: 25, rir: 2, done: true })
  assert.equal(saved.items[0].personalSetupNotes, 'Seat 4')
  assert.equal((await db.exercises.get(exercise.id))?.personalSetupNotes, 'Seat 4')
})

test('editing historical setup and saving the workout preserves completion time and remembered setup', async () => {
  await updatePersonalSetup('legacy', 0, 'Old seat 2')
  await updateSession('legacy', (session) => ({ ...session, date: '2026-10-09' }))
  assert.equal((await db.exercises.get('row'))?.personalSetupNotes, 'Seat 4')
  const historical = (await db.sessions.get('legacy'))!
  assert.equal(historical.items[0].personalSetupNotes, 'Old seat 2')
  assert.equal(historical.completedAt, 200)
})

test('template and ad hoc starts both use prior completed loads and current setup', async () => {
  await db.sessions.where('status').equals('in_progress').delete()
  const prior = workout('for-start', '2026-10-14')
  prior.items[0].sets[0] = { weightKg: 30, reps: 7, rir: 1, done: true }
  await db.sessions.put(prior)
  const plannedId = await startFromTemplate({ id: 'a', name: 'A', updatedAt: 1,
    items: [{ exerciseId: 'row', sets: 2, targetReps: 10, restSec: 60 }] })
  const planned = (await db.sessions.get(plannedId))!
  assert.equal(planned.items[0].sets[0].weightKg, 30)
  assert.equal(planned.items[0].sets[0].reps, 10)
  assert.equal(planned.items[0].sets[0].rir, null)
  assert.equal(planned.items[0].personalSetupNotes, 'Seat 4')
  const blank = workout('blank', planned.date, { status: 'in_progress', startedAt: planned.startedAt, items: [] })
  await db.sessions.put(blank)
  assert.equal(await addSessionExercise(blank.id, 'row'), 0)
  assert.equal((await db.sessions.get(blank.id))?.items[0].sets[0].weightKg, 30)
})

test('version 1 backups gain empty new fields without altering existing notes', async () => {
  const upgraded = await parseBackupFile(new File([JSON.stringify(backup())], 'old.json'))
  assert.equal(upgraded.version, 2)
  assert.equal(upgraded.exercises[0].setupNotes, exercise.setupNotes)
  assert.equal(upgraded.exercises[0].personalSetupNotes, '')
  assert.equal(upgraded.sessions[0].items[0].sets[0].rir, null)
  assert.equal(upgraded.sessions[0].items[0].sessionNotes.pain, 'Left elbow')
  assert.deepEqual(readBackup(upgraded), upgraded)
})

test('version 2 JSON round trip restores profile, weight history, templates, sessions, RIR, setup and media', async () => {
  await db.profile.put({ id: 'solo', units: 'kg', heightCm: 180, weightKg: 75, notes: 'Runner', updatedAt: 50 })
  await db.weighIns.put({ id: 'weigh', date: '2026-10-15', weightKg: 75 })
  await db.templates.put({ id: 'a', name: 'A', updatedAt: 5, items: [{ exerciseId: 'row', sets: 3, targetReps: 8, restSec: 90 }] })
  await db.media.put({ id: 'gif', mime: 'image/gif', data: new Blob(['local media'], { type: 'image/gif' }) })
  await db.exercises.update('row', { mediaKind: 'blob', mediaId: 'gif' })
  const original = await buildBackup()
  assert.equal(original.version, 2)
  const portable = JSON.parse(JSON.stringify(original)) as BackupFile
  await importBackup(portable, 'replace')
  const restored = await buildBackup()
  assert.deepEqual({ ...restored, exportedAt: 0 }, { ...original, exportedAt: 0 })
  assert.equal(await (await db.media.get('gif'))?.data.text(), 'local media')
})

test('malformed and unsupported backups cannot replace existing data', async () => {
  const original = await buildBackup()
  for (const invalid of [
    { ...original, version: 99 }, { ...original, exercises: undefined },
    { ...original, media: [{ id: 'bad', mime: 'image/gif', base64: '!!' }] },
    { ...original, sessions: [{ ...original.sessions[0], items: [{ ...original.sessions[0].items[0], sets: [{ reps: 8, weightKg: 20, done: true, rir: 6 }] }] }] },
  ]) {
    await assert.rejects(importBackup(invalid as BackupFile, 'replace'))
    const retained = await buildBackup()
    assert.deepEqual({ ...retained, exportedAt: 0 }, { ...original, exportedAt: 0 })
  }
})

test('version 1 replace and merge imports work and newer local workout notes win', async () => {
  await importBackup(backup(), 'replace')
  const old = (await db.sessions.get('old'))!
  assert.equal(old.items[0].sets[0].rir, null)
  await updatePersonalSetup('old', 0, 'Local historical setup')
  await importBackup(backup(), 'merge')
  assert.equal((await db.sessions.get('old'))?.items[0].personalSetupNotes, 'Local historical setup')
})

test('active exercise and rest timer survive a later session write', async () => {
  await db.sessions.where('status').equals('in_progress').delete()
  const live = workout('continuity', '2026-10-15', { status: 'in_progress', items: [
    { exerciseId: 'row', setupNotes: '', restSec: 90, sessionNotes: { pain: '', well: '', poorly: '' },
      sets: [{ reps: 8, weightKg: 20, done: true }] },
    { exerciseId: 'row', setupNotes: '', restSec: 60, sessionNotes: { pain: '', well: '', poorly: '' },
      sets: [{ reps: 8, weightKg: 20, done: false }] },
  ] })
  await db.sessions.put(live)
  await saveSessionContinuity(live.id, {
    activeItemIndex: 1,
    restTimer: { phase: 'paused', durationMs: 90000, remainingMs: 42000, deadline: null, visible: true },
  })
  await updateSessionItem(live.id, 1, (item) => ({ ...item, setupNotes: 'Keep going' }))
  const saved = (await db.sessions.get(live.id))!
  assert.equal(saved.activeItemIndex, 1)
  assert.deepEqual(saved.restTimer, { phase: 'paused', durationMs: 90000, remainingMs: 42000, deadline: null, visible: true })
  assert.equal(saved.items[1].setupNotes, 'Keep going')
})

test('only one live workout can start, and discard removes it', async () => {
  await db.sessions.where('status').equals('in_progress').delete()
  const first = await startEmpty()
  await assert.rejects(startEmpty(), /already in progress/)
  await assert.rejects(startFromTemplate({ id: 'a', name: 'A', updatedAt: 1,
    items: [{ exerciseId: 'row', sets: 2, targetReps: 10, restSec: 60 }] }), /already in progress/)
  const past = await startEmpty('2026-10-01', false)
  assert.equal((await db.sessions.get(past))?.status, 'done')
  await discardInProgress(first)
  assert.equal(await db.sessions.get(first), undefined)
  const next = await startEmpty()
  assert.equal((await db.sessions.get(next))?.status, 'in_progress')
  await discardInProgress(next)
})

test('skipping the last exercise does not finish while earlier work remains', () => {
  const items = [
    { exerciseId: 'row', setupNotes: '', restSec: 90, sessionNotes: { pain: '', well: '', poorly: '' },
      sets: [{ reps: 8, weightKg: 20, done: false }] },
    { exerciseId: 'row', setupNotes: '', restSec: 90, sessionNotes: { pain: '', well: '', poorly: '' },
      sets: [{ reps: 8, weightKg: 20, done: false }], skipped: true },
  ]
  assert.equal(nextIndexAfterSkip(items, 1), 0)
  items[0].sets[0].done = true
  assert.equal(nextIndexAfterSkip(items, 1), 'finish')
  assert.equal(nextIndexAfterSkip(items, 0), 1)
})

test('backup keeps optional continuity fields and still accepts older sessions', async () => {
  const upgraded = await parseBackupFile(new File([JSON.stringify(backup({
    sessions: [workout('old', '2026-10-10', {
      activeItemIndex: 0,
      restTimer: { phase: 'running', durationMs: 90000, remainingMs: 90000, deadline: 123, visible: true },
    })],
  }))], 'timer.json'))
  assert.equal(upgraded.sessions[0].restTimer?.deadline, 123)
  assert.equal(readBackup(backup()).sessions[0].activeItemIndex, undefined)
})

test('backing out of a blank historical log deletes it, but keeps a log with exercises', async () => {
  const blank = await startEmpty('2026-10-02', false)
  assert.equal(await discardBlankLog(blank), true)
  assert.equal(await db.sessions.get(blank), undefined)
  const kept = workout('kept-log', '2026-10-02')
  await db.sessions.put(kept)
  assert.equal(await discardBlankLog(kept.id), false)
  assert.equal((await db.sessions.get(kept.id))?.items.length, 1)
})

test('backup reminder appears when no export exists or the last export is stale', () => {
  assert.match(exportReminder(null, 1_000) ?? '', /Export a backup/)
  assert.equal(exportReminder(1_000, 1_000 + 2 * 24 * 60 * 60 * 1000), null)
  assert.match(exportReminder(1_000, 1_000 + 15 * 24 * 60 * 60 * 1000) ?? '', /two weeks/)
})

test('profile backups keep optional experience, goal, equipment and measurements', () => {
  const parsed = readBackup({
    version: 2, exportedAt: 1, weighIns: [], exercises: [], templates: [], sessions: [], media: [],
    profile: {
      id: 'solo', units: 'lb', heightCm: 180, weightKg: 80, notes: '', updatedAt: 1,
      experience: 'beginner', goal: 'strength', equipment: ['dumbbell'],
      measurements: { waistCm: 80 },
    },
  })
  assert.equal(parsed.profile?.experience, 'beginner')
  assert.deepEqual(parsed.profile?.equipment, ['dumbbell'])
  assert.equal(parsed.profile?.measurements?.waistCm, 80)
  const legacy = readBackup(backup({
    profile: { id: 'solo', units: 'kg', heightCm: null, weightKg: null, notes: '', updatedAt: 1 },
  }))
  assert.equal(legacy.profile?.experience, undefined)
})

test('profile weight blur appends a weigh-in only when the displayed weight changed', async () => {
  const previous = displayToKg(180, 'lb')
  assert.equal(sameDisplayedWeight(previous, displayToKg(180, 'lb'), 'lb'), true)
  assert.equal(sameDisplayedWeight(previous, displayToKg(181, 'lb'), 'lb'), false)
  assert.equal(sameDisplayedWeight(null, displayToKg(180, 'lb'), 'lb'), false)
  await db.weighIns.clear()
  if (!sameDisplayedWeight(previous, displayToKg(180, 'lb'), 'lb')) {
    await db.weighIns.put({ id: 'dup', date: '2026-10-15', weightKg: previous })
  }
  assert.equal(await db.weighIns.count(), 0)
  if (!sameDisplayedWeight(previous, displayToKg(181, 'lb'), 'lb')) {
    await db.weighIns.put({ id: 'new', date: '2026-10-15', weightKg: displayToKg(181, 'lb') })
  }
  assert.equal(await db.weighIns.count(), 1)
})

test('existing databases receive full-body A/B templates without changing saved plans', async () => {
  await db.templates.clear()
  await db.templates.put({ id: 'push', name: 'Custom Push', updatedAt: 99, items: [{ exerciseId: 'row', sets: 5, targetReps: 5, restSec: 120 }] })
  await db.templates.put({ id: 'user-plan', name: 'Mine', updatedAt: 50, items: [{ exerciseId: 'row', sets: 2, targetReps: 12, restSec: 60 }] })
  await ensureSeed()
  assert.equal((await db.templates.get('push'))?.name, 'Custom Push')
  assert.equal((await db.templates.get('user-plan'))?.name, 'Mine')
  assert.equal((await db.templates.get('full-body-a'))?.name, 'Full body A')
  assert.equal((await db.templates.get('full-body-b'))?.items[0].targetRepsMin, 6)
  await ensureSeed()
  assert.equal(await db.templates.count(), 4)
})

test('plans can be saved with rep ranges and optional target weight, then reordered', async () => {
  await saveTemplate({
    id: 'custom', name: '  Upper  ', updatedAt: 1,
    items: [
      { exerciseId: 'row', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, targetWeightKg: 20, restSec: 90 },
      { exerciseId: 'row', sets: 2, targetReps: 12, restSec: 60 },
    ],
  })
  const saved = (await db.templates.get('custom'))!
  assert.equal(saved.name, 'Upper')
  assert.equal(saved.items[0].targetWeightKg, 20)
  assert.deepEqual(moveItem(saved.items, 1, -1).map((item) => item.sets), [2, 3])
  await db.sessions.where('status').equals('in_progress').delete()
  const sessionId = await startFromTemplate(saved)
  assert.equal((await db.sessions.get(sessionId))?.items[0].sets[0].weightKg, 20)
  assert.equal((await db.sessions.get(sessionId))?.items[0].sets[0].reps, 10)
  await discardInProgress(sessionId)
})

test('session exercises can be reordered or removed and a workout can be deleted', async () => {
  const live = workout('edit-session', '2026-10-16', { status: 'in_progress', activeItemIndex: 1, items: [
    { exerciseId: 'row', setupNotes: 'A', restSec: 90, sessionNotes: { pain: '', well: '', poorly: '' },
      sets: [{ reps: 8, weightKg: 20, done: false }, { reps: 6, weightKg: 25, done: false }] },
    { exerciseId: 'row', setupNotes: 'B', restSec: 60, sessionNotes: { pain: '', well: '', poorly: '' },
      sets: [{ reps: 10, weightKg: 15, done: false }] },
  ] })
  await db.sessions.put(live)
  assert.equal(await moveSessionItem(live.id, 1, -1), 0)
  assert.equal((await db.sessions.get(live.id))?.items[0].setupNotes, 'B')
  assert.equal(await removeSessionItem(live.id, 0), 0)
  assert.equal((await db.sessions.get(live.id))?.items.length, 1)
  assert.equal((await db.sessions.get(live.id))?.items[0].setupNotes, 'A')
  await deleteSession(live.id)
  assert.equal(await db.sessions.get(live.id), undefined)
})

test('same-day history sorts by start time rather than list insertion', () => {
  const morning = workout('morning', '2026-10-16', { startedAt: 100 })
  const evening = workout('evening', '2026-10-16', { startedAt: 500 })
  const older = workout('older', '2026-10-15', { startedAt: 900 })
  assert.deepEqual([morning, older, evening].sort(compareSessionsNewestFirst).map((session) => session.id),
    ['evening', 'morning', 'older'])
})

test('custom exercises save as user-created library records', async () => {
  const id = await createCustomExercise({
    name: 'Farmer carry', muscles: 'grip, core', equipment: 'dumbbell',
    setupNotes: 'Stand tall and walk.', defaultSets: 3, defaultReps: 40, defaultRestSec: 60,
  })
  const saved = (await db.exercises.get(id))!
  assert.equal(saved.userCreated, true)
  assert.equal(saved.name, 'Farmer carry')
  assert.deepEqual(saved.muscles, ['grip', 'core'])
  await assert.rejects(createCustomExercise({
    name: ' ', muscles: 'core', equipment: 'bodyweight', setupNotes: '',
    defaultSets: 3, defaultReps: 8, defaultRestSec: 30,
  }), /name/)
})

test('exercise history and pain notes list completed work without skipped sessions', () => {
  const older = workout('hist-old', '2026-10-10')
  const newer = workout('hist-new', '2026-10-12')
  newer.items[0].sessionNotes.pain = 'Knee pinch'
  const skipped = workout('hist-skip', '2026-10-13')
  skipped.items[0].skipped = true
  skipped.items[0].sessionNotes.pain = ''
  const active = workout('hist-live', '2026-10-14', { status: 'in_progress' })
  const rows = exerciseHistory([older, newer, skipped, active], 'row')
  assert.deepEqual(rows.map((entry) => entry.sessionId), ['hist-new', 'hist-old'])
  assert.equal(rows[0].pain, 'Knee pinch')
  assert.deepEqual(painNotes([older, newer, skipped]).map((note) => note.pain), ['Knee pinch', 'Left elbow'])
  newer.items[0].sets[0].pain = 'Wrist twinge'
  assert.deepEqual(painNotes([newer]).map((note) => note.pain), ['Knee pinch', 'Wrist twinge'])
})

test('plank and custom holds log seconds without rewriting older rep-based sets', async () => {
  if (!await db.exercises.get('plank')) {
    await db.exercises.clear()
    await db.templates.clear()
    await ensureSeed()
  } else {
    await ensureSeed()
  }
  const plank = (await db.exercises.get('plank'))!
  assert.equal(isTimedHold(plank), true)
  const item = itemFromExercise(plank)
  assert.equal(item.sets[0].reps, null)
  assert.equal(item.sets[0].seconds, 30)
  assert.equal(setEffort({ reps: 25, weightKg: null, done: true }, true), 25)
  const id = await createCustomExercise({
    name: 'Side plank', muscles: 'core', equipment: 'bodyweight', setupNotes: 'Hips high.',
    defaultSets: 3, defaultReps: 20, defaultRestSec: 30, logMode: 'time',
  })
  assert.equal((await db.exercises.get(id))?.logMode, 'time')
  await db.exercises.update('plank', { setupNotes: 'Keep my plank cue', logMode: undefined })
  await ensureSeed()
  const kept = (await db.exercises.get('plank'))!
  assert.equal(kept.setupNotes, 'Keep my plank cue')
  assert.equal(kept.logMode, 'time')
  await db.exercises.update('plank', { logMode: undefined, defaultReps: 8 })
  await ensureSeed()
  assert.equal((await db.exercises.get('plank'))?.defaultReps, 30)
})

test('seeded exercise metadata fills missing fields without overwriting user edits', async () => {
  await db.exercises.put({
    ...exercise, id: 'squat', name: 'Back squat', muscles: ['quads'], setupNotes: 'My squat cue',
    formCues: ['Keep my cue'], updatedAt: 9,
  })
  await ensureSeed()
  const squat = (await db.exercises.get('squat'))!
  assert.equal(squat.setupNotes, 'My squat cue')
  assert.deepEqual(squat.formCues, ['Keep my cue'])
  assert.equal(squat.movementPattern, 'squat')
  assert.deepEqual(missingSeedMeta({ ...squat, movementPattern: 'custom' }, SEED_EXERCISE_META.squat).movementPattern, undefined)
})

test('progression suggestions stay conservative and never invent missing RIR', () => {
  const easy = suggestProgression({
    sets: [{ reps: 10, weightKg: 20, done: true, rir: 3 }, { reps: 10, weightKg: 20, done: true, rir: 2 }],
    exercise, units: 'kg', targetRepsMin: 8, targetRepsMax: 10,
  })
  assert.equal(easy?.kind, 'increase')
  assert.ok((easy?.weightKg ?? 0) > 20)
  const unknown = suggestProgression({
    sets: [{ reps: 10, weightKg: 20, done: true, rir: null }],
    exercise, units: 'kg', targetRepsMin: 8, targetRepsMax: 10,
  })
  assert.equal(unknown?.kind, 'hold')
  const hard = suggestProgression({
    sets: [{ reps: 6, weightKg: 20, done: true, rir: 0 }],
    exercise, units: 'kg', targetRepsMin: 8, targetRepsMax: 10,
  })
  assert.equal(hard?.kind, 'reduce')
})

test('duration estimates include setup, transitions and learned pacing', () => {
  const map = new Map([['row', exercise]])
  const template = { id: 't', name: 'T', updatedAt: 1, items: [
    { exerciseId: 'row', sets: 1, targetReps: 8, restSec: 90 },
    { exerciseId: 'row', sets: 1, targetReps: 8, restSec: 90 },
  ] }
  const base = templateDurationSec(template, map)
  assert.equal(base, (24 + 90) * 2 + SETUP_SEC + TRANSITION_SEC)
  assert.equal(applyPace(base, 0.5), base * 0.5)
  assert.equal(nextPaceFactor(null, 100, 50), 0.5)
  assert.ok(nextPaceFactor(1, 100, 50) < 1)
})

test('progress summaries report duration, volume, records and a restrained trend', () => {
  const first = workout('p1', '2026-10-10', { startedAt: 0, completedAt: 120000 })
  const second = workout('p2', '2026-10-12', { startedAt: 0, completedAt: 180000 })
  second.items[0].sets = [{ weightKg: 25, reps: 8, done: true }]
  const map = new Map([['row', exercise]])
  assert.equal(sessionDurationMs(first), 120000)
  assert.equal(sessionVolume(first, map), 160)
  assert.equal(exerciseRecords([first, second], 'row', false).bestWeightKg, 25)
  assert.equal(trendDirection(exerciseTrend([first, second], 'row', false)), 'up')
})

test('concurrent first-run initialization seeds once and keeps existing personal setup', async () => {
  await db.exercises.clear()
  await db.templates.clear()
  await db.profile.clear()
  await Promise.all([ensureSeed(), ensureSeed()])
  assert.equal(await db.exercises.count(), 41)
  assert.equal(await db.templates.count(), 5)
  assert.equal(await db.profile.count(), 1)
  await db.exercises.update('squat', { personalSetupNotes: 'Safety bars 8' })
  await ensureSeed()
  assert.equal((await db.exercises.get('squat'))?.personalSetupNotes, 'Safety bars 8')
})
