import { useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from './db'
import { ExerciseVisual } from './ExerciseVisual'
import { Icon } from './Icon'
import { useLive } from './useLive'

export function ExercisesPage() {
  const [q, setQ] = useState('')
  const exercisesQuery = useLive(() => db.exercises.orderBy('name').toArray(), [])
  const all = exercisesQuery.value ?? []
  const needle = q.trim().toLowerCase()
  const filtered = all.filter((exercise) => !needle || [exercise.name, exercise.equipment, ...exercise.muscles].some((text) => text.toLowerCase().includes(needle)))
  return (
    <main className="page exercises-page">
      <header className="page-heading"><div><h1>Exercise library.</h1><p>Your exercise library, ready when you are.</p></div><span className="count-chip">{all.length} exercises</span></header>
      {exercisesQuery.error ? <p className="save-error" role="alert">{exercisesQuery.error}</p> : null}
      <label className="search-field"><Icon name="search" /><input aria-label="Search exercises" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search exercises, muscles or equipment" /></label>
      <div className="section-heading"><h2>{q ? 'Search results' : 'All exercises'}</h2><span>{filtered.length} exercises</span></div>
      <ul className="moves">
        {filtered.map((exercise) => <li key={exercise.id}><Link to={`/exercises/${exercise.id}`}><ExerciseVisual exercise={exercise} /><span className="exercise-list-copy"><strong>{exercise.name}</strong><span>{exercise.muscles.join(', ')}</span><em>{exercise.equipment}</em></span><Icon name="chevron" /></Link></li>)}
      </ul>
      {!filtered.length ? <div className="empty-state"><Icon name="search" /><h2>No matching exercises</h2><p>Try another name, muscle or piece of equipment.</p></div> : null}
    </main>
  )
}
