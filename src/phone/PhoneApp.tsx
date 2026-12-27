import { SaveButton } from '../components/SaveButton'
import { useEffect, useRef, useState } from 'react'
import { useJumpStore } from '../search/jumpStore'
import { useHelpStore } from '../help/helpStore'
import { LibraryView } from '../components/LibraryView'
import { PitchStage, type DropTarget } from '../components/PitchStage'
import { SessionsView } from '../components/SessionsView'
import { JournalView } from '../components/JournalView'
import { TeamsView } from '../components/TeamsView'
import { TipGameView } from '../components/tipgame/TipGameView'
import { ScoutingView } from '../components/scouting/ScoutingView'
import { SchockenView } from '../components/schocken/SchockenView'
import { QuizView } from '../components/quiz/QuizView'
import { DartsView } from '../components/darts/DartsView'
import { QuestionnaireView } from '../components/questionnaire/QuestionnaireView'
import { buttonClass } from '../components/ui'
import { useFullscreen } from '../hooks/useFullscreen'
import { usePlaybackLoop } from '../hooks/usePlaybackLoop'
import { locateTime, totalDuration } from '../animation/interpolate'
import { playScenes } from '../animation/playScenes'
import { currentDrill, useDrillStore } from '../store/drillStore'
import { serializeDrill } from '../model/serialize'
import { saveToLibraryWithFeedback } from '../library/libraryActions'
import { useLibraryLink } from '../library/libraryStore'
import { togglePlayback } from '../store/playbackActions'
import { SPEEDS, usePlaybackStore } from '../store/playbackStore'
import { useViewStore } from '../store/viewStore'
import { UpdateBanner } from '../pwa/AppBanners'
import { DrillDescriptionView } from '../components/DrillDescriptionView'
import { FieldPanel } from '../components/FieldPanel'
import { useLayoutStore } from '../store/layoutStore'
import { ShareDialog } from '../share/ShareDialog'
import { Figures3dView } from '../components/Figures3dView'
import { useFigures3dStore } from '../store/figures3dStore'

type Tab = 'library' | 'sessions' | 'week' | 'team' | 'journal' | 'tip' | 'focus'

const TABS: { tab: Tab; label: string; icon: string }[] = [
  { tab: 'library', label: 'Bibliothek', icon: '▦' },
  { tab: 'journal', label: 'Journal', icon: '✎' },
  { tab: 'team', label: 'Team', icon: '👥' },
  { tab: 'focus', label: 'Fokus', icon: '🔭' },
  { tab: 'sessions', label: 'Einheiten', icon: '☰' },
  { tab: 'week', label: 'Woche', icon: '▤' },
  { tab: 'tip', label: 'Spiele', icon: '🎯' },
]

/**
 * Reduced layout for phones: browse the library, view and play drills,
 * see sessions and the week plan. Drawing tools stay on tablet and PC.
 */
