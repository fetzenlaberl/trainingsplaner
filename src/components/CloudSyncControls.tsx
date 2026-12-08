import { useEffect, useState } from 'react'
import { cloudStatusText, connectDrive, syncNow, useCloudSync } from '../cloud/cloudSync'
import { loadGoogleScript } from '../cloud/googleAuth'
import { buttonClass } from './ui'

const ICONS = { off: '☁', idle: '☁ ✓', syncing: '☁ …', login: '☁ !', error: '☁ ⚠' } as const

/** Small cloud button in the header (only when Google Drive is connected): tap = sync now. */
export function CloudStatusButton() {
  const state = useCloudSync()
  if (state.status === 'off') return null
  const text = cloudStatusText(state)
  const alert = state.status === 'login' || state.status === 'error'
  return (
    <button
      type="button"
      title={`Google Drive: ${text}. Antippen zum Abgleichen.`}
      aria-label={`Google Drive: ${text}`}
      disabled={state.status === 'syncing'}
      onClick={() => void syncNow()}
      className={alert ? buttonClass.replace('bg-slate-800', 'bg-amber-700') : buttonClass}
    >
      {ICONS[state.status]}
    </button>
  )
}

/** Connect button or status with "Jetzt abgleichen" (phone, under "Sicherung"). */
export function CloudSyncPanel() {
  const state = useCloudSync()
  const [busy, setBusy] = useState(false)
  // Google's script is loaded ahead, so the tap can open the sign-in window at once.
  useEffect(() => {
    void loadGoogleScript().catch(() => undefined)
  }, [])

  if (state.status === 'off') {
    return (
      <div className="flex w-full flex-col gap-1">
        <button
          type="button"
          className={buttonClass}
          disabled={busy}
          onClick={() => {
            setBusy(true)
            void connectDrive()
              .catch(() => undefined)
              .finally(() => setBusy(false))
          }}
        >
          Mit Google Drive verbinden
        </button>
        {state.message && <p className="text-xs text-amber-300">{state.message}</p>}
      </div>
    )
  }
  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <span className="text-sm text-slate-300">Google Drive: {cloudStatusText(state)}</span>
      <button type="button" className={buttonClass} disabled={state.status === 'syncing'} onClick={() => void syncNow()}>
        Jetzt abgleichen
      </button>
    </div>
  )
}
