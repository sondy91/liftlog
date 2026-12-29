import type { Exercise, SessionItem } from './types'
import type { PreviousPerformance } from './performance'

export function emptyNotes() {
  return { pain: '', well: '', poorly: '' }
}

export function itemFromExercise(
  exercise: Exercise,
  opts?: { sets?: number; targetReps?: number; targetWeightKg?: number | null; restSec?: number; setupNotes?: string },
  previous?: PreviousPerformance | null,
): SessionItem {
  const sets = opts?.sets ?? exercise.defaultSets
  const reps = opts?.targetReps ?? exercise.defaultReps
  return {
    exerciseId: exercise.id,
    setupNotes: opts?.setupNotes ?? exercise.setupNotes,
    personalSetupNotes: exercise.personalSetupNotes ?? '',
    sessionNotes: emptyNotes(),
    restSec: opts?.restSec ?? exercise.defaultRestSec,
    sets: Array.from({ length: sets }, (_, index) => ({
      reps,
      weightKg: opts?.targetWeightKg !== undefined
        ? opts.targetWeightKg
        : previous?.sets[Math.min(index, previous.sets.length - 1)]?.weightKg ?? null,
      rir: null,
      done: false,
    })),
  }
}
