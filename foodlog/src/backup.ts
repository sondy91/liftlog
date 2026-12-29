import { db } from './db'
import { MEALS, NUTRIENTS, portionFactor, scaleNutrients, validDate } from './nutrition'
import type { FoodBackup, Food, Nutrients, Portion } from './types'

type Row = Record<string, unknown>
const row = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
const positive = (v: unknown) => number(v) && v > 0
const text = (v: unknown): v is string => typeof v === 'string'
const optionalText = (v: unknown) => v === undefined || text(v)
const keys = new Set<string>(NUTRIENTS.map(({ key }) => key))
export function validNutrients(v: unknown): v is Nutrients {
  return row(v) && Object.entries(v).every(([key, amount]) => keys.has(key) && number(amount))
}
function portion(v: unknown): v is Portion {
  return row(v) && positive(v.quantity) && ['g', 'ml', 'serving', 'oz'].includes(String(v.unit))
}
function food(v: unknown, depth = 0): v is Food {
  return depth <= 8 && row(v) && text(v.id) && !!v.id && text(v.name) && !!v.name.trim() && text(v.brand) &&
    optionalText(v.barcode) && (v.barcode === undefined || /^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(String(v.barcode))) &&
    positive(v.basis) && ['g', 'ml', 'serving'].includes(String(v.unit)) && text(v.servingLabel) &&
    (v.servingAmount === undefined || positive(v.servingAmount)) && validNutrients(v.nutrients) &&
    ['usda', 'manual', 'openfoodfacts', 'recipe'].includes(String(v.source)) && optionalText(v.sourceUrl) &&
    (v.sourceUrl === undefined || /^https:\/\//.test(String(v.sourceUrl))) && optionalText(v.sourceNote) &&
    typeof v.favorite === 'boolean' && number(v.updatedAt) && (v.lastPortion === undefined || portion(v.lastPortion)) &&
    (v.ingredients === undefined || (Array.isArray(v.ingredients) && v.ingredients.every((i) => row(i) && food(i.food, depth + 1) && portion(i.portion))))
}
function table(value: unknown, predicate: (v: Row) => boolean, key = 'id'): boolean {
  if (!Array.isArray(value)) return false
  const ids = new Set<string>()
  return value.every((v) => {
    if (!row(v) || !text(v[key]) || !v[key] || ids.has(v[key]) || !predicate(v)) return false
    ids.add(v[key]); return true
  })
}
function entry(v: Row) {
  if (!validDate(v.date) || !MEALS.includes(v.meal as never) || !food(v.food) || v.foodId !== v.food.id ||
      !portion(v.portion) || !validNutrients(v.nutrients) || !number(v.updatedAt)) return false
  try {
    const actual = scaleNutrients(v.food, v.portion)
    const supplied = v.nutrients
    return NUTRIENTS.every(({ key }) => actual[key] === undefined ? supplied[key] === undefined :
      supplied[key] !== undefined && Math.abs(actual[key]! - supplied[key]!) <= 1e-8 * Math.max(1, actual[key]!))
  } catch { return false }
}
function validFood(v: Row) {
  if (!food(v)) return false
  try {
    if (v.lastPortion) portionFactor(v, v.lastPortion)
    for (const item of v.ingredients ?? []) portionFactor(item.food, item.portion)
    return true
  } catch { return false }
}
export function readBackup(input: unknown): FoodBackup {
  if (!row(input) || input.app !== 'foodlog' || input.version !== 1) throw new Error('Choose a Foodlog backup (version 1). Liftlog workout backups are separate.')
  const valid = number(input.exportedAt) && table(input.foods, validFood) &&
    table(input.entries, entry) &&
    table(input.days, (d) => validDate(d.date) && typeof d.complete === 'boolean' && number(d.waterMl) && number(d.updatedAt), 'date') &&
    table(input.settings, (s) => s.id === 'solo' && validNutrients(s.targets) && Object.values(s.targets).every((n) => n! > 0) && number(s.updatedAt))
  if (!valid || (input.settings as unknown[]).length !== 1) throw new Error('This backup contains invalid data. Your local diary has not changed.')
  return input as unknown as FoodBackup
}
export async function buildBackup(): Promise<FoodBackup> {
  return db.transaction('r', [db.foods, db.entries, db.days, db.settings], async () => ({
    app: 'foodlog', version: 1, exportedAt: Date.now(), foods: await db.foods.toArray(),
    entries: await db.entries.toArray(), days: await db.days.toArray(), settings: await db.settings.toArray(),
  }))
}
export async function importBackup(input: unknown, mode: 'merge' | 'replace' = 'replace') {
  const backup = readBackup(input)
  // Validate everything before opening the single atomic restore transaction.
  await db.transaction('rw', [db.foods, db.entries, db.days, db.settings], async () => {
    if (mode === 'replace') {
      await db.foods.clear(); await db.entries.clear(); await db.days.clear(); await db.settings.clear()
      await db.foods.bulkPut(backup.foods); await db.entries.bulkPut(backup.entries)
      await db.days.bulkPut(backup.days); await db.settings.bulkPut(backup.settings)
      return
    }
    for (const food of backup.foods) {
      const current = await db.foods.get(food.id)
      if (!current || food.updatedAt >= current.updatedAt) await db.foods.put(food)
    }
    for (const entry of backup.entries) {
      const current = await db.entries.get(entry.id)
      if (!current || entry.updatedAt >= current.updatedAt) await db.entries.put(entry)
    }
    for (const day of backup.days) {
      const current = await db.days.get(day.date)
      if (!current || day.updatedAt >= current.updatedAt) await db.days.put(day)
    }
    for (const settings of backup.settings) {
      const current = await db.settings.get(settings.id)
      if (!current || settings.updatedAt >= current.updatedAt) await db.settings.put(settings)
    }
  })
}
export function downloadFile(name: string, content: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a'); link.href = url; link.download = name; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export async function exportBackup() {
  downloadFile(`foodlog-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await buildBackup(), null, 2))
}
const csvCell = (value: unknown) => `"${String(value ?? '').replace(/^([=+\-@\t\r\n])/, "'$1").replaceAll('"', '""')}"`
export async function exportCSV() {
  const rows = await db.entries.orderBy('date').toArray()
  const header = ['Date', 'Meal', 'Food', 'Brand', 'Amount', 'Unit', 'Source', ...NUTRIENTS.map((n) => `${n.label} (${n.unit})`)]
  const lines = rows.map((e) => [e.date, e.meal, e.food.name, e.food.brand, e.portion.quantity, e.portion.unit, e.food.source, ...NUTRIENTS.map(({ key }) => e.nutrients[key] ?? '')])
  downloadFile('foodlog-diary.csv', [header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8')
}
