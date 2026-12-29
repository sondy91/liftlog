import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import type { Food } from '../src/types.ts'

const runner = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom' })
const n = await runner.ssrLoadModule('/src/nutrition.ts') as typeof import('../src/nutrition.ts')
const service = await runner.ssrLoadModule('/src/foodService.ts') as typeof import('../src/foodService.ts')
const { db, initialize, logFood, markDay, copyPreviousDay, addWater, removeEntry, restoreEntry } = await runner.ssrLoadModule('/src/db.ts') as typeof import('../src/db.ts')
const { buildBackup, readBackup, importBackup } = await runner.ssrLoadModule('/src/backup.ts') as typeof import('../src/backup.ts')
const { STARTER_FOODS } = await runner.ssrLoadModule('/src/seed.ts') as typeof import('../src/seed.ts')
const food: Food = { id: 'test-food', name: 'Test label', brand: 'Test', basis: 100, unit: 'g',
  servingLabel: 'scoop', servingAmount: 30, nutrients: { calories: 400, protein: 20, carbs: 50, fat: 10, sodium: 0 }, source: 'manual', favorite: false, updatedAt: 1 }
after(async () => { await db.delete(); await runner.close() })

test('servings, grams, and ounces scale correctly while zero and missing remain distinct', () => {
  assert.deepEqual(n.scaleNutrients(food, { quantity: 1, unit: 'serving' }), { calories: 120, protein: 6, carbs: 15, fat: 3, sodium: 0 })
  assert.ok(Math.abs(n.scaleNutrients(food, { quantity: 2, unit: 'oz' }).calories! - 226.796185) < 1e-9)
  assert.equal(n.scaleNutrients(food, { quantity: 25, unit: 'g' }).calories, 100)
  assert.equal(n.scaleNutrients(food, { quantity: 1, unit: 'serving' }).vitaminC, undefined)
  for (const portion of [{ quantity: 1, unit: 'ml' }, { quantity: 0, unit: 'g' }, { quantity: -1, unit: 'g' }, { quantity: Infinity, unit: 'g' }]) {
    assert.throws(() => n.scaleNutrients(food, portion as never))
  }
  assert.throws(() => n.scaleNutrients({ ...food, servingAmount: undefined }, { quantity: 1, unit: 'serving' }))
})

test('liquids never invent a mass conversion and manual trays support fractions', () => {
  const liquid = { ...food, unit: 'ml' as const, servingAmount: 250 }
  assert.equal(n.scaleNutrients(liquid, { quantity: 1, unit: 'serving' }).calories, 1000)
  assert.throws(() => n.scaleNutrients(liquid, { quantity: 1, unit: 'oz' }))
  const tray = { ...food, unit: 'serving' as const, basis: 1, servingLabel: 'tray', servingAmount: undefined }
  assert.equal(n.scaleNutrients(tray, { quantity: 0.5, unit: 'serving' }).calories, 200)
  assert.equal(n.portionLabel(tray, { quantity: 0.75, unit: 'serving' }), '0.75 tray')
})

test('recorded totals track nutrient coverage without filling missing fields with zero', () => {
  const totals = n.totalsFor([{ nutrients: { calories: 100, sodium: 0 } }, { nutrients: { calories: 200, vitaminC: 10 } }])
  assert.deepEqual(totals.calories, { value: 300, known: 2, total: 2 })
  assert.deepEqual(totals.sodium, { value: 0, known: 1, total: 2 })
  assert.deepEqual(totals.vitaminC, { value: 10, known: 1, total: 2 })
  assert.deepEqual(totals.iron, { value: 0, known: 0, total: 2 })
  assert.match(n.fmt(0.005), /0[.,]005/)
  assert.equal(n.matchesFood({ ...food, name: 'Chicken, breast, raw' }, 'chicken breast'), true)
})

