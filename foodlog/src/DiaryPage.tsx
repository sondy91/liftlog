import { useState } from 'react'
import { addWater, copyPreviousDay, markDay } from './db'
import { Icon, Modal } from './components'
import { fmt, localDate, MEALS, portionLabel, shiftDate, totalsFor } from './nutrition'
import type { DayRecord, DiaryEntry, Meal, NutrientKey, Nutrients } from './types'

export function DiaryPage({ entries, day, targets, date, onDate, onAdd, onEdit, onNutrients, onSettings, notify }: {
  entries: DiaryEntry[]; day?: DayRecord; targets: Nutrients; date: string; onDate: (date: string) => void;
  onAdd: (meal: Meal, scan?: boolean) => void; onEdit: (entry: DiaryEntry) => void;
  onNutrients: () => void; onSettings: () => void; notify: (message: string) => void
}) {
  const [copyOpen, setCopyOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const totals = totalsFor(entries)
  const today = localDate()
  const calories = totals.calories, target = targets.calories
  const hasMissing = entries.length > calories.known
  async function action(work: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    try { await work() } catch { notify('Could not save this change. Try again.') } finally { setBusy(false) }
  }
  return <div className="diary-layout"><section className="diary-main">
    <header className="page-title"><div><p className="eyebrow">Your daily food diary</p><h1>{date === today ? 'Today' : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00`))}</h1></div><button className="scan-shortcut secondary" onClick={() => onAdd('Snacks', true)}><Icon name="scan" />Scan food</button></header>
    <div className="date-strip"><button className="icon-button" aria-label="Previous day" onClick={() => onDate(shiftDate(date, -1))}><Icon name="back" /></button><label className="date-label"><span>{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${date}T12:00:00`))}</span><input type="date" aria-label="Diary date" value={date} onChange={(e) => { if (e.target.value) onDate(e.target.value) }} /></label><button className="icon-button" aria-label="Next day" onClick={() => onDate(shiftDate(date, 1))}><Icon name="next" /></button>{date !== today && <button className="text-button" onClick={() => onDate(today)}>Today</button>}</div>
    <section className="energy-panel" aria-label="Daily energy"><div><p>Energy recorded</p><div className="energy-value">{entries.length && !calories.known ? '—' : fmt(calories.value, 0)}<span>kcal</span></div><p className="energy-note">{!entries.length ? 'A fresh page for your day.' : hasMissing ? `${entries.length - calories.known} food${entries.length - calories.known === 1 ? '' : 's'} missing energy data` : `${entries.length} food${entries.length === 1 ? '' : 's'} logged`}</p></div>
      <div className="energy-goal">{target ? <><strong>{fmt(Math.abs(target - calories.value), 0)}</strong><span>kcal {target >= calories.value ? 'remaining' : 'over target'}</span><small>Target {fmt(target, 0)} kcal</small></> : <><span>Your targets,<br />your choice.</span><button onClick={onSettings}>Set targets</button></>}</div>
      {target && <div className="energy-track"><span style={{ width: `${Math.min(100, calories.value / target * 100)}%` }} /></div>}
    </section>
    <section className="macro-summary" aria-label="Daily macros">{(['protein', 'carbs', 'fat'] as NutrientKey[]).map((key) => <button key={key} className={`macro ${key}`} onClick={onNutrients}><span>{key === 'protein' ? 'Protein' : key === 'carbs' ? 'Carbs' : 'Fat'}</span><strong>{entries.length && !totals[key].known ? '—' : fmt(totals[key].value)}<small>g</small></strong><div className="macro-track"><span style={{ width: `${targets[key] ? Math.min(100, totals[key].value / targets[key]! * 100) : 0}%` }} /></div><small>{totals[key].known < totals[key].total ? 'Some data missing' : targets[key] ? `${fmt(targets[key]!)} g target` : 'No target set'}</small></button>)}</section>
    <div className="section-heading"><h2>Your meals</h2><button className="text-button" onClick={() => setCopyOpen(true)}>Copy previous day</button></div>
    <div className="meals">{MEALS.map((meal, i) => {
      const items = entries.filter((e) => e.meal === meal)
      const subtotal = totalsFor(items)
      return <section className="meal" key={meal}><header><div className="meal-title"><span className={`meal-symbol meal-${i}`} aria-hidden="true">{['◒', '◉', '☾', '✦'][i]}</span><div><h3>{meal}</h3>{!!items.length && <p>{subtotal.calories.known ? fmt(subtotal.calories.value, 0) : '—'} kcal <span>· {subtotal.protein.known ? fmt(subtotal.protein.value) : '—'} g protein</span></p>}</div></div><button className="meal-add" aria-label={`Add food to ${meal}`} onClick={() => onAdd(meal)}><Icon name="plus" size={18} /><span>Add food</span></button></header>
        {items.length ? <ul className="diary-items">{items.map((entry) => <li key={entry.id}><button onClick={() => onEdit(entry)}><div><strong>{entry.food.name}</strong><small>{portionLabel(entry.food, entry.portion)}{entry.food.brand ? ` · ${entry.food.brand}` : ''}</small></div><span>{entry.nutrients.calories === undefined ? '—' : fmt(entry.nutrients.calories, 0)}<small>kcal</small></span></button></li>)}</ul> : <p className="meal-empty">Nothing logged yet.</p>}
      </section>
    })}</div>
    <button className={`complete-day ${day?.complete ? 'is-complete' : ''}`} disabled={!entries.length || busy} onClick={() => void action(() => markDay(date, !day?.complete))}><Icon name="check" />{day?.complete ? 'Day complete · tap to reopen' : 'Mark day complete'}</button><p className="muted small centered">Complete days can be included in your weekly averages.</p>
  </section>
  <aside className="diary-aside"><section className="aside-panel"><div className="section-heading"><h2>Beyond macros</h2><Icon name="leaf" /></div><p className="muted">The details that matter to you.</p>
    {(['fiber', 'sodium', 'potassium', 'calcium', 'iron', 'vitaminC'] as NutrientKey[]).map((key, i) => <div className="pinned-nutrient" key={key}><div><span>{['Fiber', 'Sodium', 'Potassium', 'Calcium', 'Iron', 'Vitamin C'][i]}</span><small>{totals[key].total && totals[key].known < totals[key].total ? `${totals[key].total - totals[key].known} food${totals[key].total - totals[key].known === 1 ? '' : 's'} missing data` : totals[key].known ? 'Recorded total' : 'No data yet'}</small></div><strong>{totals[key].known ? fmt(totals[key].value) : '—'}<small>{key === 'fiber' ? 'g' : 'mg'}</small></strong></div>)}
    <button className="secondary full" onClick={onNutrients}>View all 26 nutrients</button></section>
    <section className="water-panel"><div><Icon name="water" /><h2>Water</h2><strong>{fmt((day?.waterMl ?? 0) / 1000, 2)} <small>L</small></strong></div><div className="water-actions"><button className="secondary" disabled={busy || !day?.waterMl} aria-label="Remove 250 mL water" onClick={() => void action(() => addWater(date, -250))}>−250 mL</button><button disabled={busy} onClick={() => void action(() => addWater(date, 250))}>+250 mL</button></div><p className="small muted">Drinking water logged separately from food.</p></section>
    <section className="quiet-note"><Icon name="book" /><p>Some labels only tell part of the story. Missing nutrients stay unknown.</p></section>
  </aside>
  {copyOpen && <Modal title="Copy previous day" onClose={() => setCopyOpen(false)}><p>Add all foods from {shiftDate(date, -1)} to {date}? Your current foods will stay, so this can create duplicates.</p><button className="primary full" disabled={busy} onClick={() => void action(async () => { const count = await copyPreviousDay(date); setCopyOpen(false); notify(count ? `${count} foods copied. Portions and nutrition snapshots preserved.` : 'No foods were logged on the previous day.') })}>{busy ? 'Copying…' : 'Copy foods'}</button></Modal>}
  </div>
}


