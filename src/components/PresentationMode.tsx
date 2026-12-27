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
  slideFontSize,
  type PresentationDevice,
  type PresentationSettings,
} from '../presentation/devices'
import { presentationAction } from '../presentation/keys'
import { autoNext, autoWaitMs, stepSlide, type Slide } from '../presentation/slides'
import { canOpenAudienceWindow, openAudienceWindow } from '../presentation/audienceWindow'
import { AudienceWindow } from './AudienceWindow'
import type { PlayOrder } from './DrillPlayer'
import { PresentationSlide } from './PresentationSlide'
import { PresenterDesk } from './PresenterDesk'
import { RemotePanel } from './RemotePanel'
import { useRemoteHost } from './useRemoteHost'
import { onlineConfig } from '../online/rpc'

/**
 * "📺 Präsentieren": a session (one slide per block), a notebook (one
 * slide per page) or one drill, full screen for a laptop with a
 * beamer, a tablet or a TV browser. Keys and remote controls turn the pages, the tablet gets touch
 * zones at the edges. Only picture or animation; clock and coaching points can be switched on.
 * With "🖥 Zweitfenster" the beamer gets its own window and this one becomes the coach's desk.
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
  /** Beamer window (null = only this one) */
  const [beamer, setBeamer] = useState<Window | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [order, setOrder] = useState<PlayOrder | null>(null)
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

  // Phone as remote control
  const remote = useRemoteHost({ index, count: slides.length, black, drill: Boolean(slides[index]?.drill) }, (action) => {
    if (action === 'next') go(1)
    else if (action === 'previous') go(-1)
    else if (action === 'replay') setReplay((r) => r + 1)
    else setBlack((b) => !b)
  })
  const [remoteShown, setRemoteShown] = useState(false)
  // Connected: the QR code is in the way.
  const wasConnected = useRef(false)
  useEffect(() => {
    if (remote.connected && !wasConnected.current) setRemoteShown(false)
    wasConnected.current = remote.connected
  }, [remote.connected])

  // The beamer window ends with the presentation (also when the page is left); closed by hand, the
  // presentation goes on here.
  useEffect(() => {
    if (!beamer) return
    const gone = () => setBeamer(null)
    const leave = () => beamer.close()
    beamer.addEventListener('pagehide', gone)
    window.addEventListener('pagehide', leave)
    return () => {
      beamer.removeEventListener('pagehide', gone)
      window.removeEventListener('pagehide', leave)
      beamer.close()
    }
  }, [beamer])
  const toggleBeamer = () => {
    if (beamer) {
      setBeamer(null)
      return
    }
    const win = openAudienceWindow()
    setBlocked(win === null)
    setBeamer(win)
  }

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
      // Keys pressed in the beamer window: full screen and leaving are about that window.
      const there = beamer !== null && e.view === beamer
      if (there && action === 'exit') {
        setBeamer(null)
        return
      }
      if (there && action === 'fullscreen') {
        const doc = beamer.document
        void (doc.fullscreenElement ? doc.exitFullscreen() : doc.documentElement.requestFullscreen()).catch(() => undefined)
        return
      }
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
    beamer?.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      beamer?.removeEventListener('keydown', onKey, true)
    }
  }, [go, jump, wake, fullscreen, onClose, slides.length, beamer])

  // Leaving full screen with Esc of the browser should not leave the presentation behind.
  useEffect(() => {
    return () => {
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined)
    }
  }, [])

  // Swipe on the tablet.
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  const slide = slides[index]
  const planned = slide ? slide.minutes * 60_000 : 0
  const left = planned - (now - slideStart)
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
      style={{ fontSize: slideFontSize(settings, width), cursor: barShown || beamer ? 'default' : 'none' }}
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
      {slide && beamer ? (
        <PresenterDesk
          slides={slides}
          index={index}
          settings={settings}
          now={now}
          planned={planned}
          left={left}
          replay={replay}
          order={order}
          onOrder={(from, to) => setOrder({ from, to })}
          onPlaying={setPlaying}
          black={black}
          onBlack={() => setBlack((b) => !b)}
          onReplay={() => setReplay((r) => r + 1)}
          onStep={go}
          onJump={jump}
        />
      ) : slide ? (
        <PresentationSlide slide={slide} settings={settings} now={now} planned={planned} left={left} replay={replay} onPlaying={setPlaying} />
      ) : (
        <div className="flex flex-1 items-center justify-center text-slate-400">Nichts zum Zeigen.</div>
      )}

      {/* Touch zones at the edges (tablet) */}
      {device.touch && !beamer && slides.length > 1 && (
        <>
          <button type="button" aria-label="Zurück" className="absolute inset-y-16 left-0 z-10 w-14 bg-transparent" disabled={index === 0} onClick={() => go(-1)} />
          <button type="button" aria-label="Weiter" className="absolute inset-y-16 right-0 z-10 w-14 bg-transparent" disabled={index >= slides.length - 1} onClick={() => go(1)} />
        </>
      )}

      {black && !beamer && <div className="absolute inset-0 z-20 bg-black" onClick={() => setBlack(false)} aria-label="Bild ist schwarz, antippen zum Zurückkehren" />}

      {/* Bar: hides by itself */}
      <div
        className={`z-30 flex flex-wrap items-center gap-2 bg-slate-950/90 p-2 ${
          beamer ? 'order-first border-b border-slate-800' : `absolute inset-x-0 top-0 transition-opacity ${barShown ? 'opacity-100' : 'pointer-events-none opacity-0'}`
        }`}
        style={{ fontSize: 16 }}
      >
        <button type="button" className={barButton} onClick={onClose} aria-label="Präsentation beenden" title="Beenden (Esc, Zurück)">
          ✕ Beenden
        </button>
        {/* The coach's desk has its own big buttons for these */}
        {!beamer && (
          <button type="button" className={barButton} disabled={index === 0} onClick={() => go(-1)} aria-label="Vorige Folie">
            ◀
          </button>
        )}
        <span className="min-w-14 text-center tabular-nums">
          {slides.length ? index + 1 : 0} / {slides.length}
        </span>
        {!beamer && (
          <button type="button" className={barButton} disabled={index >= slides.length - 1} onClick={() => go(1)} aria-label="Nächste Folie">
            ▶
          </button>
        )}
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
        {!beamer && (
          <button type="button" className={barButton} onClick={() => setBlack(true)} title="Bild schwarz (Taste B)">
            ◼ Schwarz
          </button>
        )}
        {canOpenAudienceWindow() && (
          <button type="button" className={toggle(beamer !== null)} aria-pressed={beamer !== null} onClick={toggleBeamer} title="Eigenes Fenster für den Beamer; hier siehst du dann Uhr, Notizen und die nächste Folie">
            🖥 Zweitfenster
          </button>
        )}
        {onlineConfig() && (
          <button
            type="button"
            className={toggle(remote.connected)}
            aria-pressed={remoteShown}
            onClick={() => {
              if (!remoteShown) remote.open()
              setRemoteShown(!remoteShown)
            }}
            title="Mit dem Handy blättern: QR-Code scannen (braucht Internet)"
          >
            📱 {remote.connected ? 'Handy verbunden' : 'Fernbedienung'}
          </button>
        )}
        {fullscreen.supported && (
          <button type="button" className={barButton} onClick={() => void fullscreen.toggle()} title="Vollbild (Taste F)">
            {fullscreen.active ? '⤡ Vollbild aus' : '⤢ Vollbild'}
          </button>
        )}
      </div>

      {blocked && !beamer && (
        <div role="alert" className="absolute inset-x-0 top-1/3 z-40 mx-auto flex w-fit max-w-[90%] items-center gap-3 rounded-xl border border-slate-600 bg-slate-900 p-4 shadow-2xl" style={{ fontSize: 16 }}>
          Der Browser hat das Zweitfenster blockiert. Erlaube Pop-ups für diese Seite (Symbol in der Adresszeile) und tippe noch einmal auf „🖥 Zweitfenster“.
          <button type="button" className={barButton} onClick={() => setBlocked(false)}>
            OK
          </button>
        </div>
      )}
      {remoteShown && <RemotePanel remote={remote} onClose={() => setRemoteShown(false)} />}
      {beamer && <AudienceWindow win={beamer} slide={slide} settings={settings} now={now} planned={planned} left={left} replay={replay} order={order} black={black} />}

      {/* Hint for remote controls */}
      {barShown && !beamer && !device.touch && (
        <div className="absolute inset-x-0 bottom-2 z-30 text-center text-slate-400" style={{ fontSize: 16 }}>
          {device.hint} · B = schwarz · F = Vollbild · Zurück/Esc = beenden
        </div>
      )}
    </div>
  )
}
