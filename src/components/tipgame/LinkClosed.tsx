/** End page after closing a tip link (invitation or expert link): the window may not close itself, so never fall back to the main page. */
export function LinkClosed({ onAgain }: { onAgain?: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Fertig" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-slate-100">
      <span className="text-5xl" aria-hidden="true">
        ✅
      </span>
      <p className="text-xl font-semibold">Fertig – du kannst dieses Fenster jetzt schließen.</p>
      <p className="max-w-sm text-sm text-slate-400">Zum Weitertippen einfach wieder den Link aus der Gruppe öffnen.</p>
      {onAgain && (
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-4 text-sm" onClick={onAgain}>
          ↩ Weiter tippen
        </button>
      )}
    </div>
  )
}
