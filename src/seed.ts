import { SEED_EXERCISE_META } from './exerciseMeta'
import type { Exercise, Template, VisualKind } from './types'

const now = 1

function ex(
  id: string,
  name: string,
  muscles: string[],
  equipment: string,
  setupNotes: string,
  visual: VisualKind,
  rest = 90,
  extra: Partial<Exercise> = {},
): Exercise {
  return {
    id,
    name,
    muscles,
    equipment,
    setupNotes,
    personalSetupNotes: '',
    visual,
    mediaKind: 'builtin',
    defaultSets: 3,
    defaultReps: 8,
    defaultRestSec: rest,
    secPerSetEstimate: null,
    updatedAt: now,
    ...SEED_EXERCISE_META[id],
    ...extra,
  }
}

export const SEED_EXERCISES: Exercise[] = [
  ex('squat', 'Back squat', ['quads', 'glutes'], 'barbell', 'Safety arms just below squat depth. Belt if you use one. Walk out, brace, sit between the hips.', 'squat', 150),
  ex('front-squat', 'Front squat', ['quads', 'core'], 'barbell', 'Rack height at mid-chest. Elbows high. Clean grip or straps.', 'squat', 150),
  ex('goblet-squat', 'Goblet squat', ['quads', 'glutes'], 'dumbbell', 'Hold the bell against the sternum. Heels down. Knees track toes.', 'squat', 75),
  ex('hack-squat', 'Hack squat', ['quads'], 'machine', 'Shoulder pads snug. Feet mid-platform. Safety catch on. Don’t lock out angry.', 'machine', 120),
  ex('leg-press', 'Leg press', ['quads', 'glutes'], 'machine', 'Seat so knees stack over toes at the bottom. Safety pins set. Don’t let the sled bounce.', 'machine', 120),
  ex('lunge', 'Walking lunge', ['quads', 'glutes'], 'dumbbell', 'Step long enough that the back knee drops under the hip. Torso tall.', 'lunge', 75),
  ex('split-squat', 'Bulgarian split squat', ['quads', 'glutes'], 'dumbbell', 'Rear foot on a bench. Front shin near vertical at the bottom.', 'lunge', 90),
  ex('leg-ext', 'Leg extension', ['quads'], 'machine', 'Pad on the shin, not the ankle bone. Seat so knees line up with the cam.', 'machine', 60),
  ex('leg-curl', 'Lying leg curl', ['hamstrings'], 'machine', 'Pad just above the heels. Hips glued to the pad. No yanking.', 'machine', 60),
  ex('rdl', 'Romanian deadlift', ['hamstrings', 'glutes'], 'barbell', 'Soft knees. Bar stays on the legs. Stop when the hamstrings say so, not the floor.', 'hinge', 120),
  ex('deadlift', 'Conventional deadlift', ['back', 'glutes', 'hamstrings'], 'barbell', 'Bar over mid-foot. Shins close. Brace before you pull. Don’t bounce plates.', 'hinge', 180),
  ex('sumo-dl', 'Sumo deadlift', ['glutes', 'hamstrings', 'back'], 'barbell', 'Toes out. Arms inside knees. Get hips down, then push the floor.', 'hinge', 180),
  ex('db-rdl', 'Dumbbell RDL', ['hamstrings', 'glutes'], 'dumbbell', 'Bells slide along the thighs. Neutral spine. Same depth each rep.', 'hinge', 75),
  ex('good-morning', 'Good morning', ['hamstrings', 'back'], 'barbell', 'Bar on the back, not the neck. Soft knees. Hinge, don’t squat.', 'hinge', 90),
  ex('hip-thrust', 'Hip thrust', ['glutes'], 'barbell', 'Bench under the shoulder blades. Pad the bar. Chin tucked. Squeeze at the top, don’t overarch.', 'hinge', 90),
  ex('calf-stand', 'Standing calf raise', ['calves'], 'machine', 'Shoulder pads set. Ball of foot on the step. Pause stretched and squeezed.', 'calf', 45),
  ex('calf-seat', 'Seated calf raise', ['calves'], 'machine', 'Knee pad on the lower quads. Full stretch at the bottom.', 'calf', 45),
  ex('bench', 'Barbell bench press', ['chest', 'triceps'], 'barbell', 'Eyes under the bar. Shoulder blades pinched. Feet planted. Spotter or safeties in.', 'bench', 150),
  ex('incline-bench', 'Incline bench press', ['chest', 'shoulders'], 'barbell', 'Bench 15–30°. Same scapular set as flat. Don’t flare elbows to 90°.', 'bench', 120),
  ex('db-press', 'Dumbbell bench press', ['chest', 'triceps'], 'dumbbell', 'Bench flat. Palms slightly in. Lower to the sides of the chest, not the shoulders.', 'bench', 90),
  ex('chest-press', 'Machine chest press', ['chest', 'triceps'], 'machine', 'Seat so handles meet mid-chest. Keep ribs down. Don’t crash the stack.', 'machine', 75),
  ex('pec-fly', 'Pec deck fly', ['chest'], 'machine', 'Seat so elbows are slightly below shoulders. Soft elbows. Squeeze, don’t slap the pads.', 'fly', 60),
  ex('db-fly', 'Dumbbell fly', ['chest'], 'dumbbell', 'Slight elbow bend. Stop when the pecs stretch, not when the bells hit the floor.', 'fly', 60),
  ex('pushup', 'Push-up', ['chest', 'triceps'], 'bodyweight', 'Hands under shoulders. Body one line. Chest to a plate or the floor.', 'pushup', 45),
  ex('dip', 'Dip', ['chest', 'triceps'], 'bodyweight', 'Bars at a width you can lock out. Lean a bit for chest, upright for triceps. Don’t bounce the shoulders.', 'dip', 75),
  ex('ohp', 'Overhead press', ['shoulders', 'triceps'], 'barbell', 'Rack at upper chest. Glutes tight. Head through at the top. No excessive layback.', 'press', 120),
  ex('db-ohp', 'Dumbbell shoulder press', ['shoulders', 'triceps'], 'dumbbell', 'Seat with back support if you want. Wrists stacked. Don’t shrug into the ears.', 'press', 75),
  ex('lateral', 'Lateral raise', ['shoulders'], 'dumbbell', 'Soft elbows. Lead with the elbows. Stop at shoulder height. No swinging.', 'raise', 45),
  ex('face-pull', 'Face pull', ['rear delts', 'upper back'], 'cable', 'Rope at face height. Pull to the nose, elbows high. External rotate at the end.', 'cable', 45),
  ex('bb-row', 'Barbell row', ['back', 'biceps'], 'barbell', 'Hinge to a flat back. Pull to the lower ribs. Don’t yank with the lumbar.', 'row', 90),
  ex('db-row', 'One-arm dumbbell row', ['back', 'biceps'], 'dumbbell', 'Other knee and hand on a bench. Pull the elbow to the hip. Don’t twist the torso for extra range.', 'row', 60),
  ex('cable-row', 'Seated cable row', ['back'], 'cable', 'Chest up. Pull to the belly. Don’t rock. Let the scapula travel.', 'cable', 75),
  ex('lat-pulldown', 'Lat pulldown', ['lats'], 'machine', 'Thigh pads snug. Pull to the upper chest. Elbows toward pockets. No behind-the-neck.', 'machine', 75),
  ex('pullup', 'Pull-up', ['lats', 'biceps'], 'bodyweight', 'Dead hang. Chest up. Chin over the bar. Lower under control.', 'pull', 90),
  ex('chinup', 'Chin-up', ['lats', 'biceps'], 'bodyweight', 'Supinated grip. Same rules as pull-up. Don’t kip.', 'pull', 90),
  ex('curl', 'Barbell curl', ['biceps'], 'barbell', 'Elbows pinned at the ribs. No hip swing. Full squeeze, full stretch.', 'curl', 45),
  ex('hammer', 'Hammer curl', ['biceps', 'forearms'], 'dumbbell', 'Neutral grip. Elbows still. Wrist straight.', 'curl', 45),
  ex('preacher', 'Preacher curl', ['biceps'], 'machine', 'Armpit on the pad. Seat so the upper arm lays fully. Don’t hyperextend the elbow at the bottom.', 'machine', 45),
  ex('pushdown', 'Tricep pushdown', ['triceps'], 'cable', 'Elbows glued to the sides. Only the forearm moves. Soft lockout.', 'cable', 45),
  ex('plank', 'Plank', ['core'], 'bodyweight', 'Elbows under shoulders. Ribs down, glutes on. Breathe. Don’t sag the hips.', 'core', 30, { logMode: 'time', defaultReps: 30 }),
  ex('hlr', 'Hanging leg raise', ['core'], 'bodyweight', 'Dead hang. Posterior tilt. Raise legs without swinging. Lower slow.', 'core', 45),
]

