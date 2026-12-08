import { useEffect, useRef, useState } from 'react'
import {
  CLOUD_NOTICE,
  cloudStatusText,
  connectDrive,
  deleteDriveData,
  disconnectDrive,
  syncNow,
  useCloudSync,
} from '../cloud/cloudSync'
import { loadGoogleScript } from '../cloud/googleAuth'
import { useCloseOnEscape } from '../hooks/useCloseOnEscape'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { buttonClass, dangerButtonClass } from './ui'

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

/** Notice and connect button, or status with sync, disconnect and delete (phone fold and dialog). */
export function CloudSyncPanel() {
  const state = useCloudSync()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  // Google's script is loaded ahead, so the tap can open the sign-in window at once.
  useEffect(() => {
    void loadGoogleScript().catch(() => undefined)
  }, [])

  const message = state.message && <p className="text-xs text-amber-300">{state.message}</p>

  if (state.status === 'off') {
    return (
      <div className="flex w-full flex-col gap-2">
        <p className="text-xs text-slate-400">{CLOUD_NOTICE}</p>
        <button
          type="button"
          className={buttonClass}
          disabled={busy}
          onClick={() => {
            setBusy(true)
            setDone(null)
            void connectDrive()
              .catch(() => undefined)
              .finally(() => setBusy(false))
          }}
        >
          Mit Google Drive verbinden
        </button>
        {message}
        {done && <p className="text-xs text-emerald-300">{done}</p>}
      </div>
    )
  }
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-300">Google Drive: {cloudStatusText(state)}</span>
        <button type="button" className={buttonClass} disabled={state.status === 'syncing'} onClick={() => void syncNow()}>
          Jetzt abgleichen
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={buttonClass}
          title="Dieses Gerät gleicht nicht mehr ab; die Daten hier und in Google Drive bleiben"
          onClick={() => {
            if (!window.confirm('Verbindung zu Google Drive trennen? Die Daten auf diesem Gerät und in Google Drive bleiben erhalten.')) return
            disconnectDrive()
            setDone('Verbindung getrennt. Die Daten auf diesem Gerät bleiben.')
          }}
        >
          Verbindung trennen
        </button>
        <button
          type="button"
          className={dangerButtonClass}
          disabled={busy || state.status === 'syncing'}
          title="Löscht die Dateien der App in Google Drive; die Daten auf diesem Gerät bleiben"
          onClick={() => {
            setBusy(true)
            void deleteDriveData(() =>
              window.confirm(
                'Alle Daten des Trainingsplaners in Google Drive löschen und die Verbindung trennen?\n\n' +
                  'Die Daten auf diesem Gerät bleiben. Andere verbundene Geräte laden ihren Stand beim nächsten Abgleich wieder hoch – dort vorher trennen.',
              ),
            )
              .then((deleted) => {
                if (deleted) setDone('Die Daten in Google Drive sind gelöscht, die Verbindung ist getrennt.')
              })
              .finally(() => setBusy(false))
          }}
        >
          Daten in Google Drive löschen
        </button>
      </div>
      {message}
    </div>
  )
}

/** Tablet/PC: the panel in a window, from "⋯ → Google Drive …". */
export function CloudSyncDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  useCloseOnEscape(true, onClose)
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        data-blocks-editing
        aria-label="Google Drive"
        className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-slate-600 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 className="text-lg font-semibold text-white">Google Drive</h2>
        <CloudSyncPanel />
        <div className="flex justify-end">
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  )
}
