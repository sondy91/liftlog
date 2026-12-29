import { completedEffort } from './holds'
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

export type ExerciseHistoryEntry = {
  sessionId: string
  date: string
  sets: SessionSet[]
  pain: string
}

export type PainNote = {
  sessionId: string
  date: string
  exerciseId: string
  pain: string
}

export function exerciseHistory(sessions: Session[], exerciseId: string): ExerciseHistoryEntry[] {
  return sessions
    .filter((session) => session.status === 'done')
    .sort(compareSessionsNewestFirst)
    .flatMap((session) => session.items
      .filter((item) => item.exerciseId === exerciseId && !item.skipped)
      .map((item) => ({
        sessionId: session.id,
        date: session.date,
        sets: item.sets.filter((set) => set.done),
        pain: item.sessionNotes.pain,
      }))
      .filter((entry) => entry.sets.length > 0 || entry.pain.trim()))
}

export function painNotes(sessions: Session[]): PainNote[] {
  return sessions
    .filter((session) => session.status === 'done')
    .sort(compareSessionsNewestFirst)
    .flatMap((session) => session.items
      .flatMap((item) => {
        const notes = [
          item.sessionNotes.pain.trim(),
          ...item.sets.map((set) => set.pain?.trim() ?? ''),
        ].filter(Boolean)
        return notes.map((pain) => ({
          sessionId: session.id,
          date: session.date,
          exerciseId: item.exerciseId,
          pain,
        }))
      }))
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
      .filter((set) => set.done && (completedEffort(set, false) || completedEffort(set, true)) &&
        (set.weightKg == null || (Number.isFinite(set.weightKg) && set.weightKg >= 0)))
    if (sets.length) return { sessionId: session.id, date: session.date, sets }
  }
  return null
}
