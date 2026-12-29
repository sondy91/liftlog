export type SetField = 'reps' | 'weight' | 'rir' | 'seconds' | 'notes' | 'pain'

export type ParsedSetField =
  | { status: 'empty' }
  | { status: 'value'; value: number }
  | { status: 'incomplete' }
  | { status: 'invalid' }

const INTEGER_FIELDS = new Set<SetField>(['reps', 'rir', 'seconds'])

export function parseSetField(field: SetField, raw: string): ParsedSetField {
  const trimmed = raw.trim()
  if (trimmed === '') return { status: 'empty' }
  if (trimmed === '.' || trimmed === '-' || trimmed === '-.') return { status: 'incomplete' }
  if (INTEGER_FIELDS.has(field)) {
    if (!/^\d+$/.test(trimmed)) return { status: 'invalid' }
    const value = Number(trimmed)
    if (!Number.isInteger(value) || value < 0) return { status: 'invalid' }
    if (field === 'rir' && value > 5) return { status: 'invalid' }
    return { status: 'value', value }
  }
  if (!/^\d*\.?\d*$/.test(trimmed) || trimmed === '.') return { status: 'invalid' }
  if (trimmed.endsWith('.')) return { status: 'incomplete' }
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) return { status: 'invalid' }
  return { status: 'value', value }
}

export function shouldPersistSetField(parsed: ParsedSetField): parsed is { status: 'empty' } | { status: 'value'; value: number } {
  return parsed.status === 'empty' || parsed.status === 'value'
}

export function persistableSetValue(field: SetField, raw: string): number | null | undefined {
  const parsed = parseSetField(field, raw)
  if (!shouldPersistSetField(parsed)) return undefined
  return parsed.status === 'empty' ? null : parsed.value
}
