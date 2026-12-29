import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ExerciseDetailPage } from './ExerciseDetailPage'
import { ExercisesPage } from './ExercisesPage'
import { HistoryPage } from './HistoryPage'
import { HomePage } from './HomePage'
import { ProfilePage } from './ProfilePage'
import { SessionPage } from './SessionPage'
import { Shell } from './Shell'
import { ensureSeed } from './db'

export default function App() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    void ensureSeed().then(() => setReady(true))
  }, [])
  if (!ready) return <div className="boot">Loading your training…</div>
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/exercises" element={<ExercisesPage />} />
          <Route path="/exercises/:id" element={<ExerciseDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/session/:id" element={<SessionPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
