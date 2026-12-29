import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from './db'
import { sessionProgress, templateDurationSec } from './duration'
import { Icon } from './Icon'
import { compareSessionsNewestFirst } from './performance'
import { discardInProgress, startEmpty, startFromTemplate } from './session'
import type { Exercise, Template } from './types'
import { useLive } from './useLive'

export function HomePage() {
  const nav = useNavigate()
  const templatesQuery = useLive(() => db.templates.toArray(), [])
  const exercisesQuery = useLive(() => db.exercises.toArray(), [])
  const liveQuery = useLive(() => db.sessions.where('status').equals('in_progress').first(), [])
  const lastQuery = useLive(() => db.sessions.where('status').equals('done').toArray().then((sessions) => sessions.sort(compareSessionsNewestFirst)[0]), [])
  const profileQuery = useLive(() => db.profile.get('solo'), [])
  const templates = templatesQuery.value ?? []
  const exercises = exercisesQuery.value ?? []
  const live = liveQuery.value
  const last = lastQuery.value
  const paceFactor = profileQuery.value?.paceFactor
  const queryError = templatesQuery.error || exercisesQuery.error || liveQuery.error || lastQuery.error || profileQuery.error
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const map = new Map(exercises.map((exercise: Exercise) => [exercise.id, exercise]))
  const progress = live ? sessionProgress(live) : null

  async function start(template?: Template) {
    if (starting) return
    if (live) {
      const resume = window.confirm('You already have a workout in progress. Resume it?')
      if (resume) nav(`/session/${live.id}`)
      return
    }
    setStarting(true)
    setError('')
    try {
      const id = template ? await startFromTemplate(template) : await startEmpty()
      nav(`/session/${id}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not start your workout. Please try again.')
      setStarting(false)
    }
  }

  async function discardLive() {
    if (!live) return
    if (!window.confirm('Discard this in-progress workout? Logged sets will be deleted.')) return
    try {
      await discardInProgress(live.id)
      setError('')
    } catch {
      setError('Could not discard this workout. Please try again.')
    }
  }

  return (
    <main className="page home-page">
      <header className="page-heading home-heading">
        <div><h1>Let’s get stronger.</h1><p>Pick a workout. Take it one set at a time.</p></div>
        <div className="date-chip"><Icon name="calendar" />{new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</div>
      </header>
      {queryError ? <p className="save-error" role="alert">{queryError}</p> : null}
      {error ? <p className="save-error" role="alert">{error}</p> : null}
      {live && progress ? (
        <div className="resume-block">
          <button type="button" className="resume" onClick={() => nav(`/session/${live.id}`)}>
            <span className="resume-icon"><Icon name="play" /></span>
            <span><strong>Pick up where you left off</strong><span>{templates.find((template) => template.id === live.templateId)?.name ?? 'Your workout'}<span className="resume-count">{progress.setsDone} of {progress.setsTotal} sets saved</span></span></span>
            <Icon name="arrow" />
          </button>
          <button type="button" className="text-button discard-workout" onClick={() => void discardLive()}>Discard workout</button>
        </div>
      ) : null}
      <section aria-labelledby="plans-heading">
        <div className="section-heading"><h2 id="plans-heading">Your workouts</h2><span>{templates.length} {templates.length === 1 ? 'plan' : 'plans'}</span></div>
        <button type="button" className="ghost new-plan" onClick={() => nav('/plans/new')}><Icon name="plus" />New plan</button>
        <div className="plan-grid">
          {templates.map((template, index) => (
            <article className={`plan-card plan-color-${index % 3}`} key={template.id}>
              <div className="plan-top"><span className="plan-symbol"><Icon name="exercises" /></span><span className="duration-chip"><Icon name="clock" />~{Math.ceil(templateDurationSec(template, map, paceFactor) / 60)} min</span></div>
              <h3>{template.name}</h3>
              <p className="plan-meta"><span>{template.items.length} {template.items.length === 1 ? 'exercise' : 'exercises'}</span><span>{template.items.reduce((total, item) => total + item.sets, 0)} sets</span></p>
              <ul className="plan-exercises">{template.items.slice(0, 3).map((item, itemIndex) => <li key={`${item.exerciseId}-${itemIndex}`}>{map.get(item.exerciseId)?.name ?? 'Exercise'}</li>)}</ul>
              {template.items.length > 3 ? <p className="plan-more">+ {template.items.length - 3} more exercises</p> : null}
              <div className="plan-actions">
                <button type="button" className="plan-start" disabled={starting} onClick={() => void start(template)}>Start workout<Icon name="arrow" /></button>
                <button type="button" className="ghost plan-edit" onClick={() => nav(`/plans/${template.id}`)}>Edit</button>
              </div>
            </article>
          ))}
        </div>
        {templates.length === 0 ? <p className="hint">No saved plans yet. Start a blank workout and add your exercises.</p> : null}
      </section>
      <button type="button" className="blank-workout" disabled={starting} onClick={() => void start()}>
        <span className="blank-icon"><Icon name="plus" /></span><span><strong>Do your own thing</strong><span>Start a blank workout and build as you go.</span></span><Icon name="arrow" />
      </button>
      {last ? <div className="last-workout"><Icon name="history" /><span>Last workout<strong>{last.date}</strong></span><span>{last.items.length} {last.items.length === 1 ? 'exercise' : 'exercises'}</span><span>{last.items.reduce((total, item) => total + item.sets.filter((set) => set.done).length, 0)} sets saved</span></div> : null}
      <p className="local-footer"><Icon name="shield" />Your training stays yours. Everything saves on this device.</p>
    </main>
  )
}
