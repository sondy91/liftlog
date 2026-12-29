import type { Food, NutrientKey, Nutrients } from './types'

type Product = Record<string, unknown>
const record = (v: unknown): v is Product => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown) => typeof v === 'string' ? v : ''
const num = (v: unknown): number | undefined => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined
const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit,nutrition_data_prepared_per,nutrition_data_per'

// The compatible v2 adapter deliberately reads normalized, as-sold values only.
// OFF's newer schema can be adopted here without changing diary calculations.
export function parseProduct(input: unknown): Food | null {
  if (!record(input) || !record(input.nutriments)) return null
  const code = str(input.code)
  const name = str(input.product_name_en) || str(input.product_name)
  if (!/^\d{8,14}$/.test(code) || !name.trim()) return null
  const n = input.nutriments
  const nutrients: Nutrients = {}
  const mapping: [NutrientKey, string, number][] = [
    ['calories', 'energy-kcal', 1], ['protein', 'proteins', 1], ['carbs', 'carbohydrates', 1], ['fat', 'fat', 1],
    ['fiber', 'fiber', 1], ['sugar', 'sugars', 1], ['saturatedFat', 'saturated-fat', 1],
    ['sodium', 'sodium', 1000], ['potassium', 'potassium', 1000], ['calcium', 'calcium', 1000],
    ['iron', 'iron', 1000], ['magnesium', 'magnesium', 1000], ['zinc', 'zinc', 1000],
    ['phosphorus', 'phosphorus', 1000], ['selenium', 'selenium', 1e6],
    ['vitaminC', 'vitamin-c', 1000], ['vitaminD', 'vitamin-d', 1e6], ['vitaminE', 'vitamin-e', 1000],
    ['vitaminK', 'vitamin-k', 1e6], ['b1', 'vitamin-b1', 1000], ['b2', 'vitamin-b2', 1000],
    ['b3', 'vitamin-pp', 1000], ['b6', 'vitamin-b6', 1000], ['b12', 'vitamin-b12', 1e6],
  ]
  for (const [key, field, scale] of mapping) {
    const value = num(n[`${field}_100g`])
    if (value !== undefined && !n[`${field}_modifier`]) nutrients[key] = value * scale
  }
  const totalCarbs = num(n['carbohydrates-total_100g'])
  if (totalCarbs !== undefined) nutrients.carbs = totalCarbs
  if (nutrients.calories === undefined) {
    const kj = num(n.energy_100g)
    if (kj !== undefined && n.energy_unit === 'kJ') nutrients.calories = kj / 4.184
  }
  if (!Object.keys(nutrients).length) return null
  // Nutrient values normalized to 100 mL for liquids still use the _100g API suffix.
  const isLiquid = input.product_quantity_unit === 'ml' || input.serving_quantity_unit === 'ml'
  const unit = isLiquid ? 'ml' : 'g'
  const serving = num(input.serving_quantity)
  const sameUnit = !input.serving_quantity_unit || input.serving_quantity_unit === unit
  return {
    id: `off-${code}`, name: name.trim(), brand: str(input.brands), barcode: code,
    basis: 100, unit, servingLabel: str(input.serving_size) || 'serving',
    servingAmount: sameUnit && serving && serving > 0 ? serving : undefined,
    nutrients, source: 'openfoodfacts', sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
    sourceNote: 'Open Food Facts community data, as sold. Check the package and serving. Carbohydrate definitions follow the original label; unreported nutrients stay unknown.',
    favorite: false, updatedAt: Date.now(),
  }
}

const requests: { product: number[]; search: number[] } = { product: [], search: [] }
async function request(url: URL, kind: 'product' | 'search', signal?: AbortSignal) {
  requests[kind] = requests[kind].filter((time) => Date.now() - time < 60_000)
  if (requests[kind].length >= (kind === 'product' ? 12 : 8)) throw new Error('Food lookup needs a short break. Try again in a minute, or create a food manually.')
  requests[kind].push(Date.now())
  // Browsers control User-Agent. Identify this read-only client in query parameters.
  url.searchParams.set('app_name', 'FoodlogPersonalPWA')
  url.searchParams.set('app_version', '0.1')
  url.searchParams.set('fields', FIELDS)
  const timeout = AbortSignal.timeout(15_000)
  const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout, credentials: 'omit' })
  if (response.status === 429) throw new Error('The food service is busy. Try again in a minute or enter the label manually.')
  if (response.status === 404) return null
  if (!response.ok) throw new Error('The food service is unavailable. Your saved foods still work offline.')
  return await response.json() as unknown
}
export function normalizeBarcode(value: string): string {
  const code = value.replace(/[\s-]/g, '')
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) throw new Error('Enter an 8, 12, 13, or 14 digit food barcode.')
  return code
}
export function barcodeVariants(value: string): string[] {
  const code = normalizeBarcode(value)
  return code.length === 12 ? [code, `0${code}`] : code.length === 13 && code.startsWith('0') ? [code, code.slice(1)] : [code]
}
export async function lookupBarcode(value: string, signal?: AbortSignal): Promise<Food | null> {
  const code = normalizeBarcode(value)
  const result = await request(new URL(`https://world.openfoodfacts.org/api/v2/product/${code}.json`), 'product', signal)
  return record(result) && result.status === 1 ? parseProduct(result.product) : null
}
export async function searchProducts(query: string, signal?: AbortSignal): Promise<Food[]> {
  if (query.trim().length < 3) throw new Error('Enter at least three characters to search online.')
  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl')
  url.search = new URLSearchParams({ search_terms: query.trim(), search_simple: '1', action: 'process', json: '1', page_size: '15', countries_tags: 'en:united-states' }).toString()
  const result = await request(url, 'search', signal)
  if (!record(result) || !Array.isArray(result.products)) return []
  return result.products.map(parseProduct).filter((food): food is Food => food !== null)
}
