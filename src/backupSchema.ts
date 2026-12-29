import { upgradeExercise, upgradeSession } from './dataMigration'
import type { BackupFile } from './types'

type Row = Record<string, unknown>
const row = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown): value is string => typeof value === 'string'
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const nonnegative = (value: unknown) => number(value) && value >= 0
const integer = (value: unknown) => nonnegative(value) && Number.isInteger(value)
const nullable = (value: unknown) => value === null || nonnegative(value)
const optionalText = (value: unknown) => value === undefined || text(value)
const date = (value: unknown) => text(value) && /^\d{4}-\d{2}-\d{2}$/.test(value)
const strings = (value: unknown) => Array.isArray(value) && value.every(text)
const rir = (value: unknown) => value === undefined || value === null || (integer(value) && Number(value) <= 5)
const restPhase = (value: unknown) =>
  value === 'running' || value === 'paused' || value === 'stopped' || value === 'ready' || value === 'finished'
const restTimer = (value: unknown) => value === undefined || (row(value) && restPhase(value.phase) &&
  nonnegative(value.durationMs) && nonnegative(value.remainingMs) &&
  (value.deadline === null || number(value.deadline)) && typeof value.visible === 'boolean')

function sessionItem(value: unknown): boolean {
  if (!row(value) || !row(value.sessionNotes)) return false
  return text(value.exerciseId) && text(value.setupNotes) && optionalText(value.personalSetupNotes) &&
    text(value.sessionNotes.pain) && text(value.sessionNotes.well) && text(value.sessionNotes.poorly) &&
    nonnegative(value.restSec) && (value.skipped === undefined || typeof value.skipped === 'boolean') &&
    Array.isArray(value.sets) && value.sets.every((set) => row(set) &&
      (set.reps === null || integer(set.reps)) && nullable(set.weightKg) &&
      (set.seconds === undefined || set.seconds === null || integer(set.seconds)) &&
      typeof set.done === 'boolean' && rir(set.rir) &&
      optionalText(set.notes) && optionalText(set.pain))
}

function validTable(value: unknown, valid: (record: Row) => boolean): boolean {
  if (!Array.isArray(value)) return false
  const ids = new Set<string>()
  return value.every((record) => {
    if (!row(record) || !text(record.id) || !record.id || ids.has(record.id) || !valid(record)) return false
    ids.add(record.id)
    return true
  })
}

// Validate the whole portable record before any replace transaction can clear data.
// Unknown fields survive so additive extensions do not get stripped on restore.
export function readBackup(value: unknown): BackupFile {
  if (!row(value) || (value.version !== 1 && value.version !== 2)) {
    throw new Error('Not a supported Liftlog backup (expected version 1 or 2).')
  }
  const profile = value.profile
  const experience = (value: unknown) => value === undefined || value === null ||
    value === 'beginner' || value === 'returning' || value === 'intermediate' || value === 'advanced'
  const goal = (value: unknown) => value === undefined || value === null ||
    value === 'strength' || value === 'muscle' || value === 'general' || value === 'fat_loss'
  const measurements = (value: unknown) => value === undefined || (row(value) &&
    ['waistCm', 'chestCm', 'hipsCm', 'armCm', 'thighCm'].every((key) =>
      value[key] === undefined || nullable(value[key])))
  const validProfile = profile === null || (row(profile) && profile.id === 'solo' &&
    (profile.units === 'lb' || profile.units === 'kg') && nullable(profile.heightCm) &&
    nullable(profile.weightKg) && text(profile.notes) && number(profile.updatedAt) &&
    experience(profile.experience) && goal(profile.goal) &&
    (profile.equipment === undefined || strings(profile.equipment)) &&
    measurements(profile.measurements) &&
    (profile.lastExportedAt === undefined || profile.lastExportedAt === null || number(profile.lastExportedAt)) &&
    (profile.storagePersisted === undefined || typeof profile.storagePersisted === 'boolean') &&
    (profile.paceFactor === undefined || profile.paceFactor === null || (number(profile.paceFactor) && Number(profile.paceFactor) > 0)))
  const valid = number(value.exportedAt) && validProfile &&
    validTable(value.weighIns, (w) => date(w.date) && nonnegative(w.weightKg)) &&
    validTable(value.exercises, (e) => text(e.name) && strings(e.muscles) && text(e.equipment) &&
      text(e.setupNotes) && optionalText(e.personalSetupNotes) && text(e.visual) &&
      (e.mediaKind === 'builtin' || e.mediaKind === 'blob') && optionalText(e.mediaId) &&
      integer(e.defaultSets) && Number(e.defaultSets) > 0 && integer(e.defaultReps) &&
      nonnegative(e.defaultRestSec) && nullable(e.secPerSetEstimate) && number(e.updatedAt) &&
      (e.userCreated === undefined || typeof e.userCreated === 'boolean') &&
      (e.logMode === undefined || e.logMode === 'reps' || e.logMode === 'time') &&
      optionalText(e.movementPattern) &&
      (e.primaryMuscles === undefined || strings(e.primaryMuscles)) &&
      (e.secondaryMuscles === undefined || strings(e.secondaryMuscles)) &&
      (e.formCues === undefined || strings(e.formCues)) &&
      (e.suggestedRepsMin === undefined || integer(e.suggestedRepsMin)) &&
      (e.suggestedRepsMax === undefined || integer(e.suggestedRepsMax))) &&
    validTable(value.templates, (t) => text(t.name) && number(t.updatedAt) &&
      Array.isArray(t.items) && t.items.every((item) => row(item) && text(item.exerciseId) &&
        integer(item.sets) && Number(item.sets) > 0 && integer(item.targetReps) &&
        (item.targetRepsMin === undefined || integer(item.targetRepsMin)) &&
        (item.targetRepsMax === undefined || integer(item.targetRepsMax)) &&
        (item.targetWeightKg === undefined || nullable(item.targetWeightKg)) &&
        nonnegative(item.restSec) && optionalText(item.setupNotes))) &&
    validTable(value.sessions, (s) => date(s.date) && optionalText(s.templateId) &&
      (s.kind === 'planned' || s.kind === 'ad_hoc') &&
      (s.status === 'in_progress' || s.status === 'done') && number(s.updatedAt) &&
      (s.startedAt === undefined || number(s.startedAt)) &&
      (s.completedAt === undefined || number(s.completedAt)) &&
      (s.activeItemIndex === undefined || integer(s.activeItemIndex)) &&
      restTimer(s.restTimer) &&
      Array.isArray(s.items) && s.items.every(sessionItem)) &&
    validTable(value.media, (m) => text(m.mime) && text(m.base64) &&
      /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(m.base64))
  if (!valid) throw new Error('The backup contains missing or invalid data. Nothing was imported.')
  const backup = value as unknown as BackupFile
  return {
    ...backup,
    version: 2,
    exercises: backup.exercises.map(upgradeExercise),
    sessions: backup.sessions.map(upgradeSession),
  }
}
