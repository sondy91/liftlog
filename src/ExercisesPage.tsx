import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { db } from './db'
import { createCustomExercise } from './exercises'
import { ExerciseVisual } from './ExerciseVisual'
import { Icon } from './Icon'
import { useLive } from './useLive'

export function ExercisesPage() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '', muscles: '', equipment: 'dumbbell', setupNotes: '',
    defaultSets: 3, defaultReps: 8, defaultRestSec: 90, logMode: 'reps' as 'reps' | 'time',
  })
  const exercisesQuery = useLive(() => db.exercises.orderBy('name').toArray(), [])
  const all = exercisesQuery.value ?? []
  const needle = q.trim().toLowerCase()
  const filtered = all.filter((exercise) => !needle || [exercise.name, exercise.equipment, ...exercise.muscles].some((text) => text.toLowerCase().includes(needle)))

  async function saveCustom() {
    try {
      const id = await createCustomExercise(form)
      setCreating(false)
      setError('')
      nav(`/exercises/${id}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save this exercise.')
    }
  }

  return (
    <main className="page exercises-page">
      <header className="page-heading"><div><h1>Exercise library.</h1><p>Your exercise library, ready when you are.</p></div><span className="count-chip">{all.length} exercises</span></header>
      {exercisesQuery.error ? <p className="save-error" role="alert">{exercisesQuery.error}</p> : null}
      {error ? <p className="save-error" role="alert">{error}</p> : null}
      <button type="button" className="ghost new-plan" onClick={() => setCreating((open) => !open)}><Icon name="plus" />{creating ? 'Close custom exercise' : 'Add custom exercise'}</button>
      {creating ? (
        <section className="surface-panel custom-exercise">
          <label className="block">Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="block">Muscles<input value={form.muscles} placeholder="quads, glutes" onChange={(event) => setForm({ ...form, muscles: event.target.value })} /></label>
          <label className="block">Equipment<input value={form.equipment} onChange={(event) => setForm({ ...form, equipment: event.target.value })} /></label>
          <label className="block">Instructions<textarea rows={3} value={form.setupNotes} onChange={(event) => setForm({ ...form, setupNotes: event.target.value })} /></label>
          <label className="block">Log as<select value={form.logMode} onChange={(event) => setForm({ ...form, logMode: event.target.value as 'reps' | 'time', defaultReps: event.target.value === 'time' ? 30 : 8 })}><option value="reps">Reps</option><option value="time">Time (holds)</option></select></label>
          <div className="template-fields">
            <label className="block">Default sets<input inputMode="numeric" value={form.defaultSets} onChange={(event) => setForm({ ...form, defaultSets: Number(event.target.value) || 0 })} /></label>
            <label className="block">{form.logMode === 'time' ? 'Default seconds' : 'Default reps'}<input inputMode="numeric" value={form.defaultReps} onChange={(event) => setForm({ ...form, defaultReps: Number(event.target.value) || 0 })} /></label>
            <label className="block">Rest (sec)<input inputMode="numeric" value={form.defaultRestSec} onChange={(event) => setForm({ ...form, defaultRestSec: Number(event.target.value) || 0 })} /></label>
          </div>
          <button type="button" onClick={() => void saveCustom()}>Save exercise</button>
        </section>
      ) : null}
      <label className="search-field"><Icon name="search" /><input aria-label="Search exercises" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search exercises, muscles or equipment" /></label>
      <div className="section-heading"><h2>{q ? 'Search results' : 'All exercises'}</h2><span>{filtered.length} exercises</span></div>
      <ul className="moves">
        {filtered.map((exercise) => <li key={exercise.id}><Link to={`/exercises/${exercise.id}`}><ExerciseVisual exercise={exercise} /><span className="exercise-list-copy"><strong>{exercise.name}</strong><span>{exercise.muscles.join(', ')}</span><em>{exercise.equipment}{exercise.userCreated ? ' · custom' : ''}</em></span><Icon name="chevron" /></Link></li>)}
      </ul>
      {!filtered.length ? <div className="empty-state"><Icon name="search" /><h2>No matching exercises</h2><p>Try another name, muscle or piece of equipment.</p></div> : null}
    </main>
  )
}
