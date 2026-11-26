import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'
import App from './App.tsx'

const preloadReloadKey = 'nabta:vite-preload-reload-at'
const preloadReloadCooldownMs = 30_000

window.addEventListener('vite:preloadError', (event) => {
  const now = Date.now()
  const previousReload = Number(sessionStorage.getItem(preloadReloadKey) || 0)
  if (previousReload > 0 && now - previousReload < preloadReloadCooldownMs) return

  event.preventDefault()
  sessionStorage.setItem(preloadReloadKey, String(now))
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
