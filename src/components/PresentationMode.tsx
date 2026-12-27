import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useFullscreen } from '../hooks/useFullscreen'
import { useWakeLock } from '../hooks/useWakeLock'
import {
  AUTO_CHOICES,
  deviceInfo,
  loadPresentationSettings,
  PRESENTATION_DEVICES,
  savePresentationSettings,
  textFactor,
  type PresentationDevice,
  type PresentationSettings,
} from '../presentation/devices'
import { presentationAction } from '../presentation/keys'
import { autoNext, autoWaitMs, stepSlide, type Slide } from '../presentation/slides'
import { countdownText } from '../sessions/liveTraining'
import { BoardPagePicture } from './board/BoardPagePicture'
import { DrillPlayer } from './DrillPlayer'

/**
 * "📺 Präsentieren": a session (one slide per block), a notebook (one
 * slide per page) or one drill, full screen for a laptop with a
 * beamer, a tablet or a TV browser. Keys and remote controls turn the pages, the tablet gets touch
 * zones at the edges. Only picture or animation; clock and coaching points can be switched on.
 */
export function PresentationMode({ slides, start = 0, onClose }: PresentationProps) {
  return createPortal(<PresentationView slides={slides} start={start} onClose={onClose} />, document.body)
}

interface PresentationProps {
  slides: Slide[]
  /** Slide shown first (missing = the first one) */
  start?: number
  onClose: () => void
}

const HIDE_AFTER_MS = 3500

