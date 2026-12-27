import { useEffect, useRef, useState } from 'react'
import { sceneStartTime, totalDuration } from '../animation/interpolate'
import { useDrillStore } from '../store/drillStore'
import { usePlaybackStore } from '../store/playbackStore'
import { captionAt } from '../animation/caption'
import { playScenes } from '../animation/playScenes'
import { hasDrillCamera } from '../stage3d/drillCamera'
import { FIGURE_LIGHTS, FIGURE_PATTERNS, FIGURE_SIZES, FIGURE_TURFS, setLiveFiguresView, useFigures3dStore, type FigureCamera } from '../store/figures3dStore'
import type { Stage3d } from '../stage3d/figuresStage'
import { drawSign } from '../export/signPicture'
import { marksRange } from '../field/pitchMarks'
import { useLayoutStore } from '../store/layoutStore'
import { Popover } from './Popover'
import { toggleButtonClass } from './ui'
import { useFiguresExport } from './useFiguresExport'

// "3D-Figuren": thin React shell around the three.js view in src/stage3d/. three.js, the figure
// model and the turf pictures are loaded with import() when the view opens for the first time.
// The time comes from the playback store; the drill is only read.

const CAMERAS: { value: FigureCamera; label: string; title: string }[] = [
  { value: 'uebung', label: 'Wie Übung', title: 'Der Blickwinkel der normalen 3D-Ansicht (Neigung, Drehung, Abstand), auch je Szene' },
  { value: 'seite', label: 'Seite', title: 'Von der Seitenlinie' },
  { value: 'nah', label: 'Nah', title: 'Von der Seite, nur der Bereich, in dem sich etwas bewegt – auch für Bild und Video' },
  { value: 'ende', label: 'Hinten', title: 'Hinter dem Tor, längs über das Feld' },
  { value: 'tief', label: 'Tief', title: 'Auf Augenhöhe der Spieler' },
  { value: 'oben', label: 'Oben', title: 'Senkrecht von oben' },
  { value: 'ball', label: 'Ball', title: 'Die Kamera folgt dem Ball' },
  { value: 'regie', label: 'Regie', title: 'Die in den Szenen gemerkten Kameras – beim Abspielen gleitet die Kamera von Szene zu Szene' },
]

function webGl2Available() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

const smallButton = (on: boolean) => toggleButtonClass(on).replace('min-h-10', 'min-h-9').replace('px-3', 'px-2.5')

