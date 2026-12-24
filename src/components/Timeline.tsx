import { useGhostStore } from '../store/ghostStore'
import { useFollowStore } from '../store/followStore'
import { useFigures3dStore } from '../store/figures3dStore'
import { locateTime, sceneStartTime, totalDuration } from '../animation/interpolate'
import { useRef } from 'react'
import { CAMERA_PRESETS, cameraPreset, matchingPreset, sceneCamera } from '../perspective/camera'
import { PaceButton, SceneTiming } from './PaceControls'
import { Popover } from './Popover'
import { realFigureOf } from '../realfigures/figureList'
import { cleanCaption, MAX_CAPTION_LENGTH } from '../animation/caption'
import { movingSteps } from '../animation/scenes'
import { idleText, joinedOrder, stepPlay, stillText } from '../animation/playScenes'
import { currentScene, useDrillStore, type DrillContent } from '../store/drillStore'
import { useToolStore } from '../store/toolStore'
import { usePlaybackLoop } from '../hooks/usePlaybackLoop'
import { togglePlayback } from '../store/playbackActions'
import { DEFAULT_DISTANCE, DEFAULT_TILT, MAX_DISTANCE, MAX_TILT, MAX_TURN, MIN_DISTANCE, MIN_TILT, MIN_TURN } from '../perspective/perspective'
import { SPEEDS, usePlaybackStore } from '../store/playbackStore'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

