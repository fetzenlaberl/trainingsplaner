import { CustomColorSwatch } from './controls'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useCloseOnEscape } from '../hooks/useCloseOnEscape'
import { useCloseOnFocusOut } from '../hooks/useCloseOnFocusOut'
import { buttonClass } from './ui'

const MIN_PANEL_HEIGHT = 160
/** Space between button and panel (mt-1) */
const PANEL_GAP = 4

interface PopoverProps {
  /** Content of the button */
  label: ReactNode
  /** Tooltip and accessible name of the button */
  title: string
  children: ReactNode
  /** Which edge of the button the panel lines up with */
  align?: 'left' | 'right'
  /** Closes the panel after a click on a button inside (e.g. a color) */
  closeOnPick?: boolean
  /** Width of the panel */
  width?: string
}

/** A button that opens a small panel with any controls; closes on a tap outside or Escape. */
export function Popover({ label, title, children, align = 'left', closeOnPick = false, width = 'w-80' }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  /** Sideways shift, height and side (above/below the button) that keep the panel on screen; null until measured */
  const [place, setPlace] = useState<{ shift: number; maxHeight: number; up: boolean } | null>(null)

  useLayoutEffect(() => {
    if (!open) {
      setPlace(null)
      return
    }
    const measure = () => {
      if (!ref.current || !panelRef.current) return
      const margin = 8
      const viewWidth = Math.min(window.innerWidth, document.documentElement.clientWidth)
      const button = ref.current.getBoundingClientRect()
      const width = panelRef.current.offsetWidth
      const left = align === 'right' ? button.right - width : button.left
      const wanted = Math.max(margin, Math.min(left, viewWidth - margin - width))
      const below = window.innerHeight - button.bottom - PANEL_GAP - margin
      const above = button.top - PANEL_GAP - margin
      // Opens upwards when it does not fit below and there is more room above (e.g. in the timeline).
      const up = below < panelRef.current.scrollHeight && above > below
      const room = up ? above : below
      setPlace({ shift: wanted - left, maxHeight: Math.max(MIN_PANEL_HEIGHT, Math.min(window.innerHeight * 0.7, room)), up })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, align])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])
  useCloseOnFocusOut(open, ref, () => setOpen(false))
  useCloseOnEscape(open, () => setOpen(false))

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className={open ? buttonClass.replace('bg-slate-800', 'bg-slate-600') : buttonClass}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={title}
        title={title}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        <span aria-hidden className="text-xs text-slate-400">
          ▾
        </span>
      </button>
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={title}
          // Out of the way while it is measured, so that it cannot make the page scroll.
          style={
            place
              ? { maxHeight: place.maxHeight, transform: place.shift ? `translateX(${place.shift}px)` : undefined }
              : { position: 'fixed', top: 0, left: 0, right: 'auto', visibility: 'hidden' }
          }
          onClick={(e) => {
            if (closeOnPick && (e.target as HTMLElement).closest('button')) setOpen(false)
          }}
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} ${place?.up ? 'bottom-full mb-1' : 'mt-1'} z-40 flex max-h-[70dvh] scheme-dark ${width} max-w-[calc(100vw-1rem)] flex-col gap-3 overflow-y-auto overscroll-contain rounded-xl border border-slate-600 bg-slate-900 p-3 shadow-2xl`}
        >
          {children}
        </div>
      )}
    </div>
  )
}

/** A titled group inside a popover. */
export function PopoverSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{title}</div>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  )
}

/** Color button showing the current color; the panel holds the swatches. */
export function ColorPopover({
  label,
  colors,
  value,
  onSelect,
  custom = false,
}: {
  label: string
  colors: { value: string; name: string; swatch?: string }[]
  value: string
  onSelect: (color: string) => void
  /** Offer "Eigene Farbe …" at the end */
  custom?: boolean
}) {
  const current = colors.find((c) => c.value === value)
  return (
    <Popover
      title={`${label}: ${current?.name ?? (/^#[0-9a-f]{6}$/i.test(value) ? `eigene Farbe ${value}` : 'gemischt')}`}
      closeOnPick
      width="w-72"
      label={
        <>
          <span
            aria-hidden
            className="h-5 w-5 rounded-full border-2 border-slate-500"
            style={{ background: current?.swatch ?? (value || 'linear-gradient(135deg, #64748b 50%, #cbd5e1 50%)') }}
          />
          <span className="hidden sm:inline">{label}</span>
        </>
      }
    >
      <ColorGrid label={label} colors={colors} value={value} onSelect={onSelect} custom={custom} />
    </Popover>
  )
}

/** The round swatches of a color choice (inside a popover). */
export function ColorGrid({
  label,
  colors,
  value,
  onSelect,
  custom = false,
  columns = 'grid-cols-7',
}: {
  label: string
  colors: { value: string; name: string; swatch?: string }[]
  value: string
  onSelect: (color: string) => void
  custom?: boolean
  /** Tailwind grid columns, e.g. 'grid-cols-10' for smaller swatches */
  columns?: string
}) {
  return (
    <div className={`grid w-full ${columns} gap-1.5`}>
      {colors.map((c) => (
        <button
          key={c.value}
          type="button"
          title={c.name}
          aria-label={`${label}: ${c.name}`}
          aria-pressed={value === c.value}
          onClick={() => onSelect(c.value)}
          className={`aspect-square rounded-full border-2 ${
            value === c.value ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'
          }`}
          style={{ background: c.swatch ?? c.value }}
        />
      ))}
      {custom && <CustomColorSwatch label={label} value={value} known={colors.some((c) => c.value === value)} onSelect={onSelect} className="aspect-square" />}
    </div>
  )
}
