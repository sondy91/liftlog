import { useState } from 'react'
import { Icon, Modal, NutrientTable } from './components'
import { fmt, NUTRIENTS, portionLabel, shiftDate, totalsFor } from './nutrition'
import type { DayRecord, DiaryEntry, NutrientKey, Nutrients } from './types'

export function ReportsPage({ allEntries, days, targets, date, onTargets }: { allEntries: DiaryEntry[]; days: DayRecord[]; targets: Nutrients; date: string; onTargets: () => void }) {
  const [period, setPeriod] = useState<'day' | 'week'>('day')
  const [completeOnly, setCompleteOnly] = useState(true)
  const [selected, setSelected] = useState<NutrientKey | null>(null)
  const dates = Array.from({ length: 7 }, (_, i) => shiftDate(date, i - 6))
  const completeDates = new Set(days.filter((d) => d.complete).map((d) => d.date))
  const loggedDates = new Set(allEntries.map((entry) => entry.date))
  const included = period === 'day' ? [date] : dates.filter((d) => completeOnly ? completeDates.has(d) : loggedDates.has(d))
  const entries = allEntries.filter((entry) => included.includes(entry.date))
  const totals = totalsFor(entries)
  const selectedNutrient = NUTRIENTS.find((n) => n.key === selected)
  const contributors = selected ? entries.filter((e) => e.nutrients[selected] !== undefined).sort((a, b) => b.nutrients[selected]! - a.nutrients[selected]!) : []
  return <section className="report-page"><header className="page-title"><div><p className="eyebrow">A closer look at your food</p><h1>Nutrients</h1></div><button className="secondary" onClick={onTargets}>Edit targets</button></header>
    <div className="report-controls"><div className="segmented" aria-label="Report period"><button className={period === 'day' ? 'active' : ''} onClick={() => setPeriod('day')}>Day</button><button className={period === 'week' ? 'active' : ''} onClick={() => setPeriod('week')}>7-day average</button></div><span className="muted small">{period === 'day' ? date : `${dates[0]} to ${date}`}</span></div>
    {period === 'week' && <><label className="check-label"><input type="checkbox" checked={completeOnly} onChange={(e) => setCompleteOnly(e.target.checked)} />Include complete days only</label><p className="muted small">Average across {included.length} {completeOnly ? 'complete' : 'logged'} day{included.length === 1 ? '' : 's'}. Blank days are excluded.</p></>}
    <div className="report-intro"><Icon name="leaf" /><p>These are <strong>recorded amounts</strong>. A missing field is unknown, not zero. Tap any nutrient to see its food sources.</p></div>
    {period === 'week' && <div className="week-chart" aria-label="Recorded energy for the last seven days">{dates.map((d) => {
      const items = allEntries.filter((entry) => entry.date === d), total = totalsFor(items).calories
      const max = Math.max(1, ...dates.map((day) => totalsFor(allEntries.filter((entry) => entry.date === day)).calories.value))
      return <div className={`chart-column ${included.includes(d) ? '' : 'excluded'}`} key={d}><small>{total.known ? fmt(total.value, 0) : '—'}</small><div className="chart-bar-area"><span style={{ height: `${total.value / max * 100}%` }} /></div><span>{new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(`${d}T12:00:00`))}</span><small>{completeDates.has(d) ? '✓' : '—'}</small></div>
    })}</div>}
    {period === 'week' && !included.length ? <div className="empty-state"><Icon name="chart" size={40} /><h2>No complete days yet</h2><p>Mark a logged day complete in your diary, or turn off the filter to include all logged days.</p></div> : <NutrientTable totals={totals} targets={targets} divisor={Math.max(1, included.length)} onNutrient={setSelected} />}
    {selectedNutrient && selected && <Modal title={`${selectedNutrient.label} sources`} onClose={() => setSelected(null)}><p className="muted">Food contributions {period === 'week' ? 'across the included days, before averaging' : 'for the selected day'}.</p><p className="contribution-total">{fmt(totals[selected].value)} <small>{selectedNutrient.unit} recorded</small></p>
      {contributors.length ? <ul className="contributor-list">{contributors.map((entry) => <li key={entry.id}><div><strong>{entry.food.name}</strong><small>{period === 'week' ? `${entry.date} · ` : ''}{portionLabel(entry.food, entry.portion)}</small></div><span>{fmt(entry.nutrients[selected]!)} {selectedNutrient.unit}</span></li>)}</ul> : <p>No logged food reports this nutrient.</p>}
      {!!(totals[selected].total - totals[selected].known) && <p className="notice">{totals[selected].total - totals[selected].known} food(s) do not report {selectedNutrient.label.toLowerCase()}. Their contribution is unknown.</p>}
    </Modal>}
  </section>
}
