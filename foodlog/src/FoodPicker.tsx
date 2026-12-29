import { useEffect, useRef, useState } from 'react'
import { db, logFood } from './db'
import { BarcodeScanner } from './BarcodeScanner'
import { FoodForm } from './FoodForm'
import { ErrorText, Icon, Modal, NutrientTable, NutrientValues } from './components'
import { barcodeVariants, lookupBarcode, normalizeBarcode, searchProducts } from './foodService'
import { defaultPortion, fmt, matchesFood, MEALS, portionLabel, scaleNutrients, totalsFor, unitsFor } from './nutrition'
import type { DiaryEntry, Food, Meal, Portion, PortionUnit } from './types'

export function FoodPortion({ food, initial, initialMeal, onSave, busy, onBack }: { food: Food; initial?: Portion; initialMeal: Meal; onSave: (portion: Portion, meal: Meal) => void; busy: boolean; onBack?: () => void }) {
  const start = initial ?? defaultPortion(food)
  const [quantity, setQuantity] = useState(String(start.quantity))
  const [unit, setUnit] = useState<PortionUnit>(start.unit)
  const [meal, setMeal] = useState(initialMeal)
  let preview = {}, error = ''
  try { preview = scaleNutrients(food, { quantity: Number(quantity), unit }) } catch (e) { error = e instanceof Error ? e.message : 'Check your amount.' }
  return <form onSubmit={(e) => { e.preventDefault(); if (!error) onSave({ quantity: Number(quantity), unit }, meal) }}>
    {onBack && <button type="button" className="text-button" onClick={onBack}>Back to foods</button>}
    <div className="food-detail-title"><span className={`source-badge ${food.source}`}>{food.source === 'usda' ? 'USDA' : food.source === 'openfoodfacts' ? 'Open Food Facts' : food.source === 'recipe' ? 'Your recipe' : 'Your label'}</span><h3>{food.name}</h3><p className="muted">{food.brand}</p></div>
    <NutrientValues nutrients={preview} />
    <div className="form-pair"><label>Amount<input autoFocus type="number" inputMode="decimal" min="0.001" step="any" required value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label>
      <label>Unit<select value={unit} onChange={(e) => setUnit(e.target.value as PortionUnit)}>{unitsFor(food).map((u) => <option value={u} key={u}>{u === 'serving' ? food.servingLabel : u === 'ml' ? 'mL' : u}</option>)}</select></label></div>
    {unit === 'serving' && food.servingAmount && <p className="muted small">One {food.servingLabel} = {fmt(food.servingAmount)} {food.unit}.</p>}
    <label>Meal<select value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>{MEALS.map((m) => <option key={m}>{m}</option>)}</select></label>
    <p className="muted small">Nutrition per {fmt(food.basis)} {food.unit === 'serving' ? food.servingLabel : food.unit}. Missing nutrients stay unknown.</p>
    <ErrorText message={error} />
    <button className="primary full" disabled={busy || !!error}>{busy ? 'Saving…' : initial ? 'Save changes' : `Add to ${meal.toLowerCase()}`}</button>
    <details className="detail-nutrients"><summary>All nutrient details</summary><NutrientTable totals={totalsFor([{ nutrients: preview }])} /></details>
    {food.sourceNote && <p className="muted small">{food.sourceNote}</p>}
    {food.sourceUrl && <a className="source-link" href={food.sourceUrl} target="_blank" rel="noreferrer">View nutrition source</a>}
    {food.source === 'openfoodfacts' && <p className="muted small">Data: Open Food Facts contributors · <a className="source-link" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a></p>}
  </form>
}

