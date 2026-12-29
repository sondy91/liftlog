import { useState } from 'react'
import { Icon } from './Icon'
import type { SetField } from './setInput'
import { setEffort } from './holds'
import type { SessionSet, Units } from './types'
import { kgToDisplay } from './units'

function NumberEntry({ value, onChange, label, integer, className }: {
  value: number | null
  onChange: (raw: string) => void
  label: string
  integer?: boolean
  className?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return <input className={className} aria-label={label} type="text" inputMode={integer ? 'numeric' : 'decimal'}
    autoComplete="off" value={draft ?? (value == null ? '' : String(value))} placeholder="—"
    onChange={(event) => { setDraft(event.target.value); onChange(event.target.value) }}
    onBlur={() => setDraft(null)} />
}

export function SetEntry({ set, index, units, current, timed, onField, onDone }: {
  set: SessionSet
  index: number
  units: Units
  current?: boolean
  timed?: boolean
  onField: (field: SetField, raw: string) => void
  onDone: () => void
}) {
  const effortField: SetField = timed ? 'seconds' : 'reps'
  return (
    <div className={`set ${set.done ? 'done' : current ? 'current' : ''}`}>
      <span className="set-n">{index + 1}</span>
      <NumberEntry className="set-weight" label={`Weight for set ${index + 1} (${units})`} value={set.weightKg == null ? null : kgToDisplay(set.weightKg, units)} onChange={(raw) => onField('weight', raw)} />
      <NumberEntry className="set-reps" label={`${timed ? 'Seconds' : 'Reps'} for set ${index + 1}`} integer value={setEffort(set, Boolean(timed))} onChange={(raw) => onField(effortField, raw)} />
      <select value={set.rir ?? ''} aria-label={`RIR for set ${index + 1}`} aria-describedby="rir-help" onChange={(event) => onField('rir', event.target.value)}>
        <option value="">—</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5+</option>
      </select>
      <button type="button" className="set-done" aria-pressed={set.done} aria-label={`${set.done ? 'Undo' : 'Complete'} set ${index + 1}`} onClick={onDone}><Icon name="check" /></button>
      <input className="set-note" aria-label={`Notes for set ${index + 1}`} value={set.notes ?? ''} placeholder="Set note" onChange={(event) => onField('notes', event.target.value)} />
      <input className="set-pain" aria-label={`Pain for set ${index + 1}`} value={set.pain ?? ''} placeholder="Pain" onChange={(event) => onField('pain', event.target.value)} />
    </div>
  )
}
