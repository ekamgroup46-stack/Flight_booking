import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import 'lenis/dist/lenis.css'
import './styles/tokens.css'
import './styles/base.css'
import { App } from './app/App'
import { startLiveSession } from './app/liveSession'
import { initGoogleTag } from './lib/gtag'
import { useConsentStore } from './store/consent.store'

// Consent Mode defaults (denied) and the visitor's saved choice go in before any Google tag can load.
initGoogleTag(useConsentStore.getState().choice)
startLiveSession()

// The CRM's activity tracker (CRM/), only when the build names the CRM. It sends nothing without analytics consent.
const crmUrl = import.meta.env.VITE_CRM_URL
if (crmUrl) document.head.append(Object.assign(document.createElement('script'), { src: `${crmUrl.replace(/\/$/, '')}/t/tracker.js`, async: true }))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
