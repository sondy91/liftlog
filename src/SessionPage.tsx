import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db } from './db'
import { formatDuration, nextPaceFactor, sessionDurationSec, sessionProgress } from './duration'
import { completedEffort, isTimedHold } from './holds'
import { ExercisePicker } from './ExercisePicker'
import { ExerciseVisual } from './ExerciseVisual'
import { Icon } from './Icon'
import { previousPerformance } from './performance'
import { PreviousPerformance } from './PreviousPerformance'
import { ProgressionSuggestion } from './ProgressionSuggestion'
import { suggestProgression } from './progression'
import { Elapsed, RestTimer } from './RestTimer'
import { addSessionExercise, clampItemIndex, deleteSession, discardBlankLog, discardInProgress, moveSessionItem, nextIndexAfterSkip, removeSessionItem, saveSessionContinuity, startRestTimer, updatePersonalSetup, updateSession, updateSessionItem } from './session'
import { SetEntry } from './SetEntry'
import { persistableSetValue, type SetField } from './setInput'
import type { Exercise, SessionItem, SessionRestTimer } from './types'
import { displayToKg } from './units'
import { useLive } from './useLive'
import { requestWakeLock } from './wakeLock'

export function SessionPage() {
  const { id } = useParams()
  return id ? <SessionEditor key={id} id={id} /> : null
}

