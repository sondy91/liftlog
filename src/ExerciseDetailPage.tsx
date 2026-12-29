import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from './db'
import { formatDuration } from './duration'
import { ExerciseVisual } from './ExerciseVisual'
import { Icon } from './Icon'
import { nid } from './id'
import { formatEffort, isTimedHold } from './holds'
import { exerciseHistory } from './performance'
import { exerciseRecords, exerciseTrend, trendDirection } from './progress'
import { formatWeight } from './units'
import { useLive } from './useLive'

export function ExerciseDetailPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const [saveError, setSaveError] = useState('')
  const exerciseQuery = useLive(() => id ? db.exercises.get(id).then((row) => row ?? null) : null, [id])
  const exercise = exerciseQuery.value
  const sessionsQuery = useLive(() => db.sessions.where('status').equals('done').toArray(), [])
  const profile = useLive(() => db.profile.get('solo'), [])
  const history = exerciseHistory(sessionsQuery.value ?? [], id ?? '')
  const timed = isTimedHold(exercise)
  const records = exerciseRecords(sessionsQuery.value ?? [], id ?? '', timed)
  const trend = exerciseTrend(sessionsQuery.value ?? [], id ?? '', timed)
  const direction = trendDirection(trend)
  const units = profile.value?.units ?? 'lb'
  if (!id) return null
  if (exerciseQuery.error) return <main className="page"><p className="save-error" role="alert">{exerciseQuery.error}</p></main>
  if (exercise === undefined) return <main className="page">Loading…</main>
  if (!exercise) return <main className="page">Exercise not found.</main>

  async function saveNotes(field: 'setupNotes' | 'personalSetupNotes', value: string) {
    try {
      await db.exercises.update(id!, (current) => { current[field] = value; current.updatedAt = Date.now() })
      setSaveError('')
    } catch { setSaveError('Could not save these notes. Please try again.') }
  }
  async function onFile(file: File | undefined) {
    if (!file || !exercise) return
    try {
      const mediaId = nid()
      await db.transaction('rw', [db.media, db.exercises], async () => {
        await db.media.put({ id: mediaId, mime: file.type || 'image/gif', data: file })
        if (exercise.mediaId) await db.media.delete(exercise.mediaId)
        await db.exercises.update(exercise.id, { mediaKind: 'blob', mediaId, updatedAt: Date.now() })
      })
      setSaveError('')
    } catch { setSaveError('Could not save this demonstration. Please try again.') }
  }
  async function clearMedia() {
    if (!exercise?.mediaId) return
    try {
      await db.transaction('rw', [db.media, db.exercises], async () => {
        await db.media.delete(exercise.mediaId!)
        await db.exercises.update(exercise.id, { mediaKind: 'builtin', mediaId: undefined, updatedAt: Date.now() })
      })
      setSaveError('')
    } catch { setSaveError('Could not remove this demonstration. Please try again.') }
  }
  return (
    <main className="page exercise-detail-page">
      <button type="button" className="text-button" onClick={() => nav(-1)}><Icon name="back" />Back to exercises</button>
      <header className="exercise-detail-heading"><div className="detail-equipment"><ExerciseVisual exercise={{ ...exercise, mediaKind: 'builtin' }} /></div><div><p className="detail-equipment-label">{exercise.equipment}{exercise.movementPattern ? ` · ${exercise.movementPattern}` : ''}</p><h1>{exercise.name}</h1><div className="exercise-tags">{(exercise.primaryMuscles?.length ? exercise.primaryMuscles : exercise.muscles).map((muscle) => <span key={muscle}>{muscle}</span>)}{(exercise.secondaryMuscles ?? []).map((muscle) => <span key={`s-${muscle}`}>{muscle}</span>)}</div></div></header>
      {saveError ? <p role="alert" className="save-error">{saveError}</p> : null}
      {sessionsQuery.error || profile.error ? <p role="alert" className="save-error">{sessionsQuery.error || profile.error}</p> : null}
      <div className="detail-layout">
        <section className="surface-panel"><div className="panel-heading"><span className="guide-icon"><Icon name="book" /></span><h2>Exercise guide</h2></div><p className="instruction-text">{exercise.setupNotes || 'Add instructions for this exercise.'}</p>{exercise.formCues?.length ? <ul className="form-cues">{exercise.formCues.map((cue) => <li key={cue}>{cue}</li>)}</ul> : null}<div className="exercise-defaults"><span><strong>{exercise.defaultSets} × {exercise.defaultReps}{isTimedHold(exercise) ? 's' : ''}</strong>Default sets & {isTimedHold(exercise) ? 'seconds' : 'reps'}</span><span><strong>{formatDuration(exercise.defaultRestSec)}</strong>Rest between sets</span>{exercise.suggestedRepsMin != null && exercise.suggestedRepsMax != null ? <span><strong>{exercise.suggestedRepsMin}–{exercise.suggestedRepsMax}{isTimedHold(exercise) ? 's' : ''}</strong>Suggested {isTimedHold(exercise) ? 'hold' : 'rep'} range</span> : null}</div><details className="disclosure"><summary>Edit instructions<Icon name="chevron" /></summary><label className="block">Exercise instructions<textarea rows={5} value={exercise.setupNotes} onChange={(event) => void saveNotes('setupNotes', event.target.value)} /></label></details></section>
        <section className="surface-panel setup-panel"><div className="panel-heading"><span className="guide-icon mint-icon"><Icon name="settings" /></span><h2>Your setup</h2></div><p className="hint">Save the settings that work for you. They’ll appear in new workouts.</p><label className="block">Personal setup notes<textarea rows={4} value={exercise.personalSetupNotes ?? ''} placeholder="Seat position, safety bars, bench angle…" onChange={(event) => void saveNotes('personalSetupNotes', event.target.value)} /></label><span className="saved-note"><Icon name="shield" />Saved on this device</span></section>
        <section className="surface-panel media-panel"><h2>Demonstration</h2>{exercise.mediaKind === 'blob' ? <ExerciseVisual exercise={exercise} /> : <p className="hint">Add a demonstration you can reference offline.</p>}<label className="file-label">{exercise.mediaKind === 'blob' ? 'Replace demonstration' : 'Add an image or GIF'}<input type="file" accept="image/*" onChange={(event) => void onFile(event.target.files?.[0])} /></label>{exercise.mediaKind === 'blob' ? <button type="button" className="ghost" onClick={() => void clearMedia()}>Remove demonstration</button> : null}</section>
        <section className="surface-panel">
          <div className="panel-heading"><span className="guide-icon"><Icon name="history" /></span><h2>Records and trend</h2></div>
          {records.bestEffort == null && records.bestWeightKg == null ? <p className="hint">Finish a workout with this exercise to see records.</p> : <>
            <div className="exercise-defaults">
              {records.bestWeightKg != null ? <span><strong>{formatWeight(records.bestWeightKg, units)}</strong>Best load</span> : null}
              {records.bestEffort != null ? <span><strong>{records.bestEffort}{timed ? 's' : ''}</strong>Best {timed ? 'hold' : 'reps'}</span> : null}
            </div>
            <p className="hint">{direction === 'none' ? 'Need two completed sessions to compare.' : direction === 'up' ? 'Latest session is ahead of the one before it.' : direction === 'down' ? 'Latest session is behind the one before it.' : 'Latest session matches the one before it.'}</p>
            <ul className="trend-list">{trend.map((point) => <li key={point.date}>{point.date}: {point.bestWeightKg != null ? formatWeight(point.bestWeightKg, units) : '—'} × {point.bestEffort ?? '—'}{timed ? 's' : ''}</li>)}</ul>
          </>}
        </section>
        <section className="surface-panel exercise-history">
          <div className="panel-heading"><span className="guide-icon"><Icon name="history" /></span><h2>History</h2></div>
          {history.length ? <ul className="history">{history.map((entry, index) => (
            <li key={`${entry.sessionId}-${index}`}>
              <Link to={`/session/${entry.sessionId}`}>
                <span className="history-copy"><strong className="history-title">{entry.date}</strong><span>{entry.sets.map((set) => `${formatWeight(set.weightKg, units)} × ${formatEffort(set, isTimedHold(exercise))}`).join(', ') || 'No completed sets'}</span>{entry.pain ? <span className="pain-tag">Pain noted</span> : null}</span>
                <Icon name="chevron" />
              </Link>
            </li>
          ))}</ul> : <p className="hint">No completed sets for this exercise yet.</p>}
        </section>
      </div>
    </main>
  )
}
