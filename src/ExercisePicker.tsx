import { useEffect, useRef, useState } from 'react'
import { db } from './db'
import { ExerciseVisual } from './ExerciseVisual'
import { Icon } from './Icon'
import type { Exercise } from './types'
import { useLive } from './useLive'

export function ExercisePicker({ onPick, onClose }: { onPick: (exercise: Exercise) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const exercisesQuery = useLive(() => db.exercises.orderBy('name').toArray(), [])
  const all = exercisesQuery.value ?? []
  const needle = q.trim().toLowerCase()
  const filtered = all.filter((exercise) => !needle || [exercise.name, exercise.equipment, ...exercise.muscles].some((text) => text.toLowerCase().includes(needle)))
  useEffect(() => {
    const previousFocus = document.activeElement
    const dialog = dialogRef.current
    dialog?.showModal()
    searchRef.current?.focus()
    return () => {
      dialog?.close()
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [])
  return (
    <dialog ref={dialogRef} className="sheet" aria-label="Pick exercise" onCancel={onClose}>
      <div className="sheet-bar"><div><h2>Add an exercise</h2><p>Find a movement for your workout.</p></div><button type="button" className="ghost icon-button" aria-label="Close exercise picker" onClick={onClose}><Icon name="close" /></button></div>
      {exercisesQuery.error ? <p className="save-error" role="alert">{exercisesQuery.error}</p> : null}
      <label className="search-field"><Icon name="search" /><input ref={searchRef} aria-label="Search exercises" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search exercises, muscles or equipment" /></label>
      <ul className="pick-list">{filtered.map((exercise) => <li key={exercise.id}><button type="button" className="pick" onClick={() => onPick(exercise)}><ExerciseVisual exercise={exercise} /><span className="exercise-list-copy"><strong>{exercise.name}</strong><em>{exercise.equipment}</em></span><span className="pick-add"><Icon name="plus" /></span></button></li>)}</ul>
      {!filtered.length ? <p className="empty-state">No matches. Try a different exercise, muscle or equipment.</p> : null}
    </dialog>
  )
}
