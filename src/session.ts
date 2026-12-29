import { createCountdown } from './countdown'
import { db } from './db'
import { nid } from './id'
import { previousPerformance } from './performance'
import type { Session, SessionItem, SessionRestTimer, Template } from './types'
import { todayISO } from './units'
import { itemFromExercise } from './workout'

export async function inProgressSession(): Promise<Session | undefined> {
  return db.sessions.where('status').equals('in_progress').first()
}

async function assertNoInProgress(): Promise<void> {
  const live = await inProgressSession()
  if (live) throw new Error('A workout is already in progress.')
}

export async function startFromTemplate(template: Template): Promise<string> {
  return db.transaction('rw', [db.exercises, db.sessions], async () => {
    await assertNoInProgress()
    const exercises = await db.exercises.toArray()
    const history = await db.sessions.where('status').equals('done').toArray()
    const map = new Map(exercises.map((exercise) => [exercise.id, exercise]))
    const session: Session = {
      id: nid(),
      date: todayISO(),
      templateId: template.id,
      kind: 'planned',
      status: 'in_progress',
      startedAt: Date.now(),
      items: [],
      activeItemIndex: 0,
      updatedAt: Date.now(),
    }
    for (const row of template.items) {
      const exercise = map.get(row.exerciseId)
      if (!exercise) continue
      session.items.push(itemFromExercise(exercise, {
        ...row,
        targetReps: row.targetRepsMax ?? row.targetReps,
      }, previousPerformance(history, exercise.id, session)))
    }
    await db.sessions.put(session)
    return session.id
  })
}

export async function startEmpty(date = todayISO(), live = true): Promise<string> {
  return db.transaction('rw', db.sessions, async () => {
    if (live) await assertNoInProgress()
    const session: Session = {
      id: nid(),
      date,
      kind: 'ad_hoc',
      status: live ? 'in_progress' : 'done',
      startedAt: live ? Date.now() : undefined,
      completedAt: live ? undefined : Date.now(),
      items: [],
      activeItemIndex: live ? 0 : undefined,
      updatedAt: Date.now(),
    }
    await db.sessions.put(session)
    return session.id
  })
}

export async function deleteSession(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(id)
    if (!session) throw new Error('This workout no longer exists.')
    await db.sessions.delete(id)
  })
}

export async function removeSessionItem(id: string, index: number): Promise<number> {
  let nextIndex = 0
  await updateSession(id, (session) => {
    if (!session.items[index]) throw new Error('This exercise no longer exists in the workout.')
    const items = session.items.filter((_, i) => i !== index)
    nextIndex = items.length ? Math.min(index, items.length - 1) : 0
    return { ...session, items, activeItemIndex: nextIndex }
  })
  return nextIndex
}

export async function moveSessionItem(id: string, index: number, direction: -1 | 1): Promise<number> {
  let nextIndex = index
  await updateSession(id, (session) => {
    const target = index + direction
    if (!session.items[index] || target < 0 || target >= session.items.length) return session
    const items = session.items.slice()
    const [row] = items.splice(index, 1)
    items.splice(target, 0, row)
    nextIndex = target
    return { ...session, items, activeItemIndex: nextIndex }
  })
  return nextIndex
}

export async function discardBlankLog(id: string): Promise<boolean> {
  return db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(id)
    if (!session || session.status !== 'done' || session.items.length > 0) return false
    await db.sessions.delete(id)
    return true
  })
}

export async function discardInProgress(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(id)
    if (!session) throw new Error('This workout no longer exists.')
    if (session.status !== 'in_progress') throw new Error('Only an in-progress workout can be discarded.')
    await db.sessions.delete(id)
  })
}

export function clampItemIndex(session: Session, index: number | undefined): number {
  if (!session.items.length) return 0
  const next = Number.isInteger(index) ? index! : 0
  return Math.min(Math.max(0, next), session.items.length - 1)
}

export function nextIndexAfterSkip(items: SessionItem[], skippedIndex: number): number | 'finish' {
  const unfinished = (item: SessionItem) => !item.skipped && item.sets.some((set) => !set.done)
  if (skippedIndex < items.length - 1) return skippedIndex + 1
  const earlier = items.findIndex((item, index) => index !== skippedIndex && unfinished(item))
  return earlier === -1 ? 'finish' : earlier
}

export function startRestTimer(seconds: number): SessionRestTimer {
  return { ...createCountdown(seconds, Date.now()), visible: true }
}

export async function saveSessionContinuity(
  id: string,
  patch: { activeItemIndex?: number; restTimer?: SessionRestTimer | null },
): Promise<void> {
  await updateSession(id, (session) => {
    const next = { ...session }
    if (patch.activeItemIndex !== undefined) next.activeItemIndex = clampItemIndex(session, patch.activeItemIndex)
    if (patch.restTimer === null) delete next.restTimer
    else if (patch.restTimer) next.restTimer = patch.restTimer
    return next
  })
}

// Read and change the latest record in one transaction. A render's snapshot may
// already be stale when the next keystroke or Done action arrives.
export async function updateSession(
  id: string,
  change: (session: Session) => Session,
): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(id)
    if (!session) throw new Error('This workout no longer exists.')
    await db.sessions.put({ ...change(session), id, updatedAt: Date.now() })
  })
}

export async function updateSessionItem(
  id: string,
  index: number,
  change: (item: SessionItem) => SessionItem,
): Promise<void> {
  await updateSession(id, (session) => {
    if (!session.items[index]) throw new Error('This exercise no longer exists in the workout.')
    return {
      ...session,
      items: session.items.map((item, i) => i === index ? change(item) : item),
    }
  })
}

export async function updatePersonalSetup(id: string, index: number, notes: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.exercises], async () => {
    const session = await db.sessions.get(id)
    const item = session?.items[index]
    if (!session || !item) throw new Error('This exercise no longer exists in the workout.')
    await updateSessionItem(id, index, (current) => ({ ...current, personalSetupNotes: notes }))
    if (session.status === 'in_progress') {
      await db.exercises.update(item.exerciseId, { personalSetupNotes: notes, updatedAt: Date.now() })
    }
  })
}

export async function addSessionExercise(id: string, exerciseId: string): Promise<number> {
  return db.transaction('rw', [db.sessions, db.exercises], async () => {
    const session = await db.sessions.get(id)
    const exercise = await db.exercises.get(exerciseId)
    if (!session || !exercise) throw new Error('The workout or exercise no longer exists.')
    const history = await db.sessions.where('status').equals('done').toArray()
    const item = itemFromExercise(exercise, undefined,
      previousPerformance(history, exerciseId, session))
    const index = session.items.length
    await updateSession(id, (current) => ({ ...current, items: [...current.items, item] }))
    return index
  })
}
