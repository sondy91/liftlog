import { useState } from 'react'
import { Icon } from './Icon'
import type { SessionSet, Units } from './types'
import { kgToDisplay } from './units'

function NumberEntry({ value, onChange, label, integer }: {
  value: number | null
  onChange: (raw: string) => void
  label: string
  integer?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return <input aria-label={label} type="number" min={0} step={integer ? 1 : 'any'}
    inputMode={integer ? 'numeric' : 'decimal'} value={draft ?? value ?? ''} placeholder="—"
    onChange={(event) => { setDraft(event.target.value); onChange(event.target.value) }}
    onBlur={() => setDraft(null)} />
}

export function SetEntry({ set, index, units, current, onField, onDone }: {
  set: SessionSet
  index: number
  units: Units
  current?: boolean
  onField: (field: 'reps' | 'weight' | 'rir', raw: string) => void
  onDone: () => void
}) {
  return (
    <div className={`set ${set.done ? 'done' : current ? 'current' : ''}`}>
      <span className="set-n">{index + 1}</span>
      <NumberEntry label={`Weight for set ${index + 1} (${units})`} value={set.weightKg == null ? null : kgToDisplay(set.weightKg, units)} onChange={(raw) => onField('weight', raw)} />
      <NumberEntry label={`Reps for set ${index + 1}`} integer value={set.reps} onChange={(raw) => onField('reps', raw)} />
      <select value={set.rir ?? ''} aria-label={`RIR for set ${index + 1}`} aria-describedby="rir-help" onChange={(event) => onField('rir', event.target.value)}>
        <option value="">—</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5+</option>
      </select>
      <button type="button" className="set-done" aria-pressed={set.done} aria-label={`${set.done ? 'Undo' : 'Complete'} set ${index + 1}`} onClick={onDone}><Icon name="check" /></button>
    </div>
  )
}