function SessionEditor({ id }: { id: string }) {
  const nav = useNavigate()
  const sessionQuery = useLive(() => db.sessions.get(id).then((row) => row ?? null), [id])
  const exercisesQuery = useLive(() => db.exercises.toArray(), [])
  const historyQuery = useLive(() => db.sessions.where('status').equals('done').toArray(), [])
  const templatesQuery = useLive(() => db.templates.toArray(), [])
  const profileQuery = useLive(() => db.profile.get('solo'), [])
  const session = sessionQuery.value
  const exercises = exercisesQuery.value
  const history = historyQuery.value
  const templates = templatesQuery.value
  const profile = profileQuery.value
  const queryError = sessionQuery.error || exercisesQuery.error || historyQuery.error || templatesQuery.error || profileQuery.error
  const units = profile?.units ?? 'lb'
  const map = useMemo(() => new Map((exercises ?? []).map((exercise) => [exercise.id, exercise])), [exercises])
  const [idx, setIdx] = useState(0)
  const [picker, setPicker] = useState(false)
  const [restToken, setRestToken] = useState(0)
  const [showRest, setShowRest] = useState(false)
  const [restInitial, setRestInitial] = useState<SessionRestTimer | null>(null)
  const [saveError, setSaveError] = useState('')
  const [dismissedSuggestionIdx, setDismissedSuggestionIdx] = useState<number | null>(null)
  const restored = useRef(false)
  const live = session?.status === 'in_progress'

  useEffect(() => {
    if (!live) return
    let handle: { release: () => Promise<void> } | null = null
    let cancelled = false
    const acquire = () => {
      void requestWakeLock().then((lock) => {
        if (cancelled) void lock?.release()
        else handle = lock
      })
    }
    acquire()
    const onVis = () => {
      if (document.visibilityState === 'visible') acquire()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      void handle?.release()
    }
  }, [live])

  useEffect(() => {
    if (!session || restored.current) return
    restored.current = true
    setIdx(clampItemIndex(session, session.activeItemIndex))
    setShowRest(Boolean(session.restTimer?.visible))
    setRestInitial(session.restTimer ?? null)
  }, [session])


  if (queryError) return <main className="page"><p className="save-error" role="alert">{queryError}</p></main>
  if (session === undefined) return <main className="page">Loading…</main>
  if (!session) return <main className="page">Session gone.</main>

  const items = session.items
  const blankHistorical = !live && items.length === 0
  const restTimer = session.restTimer
  const current = items[idx]
  const exercise = current ? map.get(current.exerciseId) : undefined
  const nextEx = items[idx + 1] ? map.get(items[idx + 1].exerciseId) : undefined
  const remaining = sessionDurationSec(session, map, true, profile?.paceFactor)
  const total = sessionDurationSec(session, map, false, profile?.paceFactor)
  const prog = sessionProgress(session)
  const previous = current ? previousPerformance(history ?? [], current.exerciseId, session) : null
  const templateItem = templates?.find((template) => template.id === session.templateId)?.items.find((item) => item.exerciseId === current?.exerciseId)
  const suggestion = previous && exercise && dismissedSuggestionIdx !== idx ? suggestProgression({
    sets: previous.sets,
    exercise,
    units,
    targetRepsMin: templateItem?.targetRepsMin,
    targetRepsMax: templateItem?.targetRepsMax,
  }) : null
  const workoutName = templates?.find((template) => template.id === session.templateId)?.name ?? 'Ad hoc workout'

  async function persist(task: Promise<unknown>): Promise<boolean> {
    try {
      await task
      setSaveError('')
      return true
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save. Please try again.')
      return false
    }
  }

  function updateItem(change: (item: SessionItem) => SessionItem) {
    return updateSessionItem(id, idx, change)
  }

  async function markSet(si: number, done: boolean) {
    const saved = await persist(updateItem((item) => {
      const set = item.sets[si]
      if (done && !completedEffort(set, isTimedHold(exercise))) {
        throw new Error(isTimedHold(exercise)
          ? 'Enter a whole number of seconds greater than zero before completing this set.'
          : 'Enter a whole number of reps greater than zero before completing this set.')
      }
      return { ...item, skipped: false, sets: item.sets.map((set, i) => i === si ? { ...set, done } : set) }
    }))
    if (saved && done && live && current.restSec > 0) {
      const restTimer = startRestTimer(current.restSec)
      setRestInitial(restTimer)
      await persist(saveSessionContinuity(id, { restTimer, activeItemIndex: idx }))
      setShowRest(true)
      setRestToken((token) => token + 1)
    }
  }

  function setField(si: number, field: SetField, raw: string) {
    if (field === 'notes' || field === 'pain') {
      void persist(updateItem((item) => ({
        ...item,
        sets: item.sets.map((set, i) => i === si ? { ...set, [field]: raw } : set),
      })))
      return
    }
    const parsed = persistableSetValue(field, raw)
    if (parsed === undefined) return
    void persist(updateItem((item) => ({
      ...item,
      sets: item.sets.map((set, i) => {
        if (i !== si) return set
        if (field === 'weight') return { ...set, weightKg: parsed == null ? null : displayToKg(parsed, units) }
        return { ...set, [field]: parsed }
      }),
    })))
  }

  function addSet() {
    void persist(updateItem((item) => {
      const last = item.sets.at(-1)
      return { ...item, skipped: false, sets: [...item.sets,
        { reps: last?.reps ?? (isTimedHold(exercise) ? null : 8), ...(isTimedHold(exercise) ? { seconds: last?.seconds ?? 30 } : {}), weightKg: last?.weightKg ?? null, rir: null, done: false }] }
    }))
  }

  function moveSet(si: number, direction: -1 | 1) {
    void persist(updateItem((item) => {
      const target = si + direction
      if (target < 0 || target >= item.sets.length) return item
      const sets = item.sets.slice()
      const [row] = sets.splice(si, 1)
      sets.splice(target, 0, row)
      return { ...item, sets }
    }))
  }

  function removeSet(si: number) {
    void persist(updateItem((item) => ({ ...item, sets: item.sets.filter((_, i) => i !== si) })))
  }

  async function moveExercise(direction: -1 | 1) {
    try {
      const next = await moveSessionItem(id, idx, direction)
      setIdx(next)
      setSaveError('')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not reorder this exercise.')
    }
  }

  async function removeExercise() {
    if (!window.confirm('Remove this exercise from the workout?')) return
    try {
      const next = await removeSessionItem(id, idx)
      setIdx(next)
      setSaveError('')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not remove this exercise.')
    }
  }

  async function deleteWorkout() {
    if (!window.confirm('Delete this workout from history? This cannot be undone.')) return
    const saved = await persist(deleteSession(id))
    if (saved) nav('/history')
  }

  function persistRest(timer: SessionRestTimer | null) {
    setRestInitial(timer)
    if (!live) return
    void persist(saveSessionContinuity(id, { restTimer: timer, activeItemIndex: idx }))
  }

  function goTo(index: number) {
    setIdx(index)
    setShowRest(false)
    void persist(saveSessionContinuity(id, { activeItemIndex: index, restTimer: live && restTimer ? { ...restTimer, visible: false } : restTimer ?? null }))
  }

  async function leave() {
    if (blankHistorical) await persist(discardBlankLog(id))
    nav(-1)
  }

  async function discard() {
    if (!window.confirm('Discard this in-progress workout? Logged sets will be deleted.')) return
    const saved = await persist(discardInProgress(id))
    if (saved) nav('/')
  }

  async function finish() {
    const saved = await persist(updateSession(id, (latest) => ({
      ...latest,
      status: 'done',
      completedAt: latest.status === 'done' ? latest.completedAt : Date.now(),
    })))
    if (saved && live && session.startedAt && profile) {
      const latest = await db.sessions.get(id)
      const actualSec = latest?.completedAt && latest.startedAt ? (latest.completedAt - latest.startedAt) / 1000 : 0
      const estimatedSec = sessionDurationSec(latest ?? session, map, false)
      await persist(db.profile.put({
        ...profile,
        paceFactor: nextPaceFactor(profile.paceFactor, estimatedSec, actualSec),
        updatedAt: Date.now(),
      }))
    }
    if (saved) nav('/history')
  }

  async function skip() {
    const saved = await persist(updateItem((item) => ({ ...item, skipped: true })))
    if (!saved) return
    const latest = await db.sessions.get(id)
    const next = nextIndexAfterSkip(latest?.items ?? items, idx)
    if (next === 'finish') await finish()
    else goTo(next)
  }

  async function addExercise(ex: Exercise) {
    try {
      const index = await addSessionExercise(id, ex.id)
      setSaveError('')
      setPicker(false)
      goTo(index)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not add exercise.')
    }
  }

  return (
    <main className="page session-page">
      <header className="session-top">
        <button type="button" className="icon-button back-button" aria-label="Back" onClick={() => void leave()}><Icon name="back" /></button>
        <div className="session-title"><strong>{workoutName}</strong><span>{live ? 'Workout in progress' : session.date}</span></div>
        <div className="clocks">{live && session.startedAt ? <Elapsed startedAt={session.startedAt} /> : null}<span>{live ? `~${formatDuration(remaining)} left` : `Est. ${formatDuration(total)}`}</span></div>
      </header>
      {live ? <button type="button" className="text-button discard-workout" onClick={() => void discard()}>Discard workout</button> : <button type="button" className="text-button discard-workout" onClick={() => void deleteWorkout()}>Delete workout</button>}
      {saveError ? <p role="alert" className="save-error">{saveError}</p> : null}
      <div className="workout-progress" aria-label="Workout progress">
        <div><span>{prog.setsDone} of {prog.setsTotal} sets saved</span><span>{prog.movesDone} of {prog.movesTotal} exercises complete</span></div>
        <progress value={prog.setsDone} max={prog.setsTotal || 1} aria-label="Sets completed" />
      </div>
      {!live ? <label className="block history-date">Workout date<input type="date" value={session.date} onChange={(event) => {
        const date = event.target.value
        void persist(updateSession(id, (latest) => ({ ...latest, date })))
      }} /></label> : null}
      {!current ? (
        <section className="empty-session">
          <span className="empty-icon"><Icon name="exercises" /></span><h1>Make this workout yours.</h1><p>Add your first exercise. Build the rest as you go.</p>
          <button type="button" onClick={() => setPicker(true)}><Icon name="plus" />Add exercise</button>
          <button type="button" className="ghost" onClick={() => void finish()}>Save and close</button>
        </section>
      ) : (
        <>
          <header className="exercise-heading">
            <p>Exercise {idx + 1} of {items.length}</p><h1>{exercise?.name ?? 'Unknown exercise'}</h1>
            <div className="exercise-tags"><span>{exercise?.equipment}</span>{exercise?.muscles.map((muscle) => <span key={muscle}>{muscle}</span>)}</div>
            <div className="row-btns exercise-edit">
              <button type="button" className="ghost" disabled={idx === 0} onClick={() => void moveExercise(-1)}>Move up</button>
              <button type="button" className="ghost" disabled={idx === items.length - 1} onClick={() => void moveExercise(1)}>Move down</button>
              <button type="button" className="ghost discard-workout" onClick={() => void removeExercise()}>Remove exercise</button>
            </div>
          </header>
          <div className="session-layout">
            <div className="session-main">
              {history ? <PreviousPerformance performance={previous} units={units} timed={isTimedHold(exercise)} /> : <p className="hint">Loading previous performance…</p>}
              {suggestion ? <ProgressionSuggestion suggestion={suggestion} units={units} timed={isTimedHold(exercise)} onDismiss={() => setDismissedSuggestionIdx(idx)} onAccept={() => {
                void persist(updateItem((item) => ({
                  ...item,
                  sets: item.sets.map((set) => set.done ? set : {
                    ...set,
                    weightKg: suggestion.weightKg ?? set.weightKg,
                    reps: suggestion.reps ?? set.reps,
                    seconds: suggestion.seconds ?? set.seconds,
                  }),
                })))
                setDismissedSuggestionIdx(idx)
              }} /> : null}
              {live && showRest ? <RestTimer key={`${current.restSec}-${restToken}`} durationSec={current.restSec} initial={restInitial} onChange={(timer) => persistRest({ ...timer, visible: true })} onSkip={() => { setShowRest(false); persistRest(restInitial ? { ...restInitial, phase: 'stopped', remainingMs: 0, deadline: null, visible: false } : null) }} /> : null}
              {current.skipped ? <p className="hint">Exercise skipped. Complete a set to include it again.</p> : null}
              <section className="set-editor" aria-labelledby="sets-heading">
                <div className="set-editor-heading"><h2 id="sets-heading">Your sets</h2><span>{current.sets.filter((set) => set.done).length} / {current.sets.length} complete</span></div>
                <div className="set-columns" aria-hidden="true"><span>Set</span><span>Weight <small>{units}</small></span><span>{isTimedHold(exercise) ? 'Sec' : 'Reps'}</span><span>RIR</span><span>Log</span></div>
                <ol className="sets">{current.sets.map((set, si) => (
                  <li key={`${idx}-${si}-${units}`} className="set-block">
                    <SetEntry set={set} index={si} units={units} timed={isTimedHold(exercise)} current={si === current.sets.findIndex((entry) => !entry.done)}
                      onField={(field, raw) => setField(si, field, raw)} onDone={() => void markSet(si, !set.done)} />
                    <div className="set-edit">
                      <button type="button" className="ghost" disabled={si === 0} onClick={() => moveSet(si, -1)}>Up</button>
                      <button type="button" className="ghost" disabled={si === current.sets.length - 1} onClick={() => moveSet(si, 1)}>Down</button>
                      <button type="button" className="ghost" onClick={() => removeSet(si)}>Remove set</button>
                    </div>
                  </li>
                ))}</ol>
                <button type="button" className="add-set" onClick={addSet}><Icon name="plus" />Add set</button>
              </section>
              <details className="rir-explanation disclosure">
                <summary>How hard was it? RIR explained<Icon name="chevron" /></summary>
                <div id="rir-help"><p>RIR means good reps you think you had left. Leave it blank if you’re unsure.</p><dl><div><dt>0</dt><dd>No more good reps</dd></div><div><dt>1</dt><dd>Very hard</dd></div><div><dt>2</dt><dd>Challenging but controlled</dd></div><div><dt>3+</dt><dd>You had a few more reps in you</dd></div></dl></div>
              </details>
              <details className="setup-memory disclosure">
                <summary><Icon name="settings" /><span><strong>My setup</strong><span>{current.personalSetupNotes || 'Add seat, pin or bench settings'}</span></span><Icon name="chevron" /></summary>
                <div className="disclosure-body"><label className="block">Personal setup notes<textarea value={current.personalSetupNotes ?? ''} rows={3} placeholder="Seat 4, cable at shoulder height…" onChange={(event) => void persist(updatePersonalSetup(id, idx, event.target.value))} /></label><p className="hint">{live ? 'Remembered for new workouts.' : 'Saved with this workout.'}</p></div>
              </details>
              <details className="feedback disclosure">
                <summary><Icon name="note" /><span>Notes & feedback</span>{current.sessionNotes.pain ? <span className="pain-tag">Pain noted</span> : null}<Icon name="chevron" /></summary>
                <div className="disclosure-body">{(['pain', 'well', 'poorly'] as const).map((field) => <label className="block" key={field}>
                  {field === 'pain' ? 'Pain or discomfort' : field === 'well' ? 'What went well?' : 'What could feel better?'}
                  <textarea value={current.sessionNotes[field]} rows={2} onChange={(event) => {
                    const value = event.target.value
                    void persist(updateItem((item) => ({ ...item, sessionNotes: { ...item.sessionNotes, [field]: value } })))
                  }} />
                </label>)}</div>
              </details>
              <button type="button" className="ghost add-exercise" onClick={() => setPicker(true)}><Icon name="plus" />Add exercise</button>
            </div>
            <aside className="exercise-guide">
              <div className="guide-heading"><span className="guide-icon"><Icon name="book" /></span><h2>Exercise guide</h2></div>
              {exercise?.mediaKind === 'blob' ? <ExerciseVisual exercise={exercise} preload={nextEx} /> : null}
              <p className="instruction-text">{current.setupNotes || 'Add your exercise instructions below.'}</p>
              <span className="rest-default"><Icon name="clock" />{formatDuration(current.restSec)} rest between sets</span>
              <details className="disclosure edit-instructions"><summary>Edit workout instructions<Icon name="chevron" /></summary><label className="block">Instructions for this workout<textarea value={current.setupNotes} rows={4} onChange={(event) => {
                const setupNotes = event.target.value
                void persist(updateItem((item) => ({ ...item, setupNotes })))
              }} /></label></details>
            </aside>
          </div>
          <footer className="session-footer">
            <p>{live ? current.sets.some((set) => !set.done) ? `Next up: set ${current.sets.findIndex((set) => !set.done) + 1} of ${current.sets.length}` : nextEx ? `Up next: ${nextEx.name}` : 'All sets saved. Ready when you are.' : 'Edits save automatically on this device.'}</p>
            <div className="session-actions">
              {idx > 0 ? <button type="button" className="ghost icon-button" aria-label="Previous exercise" onClick={() => goTo(idx - 1)}><Icon name="back" /></button> : null}
              {live ? <button type="button" className="ghost skip-exercise" onClick={() => void skip()}>Skip exercise</button> : null}
              {idx < items.length - 1 ? <button type="button" className="primary fat" onClick={() => goTo(idx + 1)}>Next exercise<Icon name="arrow" /></button> : live ? <button type="button" className="primary fat" onClick={() => void finish()}>Finish workout<Icon name="check" /></button> : null}
              {!live ? <button type="button" className="primary fat" onClick={() => void finish()}>Save and close<Icon name="check" /></button> : null}
            </div>
          </footer>
        </>
      )}
      {picker ? <ExercisePicker onPick={(exercise) => void addExercise(exercise)} onClose={() => setPicker(false)} /> : null}
    </main>
  )
}
