import { isTimedHold } from './holds'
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
  const target = opts?.targetReps ?? exercise.defaultReps
  const timed = isTimedHold(exercise)
  return {
    exerciseId: exercise.id,
    setupNotes: opts?.setupNotes ?? exercise.setupNotes,
    personalSetupNotes: exercise.personalSetupNotes ?? '',
    sessionNotes: emptyNotes(),
    restSec: opts?.restSec ?? exercise.defaultRestSec,
    sets: Array.from({ length: sets }, (_, index) => {
      const previousSet = previous?.sets[Math.min(index, previous.sets.length - 1)]
      return {
        reps: timed ? null : target,
        ...(timed ? { seconds: previousSet?.seconds ?? previousSet?.reps ?? target } : {}),
        weightKg: opts?.targetWeightKg !== undefined
          ? opts.targetWeightKg
          : previousSet?.weightKg ?? null,
        rir: null,
        done: false,
      }
    }),
  }
}
