import { db } from './db'
import { nid } from './id'
import type { Exercise, LogMode, VisualKind } from './types'

const visualFor: Record<string, VisualKind> = {
  barbell: 'squat', dumbbell: 'press', machine: 'machine', cable: 'cable',
  bodyweight: 'pushup', kettlebell: 'hinge',
}

export async function createCustomExercise(input: {
  name: string
  muscles: string
  equipment: string
  setupNotes: string
  defaultSets: number
  defaultReps: number
  defaultRestSec: number
  logMode?: LogMode
}): Promise<string> {
  const name = input.name.trim()
  const equipment = input.equipment.trim().toLowerCase()
  const muscles = input.muscles.split(',').map((muscle) => muscle.trim()).filter(Boolean)
  if (!name) throw new Error('Give this exercise a name.')
  if (!equipment) throw new Error('Add the equipment you use.')
  if (!muscles.length) throw new Error('Add at least one muscle.')
  if (!Number.isInteger(input.defaultSets) || input.defaultSets <= 0) throw new Error('Default sets must be a whole number greater than zero.')
  if (!Number.isInteger(input.defaultReps) || input.defaultReps <= 0) {
    throw new Error(input.logMode === 'time'
      ? 'Default seconds must be a whole number greater than zero.'
      : 'Default reps must be a whole number greater than zero.')
  }
  if (!Number.isFinite(input.defaultRestSec) || input.defaultRestSec < 0) throw new Error('Rest must be zero or more seconds.')
  const exercise: Exercise = {
    id: nid(),
    name,
    muscles,
    equipment,
    setupNotes: input.setupNotes.trim(),
    personalSetupNotes: '',
    visual: visualFor[equipment] ?? 'machine',
    mediaKind: 'builtin',
    defaultSets: input.defaultSets,
    defaultReps: input.defaultReps,
    defaultRestSec: input.defaultRestSec,
    secPerSetEstimate: null,
    logMode: input.logMode === 'time' ? 'time' : 'reps',
    userCreated: true,
    updatedAt: Date.now(),
  }
  await db.exercises.put(exercise)
  return exercise.id
}
