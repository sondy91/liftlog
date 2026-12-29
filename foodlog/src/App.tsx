import { useEffect, useState } from 'react'
import { db, initialize, removeEntry, restoreEntry } from './db'
import { DiaryPage } from './DiaryPage'
import { ReportsPage } from './ReportsPage'
import { LibraryPage } from './LibraryPage'
import { SettingsPage } from './SettingsPage'
import { EditEntry, FoodPicker } from './FoodPicker'
import { ErrorText, Icon } from './components'
import { localDate } from './nutrition'
import { useLive } from './useLive'
import type { DiaryEntry, Food, Meal } from './types'

type Tab = 'today' | 'nutrients' | 'foods' | 'settings'
const tabs: { id: Tab; label: string; icon: 'leaf' | 'chart' | 'book' | 'settings' }[] = [
  { id: 'today', label: 'Today', icon: 'leaf' }, { id: 'nutrients', label: 'Nutrients', icon: 'chart' },
  { id: 'foods', label: 'My foods', icon: 'book' }, { id: 'settings', label: 'Settings', icon: 'settings' },
]
const readTab = (): Tab => tabs.some((t) => `#${t.id}` === location.hash) ? location.hash.slice(1) as Tab : 'today'

export default function App() {
  const [ready, setReady] = useState(false)
  const [bootError, setBootError] = useState('')
  useEffect(() => { void initialize().then(() => setReady(true)).catch(() => setBootError('Foodlog could not open local storage. Allow browser storage, then reload.')) }, [])
  return ready ? <FoodApp /> : <main className="boot"><Icon name="leaf" size={42} /><h1>Foodlog</h1><p>{bootError || 'Opening your diary…'}</p>{bootError && <button onClick={() => location.reload()}>Reload</button>}</main>
}

function FoodApp() {
  const [tab, setTab] = useState<Tab>(readTab)
  const [date, setDate] = useState(() => {
    const saved = localStorage.getItem('foodlog-diary-date')
    return saved && /^\d{4}-\d{2}-\d{2}$/.test(saved) ? saved : localDate()
  })
  const [online, setOnline] = useState(navigator.onLine)
  const [message, setMessage] = useState('')
  const [picker, setPicker] = useState<{ meal: Meal; food?: Food; scan?: boolean } | null>(null)
  const [editing, setEditing] = useState<DiaryEntry | null>(null)
  const [removed, setRemoved] = useState<DiaryEntry | null>(null)
  const { value: data, error } = useLive(() => db.transaction('r', [db.foods, db.entries, db.days, db.settings], async () => ({
    foods: await db.foods.toArray(), entries: await db.entries.toArray(), days: await db.days.toArray(), settings: await db.settings.get('solo'),
  })))
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine)
    const hash = () => setTab(readTab())
    window.addEventListener('online', connection); window.addEventListener('offline', connection); window.addEventListener('hashchange', hash)
    return () => { window.removeEventListener('online', connection); window.removeEventListener('offline', connection); window.removeEventListener('hashchange', hash) }
  }, [])
  function navigate(next: Tab) { location.hash = next; setTab(next); window.scrollTo({ top: 0 }) }
  function changeDate(next: string) { localStorage.setItem('foodlog-diary-date', next); setDate(next) }
  function notify(text: string) { setRemoved(null); setMessage(text) }
  const currentMeal = (): Meal => new Date().getHours() < 11 ? 'Breakfast' : new Date().getHours() < 16 ? 'Lunch' : new Date().getHours() < 21 ? 'Dinner' : 'Snacks'
  return <div className="app"><header className="app-header"><a href="#today" className="brand" onClick={() => navigate('today')}><span className="brand-symbol"><Icon name="leaf" size={25} /></span>Foodlog</a><nav className="desktop-nav" aria-label="Main navigation">{tabs.map((t) => <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} className={tab === t.id ? 'active' : ''} onClick={() => navigate(t.id)}>{t.label}</button>)}</nav><span className={`device-status ${online ? '' : 'offline'}`}><span />{online ? 'On this device' : 'Offline'}</span></header>
    {!online && <p className="offline-banner" role="status">You’re offline. Your saved foods, recipes, and diary still work.</p>}
    <main className="main-content"><ErrorText message={error} />{!data?.settings ? !error && <p>Loading your foods…</p> : <>
      {tab === 'today' && <DiaryPage entries={data.entries.filter((entry) => entry.date === date)} day={data.days.find((day) => day.date === date)} targets={data.settings.targets} date={date} onDate={changeDate} onAdd={(meal, scan) => setPicker({ meal, scan })} onEdit={setEditing} onNutrients={() => navigate('nutrients')} onSettings={() => navigate('settings')} notify={notify} />}
      {tab === 'nutrients' && <ReportsPage allEntries={data.entries} days={data.days} targets={data.settings.targets} date={date} onTargets={() => navigate('settings')} />}
      {tab === 'foods' && <LibraryPage foods={data.foods} onAdd={(food) => setPicker({ food, meal: currentMeal() })} notify={notify} />}
      {tab === 'settings' && <SettingsPage key={data.settings.updatedAt} settings={data.settings} notify={notify} />}
      {picker && <FoodPicker foods={data.foods} date={date} meal={picker.meal} initialFood={picker.food} initialScan={picker.scan} onClose={() => setPicker(null)} onLogged={notify} />}
    </>}</main>
    {editing && <EditEntry entry={editing} onClose={() => setEditing(null)} onDelete={async (entry) => { await removeEntry(entry); setRemoved(entry); setMessage(`${entry.food.name} removed.`) }} />}
    <nav className="mobile-nav" aria-label="Main navigation">{tabs.map((t) => <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} className={tab === t.id ? 'active' : ''} onClick={() => navigate(t.id)}><Icon name={t.icon} size={23} /><span>{t.label}</span></button>)}</nav>
    {message && <div className="toast" role="status"><span>{message}</span>{removed && <button onClick={() => { void restoreEntry(removed).then(() => { setRemoved(null); notify('Food restored.') }).catch(() => notify('Could not restore this entry. Try again.')) }}>Undo</button>}<button aria-label="Dismiss message" onClick={() => { setMessage(''); setRemoved(null) }}><Icon name="close" size={18} /></button></div>}
    <footer className="app-footer">A little more detail. A lot less noise.</footer>
  </div>
}
