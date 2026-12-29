import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { db } from './db'
import { Icon } from './Icon'
import { formatDuration } from './duration'
import { compareSessionsNewestFirst, painNotes } from './performance'
import { sessionDurationMs, sessionVolume } from './progress'
import { deleteSession, startEmpty } from './session'
import type { Exercise, Session } from './types'
import { todayISO } from './units'
import { useLive } from './useLive'

export function HistoryPage() {
  const nav = useNavigate()
  const sessionsQuery = useLive(() => db.sessions.toArray(), [])
  const exercisesQuery = useLive(() => db.exercises.toArray(), [])
  const sessions = [...(sessionsQuery.value ?? [])].sort(compareSessionsNewestFirst)
  const exercises = exercisesQuery.value ?? []
  const completedCount = sessions.filter((session) => session.status === 'done').length
  const map = new Map(exercises.map((exercise: Exercise) => [exercise.id, exercise]))
  const pains = painNotes(sessions)
  const [logDate, setLogDate] = useState(todayISO)
  const [error, setError] = useState('')
  async function remove(session: Session) {
    if (!window.confirm('Delete this workout from history? This cannot be undone.')) return
    try {
      await deleteSession(session.id)
    } catch {
      setError('Could not delete this workout. Please try again.')
    }
  }
  async function logWorkout(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Pick a valid workout date.')
      return
    }
    try {
      const id = await startEmpty(date, false)
      nav(`/session/${id}`)
    } catch {
      setError('Could not start this log. Please try again.')
    }
  }
  return (
    <main className="page history-page">
      <header className="page-heading"><div><h1>Your training history.</h1><p>Your workouts, notes and progress in one place.</p></div><span className="count-chip">{completedCount} {completedCount === 1 ? 'workout' : 'workouts'} saved</span></header>
      {sessionsQuery.error || exercisesQuery.error ? <p className="save-error" role="alert">{sessionsQuery.error || exercisesQuery.error}</p> : null}
      {error ? <p className="save-error" role="alert">{error}</p> : null}
      <div className="history-log">
        <label className="block">Workout date<input type="date" value={logDate} onChange={(event) => setLogDate(event.target.value)} /></label>
        <div className="row-btns"><button type="button" onClick={() => void logWorkout(logDate)}><Icon name="calendar" />Log a workout</button><button type="button" className="ghost" onClick={() => void logWorkout(todayISO())}><Icon name="plus" />Log today without a timer</button></div>
      </div>
      <section className="pain-overview" aria-labelledby="pain-heading">
        <div className="section-heading"><h2 id="pain-heading">Pain notes</h2><span>{pains.length} {pains.length === 1 ? 'note' : 'notes'}</span></div>
        {pains.length ? <ul className="history">{pains.map((note, index) => (
          <li key={`${note.sessionId}-${note.exerciseId}-${index}`}>
            <Link to={`/session/${note.sessionId}`}>
              <span className="history-copy"><strong className="history-title">{map.get(note.exerciseId)?.name ?? 'Exercise'}</strong><span>{note.date} · {note.pain}</span></span>
              <Icon name="chevron" />
            </Link>
          </li>
        ))}</ul> : <p className="hint">No pain or discomfort notes yet. You can add them during a workout.</p>}
      </section>
      <ul className="history">{sessions.map((session) => {
        const date = new Date(`${session.date}T12:00:00`)
        const setsDone = session.items.reduce((total, item) => total + item.sets.filter((set) => set.done).length, 0)
        const duration = sessionDurationMs(session)
        const volume = sessionVolume(session, map)
        const validDate = Number.isFinite(date.getTime())
        return <li key={session.id}>
          <Link to={`/session/${session.id}`}>
            <span className="history-date-mark"><strong>{validDate ? date.getDate() : '—'}</strong><span>{validDate ? new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date) : session.date}</span></span>
            <span className="history-copy"><strong className="history-title">{names(session, map)}</strong><span>{session.items.length} {session.items.length === 1 ? 'exercise' : 'exercises'} / {setsDone} {setsDone === 1 ? 'set' : 'sets'} saved{duration != null ? ` · ${formatDuration(duration / 1000)}` : ''}{volume > 0 ? ` · vol ${Math.round(volume)}` : ''}</span>{session.status === 'in_progress' ? <span className="history-status">In progress</span> : null}</span><Icon name="chevron" />
          </Link>
          <button type="button" className="text-button discard-workout" onClick={() => void remove(session)}>Delete workout</button>
        </li>
      })}</ul>
      {!sessions.length ? <div className="empty-state"><Icon name="history" /><h2>Your story starts with one workout.</h2><p>Finish a session or log one you’ve already done.</p></div> : null}
    </main>
  )
}
function names(session: Session, map: Map<string, Exercise>): string {
  const names = session.items.map((item) => map.get(item.exerciseId)?.name).filter(Boolean)
  if (!names.length) return 'Blank workout'
  return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ')
}
