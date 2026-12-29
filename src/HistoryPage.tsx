import { Link, useNavigate } from 'react-router-dom'
import { db } from './db'
import { Icon } from './Icon'
import { startEmpty } from './session'
import type { Exercise, Session } from './types'
import { todayISO } from './units'
import { useLive } from './useLive'

export function HistoryPage() {
  const nav = useNavigate()
  const sessions = useLive(() => db.sessions.orderBy('date').reverse().toArray(), []) ?? []
  const exercises = useLive(() => db.exercises.toArray(), []) ?? []
  const completedCount = sessions.filter((session) => session.status === 'done').length
  const map = new Map(exercises.map((exercise: Exercise) => [exercise.id, exercise]))
  async function past() {
    const date = window.prompt('Date (YYYY-MM-DD)', todayISO())
    if (!date) return
    const id = await startEmpty(date, false)
    nav(`/session/${id}`)
  }
  return (
    <main className="page history-page">
      <header className="page-heading"><div><h1>Your training history.</h1><p>Your workouts, notes and progress in one place.</p></div><span className="count-chip">{completedCount} {completedCount === 1 ? 'workout' : 'workouts'} saved</span></header>
      <div className="row-btns"><button type="button" onClick={() => void past()}><Icon name="calendar" />Log an older workout</button><button type="button" className="ghost" onClick={async () => { const id = await startEmpty(todayISO(), false); nav(`/session/${id}`) }}><Icon name="plus" />Log today without a timer</button></div>
      <ul className="history">{sessions.map((session) => {
        const date = new Date(`${session.date}T12:00:00`)
        const setsDone = session.items.reduce((total, item) => total + item.sets.filter((set) => set.done).length, 0)
        const validDate = Number.isFinite(date.getTime())
        return <li key={session.id}><Link to={`/session/${session.id}`}>
          <span className="history-date-mark"><strong>{validDate ? date.getDate() : '—'}</strong><span>{validDate ? new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date) : session.date}</span></span>
          <span className="history-copy"><strong className="history-title">{names(session, map)}</strong><span>{session.items.length} {session.items.length === 1 ? 'exercise' : 'exercises'} / {setsDone} {setsDone === 1 ? 'set' : 'sets'} saved</span>{session.status === 'in_progress' ? <span className="history-status">In progress</span> : null}</span><Icon name="chevron" />
        </Link></li>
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
