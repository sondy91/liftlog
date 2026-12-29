export type Countdown = {
  phase: 'running' | 'paused' | 'stopped' | 'ready' | 'finished'
  durationMs: number
  remainingMs: number
  deadline: number | null
}

export type CountdownAction = 'start' | 'pause' | 'resume' | 'stop' | 'reset' | 'skip' | 'add' | 'subtract'

export const REST_ADJUST_MS = 15_000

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
  if (action === 'stop' || action === 'skip') {
    return { ...timer, phase: 'stopped', remainingMs: 0, deadline: null }
  }
  if (action === 'reset') return { ...timer, phase: 'ready', remainingMs: timer.durationMs, deadline: null }
  if (action === 'start') return createCountdown(timer.durationMs / 1000, now)
  const current = tickCountdown(timer, now)
  if (action === 'pause' && current.phase === 'running') {
    return { ...current, phase: 'paused', remainingMs: countdownRemaining(current, now), deadline: null }
  }
  if (action === 'resume' && current.phase === 'paused') {
    return { ...current, phase: 'running', deadline: now + current.remainingMs }
  }
  if (action === 'add' || action === 'subtract') {
    return adjustCountdown(current, action === 'add' ? REST_ADJUST_MS : -REST_ADJUST_MS, now)
  }
  return current
}

export function adjustCountdown(timer: Countdown, deltaMs: number, now: number): Countdown {
  const current = tickCountdown(timer, now)
  if (current.phase === 'stopped') return current
  const remaining = Math.max(0, countdownRemaining(current, now) + deltaMs)
  if (current.phase === 'finished') {
    if (deltaMs <= 0) return current
    return {
      ...current,
      phase: 'running',
      remainingMs: remaining,
      durationMs: current.durationMs + deltaMs,
      deadline: now + remaining,
    }
  }
  if (remaining === 0) {
    return { ...current, phase: 'finished', remainingMs: 0, deadline: null }
  }
  if (current.phase === 'running') {
    return {
      ...current,
      remainingMs: remaining,
      durationMs: Math.max(current.durationMs, remaining),
      deadline: now + remaining,
    }
  }
  return {
    ...current,
    remainingMs: remaining,
    durationMs: Math.max(current.durationMs, remaining),
    deadline: null,
  }
}
