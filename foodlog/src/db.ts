import Dexie, { type EntityTable } from 'dexie'
import type { DayRecord, DiaryEntry, Food, Meal, Portion, Settings } from './types'
import { makeEntry, shiftDate, uid } from './nutrition'
import { STARTER_FOODS } from './seed'

class FoodDB extends Dexie {
  foods!: EntityTable<Food, 'id'>
  entries!: EntityTable<DiaryEntry, 'id'>
  days!: EntityTable<DayRecord, 'date'>
  settings!: EntityTable<Settings, 'id'>
  constructor() {
    super('foodlog')
    this.version(1).stores({ foods: 'id, name, barcode', entries: 'id, date, foodId, [date+meal]', days: 'date', settings: 'id' })
  }
}
export const db = new FoodDB()
export async function initialize() {
  await db.transaction('rw', [db.foods, db.settings], async () => {
    if (!(await db.settings.get('solo'))) {
      await db.settings.put({ id: 'solo', targets: {}, updatedAt: Date.now() })
    }
    const existing = await db.foods.bulkGet(STARTER_FOODS.map((food) => food.id))
    const missing = STARTER_FOODS.filter((_, i) => !existing[i])
    if (missing.length) await db.foods.bulkPut(missing)
  })
}
export async function logFood(food: Food, portion: Portion, date: string, meal: Meal) {
  const entry = makeEntry(food, portion, date, meal)
  await db.transaction('rw', [db.entries, db.foods, db.days], async () => {
    await db.entries.add(entry)
    const current = await db.foods.get(food.id)
    await db.foods.put({ ...(current ?? food), lastPortion: portion, updatedAt: Date.now() })
    await db.days.update(date, { complete: false, updatedAt: Date.now() })
  })
  return entry
}
export async function copyPreviousDay(date: string) {
  return db.transaction('rw', [db.entries, db.days], async () => {
    const previous = await db.entries.where('date').equals(shiftDate(date, -1)).toArray()
    await db.entries.bulkAdd(previous.map((entry) => ({ ...entry, id: uid(), date, updatedAt: Date.now() })))
    if (previous.length) await db.days.update(date, { complete: false, updatedAt: Date.now() })
    return previous.length
  })
}
export async function markDay(date: string, complete: boolean) {
  await db.transaction('rw', db.days, async () => {
    const current = await db.days.get(date)
    await db.days.put({ date, waterMl: current?.waterMl ?? 0, complete, updatedAt: Date.now() })
  })
}
export async function addWater(date: string, amount: number) {
  await db.transaction('rw', db.days, async () => {
    const current = await db.days.get(date)
    await db.days.put({ date, waterMl: Math.max(0, (current?.waterMl ?? 0) + amount), complete: current?.complete ?? false, updatedAt: Date.now() })
  })
}
export async function removeEntry(entry: DiaryEntry) {
  await db.transaction('rw', [db.entries, db.days], async () => {
    await db.entries.delete(entry.id)
    await db.days.update(entry.date, { complete: false, updatedAt: Date.now() })
  })
}
export async function restoreEntry(entry: DiaryEntry) {
  await db.transaction('rw', [db.entries, db.days], async () => {
    await db.entries.put({ ...entry, updatedAt: Date.now() })
    await db.days.update(entry.date, { complete: false, updatedAt: Date.now() })
  })
}
