import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import type { PreviousPerformance as Performance } from './performance'
import type { Units } from './types'
import { formatWeight } from './units'

export function PreviousPerformance({ performance, units }: { performance: Performance | null; units: Units }) {
  if (!performance) return <p className="first-time"><Icon name="history" />Your first time logging this exercise. Start with a load that feels manageable.</p>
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
