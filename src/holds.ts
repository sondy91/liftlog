import type { Exercise, SessionSet } from './types'

export function isTimedHold(exercise?: Pick<Exercise, 'logMode'> | null): boolean {
  return exercise?.logMode === 'time'
}

export function setEffort(set: SessionSet, timed: boolean): number | null {
  if (!timed) return set.reps
  if (set.seconds != null) return set.seconds
  return set.reps
}

export function completedEffort(set: SessionSet, timed: boolean): boolean {
  const value = setEffort(set, timed)
  return Number.isInteger(value) && value! > 0
}

export function formatEffort(set: SessionSet, timed: boolean): string {
  const value = setEffort(set, timed)
  if (value == null) return '—'
  return timed ? `${value}s` : String(value)
}
