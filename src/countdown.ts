export type Countdown = {
  phase: 'running' | 'paused' | 'stopped' | 'ready' | 'finished'
  durationMs: number
  remainingMs: number
  deadline: number | null
}

export type CountdownAction = 'start' | 'pause' | 'resume' | 'stop' | 'reset'

export function createCountdown(seconds: number, now: number): Countdown {
  const durationMs = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds * 1000)) : 0
  return {
    phase: durationMs > 0 ? 'running' : 'finished',
    durationMs,
    remainingMs: durationMs,
    deadline: durationMs > 0 ? now + durationMs : null,
  }
}

export function countdownRemaining(timer: Countdown, now: number): number {
  return Math.max(0, timer.phase === 'running' && timer.deadline != null
    ? timer.deadline - now
    : timer.remainingMs)
}

export function tickCountdown(timer: Countdown, now: number): Countdown {
  return timer.phase === 'running' && countdownRemaining(timer, now) === 0
    ? { ...timer, phase: 'finished', remainingMs: 0, deadline: null }
    : timer
}

export function changeCountdown(timer: Countdown, action: CountdownAction, now: number): Countdown {
  if (action === 'stop') return { ...timer, phase: 'stopped', remainingMs: 0, deadline: null }
  if (action === 'reset') return { ...timer, phase: 'ready', remainingMs: timer.durationMs, deadline: null }
  if (action === 'start') return createCountdown(timer.durationMs / 1000, now)
  const current = tickCountdown(timer, now)
  if (action === 'pause' && current.phase === 'running') {
    return { ...current, phase: 'paused', remainingMs: countdownRemaining(current, now), deadline: null }
  }
  if (action === 'resume' && current.phase === 'paused') {
    return { ...current, phase: 'running', deadline: now + current.remainingMs }
  }
  return current
}
