import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { slideFontSize, type PresentationSettings } from '../presentation/devices'
import type { Slide } from '../presentation/slides'
import type { PlayOrder } from './DrillPlayer'
import { PresentationSlide } from './PresentationSlide'

interface AudienceWindowProps {
  win: Window
  slide: Slide | undefined
  settings: PresentationSettings
  now: number
  planned: number
  left: number
  replay: number
  order: PlayOrder | null
  black: boolean
}

/** What the beamer shows: only the slide, drawn into the second window. */
export function AudienceWindow({ win, slide, black, ...rest }: AudienceWindowProps) {
  const [width, setWidth] = useState(win.innerWidth)
  const [full, setFull] = useState(false)
  useEffect(() => {
    const onResize = () => setWidth(win.innerWidth)
    const onFull = () => setFull(win.document.fullscreenElement !== null)
    win.addEventListener('resize', onResize)
    win.document.addEventListener('fullscreenchange', onFull)
    return () => {
      win.removeEventListener('resize', onResize)
      win.document.removeEventListener('fullscreenchange', onFull)
    }
  }, [win])

  return createPortal(
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-slate-950 text-slate-100" style={{ fontSize: slideFontSize(rest.settings, width), cursor: full ? 'none' : 'default' }}>
      {slide && <PresentationSlide slide={slide} {...rest} audience />}
      {black && <div className="absolute inset-0 z-20 bg-black" />}
      {!full && (
        <button
          type="button"
          className="absolute inset-0 z-30 flex items-end justify-center pb-[4vh]"
          onClick={() => void win.document.documentElement.requestFullscreen?.().catch(() => undefined)}
        >
          <span className="rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white shadow-2xl" style={{ fontSize: 20 }}>
            Auf den Beamer ziehen, dann hier klicken: ⤢ Vollbild
          </span>
        </button>
      )}
    </div>,
    win.document.body,
  )
}