/** `compact`: phone layout (camera row to swipe, settings folded away, no mouse hints). */
export function Figures3dView({ compact = false }: { compact?: boolean } = {}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<Stage3d | null>(null)
  const [ready, setReady] = useState(false)
  // a new generation builds a new canvas and view (after the WebGL context was lost)
  const [generation, setGeneration] = useState(0)
  const camera = useFigures3dStore((s) => s.camera)
  const settings = useFigures3dStore((s) => s.settings)
  const setCamera = useFigures3dStore((s) => s.setCamera)
  const setSettings = useFigures3dStore((s) => s.setSettings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const caption = useDrillStore((s) => captionAt(s.scenes, s.sceneIndex, null))
  const playTime = usePlaybackStore((s) => s.time)
  const scenes = useDrillStore((s) => s.scenes)
  const shownCaption = playTime === null ? caption : captionAt(scenes, 0, playTime)
  const figureExport = useFiguresExport()

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    let cancelled = false
    let stage: Stage3d | null = null
    let observer: ResizeObserver | null = null
    let unsubscribe: (() => void) | null = null
    let outro = 0
    setReady(false)
    if (!webGl2Available()) {
      useFigures3dStore.getState().fail('3D-Figuren brauchen WebGL 2. Dieser Browser oder dieses Gerät kann das nicht – die flache Ansicht bleibt.')
      return
    }

    const show = () => {
      if (!stage) return
      const d = useDrillStore.getState()
      stage.setDrill({ fieldType: d.fieldType, pitch: d.pitch, scenes: playScenes(d.scenes, d.stepTiming), camera: d.camera, stepTiming: d.stepTiming })
      const { time } = usePlaybackStore.getState()
      stage.renderAt(time ?? sceneStartTime(d.scenes, d.sceneIndex))
    }
    /** After playing to the end the motion plays its outro (a shot still flies into the net); the timeline stays at its end. */
    const playOutro = () => {
      if (!stage || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
      const { timeline, motion } = stage.durations()
      if (motion <= timeline) return
      const start = performance.now()
      const step = (now: number) => {
        outro = 0
        const p = usePlaybackStore.getState()
        if (!stage || p.playing || p.time !== timeline) return
        const t = Math.min(motion, timeline + now - start)
        stage.renderAt(t)
        if (t < motion) outro = requestAnimationFrame(step)
      }
      outro = requestAnimationFrame(step)
    }

    void (async () => {
      try {
        const mod = await import('../stage3d/figuresStage')
        await mod.loadStageAssets()
        if (cancelled) return
        stage = mod.createStage3d(
          canvas,
          {
            onViewChange: (view) => useFigures3dStore.getState().setCamera(view),
            onContextLost: () => {
              if (!cancelled) setGeneration((g) => g + 1)
            },
            drawSign: (item, ownTail, maxPixels) => drawSign(item, useDrillStore.getState().images, ownTail, maxPixels),
          },
          mod.detailForScreen(window.innerWidth, window.innerHeight),
        )
        stageRef.current = stage
        setLiveFiguresView({
          pose: () => stageRef.current?.cameraPose() ?? null,
          aspect: () => {
            const r = wrap.getBoundingClientRect()
            return r.height > 0 ? r.width / r.height : 16 / 9
          },
        })
        if (import.meta.env.DEV) (window as unknown as { __stage3d?: Stage3d }).__stage3d = stage
        const store = useFigures3dStore.getState()
        stage.setOptions(store.settings)
        const rect = wrap.getBoundingClientRect()
        stage.resize(rect.width, rect.height)
        show()
        // start: the drill's own start view, else "Regie" when scenes have cameras,
        // else the camera of the normal 3D view when the drill uses it, else the last camera
        const d0 = useDrillStore.getState()
        const withCams = d0.scenes.some((sc) => sc.p3?.cam)
        if (d0.view3d) {
          stage.setCameraPose({ position: d0.view3d.p, target: d0.view3d.t })
          store.setCamera('frei')
        } else {
          const start: FigureCamera = withCams
            ? 'regie'
            : hasDrillCamera(d0.scenes, d0.camera)
              ? 'uebung'
              : store.camera === 'frei' || store.camera === 'regie' || store.camera === 'uebung'
                ? 'seite'
                : store.camera
          stage.setView(start, false)
          store.setCamera(start)
        }
        observer = new ResizeObserver(([entry]) => stage?.resize(entry.contentRect.width, entry.contentRect.height))
        observer.observe(wrap)
        let wasPlaying = usePlaybackStore.getState().playing
        const unsubDrill = useDrillStore.subscribe((s, prev) => {
          if (s.scenes !== prev.scenes || s.stepTiming !== prev.stepTiming || s.camera !== prev.camera || s.fieldType !== prev.fieldType || s.pitch !== prev.pitch || s.sceneIndex !== prev.sceneIndex) show()
        })
        const unsubPlay = usePlaybackStore.subscribe((s, prev) => {
          if (s.time === prev.time && s.playing === prev.playing) return
          show()
          const d = useDrillStore.getState()
          const total = totalDuration(playScenes(d.scenes, d.stepTiming))
          if (wasPlaying && !s.playing && s.time === total) playOutro()
          wasPlaying = s.playing
        })
        unsubscribe = () => {
          unsubDrill()
          unsubPlay()
        }
        setReady(true)
      } catch (error) {
        if (cancelled) return
        console.error(error)
        useFigures3dStore.getState().fail('3D-Figuren konnten nicht geladen werden (keine Verbindung oder zu wenig Grafikspeicher). Die flache Ansicht bleibt – später noch einmal versuchen.')
      }
    })()

    return () => {
      cancelled = true
      if (outro) cancelAnimationFrame(outro)
      observer?.disconnect()
      unsubscribe?.()
      stage?.dispose()
      stageRef.current = null
      setLiveFiguresView(null)
      if (import.meta.env.DEV) delete (window as unknown as { __stage3d?: Stage3d }).__stage3d
    }
  }, [generation])

  useEffect(() => {
    stageRef.current?.setOptions(settings)
  }, [settings, ready])

  const chooseCamera = (value: FigureCamera) => {
    setCamera(value)
    stageRef.current?.setView(value)
  }
  const hasSceneCams = useDrillStore((s) => s.scenes.some((sc) => sc.p3?.cam))
  const hasDrillCam = useDrillStore((s) => hasDrillCamera(s.scenes, s.camera))
  const sceneIndex = useDrillStore((s) => s.sceneIndex)
  const sceneCam = useDrillStore((s) => s.scenes[s.sceneIndex]?.p3?.cam)
  // no remembered cameras left: "Regie" has nothing to show ("Wie Übung" without 3D view neither)
  useEffect(() => {
    if (ready && ((!hasSceneCams && camera === 'regie') || (!hasDrillCam && camera === 'uebung'))) {
      setCamera('seite')
      stageRef.current?.setView('seite')
    }
  }, [ready, hasSceneCams, hasDrillCam, camera, setCamera])
  /** Remembers the camera as it is now for the selected scene (or removes it); one undo step. */
  const toggleSceneCam = () => {
    const stage = stageRef.current
    if (!stage) return
    if (sceneCam) {
      useDrillStore.getState().setSceneCamera3d(undefined)
      return
    }
    const pose = stage.cameraPose()
    // a remembered camera has the usual lens: closer or further away instead, the field stays as big
    const { lens = 1 } = pose
    const place = pose.position.map((v, i) => pose.target[i] + (v - pose.target[i]) * lens)
    const round = (v: number[]) => v.map((n) => Math.round(n * 100) / 100) as [number, number, number]
    useDrillStore.getState().setSceneCamera3d({ p: round(place), t: round(pose.target) })
    chooseCamera('regie')
  }
  const camButton = (
    <button
      type="button"
      aria-pressed={!!sceneCam}
      title={
        sceneCam
          ? `Die gemerkte Kamera von Szene ${sceneIndex + 1} wieder lösen`
          : `Die Kamera, wie sie jetzt steht, für Szene ${sceneIndex + 1} merken – beim Abspielen gleitet sie von Szene zu Szene („Regie“)`
      }
      disabled={!ready}
      className={`${smallButton(!!sceneCam)} shrink-0 disabled:opacity-40`}
      onClick={toggleSceneCam}
    >
      📌{compact ? '' : sceneCam ? ' Kamera lösen' : ' Kamera merken'}
    </button>
  )

  const lightSelect = (
    <select
      aria-label="Licht"
      title="Licht"
      className="min-h-9 rounded-md border border-slate-600 bg-slate-800 px-2 text-sm text-white"
      value={settings.light}
      onChange={(e) => setSettings({ light: e.target.value as typeof settings.light })}
    >
      {FIGURE_LIGHTS.map((l) => (
        <option key={l.value} value={l.value}>
          {l.label}
        </option>
      ))}
    </select>
  )
  const sizeSelect = (
    <select
      aria-label="Figurengröße"
      title="Größe der Figuren"
      className="min-h-9 rounded-md border border-slate-600 bg-slate-800 px-2 text-sm text-white"
      value={settings.size}
      onChange={(e) => setSettings({ size: Number(e.target.value) })}
    >
      {FIGURE_SIZES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  )
  const numbersButton = (
    <button
      type="button"
      aria-pressed={settings.nums}
      title="Trikotnummern aus der Beschriftung der Spieler"
      className={smallButton(settings.nums)}
      onClick={() => setSettings({ nums: !settings.nums })}
    >
      Nummern
    </button>
  )
  const turfSelect = (
    <select
      aria-label="Rasen"
      title="Rasen in dieser Ansicht"
      className="min-h-9 rounded-md border border-slate-600 bg-slate-800 px-2 text-sm text-white"
      value={settings.turf}
      onChange={(e) => setSettings({ turf: e.target.value as typeof settings.turf })}
    >
      {FIGURE_TURFS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
  const patternSelect = (
    <select
      aria-label="Muster"
      title="Mähmuster in dieser Ansicht"
      className="min-h-9 rounded-md border border-slate-600 bg-slate-800 px-2 text-sm text-white"
      value={settings.pattern}
      onChange={(e) => setSettings({ pattern: e.target.value as typeof settings.pattern })}
    >
      {FIGURE_PATTERNS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
  const marksButton = (
    <button
      type="button"
      aria-pressed={settings.marks}
      title="Raster, Pressing-Zonen und Linien aus dem Feld-Fenster zeigen"
      className={smallButton(settings.marks)}
      onClick={() => setSettings({ marks: !settings.marks })}
    >
      Zonen
    </button>
  )
  const markLabelsButton = (
    <button
      type="button"
      aria-pressed={settings.markLabels}
      title="Namen und Nummern der Zonen zeigen"
      disabled={!settings.marks}
      className={`${smallButton(settings.markLabels)} disabled:opacity-40`}
      onClick={() => setSettings({ markLabels: !settings.markLabels })}
    >
      Namen
    </button>
  )
  const textsButton = (
    <button
      type="button"
      aria-pressed={settings.texts}
      title="Texte, Textfelder, Wappen und Bilder der Übung zeigen"
      className={smallButton(settings.texts)}
      onClick={() => setSettings({ texts: !settings.texts })}
    >
      Texte
    </button>
  )
  const faceBallButton = (
    <button
      type="button"
      aria-pressed={settings.faceBall}
      title="Spieler schauen zum Ball (Ballhalter zum Passempfänger); aus = Blickrichtung wie gezeichnet"
      className={smallButton(settings.faceBall)}
      onClick={() => setSettings({ faceBall: !settings.faceBall })}
    >
      Blick zum Ball
    </button>
  )
  const marksPossible = useDrillStore((s) => marksRange(s.fieldType) !== null)
  const marksHint = !marksPossible && (
    <p className="basis-full text-xs text-slate-300">Pressing-Zonen gibt es nur auf Ganzfeld und Halbfeld. Ein Raster geht auch hier.</p>
  )
  const chooseZonesButton = (
    <button
      type="button"
      title="Raster, Pressing und Trainer-Zonen im Feld-Fenster wählen – sie erscheinen sofort auf dem Rasen"
      className={smallButton(false)}
      onClick={() => {
        // a choice nobody can see would be confusing
        if (!settings.marks) setSettings({ marks: true })
        useLayoutStore.getState().openFieldZones()
      }}
    >
      Zonen wählen
    </button>
  )
  const fieldControls = (
    <>
      {turfSelect}
      {patternSelect}
      {marksButton}
      {markLabelsButton}
      {textsButton}
      {faceBallButton}
      {marksHint}
    </>
  )
  const exportButtons = (
    <>
      <button
        type="button"
        title="Diese Stelle als Bild (PNG) speichern"
        aria-label="Bild speichern"
        disabled={!ready || figureExport.busy}
        className={`${smallButton(false)} disabled:opacity-40`}
        onClick={() => void figureExport.exportPicture()}
      >
        📷{compact ? '' : ' Bild'}
      </button>
      <button
        type="button"
        title={figureExport.canVideo ? 'Die ganze Übung als Video (MP4) speichern' : 'Video braucht zwei Szenen oder Pfeile an Spielern und Ball'}
        aria-label="Video speichern"
        disabled={!ready || figureExport.busy || !figureExport.canVideo}
        className={`${smallButton(false)} disabled:opacity-40`}
        onClick={() => void figureExport.exportVideo()}
      >
        🎬{compact ? '' : ' Video'}
      </button>
    </>
  )
  const cameraButtons = CAMERAS.filter((c) => (c.value !== 'regie' || hasSceneCams) && (c.value !== 'uebung' || hasDrillCam)).map((c) => (
    <button
      key={c.value}
      type="button"
      title={c.title}
      aria-pressed={camera === c.value}
      className={`${smallButton(camera === c.value)} shrink-0`}
      onClick={() => chooseCamera(c.value)}
    >
      {c.label}
    </button>
  ))

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden bg-slate-900" aria-label="3D-Figuren">
      <canvas key={generation} ref={canvasRef} className="block h-full w-full touch-none" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-300" role="status">
          3D-Figuren werden geladen …
        </div>
      )}
      {compact ? (
        <div className="pointer-events-none absolute top-2 right-14 left-2 flex flex-col items-start gap-1">
          <div className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-950/70 p-1" role="group" aria-label="Kamera">
            {cameraButtons}
          </div>
          <div className="pointer-events-auto flex gap-1 rounded-lg bg-slate-950/70 p-1">
            <button
              type="button"
              aria-expanded={settingsOpen}
              aria-label="Einstellungen der 3D-Figuren"
              title="Licht, Größe, Nummern, Rasen, Zonen, Texte"
              className={smallButton(settingsOpen)}
              onClick={() => setSettingsOpen(!settingsOpen)}
            >
              ⚙
            </button>
            {camButton}
            {exportButtons}
          </div>
          {settingsOpen && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg bg-slate-950/80 p-1">
              {lightSelect}
              {sizeSelect}
              {numbersButton}
              {fieldControls}
            </div>
          )}
        </div>
      ) : (
        <div className="pointer-events-none absolute top-2 right-32 left-2 flex flex-wrap items-start gap-2">
          <div className="pointer-events-auto flex flex-wrap gap-1 rounded-lg bg-slate-950/70 p-1" role="group" aria-label="Kamera">
            {cameraButtons}
          </div>
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg bg-slate-950/70 p-1 [&>div>button]:min-h-9">
            {lightSelect}
            {sizeSelect}
            {numbersButton}
            <Popover label="Feld" title="Feld: Rasen, Muster, Zonen, Namen und Texte" width="w-56">
              <div className="flex flex-col gap-1.5">
                {turfSelect}
                {patternSelect}
                <div className="flex gap-1.5">
                  {marksButton}
                  {markLabelsButton}
                  {textsButton}
                  {faceBallButton}
                </div>
                {marksHint}
              </div>
            </Popover>
            {chooseZonesButton}
          </div>
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg bg-slate-950/70 p-1">
            {camButton}
            {exportButtons}
          </div>
        </div>
      )}
      {shownCaption && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-5 bg-slate-950/75 px-4 py-1.5 text-center font-semibold text-white"
          style={{ fontSize: compact ? 14 : 'clamp(14px, 2.2vw, 22px)' }}
          aria-live="polite"
        >
          {shownCaption}
        </div>
      )}
      <p className="pointer-events-none absolute right-2 bottom-1 text-[10px] whitespace-nowrap text-white/60">
        {compact ? 'Figuren: MakeHuman (CC0) · CMU Motion Capture' : 'Körper: MakeHuman (CC0) · Bewegungen: CMU Graphics Lab Motion Capture Database'}
      </p>
      {!compact && (
        <p className="pointer-events-none absolute bottom-1 left-2 hidden text-[10px] text-white/60 md:block">
          Ziehen dreht · Mausrad/zwei Finger zoomen · Rechte Maustaste verschiebt
        </p>
      )}
      {figureExport.dialog}
    </div>
  )
}