export function PhoneApp() {
  const view = useViewStore((s) => s.view)
  const setView = useViewStore((s) => s.setView)
  const [tab, setTab] = useState<Tab>('library')
  // The "Spiele" tab holds the tip game, Schocken, the quiz and darts (switch at the top).
  const [games, setGames] = useState<'tipgame' | 'schocken' | 'quiz' | 'darts' | 'teamform'>('tipgame')
  // Opening a drill (from the library or a session) switches the shared view to "editor".
  const showingDrill = view === 'editor'
  // A search hit switches to the tab that shows it (the view there opens the hit itself).
  useEffect(
    () =>
      useJumpStore.subscribe((state, before) => {
        const t = state.target
        if (!t || t === before.target) return
        setTab(t.kind === 'session' ? 'sessions' : t.kind === 'journal' ? 'journal' : t.kind === 'series' ? 'library' : 'team')
      }),
    [],
  )

  function openTab(next: Tab) {
    usePlaybackStore.getState().stop()
    useDrillStore.getState().select(null)
    setTab(next)
    setView(next === 'library' ? 'library' : next === 'journal' ? 'journal' : next === 'team' ? 'teams' : next === 'tip' ? games : next === 'focus' ? 'scouting' : 'sessions')
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
        {showingDrill ? (
          <DrillViewer onBack={() => openTab(tab)} backLabel={TABS.find((t) => t.tab === tab)?.label ?? 'Zurück'} />
        ) : tab === 'library' ? (
          <LibraryView />
        ) : tab === 'journal' ? (
          <JournalView />
        ) : tab === 'team' ? (
          <TeamsView />
        ) : tab === 'tip' ? (
          <div className="flex h-full flex-col">
            <div className="flex shrink-0 gap-1 border-b border-slate-700 bg-slate-950 px-2 py-1" role="group" aria-label="Spiel wählen">
              {(
                [
                  ['tipgame', '🎯 Tippspiel'],
                  ['schocken', '🎲 Schocken'],
                  ['quiz', '🧠 Quiz'],
                  ['darts', '🏹 Darts'],
                  ['teamform', '📝 TPEX'],
                ] as const
              ).map(([key, name]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={games === key}
                  onClick={() => {
                    setGames(key)
                    setView(key)
                  }}
                  className={`flex-1 rounded px-1 py-1 text-xs font-semibold sm:text-sm ${games === key ? 'bg-emerald-700 text-white' : 'text-slate-400'}`}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1">{games === 'schocken' ? <SchockenView /> : games === 'quiz' ? <QuizView /> : games === 'darts' ? <DartsView /> : games === 'teamform' ? <QuestionnaireView /> : <TipGameView />}</div>
          </div>
        ) : tab === 'focus' ? (
          <ScoutingView />
        ) : (
          // The week tab is the sessions screen opened in its week mode.
          <SessionsView key={tab} initialMode={tab === 'week' ? 'week' : 'list'} hideModeTabs />
        )}
      </main>
      {!showingDrill && (
        <nav
          aria-label="Bereich"
          className="flex border-t border-slate-700 bg-slate-900 pb-[env(safe-area-inset-bottom)]"
        >
          {TABS.map((t) => (
            <button
              key={t.tab}
              type="button"
              aria-current={t.tab === tab ? 'page' : undefined}
              onClick={() => openTab(t.tab)}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-tight ${
                t.tab === tab ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              <span aria-hidden className="text-lg leading-none">
                {t.icon}
              </span>
              <span className="max-w-full truncate">{t.label}</span>
            </button>
          ))}
          <button
            type="button"
            aria-label="Suchen"
            onClick={() => useJumpStore.getState().show()}
            className="flex min-h-14 w-11 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-tight text-slate-400"
          >
            <span aria-hidden className="text-lg leading-none">
              🔍
            </span>
            Suche
          </button>
          <button
            type="button"
            aria-label="Hilfe"
            onClick={() => useHelpStore.getState().show()}
            className="flex min-h-14 w-11 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-tight text-slate-400"
          >
            <span aria-hidden className="text-lg leading-none">
              ❓
            </span>
            Hilfe
          </button>
        </nav>
      )}
      <UpdateBanner />
    </div>
  )
}

/** Shows the opened drill with a simple play bar; players can still be moved and edited via the quick menu. */
function DrillViewer({ onBack, backLabel }: { onBack: () => void; backLabel: string }) {
  const dropTargetRef = useRef<DropTarget | null>(null)
  const title = useDrillStore((s) => s.title)
  const scenes = useDrillStore((s) => s.scenes)
  const sceneIndex = useDrillStore((s) => s.sceneIndex)
  const selectScene = useDrillStore((s) => s.selectScene)
  const time = usePlaybackStore((s) => s.time)
  const playing = usePlaybackStore((s) => s.playing)
  const speed = usePlaybackStore((s) => s.speed)
  const setSpeed = usePlaybackStore((s) => s.setSpeed)
  const stop = usePlaybackStore((s) => s.stop)
  usePlaybackLoop()

  // One scene with numbered lines plays step by step, without changing the drill.
  const played = playScenes(scenes, useDrillStore((s) => s.stepTiming))
  const total = totalDuration(played)
  const stopButton = played !== scenes && time !== null
  const shownIndex = time !== null ? locateTime(scenes, time).index : sceneIndex
  const goToScene = (index: number) => {
    stop()
    selectScene(index)
  }
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length]
  const fullscreen = useFullscreen()
  const fieldPanel = useLayoutStore((s) => s.fieldPanel)
  const drillJson = useDrillStore((s) => serializeDrill(currentDrill(s)))
  const savedJson = useLibraryLink((s) => s.savedJson)
  const dirty = drillJson !== savedJson
  const [saving, setSaving] = useState(false)
  const setFieldPanel = useLayoutStore((s) => s.setFieldPanel)
  const [immersive, setImmersive] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [showTip, setShowTip] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const figuresOpen = useFigures3dStore((s) => s.open)
  const figuresNotice = useFigures3dStore((s) => s.notice)
  const toggleFigures = () => useFigures3dStore.getState().setOpen(!figuresOpen)
  const field = figuresOpen ? (
    <div className="relative h-full">
      <Figures3dView compact />
    </div>
  ) : (
    <PitchStage dropTargetRef={dropTargetRef} showTrash={false} />
  )
  const figuresButton = (className: string) => (
    <button
      type="button"
      aria-pressed={figuresOpen}
      aria-label="3D-Figuren"
      title={figuresOpen ? 'Zurück zum flachen Feld' : 'Übung mit echten Spielerfiguren in 3D'}
      className={className}
      onClick={toggleFigures}
    >
      🧍
    </button>
  )
  const noticeBar = figuresNotice && (
    <div role="status" className="flex items-start gap-2 bg-amber-900/90 px-3 py-2 text-xs text-amber-100">
      <span className="flex-1">{figuresNotice}</span>
      <button type="button" aria-label="Hinweis schließen" className="font-semibold" onClick={() => useFigures3dStore.getState().clearNotice()}>
        ✕
      </button>
    </div>
  )

  function enterImmersive() {
    setFieldPanel(false)
    setImmersive(true)
    // Real fullscreen where the browser allows it (e.g. Android); iPhone Safari does not.
    if (fullscreen.supported && !fullscreen.active) void fullscreen.toggle()
    if (!isStandalone() && !tipShown()) {
      rememberTipShown()
      setShowTip(true)
    }
  }

  function leaveImmersive() {
    setImmersive(false)
    setShowTip(false)
    if (fullscreen.active) void fullscreen.toggle()
  }

  if (immersive) {
    return (
      <div className="relative h-full bg-slate-950">
        {field}
        {figuresButton(
          `absolute left-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 h-12 w-12 rounded-full text-lg text-white shadow-lg ${figuresOpen ? 'bg-emerald-600/90' : 'bg-slate-900/80'}`,
        )}
        {noticeBar && <div className="absolute inset-x-0 top-14 z-20">{noticeBar}</div>}
        <button
          type="button"
          aria-label="Vollbild beenden"
          onClick={leaveImmersive}
          className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 z-20 rounded-full bg-slate-900/80 px-3 py-2 text-sm font-semibold text-white shadow"
        >
          ⤡
        </button>
        <button
          type="button"
          aria-label={playing ? 'Pause' : 'Abspielen'}
          disabled={total <= 0}
          onClick={togglePlayback}
          className="absolute right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 h-12 w-12 rounded-full bg-emerald-600/90 text-lg text-white shadow-lg disabled:opacity-40"
        >
          {playing ? '❚❚' : '▶'}
        </button>
        {stopButton && (
          <button
            type="button"
            aria-label="Stopp"
            onClick={stop}
            className="absolute right-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+3.5rem)] z-20 h-12 w-12 rounded-full bg-slate-900/80 text-lg text-white shadow-lg"
          >
            ■
          </button>
        )}
        {showTip && (
          <div
            role="status"
            className="absolute inset-x-3 bottom-20 z-20 rounded-lg bg-slate-900/95 p-3 text-sm text-slate-100 shadow-lg"
          >
            Tipp: Über <b>Teilen → „Zum Home-Bildschirm“</b> verschwinden auch die Leisten von Safari.
            <button type="button" className="ml-2 font-semibold text-emerald-400" onClick={() => setShowTip(false)}>
              OK
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-1 border-b border-slate-700 bg-slate-900 px-1.5 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))]">
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            stop()
            setFieldPanel(false)
            onBack()
          }}
        >
          ‹ {backLabel}
        </button>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{title}</h1>
        <SaveButton
          dirty={dirty}
          saving={saving}
          savedTitle="In der Bibliothek gespeichert"
          compact
          onSave={async () => {
            setSaving(true)
            await saveToLibraryWithFeedback()
            setSaving(false)
          }}
        />
        <button
          type="button"
          className={buttonClass}
          title="Teilen: Link mit QR-Code, PDF, Übungskarte oder Bild"
          aria-label="Übung teilen"
          onClick={() => setShareOpen(true)}
        >
          🔗
        </button>
        <button
          type="button"
          aria-pressed={notesOpen}
          aria-label="Ablauf und Coaching"
          title="Beschreibung, Ablauf, Coaching-Punkte und Variationen"
          className={notesOpen ? `${buttonClass} bg-emerald-700` : buttonClass}
          onClick={() => {
            setFieldPanel(false)
            setNotesOpen(!notesOpen)
          }}
        >
          📋
        </button>
        <button
          type="button"
          aria-pressed={fieldPanel}
          aria-label="Feld"
          title="Feld: Feldart, Farbe, Linien, Raster und Notizen"
          className={fieldPanel ? `${buttonClass} bg-emerald-700` : buttonClass}
          onClick={() => {
            setNotesOpen(false)
            setFieldPanel(!fieldPanel)
          }}
        >
          ⚽
        </button>
        <button type="button" className={buttonClass} title="Nur das Feld zeigen" aria-label="Vollbild" onClick={enterImmersive}>
          ⤢
        </button>
      </header>
      {shareOpen && <ShareDialog withFiles onClose={() => setShareOpen(false)} />}
      <div className="flex min-h-0 flex-1 flex-col">
        {noticeBar}
        <div className="min-h-0 flex-1">{field}</div>
        {fieldPanel && <FieldPanel fullWidth />}
        {notesOpen && !fieldPanel && <DrillDescriptionView onClose={() => setNotesOpen(false)} />}
      </div>
      <div className="flex items-center gap-2 border-t border-slate-700 bg-slate-900 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {stopButton ? (
          <button type="button" className={buttonClass} aria-label="Stopp" title="Zurück zur Zeichnung mit allen Pfeilen" onClick={stop}>
            ■ Stopp
          </button>
        ) : (
          <>
            <button
              type="button"
              className={buttonClass}
              aria-label="Vorherige Szene"
              disabled={shownIndex <= 0}
              onClick={() => goToScene(shownIndex - 1)}
            >
              ◀
            </button>
            <span className="min-w-16 text-center text-sm text-slate-300 tabular-nums">
              Szene {shownIndex + 1}/{scenes.length}
            </span>
            <button
              type="button"
              className={buttonClass}
              aria-label="Nächste Szene"
              disabled={shownIndex >= scenes.length - 1}
              onClick={() => goToScene(shownIndex + 1)}
            >
              ▶
            </button>
          </>
        )}
        {figuresButton(`${figuresOpen ? `${buttonClass} bg-emerald-700` : buttonClass} ml-auto`)}
        <button
          type="button"
          className={`${buttonClass} min-w-24 justify-center whitespace-nowrap bg-emerald-700 hover:bg-emerald-600`}
          disabled={total <= 0}
          onClick={togglePlayback}
        >
          {playing ? '❚❚ Pause' : '▶ Abspielen'}
        </button>
        <button
          type="button"
          className={buttonClass}
          aria-label="Tempo"
          title="Tempo ändern"
          onClick={() => setSpeed(nextSpeed)}
        >
          {String(speed).replace('.', ',')}×
        </button>
      </div>
    </div>
  )
}

const TIP_KEY = 'trainingsplaner.homeScreenTipShown'

/** Started from the home screen (no Safari bars). */
function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches
}

function tipShown(): boolean {
  try {
    return localStorage.getItem(TIP_KEY) === '1'
  } catch {
    return false
  }
}

function rememberTipShown(): void {
  try {
    localStorage.setItem(TIP_KEY, '1')
  } catch {
    // Not critical: the tip may show again.
  }
}
