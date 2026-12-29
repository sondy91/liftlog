import { useRef, useState } from 'react'
import { exportBackup, importBackup, parseBackupFile } from './backup'
import { db } from './db'
import { nid } from './id'
import { Icon } from './Icon'
import type { BodyMeasurements, Experience, Goal, Profile, Units } from './types'
import { cmToFtIn, displayToKg, ftInToCm, kgToDisplay, sameDisplayedWeight, todayISO, trimNum } from './units'
import { exportReminder, requestPersistentStorage } from './storageSafety'
import { useLive } from './useLive'

const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell'] as const
const MEASUREMENTS: { key: keyof BodyMeasurements; label: string }[] = [
  { key: 'waistCm', label: 'Waist' },
  { key: 'chestCm', label: 'Chest' },
  { key: 'hipsCm', label: 'Hips' },
  { key: 'armCm', label: 'Arm' },
  { key: 'thighCm', label: 'Thigh' },
]

function lengthToDisplay(cm: number, units: Units): number {
  return units === 'lb' ? Math.round((cm / 2.54) * 10) / 10 : Math.round(cm * 10) / 10
}

function displayToCm(value: number, units: Units): number {
  return units === 'lb' ? value * 2.54 : value
}

export function ProfilePage() {
  const profileQuery = useLive(() => db.profile.get('solo'), [])
  const weighInsQuery = useLive(() => db.weighIns.toArray(), [])
  const profile = profileQuery.value
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [saveError, setSaveError] = useState('')
  const [storageMsg, setStorageMsg] = useState('')

  if (profileQuery.error || weighInsQuery.error) {
    return <main className="page"><p className="save-error" role="alert">{profileQuery.error || weighInsQuery.error}</p></main>
  }
  if (!profile) return <main className="page">Loading…</main>

  const units: Units = profile.units
  const height = profile.heightCm != null ? cmToFtIn(profile.heightCm) : { ft: 0, inch: 0 }
  const weighIns = [...(weighInsQuery.value ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const equipment = profile.equipment ?? []
  const measurements = profile.measurements ?? {}
  const lengthUnit = units === 'lb' ? 'in' : 'cm'
  const reminder = exportReminder(profile.lastExportedAt)

  async function save(partial: Partial<Profile>) {
    try {
      const updatedAt = Date.now()
      await db.profile.put({ ...profile!, ...partial, updatedAt })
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

  function toggleEquipment(item: string) {
    const next = equipment.includes(item) ? equipment.filter((value) => value !== item) : [...equipment, item]
    void save({ equipment: next })
  }

  function saveMeasurement(key: keyof BodyMeasurements, raw: string) {
    if (raw === '') {
      void save({ measurements: { ...measurements, [key]: null } })
      return
    }
    const n = Number(raw)
    if (!Number.isFinite(n) || n < 0) return
    void save({ measurements: { ...measurements, [key]: displayToCm(n, units) } })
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
          <label className="block">Experience<select value={profile.experience ?? ''} onChange={(event) => void save({ experience: (event.target.value || null) as Experience | null })}>
            <option value="">Not set</option><option value="beginner">Beginner</option><option value="returning">Returning</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
          </select></label>
          <label className="block">Goal<select value={profile.goal ?? ''} onChange={(event) => void save({ goal: (event.target.value || null) as Goal | null })}>
            <option value="">Not set</option><option value="strength">Get stronger</option><option value="muscle">Build muscle</option><option value="general">General fitness</option><option value="fat_loss">Lose fat</option>
          </select></label>
          <fieldset className="equipment-picks"><legend>Available equipment</legend>
            {EQUIPMENT.map((item) => <label key={item} className="check-row"><input type="checkbox" checked={equipment.includes(item)} onChange={() => toggleEquipment(item)} />{item}</label>)}
          </fieldset>
          <div className="measurement-grid">
            {MEASUREMENTS.map(({ key, label }) => (
              <label className="block" key={key}>{label} ({lengthUnit})<input inputMode="decimal" defaultValue={measurements[key] == null ? '' : trimNum(lengthToDisplay(measurements[key]!, units))} key={`${key}-${measurements[key] ?? ''}-${units}`} onBlur={(event) => saveMeasurement(key, event.target.value)} /></label>
            ))}
          </div>
          <label className="block">Personal notes<textarea value={profile.notes} onChange={(event) => void save({ notes: event.target.value })} placeholder="Anything you’d like to remember about your training." rows={4} /></label>
          <span className="saved-note"><Icon name="shield" />Your details stay on this device</span>
        </section>
        <section className="surface-panel weight-history">
          <div className="panel-heading"><span className="guide-icon"><Icon name="history" /></span><h2>Weight history</h2></div>
          {weighIns.length ? <ul className="history">{weighIns.map((entry) => (
            <li key={entry.id}><span className="history-copy"><strong className="history-title">{entry.date}</strong><span>{trimNum(kgToDisplay(entry.weightKg, units))} {units}</span></span></li>
          ))}</ul> : <p className="hint">No weigh-ins yet. Saving a new body weight adds one here.</p>}
        </section>
        <section className="surface-panel backup-panel">
          <div className="panel-heading"><span className="guide-icon mint-icon"><Icon name="download" /></span><h2>Your data, to go</h2></div>
          <p className="hint">Keep a copy of your profile, exercises, plans and workout history. Restore it here or on another device.</p>
          {reminder ? <p className="backup-reminder" role="status">{reminder}</p> : <p className="hint">Last backup: {new Date(profile.lastExportedAt!).toLocaleString()}</p>}
          <button type="button" className="wide" onClick={() => void exportBackup().then(() => setMsg('Backup exported.')).catch(() => setMsg('Could not export the backup. Please try again.'))}><Icon name="download" />Export backup</button>
          <button type="button" className="ghost wide" onClick={() => void requestPersistentStorage().then(async (granted) => {
            await save({ storagePersisted: granted })
            setStorageMsg(granted ? 'Persistent storage granted. Keep exporting backups too.' : 'The browser did not grant persistent storage. Export backups regularly.')
          })}>Request persistent storage</button>
          {storageMsg ? <p className="hint" role="status">{storageMsg}</p> : profile.storagePersisted ? <p className="hint">Persistent storage is on for this browser.</p> : null}
          <label className="file-label backup-file">Restore a JSON backup<input ref={fileRef} type="file" accept="application/json,.json" /></label>
          <div className="row-btns"><button type="button" className="ghost" onClick={() => void onImport('merge')}>Merge backup</button><button type="button" className="ghost" onClick={() => void onImport('replace')}>Replace all data</button></div>
          {msg ? <p className="backup-status" role="status">{msg}</p> : null}
        </section>
      </div>
    </main>
  )
}
