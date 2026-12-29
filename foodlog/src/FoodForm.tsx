import { useState } from 'react'
import { db } from './db'
import { ErrorText } from './components'
import { GROUPS, NUTRIENTS, uid } from './nutrition'
import { normalizeBarcode } from './foodService'
import type { Food, FoodUnit, Nutrients } from './types'

export function FoodForm({ initial, barcode = '', onSave, onBack }: { initial?: Food; barcode?: string; onSave: (food: Food) => void; onBack: () => void }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [brand, setBrand] = useState(initial?.brand ?? '')
  const [code, setCode] = useState(initial?.barcode ?? barcode)
  const [basis, setBasis] = useState(String(initial?.basis ?? 1))
  const [unit, setUnit] = useState<FoodUnit>(initial?.unit ?? 'serving')
  const [servingLabel, setServingLabel] = useState(initial?.servingLabel ?? 'serving')
  const [servingAmount, setServingAmount] = useState(String(initial?.servingAmount ?? ''))
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? '')
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(NUTRIENTS.map(({ key }) => [key, String(initial?.nutrients[key] ?? '')])))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      if (!name.trim() || !(Number(basis) > 0) || !Number.isFinite(Number(basis))) throw new Error('Enter a food name and a positive label amount.')
      const nutrients: Nutrients = {}
      for (const { key } of NUTRIENTS) {
        if (values[key].trim() === '') continue
        const n = Number(values[key])
        if (!Number.isFinite(n) || n < 0) throw new Error('Nutrition values must be zero or greater. Leave unknown values blank.')
        nutrients[key] = n
      }
      if (!Object.keys(nutrients).length) throw new Error('Enter at least one nutrition value from the label.')
      if (sourceUrl.trim() && !/^https:\/\//.test(sourceUrl.trim())) throw new Error('Use an https:// source link, or leave it blank.')
      if (unit !== 'serving' && servingAmount && (!Number.isFinite(Number(servingAmount)) || Number(servingAmount) <= 0)) throw new Error('Serving weight or volume must be positive.')
      const food: Food = {
        id: initial?.source === 'manual' ? initial.id : uid(), name: name.trim(), brand: brand.trim(), barcode: code.trim() ? normalizeBarcode(code) : undefined,
        basis: Number(basis), unit, servingLabel: servingLabel.trim() || 'serving',
        servingAmount: unit !== 'serving' && servingAmount ? Number(servingAmount) : undefined,
        nutrients, source: 'manual', sourceUrl: sourceUrl.trim() || undefined,
        sourceNote: 'Entered from your label. Blank nutrient values are unknown.', favorite: initial?.favorite ?? false, updatedAt: Date.now(),
      }
      await db.foods.put(food); onSave(food)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this food. Try again.') }
    finally { setBusy(false) }
  }
  return <form onSubmit={(e) => void save(e)} className="food-form">
    <button type="button" className="text-button" onClick={onBack}>Back</button>
    <p className="muted">Use the nutrition label. Leave anything it doesn’t report blank.</p>
    <label>Food name<input required maxLength={180} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. CookUnity chicken bowl" /></label>
    <label>Brand or meal service<input maxLength={120} value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Publix, Kirkland, CookUnity…" /></label>
    <div className="form-pair"><label>Nutrition per<input required type="number" min="0.001" step="any" value={basis} onChange={(e) => setBasis(e.target.value)} /></label>
      <label>Label unit<select value={unit} onChange={(e) => setUnit(e.target.value as FoodUnit)}><option value="serving">serving</option><option value="g">g</option><option value="ml">mL</option></select></label></div>
    <label>Serving name<input value={servingLabel} maxLength={80} onChange={(e) => setServingLabel(e.target.value)} placeholder="tray, slice, serving…" /></label>
    {unit !== 'serving' && <label>One serving equals ({unit}) · optional<input type="number" min="0.001" step="any" value={servingAmount} onChange={(e) => setServingAmount(e.target.value)} /></label>}
    {GROUPS.map((group, i) => {
      const fields = <div className="nutrient-inputs">{NUTRIENTS.filter((n) => n.group === group).map(({ key, label, unit: nutrientUnit }) => <label key={key}>{label} ({nutrientUnit})<input aria-label={`${label} (${nutrientUnit})`} type="number" min="0" step="any" inputMode="decimal" value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} placeholder="Unknown" /></label>)}</div>
      return i === 0 ? <section key={group}><h3>{group}</h3>{fields}</section> : <details key={group}><summary>{group}</summary>{fields}</details>
    })}
    <details><summary>Barcode & source</summary><label>Barcode · optional<input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} /></label>
      <label>Nutrition source link · optional<input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://www.cookunity.com/meals/…" /></label></details>
    <ErrorText message={error} /><button className="primary full" disabled={busy}>{busy ? 'Saving…' : 'Save food'}</button>
  </form>
}
