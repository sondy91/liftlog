import type { DiaryEntry, Food, FoodSnapshot, Meal, NutrientKey, Nutrients, Portion, PortionUnit } from './types'

export const MEALS: Meal[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']
export const NUTRIENTS: { key: NutrientKey; label: string; unit: string; group: string }[] = [
  { key: 'calories', label: 'Energy', unit: 'kcal', group: 'Energy & macros' },
  ...(['protein', 'carbs', 'fat', 'fiber', 'sugar', 'saturatedFat'] as const).map((key, i) => ({
    key, label: ['Protein', 'Carbohydrates', 'Fat', 'Fiber', 'Sugar', 'Saturated fat'][i], unit: 'g', group: 'Energy & macros',
  })),
  ...(['sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'zinc', 'phosphorus', 'selenium'] as const).map((key, i) => ({
    key, label: ['Sodium', 'Potassium', 'Calcium', 'Iron', 'Magnesium', 'Zinc', 'Phosphorus', 'Selenium'][i],
    unit: key === 'selenium' ? 'µg' : 'mg', group: 'Minerals',
  })),
  ...(['vitaminA', 'vitaminC', 'vitaminD', 'vitaminE', 'vitaminK', 'b1', 'b2', 'b3', 'b6', 'b12', 'folate'] as const).map((key, i) => ({
    key, label: ['Vitamin A (RAE)', 'Vitamin C', 'Vitamin D', 'Vitamin E', 'Vitamin K', 'Thiamin (B1)', 'Riboflavin (B2)', 'Niacin (B3)', 'Vitamin B6', 'Vitamin B12', 'Folate (DFE)'][i],
    unit: ['vitaminA', 'vitaminD', 'vitaminK', 'b12', 'folate'].includes(key) ? 'µg' : 'mg', group: 'Vitamins',
  })),
]
export const GROUPS = ['Energy & macros', 'Minerals', 'Vitamins']
export const uid = () => crypto.randomUUID()
export function matchesFood(food: Food, query: string): boolean {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const haystack = `${food.name} ${food.brand}`.toLowerCase()
  return words.every((word) => haystack.includes(word))
}
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + days)
  return localDate(d)
}
export function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(new Date(`${value}T12:00:00`).getTime()) && localDate(new Date(`${value}T12:00:00`)) === value
}
export const fmt = (value: number, digits?: number) => new Intl.NumberFormat(undefined, {
  maximumFractionDigits: digits ?? (value !== 0 && Math.abs(value) < 1 ? Math.min(6, Math.ceil(-Math.log10(Math.abs(value))) + 2) : Math.abs(value) < 10 ? 2 : 1),
}).format(value)
export function unitsFor(food: Food): PortionUnit[] {
  return food.unit === 'g' ? ['g', 'oz', ...(food.servingAmount ? ['serving' as const] : [])] :
    food.unit === 'ml' ? ['ml', ...(food.servingAmount ? ['serving' as const] : [])] : ['serving']
}
export function defaultPortion(food: Food): Portion {
  return food.lastPortion ?? (food.servingAmount || food.unit === 'serving' ? { quantity: 1, unit: 'serving' } : { quantity: food.basis, unit: food.unit })
}
export function portionFactor(food: Food, portion: Portion): number {
  if (!Number.isFinite(portion.quantity) || portion.quantity <= 0 || !Number.isFinite(food.basis) || food.basis <= 0) throw new Error('Enter an amount greater than zero.')
  if (!unitsFor(food).includes(portion.unit)) throw new Error('This food has no conversion for that unit.')
  const amount = portion.unit === 'oz' ? portion.quantity * 28.349523125 :
    portion.unit === 'serving' && food.unit !== 'serving' ? portion.quantity * food.servingAmount! : portion.quantity
  const factor = amount / food.basis
  if (!Number.isFinite(factor)) throw new Error('This portion is too large.')
  return factor
}
export function scaleNutrients(food: Food, portion: Portion): Nutrients {
  const factor = portionFactor(food, portion)
  return Object.fromEntries(Object.entries(food.nutrients).filter(([, value]) => value !== undefined).map(([key, value]) => {
    const scaled = value! * factor
    if (!Number.isFinite(scaled) || scaled < 0) throw new Error('The nutrition values are invalid.')
    return [key, scaled]
  })) as Nutrients
}
export function totalsFor(items: { nutrients: Nutrients }[]) {
  return Object.fromEntries(NUTRIENTS.map(({ key }) => [key, {
    value: items.reduce((sum, item) => sum + (item.nutrients[key] ?? 0), 0),
    known: items.filter((item) => item.nutrients[key] !== undefined).length,
    total: items.length,
  }])) as Record<NutrientKey, { value: number; known: number; total: number }>
}
export function makeEntry(food: Food, portion: Portion, date: string, meal: Meal): DiaryEntry {
  if (!validDate(date) || !MEALS.includes(meal)) throw new Error('Choose a valid date and meal.')
  return { id: uid(), date, meal, foodId: food.id, food: snapshotFood(food), portion: { ...portion },
    nutrients: scaleNutrients(food, portion), updatedAt: Date.now() }
}
export function snapshotFood(food: Food): FoodSnapshot {
  const { ingredients: _ingredients, lastPortion: _lastPortion, ...snapshot } = food
  return structuredClone(snapshot)
}
export function recipeFood(name: string, ingredients: { food: Food; portion: Portion }[], yieldAmount: number, yieldUnit: 'serving' | 'g', existing?: Pick<Food, 'id' | 'favorite'>): Food {
  if (!name.trim() || !ingredients.length || !Number.isFinite(yieldAmount) || yieldAmount <= 0) throw new Error('Add a name, ingredients, and a positive recipe yield.')
  const totals = totalsFor(ingredients.map(({ food, portion }) => ({ nutrients: scaleNutrients(food, portion) })))
  // A recipe's nutrient stays unknown if any ingredient does not report it.
  const nutrients = Object.fromEntries(NUTRIENTS.filter(({ key }) => totals[key].known === ingredients.length)
    .map(({ key }) => [key, totals[key].value / yieldAmount * (yieldUnit === 'g' ? 100 : 1)])) as Nutrients
  return { id: existing?.id ?? uid(), name: name.trim(), brand: '', basis: yieldUnit === 'g' ? 100 : 1, unit: yieldUnit,
    servingLabel: yieldUnit === 'g' ? '100 g cooked' : 'serving', nutrients, source: 'recipe',
    sourceNote: `Recipe yield: ${yieldAmount} ${yieldUnit === 'g' ? 'g cooked' : 'servings'}. Some nutrients may be unavailable for an ingredient.`,
    ingredients: ingredients.map(({ food, portion }) => ({ food: snapshotFood(food), portion: { ...portion } })), favorite: existing?.favorite ?? false, updatedAt: Date.now() }
}
export function portionLabel(food: Food, portion: Portion): string {
  return `${fmt(portion.quantity, 3)} ${portion.unit === 'serving' ? (food.servingLabel || 'serving') : portion.unit}`
}