/** Camera distance as shown next to the slider, e.g. "2,5×". */
function distanceText(value: number): string {
  return `${value.toFixed(2).replace(/0$/, '').replace('.', ',')}×`
}

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`
}

function formatNumber(value: number): string {
  return String(value).replace('.', ',')
}

/** Scene list, scene actions and playback controls. */
export function Timeline() {
  const scenes = useDrillStore((s) => s.scenes)
  const sceneIndex = useDrillStore((s) => s.sceneIndex)
  const selectScene = useDrillStore((s) => s.selectScene)
  const addScene = useDrillStore((s) => s.addScene)
  const deleteScene = useDrillStore((s) => s.deleteScene)
  const time = usePlaybackStore((s) => s.time)
  const playing = usePlaybackStore((s) => s.playing)
  const speed = usePlaybackStore((s) => s.speed)
  const seek = usePlaybackStore((s) => s.seek)
  const stop = usePlaybackStore((s) => s.stop)
  const setSpeed = usePlaybackStore((s) => s.setSpeed)
  // The camera belongs to the drill (or to the selected scene if it has an own one): saved with it and used by the video.
  const perspectiveOn = useDrillStore((s) => sceneCamera(currentScene(s), s.camera).on)
  const tilt = useDrillStore((s) => Math.round(sceneCamera(currentScene(s), s.camera).tilt))
  const turn = useDrillStore((s) => Math.round(sceneCamera(currentScene(s), s.camera).turn))
  const distance = useDrillStore((s) => sceneCamera(currentScene(s), s.camera).distance)
  const setCamera = useDrillStore((s) => s.setCamera)
  const setPerspectiveOn = (on: boolean) => setCamera({ on })
  // "3D-Figuren" (own view, not in the drill) and "3D-Ansicht" (tilted field, in the drill) exclude each other
  const figuresOpen = useFigures3dStore((s) => s.open)
  const figuresNotice = useFigures3dStore((s) => s.notice)
  const perspectiveShown = perspectiveOn && !figuresOpen
  const setTilt = (value: number) => setCamera({ tilt: value })
  const setTurn = (value: number) => setCamera({ turn: value })
  usePlaybackLoop()

  // One scene with numbered lines plays step by step, without changing the drill.
  const stepTiming = useDrillStore((s) => s.stepTiming)
  const byStep = stepPlay(scenes, stepTiming)
  const still = stillText(byStep.still) ?? idleText(byStep.idle.length)
  const total = totalDuration(byStep.scenes ?? scenes)
  const animating = time !== null
  const shownIndex = animating ? locateTime(scenes, time).index : sceneIndex
  const sliderValue = time ?? sceneStartTime(scenes, sceneIndex)

  const editScene = (index: number) => {
    stop()
    selectScene(index)
  }

  return (
    <div className="flex flex-col gap-2 border-t border-slate-700 bg-slate-900 py-2 pr-12 pl-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <button
          type="button"
          className={`${buttonClass} min-w-24 justify-center`}
          disabled={total <= 0}
          title={
            total <= 0
              ? 'Für die Animation zwei Szenen anlegen oder Pfeile an Spielern und Ball zeichnen'
              : byStep.order
                ? byStep.order === 'joined'
                  ? 'Pfeile abspielen (Leertaste): Was aneinander anschließt, läuft nacheinander. Für eine feste Reihenfolge Schritt-Nummern ①②③ vergeben.'
                  : 'Alle Pfeile gleichzeitig abspielen (Leertaste). Für eine Reihenfolge Schritt-Nummern ①②③ vergeben.'
                : byStep.scenes
                  ? 'Die Schritte ①②③ nacheinander abspielen (Leertaste) – die Übung bleibt, wie sie gezeichnet ist'
                  : 'Abspielen (Leertaste)'
          }
          onClick={togglePlayback}
        >
          {playing ? '❚❚ Pause' : '▶ Abspielen'}
        </button>
        {animating && (
          <button type="button" className={buttonClass} onClick={stop} title="Zurück zum Bearbeiten">
            ■ Stopp
          </button>
        )}
        <input
          type="range"
          aria-label="Zeit"
          className="min-w-32 flex-1 accent-emerald-500"
          min={0}
          max={Math.max(total, 1)}
          step={10}
          value={sliderValue}
          disabled={total <= 0}
          onChange={(e) => {
            if (!animating) useDrillStore.getState().select(null)
            seek(Number(e.target.value))
          }}
        />
        <span className="w-24 text-right text-sm text-slate-400 tabular-nums">
          {formatSeconds(sliderValue)} / {formatSeconds(total)}
        </span>
        {still && (
          <button
            type="button"
            className="min-h-8 rounded-md bg-amber-900/60 px-2 py-1 text-xs text-amber-100 enabled:hover:bg-amber-900"
            // Elements can only be selected on the flat field.
            disabled={perspectiveOn || figuresOpen}
            onClick={() => {
              stop()
              useToolStore.getState().setTool('select')
              useDrillStore.getState().selectMany(byStep.idle)
            }}
            title={(perspectiveOn || figuresOpen ? '' : 'Antippen zeigt sie im Feld. ') + (byStep.order ? 'Diese Pfeile stehen beim Abspielen still. Den Pfeil dort beginnen lassen, wo Ball oder Spieler steht (höchstens 2 m daneben). Von zwei Wegen desselben Spielers läuft nur einer.' : 'In diesen Schritten bewegt sich nichts, sie werden beim Abspielen übersprungen. Den Pfeil dort beginnen lassen, wo Ball oder Spieler gerade steht (Spieler höchstens 2 m, Ball höchstens 4 m daneben).')}
          >
            {still}
          </button>
        )}
        <select
          aria-label="Tempo"
          title="Tempo der Animation"
          className={inputClass}
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value) as typeof speed)}
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {formatNumber(s)}×
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={perspectiveShown}
          title={figuresOpen ? 'Schließt die 3D-Figuren und zeigt die 3D-Ansicht (gekipptes Feld)' : 'Perspektivische TV-Ansicht zum Anschauen und Exportieren (Bearbeiten nur flach)'}
          onClick={() => {
            useDrillStore.getState().select(null)
            if (figuresOpen) {
              useFigures3dStore.getState().setOpen(false)
              if (!perspectiveOn) setPerspectiveOn(true)
              return
            }
            setPerspectiveOn(!perspectiveOn)
          }}
          className={`${perspectiveShown ? `${buttonClass} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass} ${figuresOpen ? 'opacity-60' : ''}`}
        >
          3D-Ansicht
        </button>
        <button
          type="button"
          aria-pressed={figuresOpen}
          title="Die Übung als echte 3D-Szene mit Spielerfiguren ansehen und abspielen (gezeichnet wird weiter flach)"
          onClick={() => {
            useDrillStore.getState().select(null)
            useFigures3dStore.getState().setOpen(!figuresOpen)
          }}
          className={figuresOpen ? `${buttonClass} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
        >
          3D-Figuren
        </button>
        {figuresNotice && (
          <span role="alert" className="flex items-center gap-1 rounded-md bg-amber-900/60 px-2 py-1 text-xs text-amber-100">
            {figuresNotice}
            <button type="button" aria-label="Hinweis schließen" className="px-1 text-amber-200 hover:text-white" onClick={() => useFigures3dStore.getState().clearNotice()}>
              ✕
            </button>
          </span>
        )}
        <button
          type="button"
          title="Showcase-Stil mit einem Tipp: Stadion-Rasen, Spieler als Scheiben und Texte auf dem Rasen, Spotlight unter hervorgehobenen Spielern, Coaching-Etiketten eintippen, 3D-Ansicht von der Tribüne. Rückgängig mit ↶."
          onClick={() => {
            useDrillStore.getState().select(null)
            useDrillStore.getState().applyShowcase()
          }}
          className={buttonClass}
        >
          ✨ Showcase
        </button>
        <GhostButton />
        <FollowButton />
        <CameraPresets />
        {perspectiveShown && (
          <label className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm text-slate-400">
            Neigung
            <input
              type="range"
              className="w-24 accent-emerald-500"
              min={MIN_TILT}
              max={MAX_TILT}
              step={1}
              value={tilt}
              onChange={(e) => setTilt(Number(e.target.value))}
            />
            <span className="inline-block w-10 shrink-0 text-right tabular-nums">{tilt}°</span>
          </label>
        )}
        {perspectiveShown && (
          <label
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm text-slate-400"
            title="Kamera-Abstand: kleiner = näher dran, das Feld wird nach hinten stärker schmaler. „Standard“ = wie bisher."
          >
            Abstand
            <input
              type="range"
              className="w-24 accent-emerald-500"
              min={MIN_DISTANCE}
              max={MAX_DISTANCE}
              step={0.05}
              value={distance ?? DEFAULT_DISTANCE}
              aria-valuetext={distance === undefined ? 'Standard' : distanceText(distance)}
              onChange={(e) => setCamera({ distance: Number(e.target.value) })}
            />
            <span className="inline-block w-16 shrink-0 overflow-hidden text-ellipsis text-right tabular-nums">{distance === undefined ? 'Standard' : distanceText(distance)}</span>
          </label>
        )}
        {perspectiveShown && (
          <div
            role="group"
            aria-label="Drehung der 3D-Ansicht"
            className="flex flex-wrap items-center gap-1.5 text-sm text-slate-400"
            title="Tipp: In der 3D-Ansicht aufs Feld fassen und ziehen – links/rechts dreht, hoch/runter neigt."
          >
            <button type="button" className={buttonClass} aria-label="45° nach links drehen" onClick={() => setTurn(turn - 45)}>
              ⟲ 45°
            </button>
            <label className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
              Drehung
              <input
                type="range"
                className="w-28 accent-emerald-500"
                min={MIN_TURN}
                max={MAX_TURN}
                step={1}
                value={turn}
                onChange={(e) => setTurn(Number(e.target.value))}
              />
              <span className="inline-block w-12 shrink-0 text-right tabular-nums">{turn}°</span>
            </label>
            <button type="button" className={buttonClass} aria-label="45° nach rechts drehen" onClick={() => setTurn(turn + 45)}>
              ⟳ 45°
            </button>
            <button
              type="button"
              className={buttonClass}
              disabled={turn === 0 && tilt === DEFAULT_TILT && distance === undefined}
              onClick={() => setCamera({ turn: 0, tilt: DEFAULT_TILT, distance: undefined })}
            >
              Zurück
            </button>
          </div>
        )}
        <span className="mx-1 hidden h-6 w-px bg-slate-700 sm:block" aria-hidden />
        <div role="group" aria-label="Szenen" className="flex flex-wrap gap-1">
          {scenes.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === shownIndex}
              title={`Szene ${i + 1} bearbeiten`}
              onClick={() => editScene(i)}
              className={`min-h-10 min-w-10 rounded-md px-3 text-sm font-semibold ${
                i === shownIndex
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {i + 1}
              {scenes[i].camera && (
                <span aria-label=" (eigene Kamera)" title="Eigene Kamera" className="ml-0.5 text-[10px] align-top">
                  🎥
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={buttonClass}
          title="Neue Szene nach der aktuellen; Ball und Spieler wandern ans Ende ihrer Linien"
          onClick={() => {
            stop()
            addScene()
          }}
        >
          + Szene
        </button>
        <NumberArrowsButton />
        <StepScenesButton onBefore={stop} />
        <button
          type="button"
          className={dangerButtonClass}
          disabled={scenes.length <= 1}
          onClick={() => {
            stop()
            deleteScene()
          }}
        >
          − Szene
        </button>
        <PaceButton />
        <SceneTiming />
        <FitDurationsButton onBefore={stop} />
        <StepTimingButton />
        <FaceRunButton />
        <AutoPoseButton />
        <CaptionInput />
      </div>
    </div>
  )
}

/** Caption of the selected scene; typing is one undo step (taken when the field is left). */
function CaptionInput() {
  const caption = useDrillStore((s) => currentScene(s).caption ?? '')
  const sceneIndex = useDrillStore((s) => s.sceneIndex)
  const setCaption = useDrillStore((s) => s.setSceneCaptionLive)
  const beforeRef = useRef<DrillContent | null>(null)
  const finish = () => {
    const state = useDrillStore.getState()
    const raw = currentScene(state).caption ?? ''
    if (raw !== cleanCaption(raw)) setCaption(cleanCaption(raw))
    if (beforeRef.current) state.pushHistory(beforeRef.current)
    beforeRef.current = null
  }
  return (
    <input
      type="text"
      className={`${inputClass} min-w-40 flex-1 basis-56`}
      aria-label={`Bildunterschrift der Szene ${sceneIndex + 1}`}
      placeholder={`Bildunterschrift Szene ${sceneIndex + 1} (optional)`}
      title="Erscheint unten im Bild, solange diese Szene läuft – auch im Video, PNG und PDF"
      maxLength={MAX_CAPTION_LENGTH}
      value={caption}
      onChange={(e) => {
        beforeRef.current ??= useDrillStore.getState().snapshot()
        setCaption(e.target.value)
      }}
      onBlur={finish}
      onKeyDown={(e) => {
        // Enter or Escape ends the input; the keys do not reach the pitch shortcuts.
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
        e.stopPropagation()
      }}
    />
  )
}

/** Camera presets (from above, stand, behind the goal, low at the touchline); the camera is saved with the drill. */
function CameraPresets() {
  const camera = useDrillStore((s) => sceneCamera(currentScene(s), s.camera))
  const ownCamera = useDrillStore((s) => currentScene(s).camera !== undefined)
  const sceneIndex = useDrillStore((s) => s.sceneIndex)
  const setSceneOwnCamera = useDrillStore((s) => s.setSceneOwnCamera)
  const orientation = useDrillStore((s) => s.pitch.orientation)
  const active = matchingPreset(camera, orientation)
  return (
    <Popover label={<>🎥 Kamera</>} title="Kamera-Vorlagen – die Kamera wird mit der Übung gespeichert und im Video verwendet" width="w-72">
      <label className="flex items-start gap-2 rounded-md bg-slate-800 p-2 text-sm text-slate-200">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-emerald-500"
          checked={ownCamera}
          onChange={(e) => setSceneOwnCamera(e.target.checked)}
        />
        <span>
          Eigene Kamera für Szene {sceneIndex + 1}
          <span className="block text-xs text-slate-400">
            {ownCamera
              ? 'Vorlagen, Neigung und Drehung gelten nur für diese Szene; beim Abspielen gleitet die Kamera hierher.'
              : 'Aus: Die Szene folgt der Grundkamera der Übung.'}
          </span>
        </span>
      </label>
      <div className="flex flex-col gap-1">
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.key}
            type="button"
            aria-pressed={active === preset.key}
            onClick={() => {
              useDrillStore.getState().select(null)
              useDrillStore.getState().setCamera(cameraPreset(preset.key, orientation))
            }}
            className={`flex flex-col items-start rounded-md px-3 py-2 text-left ${
              active === preset.key ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-slate-700'
            }`}
          >
            <span className="text-sm font-semibold">{preset.name}</span>
            <span className={`text-xs ${active === preset.key ? 'text-emerald-100' : 'text-slate-400'}`}>{preset.hint}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500">Danach mit Neigung, Drehung oder Ziehen auf dem Feld feinjustieren.</p>
    </Popover>
  )
}

/** "👻 Vorherige Szenen": earlier scenes faded under the current one (also in PNG/PDF). */
function GhostButton() {
  const on = useGhostStore((s) => s.on)
  const toggle = useGhostStore((s) => s.toggle)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Vorherige Szenen blass zeigen"
      title="Ausgangspositionen und Laufwege der vorherigen Szenen blass zeigen (je weiter zurück, desto blasser; auch im PNG/PDF, nicht im Video)"
      onClick={toggle}
      className={on ? `${buttonClass} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
    >
      👻<span className="hidden lg:inline">Vorherige Szenen</span>
    </button>
  )
}

/** "⏱ passend": every scene gets the length its ways need. */
function FitDurationsButton({ onBefore }: { onBefore: () => void }) {
  // Scenes with "Echtes Tempo" have a fitting length anyway.
  const many = useDrillStore((s) => s.scenes.slice(0, -1).some((scene) => !scene.pace))
  const fit = useDrillStore((s) => s.fitSceneDurations)
  return (
    <button
      type="button"
      className={buttonClass}
      disabled={!many}
      aria-label="Dauer aller Szenen passend zu den Wegen setzen"
      title="Setzt die Dauer jeder Szene mit fester Dauer nach ihren Wegen (Spieler ca. 5 m/s, Pass und Schuss dreimal so schnell; bei „Schritte nacheinander“ zählen die Schritte zusammen), 1–10 s"
      onClick={() => {
        onBefore()
        fit()
      }}
    >
      ⏱<span className="hidden lg:inline">passend</span>
    </button>
  )
}

/** "🤸 Haltung automatisch": only for drills with realistic players or goalkeepers. */
function AutoPoseButton() {
  const on = useDrillStore((s) => s.autoPose)
  const setOn = useDrillStore((s) => s.setAutoPose)
  const shown = useDrillStore((s) => s.scenes.some((scene) => scene.items.some((i) => ['player', 'keeper'].includes(realFigureOf(i)?.group ?? ''))))
  if (!shown) return null
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Haltung der realistischen Spieler automatisch"
      title="Beim Abspielen laufen, sprinten, dribbeln, passen und schießen die realistischen Spieler von selbst – alle, die auf „Stehen“ gestellt sind. Der Torwart hält Schüsse (Schuss-Pfeil), wenn er auf „Bereit“ steht. Eine andere gewählte Haltung bleibt. Gilt für die ganze Übung, auch im Video."
      onClick={() => setOn(!on)}
      className={on ? `${buttonClass} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
    >
      🤸<span className="hidden lg:inline">Haltung automatisch</span>
    </button>
  )
}

/** "↗ Blickrichtung": moving players look where they run (saved with the drill). */
function FaceRunButton() {
  const on = useDrillStore((s) => s.faceRun)
  const setOn = useDrillStore((s) => s.setFaceRun)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Spieler schauen in Laufrichtung"
      title="Beim Abspielen drehen sich laufende Spieler in ihre Laufrichtung und am Ende wieder in ihre eingestellte Richtung. Gilt für die ganze Übung, auch im Video."
      onClick={() => setOn(!on)}
      className={on ? `${buttonClass} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
    >
      ↗<span className="hidden lg:inline">Blickrichtung</span>
    </button>
  )
}

/** "▶ Szenen aus Schritten": the numbered steps of this scene become one scene each. */
function StepScenesButton({ onBefore }: { onBefore: () => void }) {
  const steps = useDrillStore((s) => movingSteps(currentScene(s)).length || Math.max(0, ...joinedOrder(currentScene(s)).values()))
  const later = useDrillStore((s) => s.scenes.length - 1 - s.sceneIndex)
  const make = useDrillStore((s) => s.addScenesFromSteps)
  return (
    <button
      type="button"
      className={buttonClass}
      disabled={steps === 0}
      title={
        steps === 0
          ? 'Erst Pfeile mit Schritt-Nummern ①②③ oder aneinander anschließende Pfeile zeichnen – dann wird aus jedem Schritt eine eigene Szene'
          : `Aus den ${steps} Schritten dieser Szene ${steps + 1} Szenen machen: jede zeigt die Pfeile ihres Schritts, Spieler und Ball stehen schon dort, wo sie nach dem vorigen Schritt ankommen`
      }
      onClick={() => {
        if (later > 0 && !window.confirm(`Die ${later === 1 ? 'folgende Szene wird' : `${later} folgenden Szenen werden`} durch die neuen Szenen ersetzt. Fortfahren?`)) return
        onBefore()
        make()
      }}
    >
      ▶<span className="hidden lg:inline">Szenen aus Schritten</span>
    </button>
  )
}

/** "① Nummern vergeben": only there while arrows without numbers join each other. */
function NumberArrowsButton() {
  const joined = useDrillStore((s) => joinedOrder(currentScene(s)).size > 0)
  const number = useDrillStore((s) => s.numberJoinedLines)
  if (!joined) return null
  return (
    <button
      type="button"
      className={buttonClass}
      aria-label="Nummern vergeben"
      title="Den Pfeilen Schritt-Nummern ①②③ geben, in der Reihenfolge, in der sie aneinander anschließen. Danach kannst du sie einzeln ändern."
      onClick={number}
    >
      ①<span className="hidden lg:inline">Nummern vergeben</span>
    </button>
  )
}

/** "①② Schritte nacheinander": numbered lines run one step after the other (saved with the drill). */
function StepTimingButton() {
  const on = useDrillStore((s) => s.stepTiming)
  const setOn = useDrillStore((s) => s.setStepTiming)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Schritte nacheinander abspielen"
      title="Beim Abspielen laufen nummerierte Pfeile der Reihe nach: erst alle mit ①, dann ②, … Pfeile ohne Nummer laufen über die ganze Szene. Gilt für die ganze Übung, auch im Video."
      onClick={() => setOn(!on)}
      className={on ? `${buttonClass} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
    >
      ①②<span className="hidden lg:inline">Schritte nacheinander</span>
    </button>
  )
}

/** "🔗 Mitziehen": moving a player also moves him in the following scenes where he had not moved yet. */
function FollowButton() {
  const on = useFollowStore((s) => s.on)
  const toggle = useFollowStore((s) => s.toggle)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="In den folgenden Szenen mitziehen"
      title="Verschiebst du einen Spieler, wandert er in den folgenden Szenen mit, solange er dort noch an der alten Stelle stand. Mit gedrückter Alt-Taste nur in dieser Szene."
      onClick={toggle}
      className={on ? `${buttonClass} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
    >
      🔗<span className="hidden lg:inline">Mitziehen</span>
    </button>
  )
}
