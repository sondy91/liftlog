export type Units = 'lb' | 'kg'

export type VisualKind =
  | 'squat'
  | 'hinge'
  | 'bench'
  | 'press'
  | 'row'
  | 'pull'
  | 'curl'
  | 'raise'
  | 'lunge'
  | 'calf'
  | 'core'
  | 'pushup'
  | 'dip'
  | 'machine'
  | 'cable'
  | 'fly'

export type Experience = 'beginner' | 'returning' | 'intermediate' | 'advanced'
export type Goal = 'strength' | 'muscle' | 'general' | 'fat_loss'

export type BodyMeasurements = {
  waistCm?: number | null
  chestCm?: number | null
  hipsCm?: number | null
  armCm?: number | null
  thighCm?: number | null
}

export type Profile = {
  id: 'solo'
  units: Units
  heightCm: number | null
  weightKg: number | null
  notes: string
  experience?: Experience | null
  goal?: Goal | null
  equipment?: string[]
  measurements?: BodyMeasurements
  lastExportedAt?: number | null
  storagePersisted?: boolean
  paceFactor?: number | null
  updatedAt: number
}

export type WeighIn = {
  id: string
  date: string
  weightKg: number
}

export type LogMode = 'reps' | 'time'

export type Exercise = {
  id: string
  name: string
  muscles: string[]
  equipment: string
  setupNotes: string
  personalSetupNotes?: string
  visual: VisualKind
  mediaKind: 'builtin' | 'blob'
  mediaId?: string
  defaultSets: number
  defaultReps: number
  defaultRestSec: number
  secPerSetEstimate: number | null
  logMode?: LogMode
  movementPattern?: string
  primaryMuscles?: string[]
  secondaryMuscles?: string[]
  formCues?: string[]
  suggestedRepsMin?: number
  suggestedRepsMax?: number
  userCreated?: boolean
  updatedAt: number
}

export type TemplateItem = {
  exerciseId: string
  sets: number
  targetReps: number
  targetRepsMin?: number
  targetRepsMax?: number
  targetWeightKg?: number | null
  restSec: number
  setupNotes?: string
}

export type Template = {
  id: string
  name: string
  items: TemplateItem[]
  updatedAt: number
}

export type SessionSet = {
  reps: number | null
  weightKg: number | null
  done: boolean
  rir?: number | null
  seconds?: number | null
  notes?: string
  pain?: string
}

export type SessionNotes = {
  pain: string
  well: string
  poorly: string
}

export type SessionItem = {
  exerciseId: string
  setupNotes: string
  personalSetupNotes?: string
  sessionNotes: SessionNotes
  sets: SessionSet[]
  restSec: number
  skipped?: boolean
}

export type RestTimerPhase = 'running' | 'paused' | 'stopped' | 'ready' | 'finished'

export type SessionRestTimer = {
  phase: RestTimerPhase
  durationMs: number
  remainingMs: number
  deadline: number | null
  visible: boolean
}

export type Session = {
  id: string
  date: string
  templateId?: string
  kind: 'planned' | 'ad_hoc'
  status: 'in_progress' | 'done'
  startedAt?: number
  completedAt?: number
  items: SessionItem[]
  activeItemIndex?: number
  restTimer?: SessionRestTimer
  updatedAt: number
}

export type MediaRow = {
  id: string
  mime: string
  data: Blob
}

export type BackupFile = {
  version: 1 | 2
  exportedAt: number
  profile: Profile | null
  weighIns: WeighIn[]
  exercises: Exercise[]
  templates: Template[]
  sessions: Session[]
  media: { id: string; mime: string; base64: string }[]
}
