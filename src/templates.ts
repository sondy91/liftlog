import { db } from './db'
import { nid } from './id'
import type { Template, TemplateItem } from './types'

export function emptyTemplateItem(exerciseId: string, restSec = 90): TemplateItem {
  return { exerciseId, sets: 3, targetReps: 8, targetRepsMin: 8, targetRepsMax: 10, restSec }
}

export async function saveTemplate(template: Template): Promise<void> {
  const name = template.name.trim()
  if (!name) throw new Error('Give this workout a name.')
  if (!template.items.length) throw new Error('Add at least one exercise.')
  for (const item of template.items) {
    if (!Number.isInteger(item.sets) || item.sets <= 0) throw new Error('Each exercise needs at least one set.')
    const min = item.targetRepsMin ?? item.targetReps
    const max = item.targetRepsMax ?? item.targetReps
    if (!Number.isInteger(min) || !Number.isInteger(max) || min <= 0 || max < min) {
      throw new Error('Rep ranges need a minimum and a maximum, with the maximum at least as large.')
    }
  }
  await db.templates.put({
    ...template,
    name,
    items: template.items.map((item) => ({
      ...item,
      targetReps: item.targetRepsMax ?? item.targetReps,
    })),
    updatedAt: Date.now(),
  })
}

export function blankTemplate(): Template {
  return { id: nid(), name: 'New workout', items: [], updatedAt: Date.now() }
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.templates.delete(id)
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const next = index + direction
  if (next < 0 || next >= items.length) return items
  const copy = items.slice()
  const [row] = copy.splice(index, 1)
  copy.splice(next, 0, row)
  return copy
}
