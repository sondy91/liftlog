import { isTimedHold, setEffort } from './holds'
import type { Exercise, SessionSet, Units } from './types'

export type ProgressionSuggestion = {
  kind: 'increase' | 'hold' | 'reduce'
  weightKg: number | null
  reps: number | null
  seconds: number | null
  reason: string
}

export function suggestProgression(input: {
  sets: SessionSet[]
  exercise: Pick<Exercise, 'logMode' | 'suggestedRepsMin' | 'suggestedRepsMax' | 'defaultReps'>
  units: Units
  targetRepsMin?: number
  targetRepsMax?: number
}): ProgressionSuggestion | null {
  const timed = isTimedHold(input.exercise)
  const done = input.sets.filter((set) => set.done)
  if (!done.length) return null
  const min = input.targetRepsMin ?? input.exercise.suggestedRepsMin ?? input.exercise.defaultReps
  const max = input.targetRepsMax ?? input.exercise.suggestedRepsMax ?? input.exercise.defaultReps
  const efforts = done.map((set) => setEffort(set, timed))
  if (efforts.some((value) => value == null || value <= 0)) return null
  const rirs = done.map((set) => set.rir).filter((value): value is number => value != null)
  const lastWeight = [...done].reverse().find((set) => set.weightKg != null)?.weightKg ?? null
  const hitTop = efforts.every((value) => value! >= max)
  const missedBottom = efforts.some((value) => value! < min)
  const easy = rirs.length === done.length && rirs.every((value) => value >= 2)
  const hard = rirs.some((value) => value <= 0)

  if (missedBottom || hard) {
    if (lastWeight != null && lastWeight > 0) {
      const drop = input.units === 'lb' ? 2.5 / 2.2046226218 : 1.25
      return {
        kind: 'reduce',
        weightKg: Math.max(0, lastWeight - drop),
        reps: timed ? null : min,
        seconds: timed ? min : null,
        reason: 'Last time the sets were short or very hard. A small drop keeps the next session honest.',
      }
    }
    return {
      kind: 'hold',
      weightKg: lastWeight,
      reps: timed ? null : min,
      seconds: timed ? min : null,
      reason: 'Stay at this target until the sets feel more controlled.',
    }
  }

  if (hitTop && easy) {
    if (lastWeight != null && lastWeight > 0) {
      const bump = input.units === 'lb' ? 2.5 / 2.2046226218 : 1.25
      return {
        kind: 'increase',
        weightKg: lastWeight + bump,
        reps: timed ? null : min,
        seconds: timed ? min : null,
        reason: 'Every set reached the top of the range with reps left. A small increase is optional.',
      }
    }
    return {
      kind: 'increase',
      weightKg: lastWeight,
      reps: timed ? null : Math.min(max + 1, max + 2),
      seconds: timed ? max + 5 : null,
      reason: timed
        ? 'Every hold reached the top of the range with effort left. Adding a few seconds is optional.'
        : 'Every set reached the top of the range with reps left. Adding a rep is optional.',
    }
  }

  return {
    kind: 'hold',
    weightKg: lastWeight,
    reps: timed ? null : min,
    seconds: timed ? min : null,
    reason: 'Keep the same load until more sets reach the top of the range.',
  }
}