function PresentationView({ slides, start = 0, onClose }: PresentationProps) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  useWakeLock()
  const fullscreen = useFullscreen()
  const [settings, setSettings] = useState<PresentationSettings>(loadPresentationSettings)
  const [index, setIndex] = useState(start)
  const [black, setBlack] = useState(false)
  const [replay, setReplay] = useState(0)
  const [playing, setPlaying] = useState(false)
  /** Bar and hints visible (hide by themselves after a few seconds) */
  const [barShown, setBarShown] = useState(true)
  const [width, setWidth] = useState(() => window.innerWidth)
  const [now, setNow] = useState(Date.now)
  const [slideStart, setSlideStart] = useState(Date.now)
  const hideTimer = useRef<number | undefined>(undefined)
  const device = deviceInfo(settings.device)

  const change = (patch: Partial<PresentationSettings>) =>
    setSettings((s) => {
      const next = { ...s, ...patch }
      savePresentationSettings(next)
      return next
    })

  const wake = useCallback(() => {
    setBarShown(true)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setBarShown(false), HIDE_AFTER_MS)
  }, [])
  useEffect(() => {
    wake()
    return () => window.clearTimeout(hideTimer.current)
  }, [wake])

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [])

  const go = useCallback(
    (direction: 1 | -1) => {
      setIndex((i) => {
        const next = stepSlide(i, slides.length, direction)
        if (next !== i) setSlideStart(Date.now())
        return next
      })
      setBlack(false)
    },
    [slides.length],
  )
  const jump = useCallback(
    (to: number) => {
      setIndex(to)
      setSlideStart(Date.now())
      setBlack(false)
    },
    [],
  )

  // Next slide by itself: the animation ends first, a black picture waits.
  const shownSince = useRef(0)
  useEffect(() => {
    shownSince.current = Date.now()
  }, [index, black, settings.auto])
  useEffect(() => {
    const next = autoNext(index, slides.length, settings.loop)
    if (settings.auto === 0 || black || playing || next === null) return
    const timer = window.setTimeout(() => jump(next), autoWaitMs(settings.auto, Date.now() - shownSince.current))
    return () => window.clearTimeout(timer)
  }, [index, black, playing, settings.auto, settings.loop, slides.length, jump])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Nothing reaches the editor or drawing board behind (Backspace would delete there);
      // Tab goes on to the focus trap.
      if (e.key !== 'Tab') e.stopPropagation()
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const action = presentationAction(e.key)
      if (!action) return
      // Buttons keep their own Enter/Space, selections also their arrows.
      const target = e.target as HTMLElement | null
      if (target?.closest('select') || ((e.key === ' ' || e.key === 'Enter') && target?.closest('button'))) {
        wake()
        return
      }
      e.preventDefault()
      wake()
      if (action === 'next') go(1)
      else if (action === 'previous') go(-1)
      else if (action === 'toggle') setReplay((r) => r + 1)
      else if (action === 'black') setBlack((b) => !b)
      else if (action === 'fullscreen') void fullscreen.toggle()
      else if (action === 'first') jump(0)
      else if (action === 'last') jump(Math.max(0, slides.length - 1))
      else onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [go, jump, wake, fullscreen, onClose, slides.length])

  // Leaving full screen with Esc of the browser should not leave the presentation behind.
  useEffect(() => {
    return () => {
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined)
    }
  }, [])

  // Swipe on the tablet.
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  const slide = slides[index]
  const factor = textFactor(settings)
  const base = Math.max(14, Math.min(40, (width / 100) * 1.1 * factor))
  const planned = slide ? slide.minutes * 60_000 : 0
  const left = planned - (now - slideStart)
  const picture = slide && (slide.drill || slide.page)
  // A free block has its text in the middle; the side only comes for the clock then.
  const showSide = slide && (settings.clock || (picture && (slide.note || slide.list || (settings.points && (slide.drill || slide.points.length > 0)))))
  const barBase = 'flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 text-sm font-semibold text-slate-100'
  const barButton = `${barBase} bg-slate-800/90 hover:bg-slate-700`
  const toggle = (on: boolean) => (on ? `${barBase} bg-emerald-700 hover:bg-emerald-600` : barButton)

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Präsentation"
      className="fixed inset-0 z-[100] flex flex-col bg-slate-950 text-slate-100 outline-none"
      style={{ fontSize: base, cursor: barShown ? 'default' : 'none' }}
      onMouseMove={wake}
      onTouchStart={(e) => {
        wake()
        const t = e.touches[0]
        touchStart.current = t ? { x: t.clientX, y: t.clientY } : null
      }}
      onTouchEnd={(e) => {
        const start = touchStart.current
        const t = e.changedTouches[0]
        touchStart.current = null
        if (!start || !t || !device.touch) return
        const dx = t.clientX - start.x
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(t.clientY - start.y) * 1.5) go(dx < 0 ? 1 : -1)
      }}
    >
      {slide ? (
        <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
          <div className="relative min-h-0 min-w-0 flex-1">
            {slide.drill ? (
              <DrillPlayer drill={slide.drill} still={!settings.animate} large replay={replay} onPlaying={setPlaying} />
            ) : slide.page ? (
              <BoardPagePicture page={slide.page} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-[0.8em] p-[5%] text-center">
                <h2 className="font-bold leading-tight" style={{ fontSize: '2.2em' }}>
                  {slide.title}
                </h2>
                {slide.phase && (
                  <div className="font-semibold" style={{ color: slide.phaseColor }}>
                    {slide.phase}
                  </div>
                )}
                {slide.note && <p className="whitespace-pre-wrap text-slate-300">{slide.note}</p>}
              </div>
            )}
          </div>
          {showSide && (
            <aside className="flex shrink-0 flex-col gap-[0.6em] overflow-hidden border-slate-800 p-[1em] landscape:w-[32%] landscape:border-l portrait:max-h-[40%] portrait:border-t">
              {picture && (
                <h2 className="font-bold leading-tight" style={{ fontSize: '1.5em' }}>
                  {slide.title}
                </h2>
              )}
              {picture && slide.phase && (
                <div className="font-semibold" style={{ color: slide.phaseColor }}>
                  {slide.phase}
                </div>
              )}
              {settings.clock && (
                <div className="tabular-nums" style={{ fontSize: '2.2em' }}>
                  {planned > 0 ? (
                    <span className={left < 0 ? 'text-red-400' : 'text-emerald-400'}>{countdownText(left)}</span>
                  ) : (
                    new Date(now).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })
                  )}
                </div>
              )}
              {picture && slide.note && <p className="text-slate-300">{slide.note}</p>}
              {slide.list && (
                <div className="min-h-0">
                  <h3 className="mb-[0.3em] font-semibold text-slate-400">{slide.list.title}</h3>
                  <ul className="flex flex-col gap-[0.2em] portrait:flex-row portrait:flex-wrap portrait:gap-x-[1em]">
                    {slide.list.items.map((item, i) => (
                      <li key={i} className="truncate">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {settings.points && slide.points.length > 0 && (
                <ul className="list-disc space-y-[0.3em] pl-[1.2em] text-slate-100">
                  {slide.points.slice(0, 8).map((point, i) => (
                    <li key={i}>{point}</li>
                  ))}
                </ul>
              )}
            </aside>
          )}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center text-slate-400">Nichts zum Zeigen.</div>
      )}

      {/* Touch zones at the edges (tablet) */}
      {device.touch && slides.length > 1 && (
        <>
          <button type="button" aria-label="Zurück" className="absolute inset-y-16 left-0 z-10 w-14 bg-transparent" disabled={index === 0} onClick={() => go(-1)} />
          <button type="button" aria-label="Weiter" className="absolute inset-y-16 right-0 z-10 w-14 bg-transparent" disabled={index >= slides.length - 1} onClick={() => go(1)} />
        </>
      )}

      {black && <div className="absolute inset-0 z-20 bg-black" onClick={() => setBlack(false)} aria-label="Bild ist schwarz, antippen zum Zurückkehren" />}

      {/* Bar: hides by itself */}
      <div
        className={`absolute inset-x-0 top-0 z-30 flex flex-wrap items-center gap-2 bg-slate-950/90 p-2 transition-opacity ${barShown ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        style={{ fontSize: 16 }}
      >
        <button type="button" className={barButton} onClick={onClose} aria-label="Präsentation beenden" title="Beenden (Esc, Zurück)">
          ✕ Beenden
        </button>
        <button type="button" className={barButton} disabled={index === 0} onClick={() => go(-1)} aria-label="Vorige Folie">
          ◀
        </button>
        <span className="min-w-14 text-center tabular-nums">
          {slides.length ? index + 1 : 0} / {slides.length}
        </span>
        <button type="button" className={barButton} disabled={index >= slides.length - 1} onClick={() => go(1)} aria-label="Nächste Folie">
          ▶
        </button>
        <span className="mx-1 h-6 w-px bg-slate-700" />
        <button type="button" className={toggle(settings.animate)} aria-pressed={settings.animate} onClick={() => change({ animate: !settings.animate })} title="Animation spielen oder nur das Bild zeigen">
          🎬 Animation
        </button>
        <button type="button" className={toggle(settings.clock)} aria-pressed={settings.clock} onClick={() => change({ clock: !settings.clock })} title="Uhr: Restzeit des Blocks, sonst Uhrzeit">
          ⏱ Uhr
        </button>
        <button type="button" className={toggle(settings.points)} aria-pressed={settings.points} onClick={() => change({ points: !settings.points })} title="Coaching-Punkte neben dem Feld">
          📋 Coaching-Punkte
        </button>
        <label className="flex items-center gap-1 text-sm text-slate-300" title="Die nächste Folie kommt von selbst; eine Animation läuft vorher zu Ende">
          ⏩ Auto
          <select className="min-h-11 rounded-lg bg-slate-800 px-2 text-slate-100" value={settings.auto} onChange={(e) => change({ auto: Number(e.target.value) })}>
            <option value={0}>aus</option>
            {AUTO_CHOICES.map((seconds) => (
              <option key={seconds} value={seconds}>
                {seconds} s
              </option>
            ))}
          </select>
        </label>
        {settings.auto > 0 && (
          <button type="button" className={toggle(settings.loop)} aria-pressed={settings.loop} onClick={() => change({ loop: !settings.loop })} title="Nach der letzten Folie wieder von vorn beginnen">
            🔁 Von vorn
          </button>
        )}
        <button type="button" className={barButton} onClick={() => change({ textStep: Math.max(-2, settings.textStep - 1) })} aria-label="Schrift kleiner">
          A−
        </button>
        <button type="button" className={barButton} onClick={() => change({ textStep: Math.min(3, settings.textStep + 1) })} aria-label="Schrift größer">
          A+
        </button>
        <label className="flex items-center gap-1 text-sm text-slate-300">
          Gerät
          <select
            className="min-h-11 rounded-lg bg-slate-800 px-2 text-slate-100"
            value={settings.device}
            onChange={(e) => change({ device: e.target.value as PresentationDevice })}
          >
            {PRESENTATION_DEVICES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={barButton} onClick={() => setBlack(true)} title="Bild schwarz (Taste B)">
          ◼ Schwarz
        </button>
        {fullscreen.supported && (
          <button type="button" className={barButton} onClick={() => void fullscreen.toggle()} title="Vollbild (Taste F)">
            {fullscreen.active ? '⤡ Vollbild aus' : '⤢ Vollbild'}
          </button>
        )}
      </div>

      {/* Hint for remote controls */}
      {barShown && !device.touch && (
        <div className="absolute inset-x-0 bottom-2 z-30 text-center text-slate-400" style={{ fontSize: 16 }}>
          {device.hint} · B = schwarz · F = Vollbild · Zurück/Esc = beenden
        </div>
      )}
    </div>
  )
}
