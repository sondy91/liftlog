import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles.css'

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    if (document.getElementById('foodlog-update')) return
    const bar = document.createElement('div')
    bar.id = 'foodlog-update'
    bar.className = 'toast'
    bar.setAttribute('role', 'status')
    const text = document.createElement('span')
    text.textContent = 'A new Foodlog version is ready.'
    const update = document.createElement('button')
    update.type = 'button'
    update.textContent = 'Update'
    update.addEventListener('click', () => { void updateSW(true) })
    const dismiss = document.createElement('button')
    dismiss.type = 'button'
    dismiss.setAttribute('aria-label', 'Dismiss update')
    dismiss.textContent = 'Later'
    dismiss.addEventListener('click', () => bar.remove())
    bar.append(text, update, dismiss)
    document.body.append(bar)
  },
})
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