test('recipe yields preserve missing data and nested recipes retain compact ingredient snapshots', () => {
  const ingredients = [{ food, portion: { quantity: 100, unit: 'g' as const } }, { food: { ...food, nutrients: { calories: 100 } }, portion: { quantity: 100, unit: 'g' as const } }]
  const recipe = n.recipeFood('Lunch', ingredients, 2, 'serving')
  assert.equal(recipe.nutrients.calories, 250)
  assert.equal(recipe.nutrients.protein, undefined)
  assert.equal(n.recipeFood('Cooked batch', ingredients, 1000, 'g').nutrients.calories, 50)
  assert.equal(n.scaleNutrients(recipe, { quantity: 0.5, unit: 'serving' }).calories, 125)
  const nested = n.recipeFood('Another batch', [{ food: recipe, portion: { quantity: 2, unit: 'serving' } }], 1, 'serving')
  assert.equal(nested.ingredients?.[0].food.ingredients, undefined)
  assert.equal(nested.nutrients.calories, 500)
  assert.throws(() => n.recipeFood('Empty', [], 4, 'serving'))
  assert.throws(() => n.recipeFood('Zero yield', ingredients, 0, 'serving'))
})

test('dates use local calendar arithmetic and reject rollover dates', () => {
  assert.equal(n.shiftDate('2024-03-01', -1), '2024-02-29')
  assert.equal(n.shiftDate('2026-01-01', -1), '2025-12-31')
  assert.equal(n.validDate('2026-02-30'), false)
  assert.equal(n.validDate('2026-10-15'), true)
  assert.throws(() => n.makeEntry(food, { quantity: 1, unit: 'g' }, 'bad-date', 'Lunch'))
})

test('USDA starter values are sourced and the diary is never seeded', async () => {
  await Promise.all([initialize(), initialize()])
  assert.equal(await db.foods.count(), 473)
  assert.equal(await db.settings.count(), 1)
  assert.equal(await db.entries.count(), 0)
  assert.deepEqual((await db.settings.get('solo'))?.targets, {})
  assert.equal(STARTER_FOODS.find((f) => f.id === 'usda-173944')?.nutrients.calories, 89)
  assert.ok(STARTER_FOODS.every((f) => f.sourceUrl?.startsWith('https://fdc.nal.usda.gov/food-details/')))
})

test('Open Food Facts parsing converts grams to mg/µg and preserves zero/missing values', () => {
  const product = { code: '0012345678905', product_name: 'Milk', brands: 'Test brand', serving_quantity: 250, serving_quantity_unit: 'ml', product_quantity_unit: 'ml',
    nutriments: { 'energy-kcal_100g': 50, proteins_100g: 3, fat_100g: 0, carbohydrates_100g: 5, sodium_100g: 0.04, 'vitamin-d_100g': 0.000001, 'vitamin-c_100g': 0.005 } }
  const parsed = service.parseProduct(product)!
  assert.equal(parsed.barcode, product.code)
  assert.equal(parsed.unit, 'ml')
  assert.equal(parsed.nutrients.sodium, 40)
  assert.equal(parsed.nutrients.vitaminD, 1)
  assert.equal(parsed.nutrients.vitaminC, 5)
  assert.equal(parsed.nutrients.fat, 0)
  assert.equal(parsed.nutrients.iron, undefined)
  assert.equal(n.scaleNutrients(parsed, { quantity: 1, unit: 'serving' }).calories, 125)
  assert.equal(service.parseProduct({ ...product, nutriments: {} }), null)
  assert.equal(service.parseProduct({ ...product, product_name: '' }), null)
  assert.equal(service.parseProduct({ ...product, nutriments: { 'energy-kcal_100g': null } }), null)
  assert.equal(service.parseProduct({ ...product, nutriments: { proteins_100g: 1, proteins_modifier: '<' } }), null)
})

test('barcodes preserve zeros and recognize UPC-A/EAN equivalence only', () => {
  assert.deepEqual(service.barcodeVariants('012345678905'), ['012345678905', '0012345678905'])
  assert.deepEqual(service.barcodeVariants('0012345678905'), ['0012345678905', '012345678905'])
  assert.equal(service.normalizeBarcode('0 12345-678905'), '012345678905')
  assert.throws(() => service.normalizeBarcode('https://example.com/code'))
})

