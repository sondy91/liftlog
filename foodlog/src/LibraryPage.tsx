import { useState } from 'react'
import { db } from './db'
import { FoodForm } from './FoodForm'
import { RecipeForm } from './RecipeForm'
import { FoodResult } from './FoodPicker'
import { Icon, Modal } from './components'
import type { Food } from './types'
import { matchesFood } from './nutrition'

export function LibraryPage({ foods, onAdd, notify }: { foods: Food[]; onAdd: (food: Food) => void; notify: (message: string) => void }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'favorites' | 'recipes'>('all')
  const [form, setForm] = useState<Food | 'new' | null>(null)
  const [recipe, setRecipe] = useState<Food | true | null>(null)
  const [limit, setLimit] = useState(40)
  const filtered = foods.filter((food) => matchesFood(food, query) &&
    (filter !== 'favorites' || food.favorite) && (filter !== 'recipes' || food.source === 'recipe')).sort((a, b) => a.name.localeCompare(b.name))
  async function favorite(food: Food) {
    try { await db.transaction('rw', db.foods, async () => { const current = await db.foods.get(food.id); if (current) await db.foods.put({ ...current, favorite: !current.favorite, updatedAt: Date.now() }) }) } catch { notify('Could not update this favorite.') }
  }
  return <section><header className="page-title"><div><p className="eyebrow">The foods you come back to</p><h1>My foods</h1></div><button className="secondary" onClick={() => setForm('new')}><Icon name="plus" />Create food</button></header>
    <section className="library-intro"><div><Icon name="book" size={30} /><h2>Your own food library.</h2><p>Saved products, CookUnity meals, and your recipes. Ready even when you’re offline.</p></div><button className="primary" onClick={() => setRecipe(true)}>Build a recipe</button></section>
    <label className="search-label"><Icon name="search" /><input type="search" aria-label="Search your foods" placeholder="Search your foods" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(40) }} /></label>
    <div className="library-controls"><div className="segmented">{(['all', 'favorites', 'recipes'] as const).map((value) => <button key={value} className={filter === value ? 'active' : ''} onClick={() => { setFilter(value); setLimit(40) }}>{value === 'all' ? 'All foods' : value === 'favorites' ? 'Favorites' : 'Recipes'}</button>)}</div><span className="small muted">{filtered.length} food{filtered.length === 1 ? '' : 's'}</span></div>
    <div className="library-list">{filtered.slice(0, limit).map((food) => <div className="library-food" key={food.id}><FoodResult food={food} onSelect={() => onAdd(food)} /><div className="library-food-actions"><span className={`source-badge ${food.source}`}>{food.source === 'usda' ? 'USDA' : food.source === 'openfoodfacts' ? 'Open Food Facts' : food.source === 'recipe' ? 'Recipe' : 'Manual'}</span><button className={`icon-button favorite ${food.favorite ? 'is-favorite' : ''}`} aria-label={`${food.favorite ? 'Unfavorite' : 'Favorite'} ${food.name}`} aria-pressed={food.favorite} onClick={() => void favorite(food)}><Icon name="star" size={19} /></button><button className="text-button" onClick={() => food.source === 'recipe' ? setRecipe(food) : setForm(food)}>{food.source === 'manual' || food.source === 'recipe' ? 'Edit' : 'Customize copy'}</button>{(food.source === 'manual' || food.source === 'recipe') && <button className="text-button" onClick={() => { if (!window.confirm(`Delete ${food.name}? Diary entries keep their saved snapshot.`)) return; void db.foods.delete(food.id).then(() => notify(`${food.name} deleted.`)).catch(() => notify('Could not delete this food.')) }}>Delete</button>}</div></div>)}</div>
    {filtered.length > limit && <button className="secondary full" onClick={() => setLimit(limit + 40)}>Show more foods</button>}
    {!filtered.length && <div className="empty-state"><Icon name="book" size={40} /><h2>{filter === 'favorites' ? 'Keep your regulars close.' : filter === 'recipes' ? 'Your first recipe starts here.' : 'No matching foods.'}</h2><p>{filter === 'favorites' ? 'Tap a star next to a saved food to favorite it.' : 'Create a food or build a recipe to add it to your library.'}</p></div>}
    <p className="muted small">Includes {foods.filter((food) => food.source === 'usda').length} USDA foods for offline search. Your diary starts empty.</p>
    {form && <Modal title={form === 'new' ? 'Create a food' : form.source === 'manual' ? 'Edit food' : 'Customize a copy'} onClose={() => setForm(null)}><FoodForm initial={form === 'new' ? undefined : form} onBack={() => setForm(null)} onSave={(food) => { setForm(null); notify(`${food.name} saved. Existing diary entries are unchanged.`) }} /></Modal>}
    {recipe && <RecipeForm foods={foods} initial={recipe === true ? undefined : recipe} onClose={() => setRecipe(null)} onSaved={(food) => notify(`${food.name} saved to your foods.`)} />}
  </section>
}
