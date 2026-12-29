import { useRef, useState } from 'react'
import { db } from './db'
import { exportBackup, exportCSV, importBackup, readBackup } from './backup'
import { ErrorText, Icon, Modal } from './components'
import { GROUPS, NUTRIENTS } from './nutrition'
import type { FoodBackup, Nutrients, Settings } from './types'

export function SettingsPage({ settings, notify }: { settings: Settings; notify: (message: string) => void }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(NUTRIENTS.map(({ key }) => [key, String(settings.targets[key] ?? '')])))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<FoodBackup | null>(null)
  const [storage, setStorage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  async function work(task: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError('')
    try { await task() } catch (e) { setError(e instanceof Error ? e.message : 'Could not finish that action. Try again.') } finally { setBusy(false) }
  }
  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    await work(async () => {
      const targets: Nutrients = {}
      for (const { key } of NUTRIENTS) {
        if (!values[key]?.trim()) continue
        const value = Number(values[key])
        if (!Number.isFinite(value) || value <= 0) throw new Error('Targets must be positive numbers, or blank.')
        targets[key] = value
      }
      await db.settings.put({ id: 'solo', targets, updatedAt: Date.now() }); notify('Your targets are saved.')
    })
  }
  return <section className="settings-page"><header className="page-title"><div><p className="eyebrow">Make it yours</p><h1>Settings</h1></div></header>
    <div className="settings-layout"><section className="settings-panel"><h2>Your daily targets</h2><p className="muted">Enter targets you already use. Leave anything you don’t want to track blank. These are reference amounts, not medical guidance.</p>
      <form onSubmit={(e) => void save(e)}>{GROUPS.map((group, i) => {
        const fields = <div className="nutrient-inputs">{NUTRIENTS.filter((n) => n.group === group).map(({ key, label, unit }) => <label key={key}>{label} ({unit})<input aria-label={`${label} target (${unit})`} type="number" min="0.001" step="any" value={values[key] ?? ''} onChange={(e) => setValues({ ...values, [key]: e.target.value })} placeholder="Not set" /></label>)}</div>
        return i === 0 ? <section key={group}>{fields}</section> : <details key={group}><summary>{group}</summary>{fields}</details>
      })}<button className="primary full" disabled={busy}>Save targets</button></form></section>
      <div><section className="settings-panel"><h2>Keep your data</h2><p className="muted">Your diary stays in this browser on this device. Export a backup before clearing browser data or changing devices.</p><div className="backup-actions"><button disabled={busy} onClick={() => void work(async () => { await exportBackup(); notify('Backup download started.') })}><Icon name="download" />Download full backup</button><button className="secondary" disabled={busy} onClick={() => void work(async () => { await exportCSV(); notify('Diary CSV download started. Unknown nutrients are blank.') })}>Export diary CSV</button><button className="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>Restore a backup</button></div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void work(async () => { if (file.size > 30_000_000) throw new Error('This backup is too large to import here.'); setPending(readBackup(JSON.parse(await file.text()))); }); e.target.value = '' }} />
        <button className="text-button" onClick={() => void work(async () => { const persistent = await navigator.storage?.persist?.(); setStorage(persistent ? 'Persistent storage granted. Keep exporting backups too.' : 'Your browser did not grant persistent storage. Export backups regularly.') })}>Request persistent storage</button>{storage && <p className="small muted" role="status">{storage}</p>}
      </section><section className="settings-panel sources"><h2>Food sources & privacy</h2><p><strong>USDA FoodData Central</strong><br />473 public-domain foods for offline search: Foundation Foods (April 2026 release) plus five SR Legacy staples. Each food links to its original record. This is a subset of USDA’s full catalog.</p><p><strong>Open Food Facts</strong><br />Online packaged-food search and barcode lookup. Data by Open Food Facts contributors under ODbL. Check values against your package.</p><p>Only your search or barcode is sent for online lookup. Camera decoding happens on your device. Your diary and custom foods are not submitted to the service.</p><p>No account. No advertising. No background diary sync.</p><a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">USDA FoodData Central</a><a href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Open Food Facts</a><a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">Open Database License</a></section></div>
    </div><ErrorText message={error} />
    {pending && <Modal title="Restore this backup?" onClose={() => setPending(null)}><p>This backup has {pending.entries.length} diary entries and {pending.foods.length} foods. Liftlog workout data is separate.</p><p>Merge keeps newer local records. Replace swaps everything on this device. Download your current backup first if you want to keep it.</p><button className="full" disabled={busy} onClick={() => void work(async () => { await importBackup(pending, 'merge'); setPending(null); notify('Foodlog backup merged.') })}>{busy ? 'Restoring…' : 'Merge backup'}</button><button className="danger-button full" disabled={busy} onClick={() => void work(async () => { await importBackup(pending, 'replace'); setPending(null); notify('Foodlog backup restored.') })}>{busy ? 'Restoring…' : 'Replace Foodlog data'}</button></Modal>}
  </section>
}
