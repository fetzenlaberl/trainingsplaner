import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startCloudSync } from './cloud/cloudSync'
import { isPhoneScreen } from './hooks/useIsPhone'
import { applyUiTheme, useUiTheme } from './settings/uiTheme'
import { applyViewport } from './settings/layoutMode'
import { restoreDrill, startAutosave } from './store/persistence'
import { useViewStore } from './store/viewStore'

applyUiTheme(useUiTheme.getState().theme)
applyViewport()
restoreDrill()
startAutosave()
startCloudSync()

// Phones start in the library (there is no full editor on small screens).
if (isPhoneScreen()) useViewStore.getState().setView('library')

// Ask the browser not to clear the stored drills, sessions and teams when space runs low.
void navigator.storage?.persist?.().catch(() => undefined)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
