import type { Exercise } from './types'

export type ExerciseMeta = Pick<Exercise,
  'movementPattern' | 'primaryMuscles' | 'secondaryMuscles' | 'formCues' | 'suggestedRepsMin' | 'suggestedRepsMax'>

export const SEED_EXERCISE_META: Record<string, ExerciseMeta> = {
  squat: meta('squat', ['quads', 'glutes'], ['core'], ['Brace before you sit', 'Knees track toes'], 5, 8),
  'front-squat': meta('squat', ['quads'], ['core'], ['Elbows high', 'Stay tall'], 5, 8),
  'goblet-squat': meta('squat', ['quads', 'glutes'], ['core'], ['Hold the bell close', 'Heels down'], 8, 12),
  'hack-squat': meta('squat', ['quads'], ['glutes'], ['Shoulder pads snug', 'Control the bottom'], 8, 12),
  'leg-press': meta('squat', ['quads', 'glutes'], [], ['Knees stack over toes', 'Do not bounce'], 8, 12),
  lunge: meta('lunge', ['quads', 'glutes'], ['core'], ['Torso tall', 'Back knee under the hip'], 8, 12),
  'split-squat': meta('lunge', ['quads', 'glutes'], ['core'], ['Front shin near vertical'], 6, 10),
  'leg-ext': meta('isolation', ['quads'], [], ['Pad on the shin', 'Pause at the top'], 10, 15),
  'leg-curl': meta('isolation', ['hamstrings'], [], ['Hips stay down', 'No yanking'], 8, 12),
  rdl: meta('hinge', ['hamstrings', 'glutes'], ['back'], ['Soft knees', 'Bar stays close'], 6, 10),
  deadlift: meta('hinge', ['back', 'glutes', 'hamstrings'], ['core'], ['Brace before the pull', 'Bar over mid-foot'], 3, 6),
  'sumo-dl': meta('hinge', ['glutes', 'hamstrings'], ['back'], ['Toes out', 'Push the floor'], 3, 6),
  'db-rdl': meta('hinge', ['hamstrings', 'glutes'], ['core'], ['Neutral spine', 'Same depth each rep'], 8, 12),
  'good-morning': meta('hinge', ['hamstrings', 'back'], ['glutes'], ['Hinge, do not squat'], 6, 10),
  'hip-thrust': meta('hinge', ['glutes'], ['hamstrings'], ['Chin tucked', 'Squeeze at the top'], 8, 12),
  'calf-stand': meta('isolation', ['calves'], [], ['Pause stretched and squeezed'], 10, 15),
  'calf-seat': meta('isolation', ['calves'], [], ['Full stretch at the bottom'], 10, 15),
  bench: meta('horizontal-press', ['chest', 'triceps'], ['shoulders'], ['Shoulder blades pinched', 'Feet planted'], 5, 8),
  'incline-bench': meta('horizontal-press', ['chest', 'shoulders'], ['triceps'], ['Do not flare elbows'], 6, 10),
  'db-press': meta('horizontal-press', ['chest', 'triceps'], ['shoulders'], ['Lower to the sides of the chest'], 8, 12),
  'chest-press': meta('horizontal-press', ['chest', 'triceps'], ['shoulders'], ['Keep ribs down'], 8, 12),
  'pec-fly': meta('isolation', ['chest'], ['shoulders'], ['Soft elbows', 'Squeeze, do not slap'], 10, 15),
  'db-fly': meta('isolation', ['chest'], ['shoulders'], ['Stop at a comfortable stretch'], 10, 15),
  pushup: meta('horizontal-press', ['chest', 'triceps'], ['core'], ['Body one line'], 8, 15),
  dip: meta('vertical-press', ['chest', 'triceps'], ['shoulders'], ['Do not bounce the shoulders'], 6, 12),
  ohp: meta('vertical-press', ['shoulders', 'triceps'], ['core'], ['Glutes tight', 'Head through at the top'], 5, 8),
  'db-ohp': meta('vertical-press', ['shoulders', 'triceps'], ['core'], ['Wrists stacked'], 8, 12),
  lateral: meta('isolation', ['shoulders'], [], ['Lead with the elbows', 'No swinging'], 10, 15),
  'face-pull': meta('horizontal-pull', ['rear delts', 'upper back'], ['shoulders'], ['Pull to the nose', 'Elbows high'], 12, 20),
  'bb-row': meta('horizontal-pull', ['back', 'biceps'], ['core'], ['Flat back', 'Pull to the lower ribs'], 6, 10),
  'db-row': meta('horizontal-pull', ['back', 'biceps'], ['core'], ['Pull the elbow to the hip'], 8, 12),
  'cable-row': meta('horizontal-pull', ['back'], ['biceps'], ['Chest up', 'Do not rock'], 8, 12),
  'lat-pulldown': meta('vertical-pull', ['lats'], ['biceps'], ['Pull to the upper chest'], 8, 12),
  pullup: meta('vertical-pull', ['lats', 'biceps'], ['core'], ['Dead hang', 'Chin over the bar'], 4, 8),
  chinup: meta('vertical-pull', ['lats', 'biceps'], ['core'], ['Do not kip'], 4, 8),
  curl: meta('isolation', ['biceps'], ['forearms'], ['Elbows pinned', 'No hip swing'], 8, 12),
  hammer: meta('isolation', ['biceps', 'forearms'], [], ['Elbows still'], 8, 12),
  preacher: meta('isolation', ['biceps'], [], ['Do not hyperextend the elbow'], 8, 12),
  pushdown: meta('isolation', ['triceps'], [], ['Only the forearm moves'], 10, 15),
  plank: meta('core', ['core'], ['shoulders'], ['Ribs down', 'Do not sag the hips'], 20, 40),
  hlr: meta('core', ['core'], ['hip flexors'], ['Posterior tilt', 'Lower slow'], 6, 12),
}

function meta(
  movementPattern: string,
  primaryMuscles: string[],
  secondaryMuscles: string[],
  formCues: string[],
  suggestedRepsMin: number,
  suggestedRepsMax: number,
): ExerciseMeta {
  return { movementPattern, primaryMuscles, secondaryMuscles, formCues, suggestedRepsMin, suggestedRepsMax }
}

export function missingSeedMeta(exercise: Exercise, seed: ExerciseMeta | undefined): Partial<Exercise> {
  if (!seed) return {}
  const patch: Partial<Exercise> = {}
  if (!exercise.movementPattern && seed.movementPattern) patch.movementPattern = seed.movementPattern
  if (!exercise.primaryMuscles?.length && seed.primaryMuscles) patch.primaryMuscles = seed.primaryMuscles
  if (exercise.secondaryMuscles == null && seed.secondaryMuscles) patch.secondaryMuscles = seed.secondaryMuscles
  if (!exercise.formCues?.length && seed.formCues) patch.formCues = seed.formCues
  if (exercise.suggestedRepsMin == null && seed.suggestedRepsMin != null) patch.suggestedRepsMin = seed.suggestedRepsMin
  if (exercise.suggestedRepsMax == null && seed.suggestedRepsMax != null) patch.suggestedRepsMax = seed.suggestedRepsMax
  return patch
}
