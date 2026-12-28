import { useFullscreen } from '../hooks/useFullscreen'

/** Header button for browser fullscreen (no address bar, more room). Hidden where the browser has none (iPhone). */
export function FullscreenButton({ className = '' }: { className?: string }) {
  const { supported, active, toggle } = useFullscreen()
  if (!supported) return null
  return (
    <button
      type="button"
      aria-pressed={active}
      title={active ? 'Vollbild beenden' : 'Vollbild: Adressleiste ausblenden, mehr Platz'}
      aria-label={active ? 'Vollbild beenden' : 'Vollbild'}
      onClick={() => void toggle()}
      className={`min-h-9 shrink-0 rounded-md px-2.5 text-sm font-semibold ${
        active ? 'bg-emerald-700 text-white hover:bg-emerald-600' : 'text-slate-300 hover:bg-slate-700'
      } ${className}`}
    >
      <span aria-hidden>{active ? '⤡' : '⛶'}</span> {active ? 'Vollbild aus' : 'Vollbild'}
    </button>
  )
}