export function FoodPicker({ foods, date, meal, initialFood, initialScan, onClose, onLogged }: { foods: Food[]; date: string; meal: Meal; initialFood?: Food; initialScan?: boolean; onClose: () => void; onLogged: (message: string) => void }) {
  const [selected, setSelected] = useState<Food | null>(initialFood ?? null)
  const [mode, setMode] = useState<'saved' | 'barcode' | 'manual'>(initialScan ? 'barcode' : 'saved')
  const [query, setQuery] = useState('')
  const [barcode, setBarcode] = useState('')
  const [results, setResults] = useState<Food[]>([])
  const [onlineSearched, setOnlineSearched] = useState(false)
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [keepAdding, setKeepAdding] = useState(false)
  const [savedMessage, setSavedMessage] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const lock = useRef(false)
  useEffect(() => () => abortRef.current?.abort(), [])
  async function find(code: string) {
    if (lock.current) return
    lock.current = true; setCamera(false); setError(''); setBusy(true)
    try {
      const normalized = normalizeBarcode(code); setBarcode(normalized)
      const variants = barcodeVariants(normalized)
      const cached = foods.find((food) => food.barcode && variants.includes(food.barcode))
      if (cached) { setSelected(cached); return }
      abortRef.current?.abort(); abortRef.current = new AbortController()
      const food = await lookupBarcode(normalized, abortRef.current.signal)
      if (food) setSelected(food)
      else setError('No usable nutrition found for this barcode. Create a food from the label and save it for next time.')
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof Error && e.name !== 'TypeError' ? e.message : 'Could not reach the food service. Use a saved food or enter the label manually.') }
    finally { lock.current = false; setBusy(false) }
  }
  async function search() {
    if (lock.current) return
    lock.current = true; setError(''); setBusy(true)
    try { abortRef.current?.abort(); abortRef.current = new AbortController(); setResults(await searchProducts(query, abortRef.current.signal)); setOnlineSearched(true) }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof Error && e.name !== 'TypeError' ? e.message : 'Online search is unavailable. Saved foods and manual entry still work.') }
    finally { lock.current = false; setBusy(false) }
  }
  async function save(portion: Portion, selectedMeal: Meal) {
    if (!selected || lock.current) return
    lock.current = true; setBusy(true); setError('')
    try {
      await logFood(selected, portion, date, selectedMeal)
      onLogged(`${selected.name} added to ${selectedMeal.toLowerCase()}.`)
      setSavedMessage(`${selected.name} added to ${selectedMeal.toLowerCase()}.`)
      if (keepAdding) { setSelected(null); setQuery(''); setResults([]); setOnlineSearched(false) } else onClose()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save. Your food has not been logged.') }
    finally { lock.current = false; setBusy(false) }
  }
  const filtered = foods.filter((food) => matchesFood(food, query)).sort((a, b) => Number(b.favorite) - Number(a.favorite) || Number(!!b.lastPortion) - Number(!!a.lastPortion) || b.updatedAt - a.updatedAt)
  const choose = (food: Food) => { setError(''); setSelected(food) }
  return <Modal title={selected ? 'Choose your portion' : mode === 'manual' ? 'Create a food' : 'Add food'} onClose={onClose}>
    {selected ? <><FoodPortion key={selected.id} food={selected} initialMeal={meal} busy={busy} onSave={(portion, m) => void save(portion, m)} onBack={() => setSelected(null)} />
      <label className="check-label"><input type="checkbox" checked={keepAdding} onChange={(e) => setKeepAdding(e.target.checked)} />Keep adding foods after saving</label></> :
      mode === 'manual' ? <FoodForm barcode={barcode} onBack={() => setMode('saved')} onSave={choose} /> : <>
        {savedMessage && <p className="notice small" role="status">{savedMessage}</p>}
        <div className="picker-tabs"><button className={mode === 'saved' ? 'active' : ''} onClick={() => { setCamera(false); setMode('saved'); setError('') }}><Icon name="search" />Search</button><button className={mode === 'barcode' ? 'active' : ''} onClick={() => { setMode('barcode'); setError('') }}><Icon name="scan" />Barcode</button><button onClick={() => { setCamera(false); setMode('manual'); setError('') }}><Icon name="plus" />Create</button></div>
        {mode === 'barcode' ? <section><p className="muted">Scan the package or enter the number below. Saved matches work offline.</p>
          {camera ? <BarcodeScanner onScan={(code) => void find(code)} onClose={() => setCamera(false)} /> : <button className="scan-action" disabled={busy} onClick={() => setCamera(true)}><Icon name="scan" size={30} />Open barcode camera</button>}
          <form className="search-form" onSubmit={(e) => { e.preventDefault(); void find(barcode) }}><label className="grow">Barcode<input inputMode="numeric" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Enter UPC or EAN" required /></label><button disabled={busy}>{busy ? 'Looking…' : 'Look up'}</button></form>
          <button className="text-button" onClick={() => { setCamera(false); setMode('manual'); setError('') }}>Create from the label instead</button>
        </section> : <>
          <form className="search-form" onSubmit={(e) => { e.preventDefault(); void search() }}><label className="grow">Find a food<input autoFocus type="search" value={query} onChange={(e) => { setQuery(e.target.value); setOnlineSearched(false); setResults([]) }} placeholder="Banana, Kirkland, CookUnity…" /></label><button disabled={busy || query.trim().length < 3}>{busy ? 'Searching…' : 'Search online'}</button></form>
          <p className="muted small">Saved foods filter instantly. Online search runs only when you press Search.</p>
          <h3>{query ? `${filtered.length} saved matches` : 'Recent & saved foods'}</h3>
          <div className="food-results">{filtered.slice(0, 30).map((food) => <FoodResult key={food.id} food={food} onSelect={() => choose(food)} />)}{filtered.length > 30 && <p className="small muted">Showing the first 30. Add another word to narrow your search.</p>}{!filtered.length && <p className="muted">No saved matches. Search online or create a food.</p>}</div>
          {onlineSearched && <><h3>Open Food Facts results</h3><p className="muted small">US listings. Confirm the brand, preparation, and label.</p>{results.length ? results.map((food) => <FoodResult key={food.id} food={food} onSelect={() => choose(food)} />) : <p className="muted">No usable results. Try a brand name, scan a barcode, or enter the label.</p>}</>}
          <p className="muted small">Online queries go to Open Food Facts. Your diary is kept on this device.</p>
        </>}
      </>}
    <ErrorText message={error} />
  </Modal>
}

