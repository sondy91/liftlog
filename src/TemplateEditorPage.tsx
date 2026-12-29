import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db } from './db'
import { ExercisePicker } from './ExercisePicker'
import { Icon } from './Icon'
import { isTimedHold } from './holds'
import { blankTemplate, deleteTemplate, emptyTemplateItem, moveItem, saveTemplate } from './templates'
import type { Exercise, Template, TemplateItem } from './types'
import { displayToKg, kgToDisplay, trimNum } from './units'
import { useLive } from './useLive'

export function TemplateEditorPage() {
  const { id } = useParams()
  return id ? <TemplateEditor key={id} id={id} /> : null
}

function TemplateEditor({ id }: { id: string }) {
  const nav = useNavigate()
  const creating = id === 'new'
  const stored = useLive(async () => creating ? null : (await db.templates.get(id)) ?? null, [id, creating])
  const exercises = useLive(() => db.exercises.toArray(), [])
  const profile = useLive(() => db.profile.get('solo'), [])
  const units = profile.value?.units ?? 'lb'
  const map = new Map((exercises.value ?? []).map((exercise) => [exercise.id, exercise]))
  const [created] = useState(blankTemplate)
  const [edited, setEdited] = useState<Template | null>(null)
  const [picker, setPicker] = useState(false)
  const [error, setError] = useState('')
  const draft = edited ?? (creating ? created : stored.value ?? null)

  if (stored.error || exercises.error || profile.error) {
    return <main className="page"><p className="save-error" role="alert">{stored.error || exercises.error || profile.error}</p></main>
  }
  if (!creating && stored.value === undefined) return <main className="page">Loading…</main>
  if (!creating && !stored.value) return <main className="page">Plan not found.</main>
  if (!draft) return <main className="page">Loading…</main>

  function setDraft(next: Template) {
    setEdited(next)
  }

  function updateItem(index: number, change: Partial<TemplateItem>) {
    setDraft({
      ...draft!,
      items: draft!.items.map((item, i) => i === index ? { ...item, ...change } : item),
    })
  }

  async function persist() {
    try {
      await saveTemplate(draft!)
      setError('')
      nav('/')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save this plan.')
    }
  }

  async function remove() {
    if (creating) {
      nav('/')
      return
    }
    if (!window.confirm('Delete this workout plan? Past workouts stay in history.')) return
    try {
      await deleteTemplate(id)
      nav('/')
    } catch {
      setError('Could not delete this plan.')
    }
  }

  function addExercise(exercise: Exercise) {
    setDraft({
      ...draft!,
      items: [...draft!.items, emptyTemplateItem(exercise.id, exercise.defaultRestSec)],
    })
    setPicker(false)
  }

  return (
    <main className="page template-page">
      <button type="button" className="text-button" onClick={() => nav('/')}><Icon name="back" />Back to workouts</button>
      <header className="page-heading"><div><h1>{creating ? 'New plan.' : 'Edit plan.'}</h1><p>Name the workout, then set exercises, reps and optional load.</p></div></header>
      {error ? <p className="save-error" role="alert">{error}</p> : null}
      <label className="block">Plan name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
      <ol className="template-items">
        {draft.items.map((item, index) => (
          <li key={`${item.exerciseId}-${index}`} className="surface-panel">
            <div className="template-item-top">
              <strong>{map.get(item.exerciseId)?.name ?? 'Exercise'}</strong>
              <div className="row-btns">
                <button type="button" className="ghost" disabled={index === 0} onClick={() => setDraft({ ...draft, items: moveItem(draft.items, index, -1) })}>Up</button>
                <button type="button" className="ghost" disabled={index === draft.items.length - 1} onClick={() => setDraft({ ...draft, items: moveItem(draft.items, index, 1) })}>Down</button>
                <button type="button" className="ghost" onClick={() => setDraft({ ...draft, items: draft.items.filter((_, i) => i !== index) })}>Remove</button>
              </div>
            </div>
            <div className="template-fields">
              <label className="block">Sets<input inputMode="numeric" value={item.sets} onChange={(event) => updateItem(index, { sets: Number(event.target.value) || 0 })} /></label>
              <label className="block">{isTimedHold(map.get(item.exerciseId)) ? 'Min seconds' : 'Min reps'}<input inputMode="numeric" value={item.targetRepsMin ?? item.targetReps} onChange={(event) => updateItem(index, { targetRepsMin: Number(event.target.value) || 0 })} /></label>
              <label className="block">{isTimedHold(map.get(item.exerciseId)) ? 'Max seconds' : 'Max reps'}<input inputMode="numeric" value={item.targetRepsMax ?? item.targetReps} onChange={(event) => updateItem(index, { targetRepsMax: Number(event.target.value) || 0, targetReps: Number(event.target.value) || 0 })} /></label>
              <label className="block">Rest (sec)<input inputMode="numeric" value={item.restSec} onChange={(event) => updateItem(index, { restSec: Number(event.target.value) || 0 })} /></label>
              <label className="block">Target weight ({units})<input inputMode="decimal" value={item.targetWeightKg == null ? '' : trimNum(kgToDisplay(item.targetWeightKg, units))} placeholder="Optional" onChange={(event) => {
                const raw = event.target.value
                const parsed = Number(raw)
                updateItem(index, { targetWeightKg: raw === '' || !Number.isFinite(parsed) ? null : displayToKg(parsed, units) })
              }} /></label>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="ghost add-exercise" onClick={() => setPicker(true)}><Icon name="plus" />Add exercise</button>
      <div className="row-btns">
        <button type="button" onClick={() => void persist()}>Save plan</button>
        <button type="button" className="ghost discard-workout" onClick={() => void remove()}>{creating ? 'Cancel' : 'Delete plan'}</button>
      </div>
      {picker ? <ExercisePicker onPick={addExercise} onClose={() => setPicker(false)} /> : null}
    </main>
  )
}
