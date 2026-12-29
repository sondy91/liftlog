import type { ProgressionSuggestion as Suggestion } from './progression'
import type { Units } from './types'
import { formatWeight } from './units'

export function ProgressionSuggestion({ suggestion, units, timed, onAccept, onDismiss }: {
  suggestion: Suggestion
  units: Units
  timed?: boolean
  onAccept: () => void
  onDismiss: () => void
}) {
  const effort = timed ? suggestion.seconds : suggestion.reps
  return (
    <section className="progression-card" aria-label="Progression suggestion">
      <strong>Suggestion only</strong>
      <p>{suggestion.reason}</p>
      <p className="hint">{formatWeight(suggestion.weightKg, units)}{effort != null ? ` × ${effort}${timed ? 's' : ''}` : ''}</p>
      <div className="row-btns">
        <button type="button" onClick={onAccept}>Use suggestion</button>
        <button type="button" className="ghost" onClick={onDismiss}>Dismiss</button>
      </div>
    </section>
  )
}
