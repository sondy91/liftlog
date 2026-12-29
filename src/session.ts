import { db } from './db'
import { nid } from './id'
import { previousPerformance } from './performance'
import type { Session, SessionItem, Template } from './types'
import { todayISO } from './units'
import { itemFromExercise } from './workout'

export async function startFromTemplate(template: Template): Promise<string> {
  return db.transaction('rw', [db.exercises, db.sessions], async () => {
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
      updatedAt: Date.now(),
    }
    for (const row of template.items) {
      const exercise = map.get(row.exerciseId)
      if (!exercise) continue
      session.items.push(itemFromExercise(exercise, row,
        previousPerformance(history, exercise.id, session)))
    }
    await db.sessions.put(session)
    return session.id
  })
}

export async function startEmpty(date = todayISO(), live = true): Promise<string> {
  const session: Session = {
    id: nid(),
    date,
    kind: 'ad_hoc',
    status: live ? 'in_progress' : 'done',
    startedAt: live ? Date.now() : undefined,
    completedAt: live ? undefined : Date.now(),
    items: [],
    updatedAt: Date.now(),
  }
  await db.sessions.put(session)
  return session.id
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
