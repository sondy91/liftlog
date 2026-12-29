import Dexie, { type EntityTable } from 'dexie'
import { missingSeedMeta, SEED_EXERCISE_META } from './exerciseMeta'
import { SEED_EXERCISES, SEED_TEMPLATE_ADDITIONS, SEED_TEMPLATES } from './seed'
import { upgradeExercise, upgradeSession } from './dataMigration'
import type { Exercise, MediaRow, Profile, Session, Template, WeighIn } from './types'

const defaultProfile = (): Profile => ({
  id: 'solo',
  units: 'lb',
  heightCm: null,
  weightKg: null,
  notes: '',
  updatedAt: Date.now(),
})

class LiftDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  weighIns!: EntityTable<WeighIn, 'id'>
  exercises!: EntityTable<Exercise, 'id'>
  templates!: EntityTable<Template, 'id'>
  sessions!: EntityTable<Session, 'id'>
  media!: EntityTable<MediaRow, 'id'>

  constructor() {
    super('liftlog')
    this.version(1).stores({
      profile: 'id',
      weighIns: 'id, date',
      exercises: 'id, name',
      templates: 'id, name',
      sessions: 'id, date, status',
      media: 'id',
    })
    this.version(2).stores({}).upgrade(async (tx) => {
      await tx.table<Exercise>('exercises').toCollection().modify((exercise) => {
        Object.assign(exercise, upgradeExercise(exercise))
      })
      await tx.table<Session>('sessions').toCollection().modify((session) => {
        Object.assign(session, upgradeSession(session))
      })
    })
  }
}

export const db = new LiftDB()

export async function ensureSeed(): Promise<void> {
  await db.transaction('rw', [db.exercises, db.templates, db.profile], async () => {
    const count = await db.exercises.count()
    if (count === 0) {
      await db.exercises.bulkAdd(SEED_EXERCISES)
    } else {
      for (const exercise of await db.exercises.toArray()) {
        const patch = missingSeedMeta(exercise, SEED_EXERCISE_META[exercise.id])
        if (Object.keys(patch).length) await db.exercises.update(exercise.id, { ...patch, updatedAt: Date.now() })
      }
      const plank = await db.exercises.get('plank')
      if (plank && (plank.logMode == null || (plank.logMode === 'time' && plank.defaultReps === 8))) {
        await db.exercises.update('plank', {
          logMode: 'time',
          defaultReps: plank.defaultReps === 8 ? 30 : plank.defaultReps,
          updatedAt: Date.now(),
        })
      }
    }
    const tcount = await db.templates.count()
    if (tcount === 0) {
      await db.templates.bulkAdd(SEED_TEMPLATES)
    } else {
      for (const template of SEED_TEMPLATE_ADDITIONS) {
        const existing = await db.templates.get(template.id)
        if (!existing) await db.templates.add(template)
      }
    }
    const profile = await db.profile.get('solo')
    if (!profile) {
      await db.profile.put(defaultProfile())
    }
  })
}

export async function getExerciseMap(): Promise<Map<string, Exercise>> {
  const all = await db.exercises.toArray()
  return new Map(all.map((e) => [e.id, e]))
}
