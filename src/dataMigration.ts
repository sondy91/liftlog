import type { Exercise, Session } from './types'

// Additive defaults preserve all existing instructions, notes, media, and results.
// Shared by the IndexedDB upgrade and the version 1 backup reader.
export function upgradeExercise(exercise: Exercise): Exercise {
  return { ...exercise, personalSetupNotes: exercise.personalSetupNotes ?? '' }
}

export function upgradeSession(session: Session): Session {
  return {
    ...session,
    items: session.items.map((item) => ({
      ...item,
      personalSetupNotes: item.personalSetupNotes ?? '',
      sets: item.sets.map((set) => ({ ...set, rir: set.rir ?? null })),
    })),
  }
}
