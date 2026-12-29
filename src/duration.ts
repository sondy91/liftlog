import { isTimedHold, setEffort } from './holds'
import type { Exercise, Session, SessionItem, Template, TemplateItem } from './types'

export function workSec(reps: number, override: number | null | undefined): number {
  if (override != null && override > 0) return override
  return Math.max(15, reps * 3)
}

function itemWorkRest(
  item: { sets: { reps: number | null; seconds?: number | null; done?: boolean }[]; restSec: number; skipped?: boolean },
  exercise: Exercise | undefined,
  onlyRemaining: boolean,
): number {
  if (item.skipped) return 0
  let total = 0
  for (const set of item.sets) {
    if (onlyRemaining && set.done) continue
    const timed = isTimedHold(exercise)
    const effort = setEffort({ reps: set.reps, seconds: set.seconds, weightKg: null, done: Boolean(set.done) }, timed)
    const work = timed
      ? (effort && effort > 0 ? effort : 30)
      : workSec(effort && effort > 0 ? effort : 8, exercise?.secPerSetEstimate)
    total += work + item.restSec
  }
  return total
}

export function templateDurationSec(
  template: Template,
  exercises: Map<string, Exercise>,
): number {
  return template.items.reduce((sum, item: TemplateItem) => {
    const exercise = exercises.get(item.exerciseId)
    const fake: SessionItem = {
      exerciseId: item.exerciseId,
      setupNotes: '',
      sessionNotes: { pain: '', well: '', poorly: '' },
      restSec: item.restSec,
      sets: Array.from({ length: item.sets }, () => ({
        reps: item.targetReps,
        weightKg: null,
        done: false,
      })),
    }
    return sum + itemWorkRest(fake, exercise, false)
  }, 0)
}

export function sessionDurationSec(
  session: Session,
  exercises: Map<string, Exercise>,
  remainingOnly: boolean,
): number {
  return session.items.reduce(
    (sum, item) => sum + itemWorkRest(item, exercises.get(item.exerciseId), remainingOnly),
    0,
  )
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0 && r > 0) return `${m}m ${r}s`
  if (m > 0) return `${m} min`
  return `${r}s`
}

export function sessionProgress(session: Session): {
  setsDone: number
  setsTotal: number
  movesDone: number
  movesTotal: number
} {
  const active = session.items.filter((i) => !i.skipped)
  const setsTotal = active.reduce((n, i) => n + i.sets.length, 0)
  const setsDone = active.reduce((n, i) => n + i.sets.filter((s) => s.done).length, 0)
  const movesTotal = active.length
  const movesDone = active.filter((i) => i.sets.length > 0 && i.sets.every((s) => s.done)).length
  return { setsDone, setsTotal, movesDone, movesTotal }
}
