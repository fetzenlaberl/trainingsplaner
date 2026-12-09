import { shareFile } from '../export/share'
import { buttonClass } from './ui'

/**
 * Shown when a PDF took so long that the browser wants a fresh tap before opening the share
 * sheet: "PDF ist fertig – Teilen".
 */
export function ShareReady({ file, title, onClose }: { file: File; title: string; onClose: () => void }) {
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-600 bg-slate-900 p-2 pl-4 text-sm text-slate-200 shadow-2xl">
      PDF ist fertig.
      <button
        type="button"
        className={`${buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')} text-white`}
        onClick={() => {
          onClose()
          void shareFile(file, title).catch((err) => {
            console.error(err)
            window.alert('Teilen hat nicht geklappt.')
          })
        }}
      >
        Teilen
      </button>
      <button type="button" className={buttonClass} aria-label="Schließen" onClick={onClose}>
        ✕
      </button>
    </div>
  )
}
