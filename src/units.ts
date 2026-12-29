import type { Units } from './types'

export const LB_PER_KG = 2.2046226218

export function sameDisplayedWeight(previousKg: number | null, nextKg: number | null, units: Units): boolean {
  if (previousKg == null && nextKg == null) return true
  if (previousKg == null || nextKg == null) return false
  return trimNum(kgToDisplay(previousKg, units)) === trimNum(kgToDisplay(nextKg, units))
}

export function kgToDisplay(kg: number, units: Units): number {
  if (units === 'lb') return Math.round(kg * LB_PER_KG * 10) / 10
  return Math.round(kg * 10) / 10
}

export function displayToKg(value: number, units: Units): number {
  if (units === 'lb') return value / LB_PER_KG
  return value
}

export function formatWeight(kg: number | null, units: Units): string {
  if (kg == null) return '—'
  const n = kgToDisplay(kg, units)
  return `${trimNum(n)} ${units}`
}

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const total = cm / 2.54
  const ft = Math.floor(total / 12)
  const inch = Math.round(total - ft * 12)
  if (inch === 12) return { ft: ft + 1, inch: 0 }
  return { ft, inch }
}

export function ftInToCm(ft: number, inch: number): number {
  return (ft * 12 + inch) * 2.54
}

export function trimNum(n: number): string {
  return String(Math.round(n * 10) / 10)
}

export function todayISO(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
