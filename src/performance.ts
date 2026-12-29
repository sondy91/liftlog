import type { Session, SessionSet } from './types'

export type PreviousPerformance = {
  sessionId: string
  date: string
  sets: SessionSet[]
}

export function sessionTime(session: Session): number {
  return session.startedAt ?? session.completedAt ?? session.updatedAt
}

export function compareSessionsNewestFirst(a: Session, b: Session): number {
  return b.date.localeCompare(a.date) || sessionTime(b) - sessionTime(a)
}

export function previousPerformance(
  sessions: Session[],
  exerciseId: string,
  before: Session,
): PreviousPerformance | null {
  const candidates = sessions.filter((session) =>
    session.status === 'done' && session.id !== before.id &&
    (session.date < before.date ||
      (session.date === before.date && sessionTime(session) < sessionTime(before))),
  ).sort((a, b) => b.date.localeCompare(a.date) || sessionTime(b) - sessionTime(a))

  for (const session of candidates) {
    const sets = session.items
      .filter((item) => item.exerciseId === exerciseId && !item.skipped)
      .flatMap((item) => item.sets)
      .filter((set) => set.done && Number.isInteger(set.reps) && set.reps! > 0 &&
        (set.weightKg == null || (Number.isFinite(set.weightKg) && set.weightKg >= 0)))
    if (sets.length) return { sessionId: session.id, date: session.date, sets }
  }
  return null
}