export const SEED_TEMPLATES: Template[] = [
  {
    id: 'push',
    name: 'Push',
    updatedAt: now,
    items: [
      { exerciseId: 'bench', sets: 4, targetReps: 6, restSec: 150 },
      { exerciseId: 'ohp', sets: 3, targetReps: 8, restSec: 120 },
      { exerciseId: 'dip', sets: 3, targetReps: 8, restSec: 75 },
      { exerciseId: 'lateral', sets: 3, targetReps: 12, restSec: 45 },
      { exerciseId: 'pushdown', sets: 3, targetReps: 12, restSec: 45 },
    ],
  },
  {
    id: 'pull',
    name: 'Pull',
    updatedAt: now,
    items: [
      { exerciseId: 'deadlift', sets: 3, targetReps: 5, restSec: 180 },
      { exerciseId: 'pullup', sets: 3, targetReps: 6, restSec: 90 },
      { exerciseId: 'bb-row', sets: 3, targetReps: 8, restSec: 90 },
      { exerciseId: 'face-pull', sets: 3, targetReps: 15, restSec: 45 },
      { exerciseId: 'curl', sets: 3, targetReps: 10, restSec: 45 },
    ],
  },
  {
    id: 'legs',
    name: 'Legs',
    updatedAt: now,
    items: [
      { exerciseId: 'squat', sets: 4, targetReps: 6, restSec: 150 },
      { exerciseId: 'rdl', sets: 3, targetReps: 8, restSec: 120 },
      { exerciseId: 'leg-press', sets: 3, targetReps: 10, restSec: 90 },
      { exerciseId: 'lunge', sets: 3, targetReps: 10, restSec: 75 },
      { exerciseId: 'calf-stand', sets: 4, targetReps: 12, restSec: 45 },
    ],
  },
  {
    id: 'full-body-a',
    name: 'Full body A',
    updatedAt: now,
    items: [
      { exerciseId: 'goblet-squat', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, restSec: 75 },
      { exerciseId: 'db-press', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, restSec: 90 },
      { exerciseId: 'db-row', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, restSec: 60 },
      { exerciseId: 'db-rdl', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, restSec: 75 },
      { exerciseId: 'plank', sets: 3, targetReps: 30, targetRepsMin: 20, targetRepsMax: 30, restSec: 30 },
    ],
  },
  {
    id: 'full-body-b',
    name: 'Full body B',
    updatedAt: now,
    items: [
      { exerciseId: 'split-squat', sets: 3, targetReps: 8, targetRepsMin: 6, targetRepsMax: 8, restSec: 90 },
      { exerciseId: 'db-ohp', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, restSec: 75 },
      { exerciseId: 'lat-pulldown', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, restSec: 75 },
      { exerciseId: 'hip-thrust', sets: 3, targetReps: 10, targetRepsMin: 8, targetRepsMax: 10, restSec: 90 },
      { exerciseId: 'calf-seat', sets: 3, targetReps: 12, targetRepsMin: 10, targetRepsMax: 12, restSec: 45 },
    ],
  },
]

export const SEED_TEMPLATE_ADDITIONS = SEED_TEMPLATES.filter((template) =>
  template.id === 'full-body-a' || template.id === 'full-body-b')
