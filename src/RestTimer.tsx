import { useEffect, useState } from 'react'
import { changeCountdown, countdownRemaining, createCountdown, tickCountdown, type CountdownAction } from './countdown'
import { Icon } from './Icon'

function fmt(sec: number): string {
  const seconds = Math.max(0, Math.ceil(sec))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function RestTimer({ durationSec }: { durationSec: number }) {
  const [timer, setTimer] = useState(() => createCountdown(durationSec, Date.now()))
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (timer.phase !== 'running') return
    const interval = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      setTimer((current) => tickCountdown(current, time))
    }, 200)
    return () => window.clearInterval(interval)
  }, [timer.phase, timer.deadline])

  useEffect(() => {
    if (timer.phase !== 'finished') return
    try { navigator.vibrate?.(200) } catch { /* unavailable */ }
  }, [timer.phase])

  function act(action: CountdownAction) {
    const time = Date.now()
    setNow(time)
    setTimer((current) => changeCountdown(current, action, time))
  }

  const running = timer.phase === 'running'
  const paused = timer.phase === 'paused'
  const finished = timer.phase === 'finished'
  const heading = finished ? 'Ready for your next set'
    : paused ? 'Rest paused'
    : timer.phase === 'stopped' ? 'Rest stopped'
    : timer.phase === 'ready' ? 'Ready to start'
    : 'Take a breather'

  return (
    <div className={`timer ${finished ? 'timer-done' : ''} ${!running && !finished ? 'timer-paused' : ''}`}>
      <div className="timer-copy"><span><Icon name="clock" />{heading}</span><div className="timer-readout" role="timer" aria-label="Rest remaining">{finished ? 'Rest complete' : fmt(countdownRemaining(timer, now) / 1000)}</div></div>
      <div className="timer-actions">
        {running ? <button type="button" onClick={() => act('pause')}><Icon name="pause" />Pause</button>
          : paused ? <button type="button" onClick={() => act('resume')}><Icon name="play" />Resume</button>
          : <button type="button" onClick={() => act('start')}><Icon name="play" />Start</button>}
        {running || paused ? <button type="button" onClick={() => act('stop')}><Icon name="stop" />Stop</button> : null}
        <button type="button" className="ghost" onClick={() => act('reset')}><Icon name="reset" />Reset</button>
      </div>
    </div>
  )
}

export function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  return <span className="elapsed"><Icon name="clock" />{fmt(Math.floor((now - startedAt) / 1000))}</span>
}
