import { useEffect } from 'react'

/** Shown this long unless closed earlier. */
const NOTICE_MS = 10_000

/** Short hint at the top of the window (e.g. what to do next); closes itself after a while. */
export function NoticeBanner({ text, onClose }: { text: string; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [onClose])
  return (
    // Above the timeline; clicks go through to what lies below, except on the close button.
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-40 flex justify-center px-4">
      <div role="status" className="flex items-center gap-3 rounded-lg border border-sky-500/50 bg-slate-900/95 px-4 py-2 text-sm text-sky-100 shadow-xl">
        <span>💡 {text}</span>
        <button type="button" className="pointer-events-auto rounded px-1.5 text-slate-400 hover:bg-slate-700 hover:text-white" aria-label="Hinweis schließen" onClick={onClose}>
          ✕
        </button>
      </div>
    </div>
  )
}
