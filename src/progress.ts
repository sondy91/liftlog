import { isTimedHold, setEffort } from './holds'
import { compareSessionsNewestFirst } from './performance'
import type { Exercise, Session, SessionSet } from './types'

export function sessionDurationMs(session: Session): number | null {
  if (session.startedAt == null || session.completedAt == null) return null
  return Math.max(0, session.completedAt - session.startedAt)
}

export function setVolume(set: SessionSet, timed: boolean): number {
  if (!set.done) return 0
  const effort = setEffort(set, timed)
  if (effort == null || effort <= 0) return 0
  const load = set.weightKg != null && set.weightKg > 0 ? set.weightKg : 1
  return load * effort
}

export function sessionVolume(session: Session, exercises: Map<string, Exercise>): number {
  return session.items.reduce((sum, item) => {
    if (item.skipped) return sum
    const timed = isTimedHold(exercises.get(item.exerciseId))
    return sum + item.sets.reduce((inner, set) => inner + setVolume(set, timed), 0)
  }, 0)
}

export type ExerciseRecords = {
  bestWeightKg: number | null
  bestEffort: number | null
  bestVolume: number | null
}

export function exerciseRecords(
  sessions: Session[],
  exerciseId: string,
  timed: boolean,
): ExerciseRecords {
  let bestWeightKg: number | null = null
  let bestEffort: number | null = null
  let bestVolume: number | null = null
  for (const session of sessions.filter((row) => row.status === 'done')) {
    for (const item of session.items.filter((row) => row.exerciseId === exerciseId && !row.skipped)) {
      for (const set of item.sets.filter((row) => row.done)) {
        const effort = setEffort(set, timed)
        const volume = setVolume(set, timed)
        if (set.weightKg != null && (bestWeightKg == null || set.weightKg > bestWeightKg)) bestWeightKg = set.weightKg
        if (effort != null && (bestEffort == null || effort > bestEffort)) bestEffort = effort
        if (volume > 0 && (bestVolume == null || volume > bestVolume)) bestVolume = volume
      }
    }
  }
  return { bestWeightKg, bestEffort, bestVolume }
}

export type TrendPoint = { date: string; bestWeightKg: number | null; bestEffort: number | null }

export function exerciseTrend(sessions: Session[], exerciseId: string, timed: boolean, limit = 6): TrendPoint[] {
  return sessions
    .filter((session) => session.status === 'done')
    .sort(compareSessionsNewestFirst)
    .flatMap((session) => {
      const sets = session.items
        .filter((item) => item.exerciseId === exerciseId && !item.skipped)
        .flatMap((item) => item.sets.filter((set) => set.done))
      if (!sets.length) return []
      const bestWeightKg = sets.reduce<number | null>((best, set) =>
        set.weightKg != null && (best == null || set.weightKg > best) ? set.weightKg : best, null)
      const bestEffort = sets.reduce<number | null>((best, set) => {
        const effort = setEffort(set, timed)
        return effort != null && (best == null || effort > best) ? effort : best
      }, null)
      return [{ date: session.date, bestWeightKg, bestEffort }]
    })
    .slice(0, limit)
}

export function trendDirection(points: TrendPoint[]): 'up' | 'down' | 'flat' | 'none' {
  if (points.length < 2) return 'none'
  const latest = points[0]
  const previous = points[1]
  const latestScore = (latest.bestWeightKg ?? 0) * 1000 + (latest.bestEffort ?? 0)
  const previousScore = (previous.bestWeightKg ?? 0) * 1000 + (previous.bestEffort ?? 0)
  if (latestScore > previousScore) return 'up'
  if (latestScore < previousScore) return 'down'
  return 'flat'
}