test('logging snapshots survive later food edits and retain newer favorite settings', async () => {
  await db.foods.put({ ...food, favorite: true, name: 'New label name', updatedAt: 100 })
  const entry = await logFood(food, { quantity: 30, unit: 'g' }, '2026-10-15', 'Lunch')
  assert.equal((await db.foods.get(food.id))?.favorite, true)
  assert.equal((await db.foods.get(food.id))?.name, 'New label name')
  await db.foods.put({ ...food, nutrients: { calories: 999 } })
  const saved = (await db.entries.get(entry.id))!
  assert.equal(saved.nutrients.calories, 120)
  assert.equal(saved.food.nutrients.calories, 400)
  assert.equal(saved.food.name, 'Test label')
  await markDay(entry.date, true)
  await removeEntry(entry)
  assert.equal((await db.days.get(entry.date))?.complete, false)
  await restoreEntry(entry)
  assert.equal((await db.entries.get(entry.id))?.nutrients.calories, 120)
})

test('copy preserves snapshots, reopens completion, and concurrent water changes are not lost', async () => {
  await markDay('2026-10-16', true)
  assert.equal(await copyPreviousDay('2026-10-16'), 1)
  const copied = (await db.entries.where('date').equals('2026-10-16').toArray())[0]
  assert.equal(copied.nutrients.calories, 120)
  assert.equal(copied.meal, 'Lunch')
  assert.equal((await db.days.get('2026-10-16'))?.complete, false)
  await Promise.all([addWater('2026-10-15', 250), addWater('2026-10-15', 250)])
  assert.equal((await db.days.get('2026-10-15'))?.waterMl, 500)
  await addWater('2026-10-15', -1000)
  assert.equal((await db.days.get('2026-10-15'))?.waterMl, 0)
})

test('full backup round trip restores every table, recipe, target, and historical snapshot', async () => {
  const recipe = n.recipeFood('Test recipe', [{ food, portion: { quantity: 100, unit: 'g' } }], 2, 'serving')
  await db.foods.put(recipe)
  await db.settings.put({ id: 'solo', targets: { calories: 2100, protein: 130, sodium: 2300 }, updatedAt: 12 })
  const backup = await buildBackup()
  assert.deepEqual(readBackup(JSON.parse(JSON.stringify(backup))), backup)
  await importBackup(backup)
  const restored = await buildBackup()
  assert.deepEqual({ ...restored, exportedAt: 0 }, { ...backup, exportedAt: 0 })
})

test('recipe edits keep the same id and merge restore keeps newer local foods', async () => {
  const created = n.recipeFood('Soup', [{ food, portion: { quantity: 100, unit: 'g' } }], 2, 'serving')
  const edited = n.recipeFood('Soup pot', [{ food, portion: { quantity: 150, unit: 'g' } }], 2, 'serving', created)
  assert.equal(edited.id, created.id)
  assert.equal(edited.name, 'Soup pot')
  await db.foods.put({ ...food, name: 'Local newer', updatedAt: 50 })
  const backup = await buildBackup()
  await db.foods.put({ ...food, name: 'Local newer', updatedAt: 80 })
  await importBackup({ ...backup, foods: backup.foods.map((row) => row.id === food.id ? { ...row, name: 'Backup older', updatedAt: 40 } : row) }, 'merge')
  assert.equal((await db.foods.get(food.id))?.name, 'Local newer')
})

test('corrupt backups are rejected before replacing data', async () => {
  const before = await buildBackup()
  for (const change of [
    { app: 'liftlog' }, { version: 2 }, { foods: undefined }, { days: [{ date: '2026-02-30', complete: true, waterMl: 0, updatedAt: 1 }] },
    { settings: [{ id: 'solo', targets: { calories: -1 }, updatedAt: 1 }] },
    { foods: [{ ...food, nutrients: { sodium: null } }] },
    { foods: [{ ...food, lastPortion: { quantity: 1, unit: 'ml' } }] },
    { entries: before.entries.map((e) => ({ ...e, nutrients: { calories: 12345 } })) },
    { entries: before.entries.map((e) => ({ ...e, portion: { quantity: 1, unit: 'ml' } })) },
  ]) {
    await assert.rejects(importBackup({ ...before, ...change }))
    const retained = await buildBackup()
    assert.deepEqual({ ...retained, exportedAt: 0 }, { ...before, exportedAt: 0 })
  }
})
