import { useRef, useState } from 'react'
import { exportBackup, importBackup, parseBackupFile } from './backup'
import { db } from './db'
import { nid } from './id'
import { Icon } from './Icon'
import type { Profile, Units } from './types'
import { cmToFtIn, displayToKg, ftInToCm, kgToDisplay, sameDisplayedWeight, todayISO, trimNum } from './units'
import { useLive } from './useLive'

export function ProfilePage() {
  const profileQuery = useLive(() => db.profile.get('solo'), [])
  const profile = profileQuery.value
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [saveError, setSaveError] = useState('')

  if (profileQuery.error) return <main className="page"><p className="save-error" role="alert">{profileQuery.error}</p></main>
  if (!profile) return <main className="page">Loading…</main>

  const units: Units = profile.units
  const height = profile.heightCm != null ? cmToFtIn(profile.heightCm) : { ft: 0, inch: 0 }

  async function save(partial: Partial<Profile>) {
    try {
      await db.profile.put({ ...profile!, ...partial, updatedAt: Date.now() })
      setSaveError('')
    } catch {
      setSaveError('Could not save your profile. Please try again.')
    }
  }

  async function onWeight(raw: string) {
    try {
      if (raw === '') {
        if (profile!.weightKg == null) return
        await db.profile.put({ ...profile!, weightKg: null, updatedAt: Date.now() })
        setSaveError('')
        return
      }
      const n = Number(raw)
      if (!Number.isFinite(n)) return
      const kg = displayToKg(n, units)
      if (sameDisplayedWeight(profile!.weightKg, kg, units)) return
      await db.profile.put({ ...profile!, weightKg: kg, updatedAt: Date.now() })
      await db.weighIns.put({ id: nid(), date: todayISO(), weightKg: kg })
      setSaveError('')
    } catch {
      setSaveError('Could not save your weight. Please try again.')
    }
  }

  async function onImport(mode: 'merge' | 'replace') {
    const file = fileRef.current?.files?.[0]
    if (!file) {
      setMsg('Pick a backup file first.')
      return
    }
    if (mode === 'replace') {
      const ok = window.confirm('Replace all local data with this backup? Cannot undo.')
      if (!ok) return
    }
    try {
      const data = await parseBackupFile(file)
      await importBackup(data, mode)
      setMsg(mode === 'replace' ? 'Replaced from backup.' : 'Merged backup.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Import failed')
    }
  }

  return (
    <main className="page profile-page">
      <header className="page-heading"><div><h1>Your profile.</h1><p>Your details, preferences and training data.</p></div></header>
      {saveError ? <p className="save-error" role="alert">{saveError}</p> : null}
      <div className="profile-layout">
        <section className="surface-panel profile-body">
          <div className="panel-heading"><span className="guide-icon"><Icon name="profile" /></span><h2>Your body</h2></div>
          <label className="block">Weight units<select value={units} onChange={(event) => void save({ units: event.target.value as Units })}><option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option></select></label>
          {units === 'lb' ? <div className="height-row"><label className="block">Height (feet)<input inputMode="numeric" value={profile.heightCm == null ? '' : height.ft} onChange={(event) => { const ft = Number(event.target.value) || 0; void save({ heightCm: ftInToCm(ft, height.inch) }) }} /></label><label className="block">Inches<input inputMode="numeric" value={profile.heightCm == null ? '' : height.inch} onChange={(event) => { const inch = Number(event.target.value) || 0; void save({ heightCm: ftInToCm(height.ft, inch) }) }} /></label></div> : <label className="block">Height (cm)<input inputMode="decimal" value={profile.heightCm ?? ''} onChange={(event) => { const n = event.target.value === '' ? null : Number(event.target.value); void save({ heightCm: n != null && Number.isFinite(n) ? n : null }) }} /></label>}
          <label className="block">Body weight ({units})<input inputMode="decimal" defaultValue={profile.weightKg == null ? '' : trimNum(kgToDisplay(profile.weightKg, units))} key={`${profile.weightKg}-${units}`} onBlur={(event) => void onWeight(event.target.value)} /></label>
          <p className="hint">Weight entries are saved to your local history.</p>
          <label className="block">Personal notes<textarea value={profile.notes} onChange={(event) => void save({ notes: event.target.value })} placeholder="Anything you’d like to remember about your training." rows={4} /></label>
          <span className="saved-note"><Icon name="shield" />Your details stay on this device</span>
        </section>
        <section className="surface-panel backup-panel">
          <div className="panel-heading"><span className="guide-icon mint-icon"><Icon name="download" /></span><h2>Your data, to go</h2></div>
          <p className="hint">Keep a copy of your profile, exercises, plans and workout history. Restore it here or on another device.</p>
          <button type="button" className="wide" onClick={() => void exportBackup().catch(() => setMsg('Could not export the backup. Please try again.'))}><Icon name="download" />Export backup</button>
          <label className="file-label backup-file">Restore a JSON backup<input ref={fileRef} type="file" accept="application/json,.json" /></label>
          <div className="row-btns"><button type="button" className="ghost" onClick={() => void onImport('merge')}>Merge backup</button><button type="button" className="ghost" onClick={() => void onImport('replace')}>Replace all data</button></div>
          {msg ? <p className="backup-status" role="status">{msg}</p> : null}
        </section>
      </div>
    </main>
  )
}
