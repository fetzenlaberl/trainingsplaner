import { useEffect, type ReactNode } from 'react'

/** Sheet at the bottom of the live view (questions and choices; no browser pop-ups during the match). */
export function Sheet({ title, subtitle, onCancel, children }: { title: string; subtitle?: string; onCancel: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/60" onClick={onCancel}>
      <div
        role="dialog"
        aria-label={title}
        className="flex max-h-[85%] flex-col rounded-t-2xl border-t border-slate-700 bg-slate-900 pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
          <h3 className="min-w-0 flex-1 font-semibold">{title}</h3>
          {subtitle && <span className="font-mono text-sm text-slate-400">{subtitle}</span>}
          <button type="button" className="min-h-10 rounded-lg bg-slate-800 px-3 text-sm" onClick={onCancel}>
            Abbrechen
          </button>
        </div>
        <div className="overflow-y-auto p-3">{children}</div>
      </div>
    </div>
  )
}

export interface SheetOption {
  label: string
  onClick: () => void
  /** Tailwind classes for colour; default dark */
  className?: string
}

/** Sheet with big choice buttons. */
export function ChoiceSheet({ title, subtitle, text, options, onCancel }: { title: string; subtitle?: string; text?: string; options: SheetOption[]; onCancel: () => void }) {
  return (
    <Sheet title={title} subtitle={subtitle} onCancel={onCancel}>
      {text && <p className="mb-3 text-sm text-slate-300">{text}</p>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            onClick={o.onClick}
            className={`min-h-14 rounded-xl px-3 text-lg font-bold ${o.className ?? 'bg-slate-800 hover:bg-slate-700'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export interface ToastData {
  /** Changes for every new toast, so the timer starts again */
  id: number
  text: string
  /** Shown as "Rückgängig"; missing = information only */
  undo?: () => void
}

/** Note for 4 seconds over the hint line of the tagging (score, tiles, buttons and sheets stay free), optionally with "Rückgängig". */
export function Toast({ toast, onDone }: { toast: ToastData; onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 4000)
    return () => window.clearTimeout(timer)
  }, [toast.id, onDone])
  return (
    <div
      role="status"
      className="pointer-events-auto absolute inset-x-3 top-0.5 z-30 mx-auto flex max-w-lg items-center gap-3 rounded-xl border border-slate-600 bg-slate-800 px-4 py-1 shadow-lg"
    >
      <span className="min-w-0 flex-1 truncate font-semibold">{toast.text}</span>
      {toast.undo && (
        <button
          type="button"
          className="min-h-10 shrink-0 rounded-lg bg-slate-600 px-3 text-sm font-semibold hover:bg-slate-500"
          onClick={() => {
            // First close this one, so that the undo can show what it took back.
            const undo = toast.undo
            onDone()
            undo?.()
          }}
        >
          ↶ Rückgängig
        </button>
      )}
    </div>
  )
}
