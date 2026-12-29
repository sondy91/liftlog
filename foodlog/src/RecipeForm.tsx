import { useState } from 'react'
import { ErrorText, Modal, NutrientValues } from './components'
import { db } from './db'
import { defaultPortion, matchesFood, recipeFood, scaleNutrients, totalsFor, unitsFor } from './nutrition'
import type { Food, Portion, PortionUnit } from './types'

function yieldFromRecipe(food?: Food): { amount: string; unit: 'serving' | 'g' } {
  const note = food?.sourceNote ?? ''
  const grams = note.match(/Recipe yield: ([\d.]+) g cooked/)
  const servings = note.match(/Recipe yield: ([\d.]+) servings/)
  if (grams) return { amount: grams[1], unit: 'g' }
  if (servings) return { amount: servings[1], unit: 'serving' }
  return { amount: '4', unit: 'serving' }
}

export function RecipeForm({ foods, initial, onClose, onSaved }: { foods: Food[]; initial?: Food; onClose: () => void; onSaved: (food: Food) => void }) {
  const start = yieldFromRecipe(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [yieldAmount, setYieldAmount] = useState(start.amount)
  const [yieldUnit, setYieldUnit] = useState<'serving' | 'g'>(start.unit)
  const [ingredients, setIngredients] = useState<{ food: Food; portion: Portion }[]>(
    () => (initial?.ingredients ?? []).map((item) => ({ food: item.food as Food, portion: item.portion })),
  )
  const [foodId, setFoodId] = useState('')
  const [ingredientQuery, setIngredientQuery] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const candidates = foods.filter((food) => matchesFood(food, ingredientQuery)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 40)
  function update(index: number, partial: Partial<Portion>) {
    setIngredients(ingredients.map((item, i) => i === index ? { ...item, portion: { ...item.portion, ...partial } } : item))
  }
  let preview = {}
  try { preview = recipeFood(name || 'Recipe', ingredients, Number(yieldAmount), yieldUnit).nutrients } catch { /* Preview becomes available with valid ingredients and yield. */ }
  const whole = totalsFor(ingredients.map(({ food, portion }) => {
    try { return { nutrients: scaleNutrients(food, portion) } } catch { return { nutrients: {} } }
  }))
  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy) return
    setBusy(true); setError('')
    try {
      const food = recipeFood(name, ingredients, Number(yieldAmount), yieldUnit, initial)
      await db.foods.put(food); onSaved(food); onClose()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the recipe.') } finally { setBusy(false) }
  }
  return <Modal title={initial ? 'Edit recipe' : 'Build a recipe'} onClose={onClose}><form onSubmit={(e) => void save(e)}>
    <p className="muted">Add your ingredients, then divide by servings or the finished cooked weight.</p>
    <label>Recipe name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="My weekday rice bowl" maxLength={180} /></label>
    <label>Find an ingredient<input type="search" placeholder="Search saved foods" value={ingredientQuery} onChange={(e) => { setIngredientQuery(e.target.value); setFoodId('') }} /></label>
    <div className="recipe-add"><label className="grow">Saved ingredient<select aria-label="Saved ingredient" value={foodId} onChange={(e) => setFoodId(e.target.value)}><option value="">Choose a food</option>{candidates.map((food) => <option value={food.id} key={food.id}>{food.name}</option>)}</select></label><button type="button" disabled={!foodId} onClick={() => { const food = foods.find((f) => f.id === foodId); if (food) setIngredients([...ingredients, { food, portion: defaultPortion(food) }]) }}>Add</button></div>
    <p className="small muted">Search to narrow the list of ingredients.</p>
    {!ingredients.length && <p className="empty-inline">Choose foods from your library. Create or scan missing ingredients first.</p>}
    {ingredients.map(({ food, portion }, i) => <div className="recipe-ingredient" key={i}><div><strong>{food.name}</strong><button type="button" className="text-button" aria-label={`Remove ${food.name} ingredient ${i + 1}`} onClick={() => setIngredients(ingredients.filter((_, index) => index !== i))}>Remove</button></div>
      <div className="form-pair"><label>Amount<input aria-label={`${food.name} amount ${i + 1}`} type="number" min="0.001" step="any" required value={portion.quantity || ''} onChange={(e) => update(i, { quantity: Number(e.target.value) })} /></label><label>Unit<select value={portion.unit} onChange={(e) => update(i, { unit: e.target.value as PortionUnit })}>{unitsFor(food).map((unit) => <option key={unit} value={unit}>{unit === 'serving' ? food.servingLabel : unit}</option>)}</select></label></div></div>)}
    {!!ingredients.length && <p className="muted small">Whole recipe: {whole.calories.known ? Math.round(whole.calories.value) : '—'} recorded kcal.</p>}
    <div className="form-pair"><label>Finished recipe yields<input type="number" min="0.001" step="any" required value={yieldAmount} onChange={(e) => setYieldAmount(e.target.value)} /></label><label>Yield unit<select value={yieldUnit} onChange={(e) => setYieldUnit(e.target.value as 'serving' | 'g')}><option value="serving">servings</option><option value="g">g cooked</option></select></label></div>
    <p className="small muted">Per {yieldUnit === 'g' ? '100 g cooked' : 'serving'}</p><NutrientValues nutrients={preview} />
    <p className="small muted">If any ingredient lacks a nutrient, the recipe marks that nutrient unknown.</p>
    <ErrorText message={error} /><button className="primary full" disabled={busy || !ingredients.length}>{busy ? 'Saving…' : initial ? 'Save recipe' : 'Save recipe'}</button>
  </form></Modal>
}