export function FoodResult({ food, onSelect }: { food: Food; onSelect: () => void }) {
  return <button className="food-result" onClick={onSelect}><span><strong>{food.name}</strong><small>{food.brand || (food.source === 'recipe' ? 'Your recipe' : 'Your food')} · per {fmt(food.basis)} {food.unit === 'serving' ? food.servingLabel : food.unit}</small></span><span className="result-kcal">{food.nutrients.calories === undefined ? '—' : fmt(food.nutrients.calories, 0)}<small>kcal</small></span><Icon name="plus" size={18} /></button>
}

export function EditEntry({ entry, onClose, onDelete }: { entry: DiaryEntry; onClose: () => void; onDelete: (entry: DiaryEntry) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(portion: Portion, meal: Meal) {
    setBusy(true)
    try {
      await db.transaction('rw', [db.entries, db.days], async () => {
        await db.entries.put({ ...entry, portion, meal, nutrients: scaleNutrients(entry.food, portion), updatedAt: Date.now() })
        await db.days.update(entry.date, { complete: false, updatedAt: Date.now() })
      }); onClose()
    } catch { setError('Could not update the entry. Try again.') } finally { setBusy(false) }
  }
  return <Modal title="Edit logged food" onClose={onClose}><p className="muted small">Saved nutrition snapshot · {portionLabel(entry.food, entry.portion)}</p><FoodPortion food={entry.food} initial={entry.portion} initialMeal={entry.meal} onSave={(p, m) => void save(p, m)} busy={busy} />
    <button className="danger-button full" disabled={busy} onClick={() => { setBusy(true); void onDelete(entry).then(onClose).catch(() => { setError('Could not remove this food.'); setBusy(false) }) }}>Remove from diary</button><ErrorText message={error} /></Modal>
}
