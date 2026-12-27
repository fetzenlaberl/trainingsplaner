import { remoteLink } from '../presentation/remote'
import { QrCode } from '../share/QrCode'
import { buttonClass, dangerButtonClass } from './ui'
import type { RemoteHost } from './useRemoteHost'

/** QR code for the phone, over the presentation on the laptop. */
export function RemotePanel({ remote, onClose }: { remote: RemoteHost; onClose: () => void }) {
  const { session, connected, error, opening } = remote
  return (
    <div role="region" aria-label="Fernbedienung" className="absolute top-16 right-3 z-40 flex w-80 max-w-[90%] flex-col gap-3 rounded-xl border border-slate-600 bg-slate-900 p-4 shadow-2xl" style={{ fontSize: 16 }}>
      <h2 className="font-semibold">📱 Handy als Fernbedienung</h2>
      {session ? (
        <>
          <p className="text-sm text-slate-300">Mit der Kamera des Handys scannen und den Link öffnen. Das Handy braucht Internet.</p>
          <div className="flex justify-center">
            <QrCode text={remoteLink(session.token, window.location.href)} size={260} label="QR-Code für die Fernbedienung" />
          </div>
          <p role="status" className={connected ? 'font-semibold text-emerald-400' : 'text-slate-400'}>
            {connected ? '✓ Handy verbunden' : 'Wartet auf das Handy …'}
          </p>
        </>
      ) : (
        opening && <p className="text-slate-400">Wird vorbereitet …</p>
      )}
      {error && <p className="text-sm text-amber-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={onClose}>
          Ausblenden
        </button>
        {session && (
          <button
            type="button"
            className={dangerButtonClass}
            onClick={() => {
              remote.close()
              onClose()
            }}
          >
            Trennen
          </button>
        )}
        {!session && !opening && (
          <button type="button" className={buttonClass} onClick={remote.open}>
            Noch einmal
          </button>
        )}
      </div>
    </div>
  )
}
