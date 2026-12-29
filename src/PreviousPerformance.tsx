import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import type { PreviousPerformance as Performance } from './performance'
import type { Units } from './types'
import { formatWeight } from './units'

export function PreviousPerformance({ performance, units }: { performance: Performance | null; units: Units }) {
  if (!performance) {
    return (
      <details className="previous-performance first-time-guide">
        <summary><Icon name="history" /><span><strong>First time with this lift</strong><span>Find a starting weight you can control.</span></span><Icon name="chevron" /></summary>
        <div className="previous-expanded">
          <p>Start lighter than you think you need. The first goal is clean reps, not a hard set.</p>
          <ol>
            <li>Pick a light dumbbell, an empty bar, or a low machine pin.</li>
            <li>Do the planned reps. You should feel you could still do about 3 more good reps.</li>
            <li>If the last reps slow down a lot, your form changes, or anything hurts, stop and go lighter next set.</li>
            <li>If every rep looks the same and still feels easy, add a small amount next time.</li>
          </ol>
          <p className="hint">Leave the weight blank until you know what you used. Bodyweight moves can stay blank.</p>
        </div>
      </details>
    )
  }
  const sameWeight = performance.sets.every((set) => set.weightKg === performance.sets[0].weightKg)
  return (
    <details className="previous-performance">
      <summary><Icon name="history" /><span><strong>Last time</strong><span>{sameWeight ? `${formatWeight(performance.sets[0].weightKg, units)} × ${performance.sets.map((set) => set.reps).join(' / ')} reps` : performance.sets.map((set) => `${formatWeight(set.weightKg, units)} × ${set.reps}`).join(', ')}</span></span><Icon name="chevron" /></summary>
      <div className="previous-expanded">
        <p className="hint">{performance.date}</p>
        <table><thead><tr><th>Set</th><th>Weight</th><th>Reps</th><th>RIR</th></tr></thead><tbody>
          {performance.sets.map((set, index) => <tr key={index}><td>{index + 1}</td><td>{formatWeight(set.weightKg, units)}</td><td>{set.reps}</td><td>{set.rir === 5 ? '5+' : set.rir ?? '—'}</td></tr>)}
        </tbody></table>
        <Link to={`/session/${performance.sessionId}`}>View that workout<Icon name="arrow" /></Link>
      </div>
    </details>
  )
}
