import { useEffect, useRef, useState } from 'react'
import { CollapseButton, CollapsedStrip, MaximizeButton } from './components/CollapseControls'
import { FieldPanel } from './components/FieldPanel'
import { Dropdown } from './components/Dropdown'
import { CloudStatusButton, CloudSyncDialog } from './components/CloudSyncControls'
import { cloudStatusText, syncNow, useCloudSync } from './cloud/cloudSync'
import { FIELD_TYPE_LABELS } from './field/dimensions'
import { currentDrill, useDrillStore } from './store/drillStore'
import { PresentationMode } from './components/PresentationMode'
import { RemoteGate } from './components/RemoteGate'
import { slideFromDrill, type Slide } from './presentation/slides'
import { NotesPanel } from './components/NotesPanel'
import { FileBar } from './components/FileBar'
import { startNewDrill } from './library/startNewDrill'
import { ItemSidebar } from './components/ItemSidebar'
import { LibraryView } from './components/LibraryView'
import { LineToolbar } from './components/LineToolbar'
import { PitchStage, type DropTarget } from './components/PitchStage'
import { Figures3dView } from './components/Figures3dView'
import { useFigures3dStore } from './store/figures3dStore'
import { SessionsView } from './components/SessionsView'
import { TeamsView } from './components/TeamsView'
import { JournalView } from './components/JournalView'
import { BoardView } from './components/board/BoardView'
import { TipGameView } from './components/tipgame/TipGameView'
import { ScoutingView } from './components/scouting/ScoutingView'
import { SchockenView } from './components/schocken/SchockenView'
import { QuizView } from './components/quiz/QuizView'
import { DartsView } from './components/darts/DartsView'
import { QuestionnaireView } from './components/questionnaire/QuestionnaireView'
import { TipSlipGate } from './components/tipgame/TipSlipGate'
import { TipOnlineGate } from './components/tipgame/TipOnlineGate'
import { ExpertTipGate } from './components/tipgame/ExpertTipGate'
import { SchockenOnlineGate } from './components/schocken/SchockenOnlineGate'
import { Timeline } from './components/Timeline'
import { buttonClass } from './components/ui'
import { useFullscreen } from './hooks/useFullscreen'
import { FullscreenButton } from './components/FullscreenButton'
import { chooseLayout, useIsPhone, useLayoutMode } from './hooks/useIsPhone'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { PhoneApp } from './phone/PhoneApp'
import { BackupDialog } from './components/BackupDialog'
import { GlobalSearch } from './components/GlobalSearch'
import { WhatsNewDialog } from './components/WhatsNewDialog'
import { HelpDialog } from './components/HelpDialog'
import { useHelpStore } from './help/helpStore'
import { useWhatsNew } from './whatsNew/whatsNewStore'
import { useJumpStore } from './search/jumpStore'
import { protectStorage } from './library/backupIO'
import { useBackupDialog } from './library/backupDialogStore'
import { LAYOUT_MODES } from './settings/layoutMode'
import { SharedDrillGate } from './share/SharedDrillGate'
import { UpdateBanner, useInstallPrompt } from './pwa/AppBanners'
import { useLayoutStore } from './store/layoutStore'
import { UI_THEMES, useUiTheme } from './settings/uiTheme'
import { SELECTION_LOOKS, useSelectionLookStore } from './settings/selectionLook'
import { togglePlayback } from './store/playbackActions'
import { usePlaybackStore } from './store/playbackStore'
import { isTeamGame, TAB_ORDER, useViewStore } from './store/viewStore'
import { TeambuildingBar } from './components/TeambuildingBar'

const TAB_LABELS: Record<(typeof TAB_ORDER)[number], string> = {
  editor: 'Editor',
  library: 'Bibliothek',
  board: 'Zeichenbrett',
  journal: 'Journal',
  teams: 'Mannschaft',
  scouting: 'Im Fokus',
  sessions: 'Einheiten',
  tipgame: 'Tippspiel',
  teambuilding: 'Teambuilding',
}

export default function App() {
  const phone = useIsPhone()
  // Ask once that the browser keeps the data even when space runs low (no question shown in most browsers).
  useEffect(() => {
    void protectStorage()
  }, [])
  return (
    <>
      {phone ? <PhoneApp /> : <DesktopApp />}
      <SharedDrillGate />
      <TipSlipGate />
      <TipOnlineGate />
      <ExpertTipGate />
      <SchockenOnlineGate />
      <RemoteGate />
      <BackupDialog />
      <GlobalSearch />
      <WhatsNewDialog />
      <HelpDialog />
    </>
  )
}

function DesktopApp() {
  const dropTargetRef = useRef<DropTarget | null>(null)
  const view = useViewStore((s) => s.view)
  const figuresOpen = useFigures3dStore((s) => s.open)
  const setView = useViewStore((s) => s.setView)
  const teamGame = useViewStore((s) => s.teamGame)
  const fullscreen = useFullscreen()
  useKeyboardShortcuts(view === 'editor')
  const collapsed = useLayoutStore((s) => s.collapsed)
  const playing = usePlaybackStore((s) => s.playing)
  const editor = view === 'editor'
  const fieldPanel = useLayoutStore((s) => s.fieldPanel)
  const setFieldPanel = useLayoutStore((s) => s.setFieldPanel)
  const uiTheme = useUiTheme((s) => s.theme)
  const layoutMode = useLayoutMode()
  const setUiTheme = useUiTheme((s) => s.setTheme)
  const selectionLook = useSelectionLookStore((s) => s.look)
  const setSelectionLook = useSelectionLookStore((s) => s.setLook)
  const fieldType = useDrillStore((s) => s.fieldType)
  const [presentSlides, setPresentSlides] = useState<Slide[] | null>(null)
  const install = useInstallPrompt()
  const cloud = useCloudSync()
  const lastBackup = useBackupDialog((s) => s.lastBackup)
  const showBackup = useBackupDialog((s) => s.show)
  const [cloudDialog, setCloudDialog] = useState(false)

  return (
    <div className="flex h-full flex-col">
      {editor && collapsed.header ? (
        <CollapsedStrip bar="header" label="Menü" edge="top">
          <FullscreenButton className="ml-auto" />
        </CollapsedStrip>
      ) : (
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-700 bg-slate-900 px-3 py-2">
          <nav aria-label="Bereich" className="flex gap-0.5 rounded-lg bg-slate-800 p-1">
            {TAB_ORDER.map((tab) => {
              const target = tab === 'teambuilding' ? teamGame : tab
              const active = tab === 'teambuilding' ? isTeamGame(view) : tab === view
              return (
                <button
                  key={tab}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    usePlaybackStore.getState().stop()
                    setView(target)
                  }}
                  className={`min-h-9 rounded-md px-2.5 text-sm font-semibold ${
                    active ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {TAB_LABELS[tab]}
                </button>
              )
            })}
          </nav>
          <button
            type="button"
            className="min-h-9 rounded-md bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-500"
            title="Neue leere Übung im Editor anlegen (Vorlagen und „Datei öffnen“ im Menü „Datei“ des Editors)"
            onClick={startNewDrill}
          >
            + Neu
          </button>
          {editor && <FileBar />}
          <div className="ml-auto flex items-center gap-1.5">
            {editor && (
              <button
                type="button"
                aria-pressed={fieldPanel}
                title="Feldart, Größe, Farbe, Linien, Raster und Notizen"
                onClick={() => setFieldPanel(!fieldPanel)}
                className={
                  fieldPanel
                    ? `${buttonClass} bg-emerald-700 hover:bg-emerald-600`
                    : buttonClass
                }
              >
                ⚽ Feld: {FIELD_TYPE_LABELS[fieldType]}
              </button>
            )}
            <button
              type="button"
              className="min-h-9 rounded-md px-2.5 text-sm text-slate-300 hover:bg-slate-700"
              title="Suche über alles: Übungen, Einheiten, Spieler, Spielberichte, Journal, Reihen (Strg+K)"
              aria-label="Suchen"
              onClick={() => useJumpStore.getState().show()}
            >
              🔍 Suchen
            </button>
            <button
              type="button"
              className="min-h-9 rounded-md px-2.5 text-sm text-slate-300 hover:bg-slate-700"
              title="Hilfe: Anleitungen zu allen Bereichen und häufige Fragen"
              aria-label="Hilfe"
              onClick={() => useHelpStore.getState().show()}
            >
              ❓ Hilfe
            </button>
            <CloudStatusButton />
            <FullscreenButton />
            <Dropdown
              label="⋯"
              align="right"
              items={[
                ...(fullscreen.supported
                  ? [
                      {
                        label: fullscreen.active ? 'Vollbild beenden' : 'Vollbild',
                        hint: 'Mehr Platz für das Feld',
                        onSelect: () => void fullscreen.toggle(),
                      },
                    ]
                  : []),
                ...(editor
                  ? [
                      {
                        label: '📺 Übung präsentieren',
                        hint: 'Groß auf Beamer, Fernseher oder Tablet zeigen',
                        onSelect: () => setPresentSlides([slideFromDrill(currentDrill(useDrillStore.getState()))]),
                      },
                    ]
                  : []),
                ...(install
                  ? [{ label: 'App installieren', hint: 'Läuft dann auch ohne Internet', onSelect: () => void install() }]
                  : []),
                ...(editor
                  ? [{ label: 'Leisten einklappen', hint: 'Nur noch das Feld zeigen', onSelect: () => useLayoutStore.getState().toggleAll() }]
                  : []),
                ...(cloud.status === 'off'
                  ? []
                  : [
                      {
                        label: 'Jetzt abgleichen',
                        hint: cloudStatusText(cloud),
                        section: 'Google Drive',
                        disabled: cloud.status === 'syncing',
                        onSelect: () => void syncNow(),
                      },
                    ]),
                {
                  label: 'Datensicherung …',
                  hint: lastBackup ? `Zuletzt ${new Date(lastBackup).toLocaleDateString('de-AT')} – Datei mit allem, auch Kader und Spielberichte` : 'Noch nie gesichert – Datei mit allem, auch Kader und Spielberichte',
                  section: 'Daten',
                  onSelect: showBackup,
                },
                {
                  label: cloud.status === 'off' ? 'Mit Google Drive verbinden …' : 'Verbindung und Daten …',
                  hint:
                    cloud.status === 'off'
                      ? 'Bibliothek, Einheiten, Woche, Saisonplanung, Designs, eigene Rasen, Hefte und Vorlagen auf allen Geräten'
                      : 'Verbindung trennen, Daten in Google Drive löschen',
                  section: 'Google Drive',
                  onSelect: () => setCloudDialog(true),
                },
                ...UI_THEMES.map(({ value, label }) => ({
                  label,
                  section: 'Darstellung',
                  checked: uiTheme === value,
                  onSelect: () => setUiTheme(value),
                })),
                ...LAYOUT_MODES.map(({ value, label, hint }) => ({
                  label,
                  hint,
                  section: 'Ansicht',
                  checked: layoutMode === value,
                  onSelect: () => chooseLayout(value),
                })),
                ...SELECTION_LOOKS.map(({ value, label, hint }) => ({
                  label,
                  hint,
                  section: 'Auswahl',
                  checked: selectionLook === value,
                  onSelect: () => setSelectionLook(value),
                })),
                {
                  label: 'Was ist neu?',
                  hint: 'Die Neuerungen der letzten Updates',
                  section: 'Info',
                  onSelect: () => useWhatsNew.getState().showAll(),
                },
              ]}
            />
            {editor && <CollapseButton bar="header" label="Menü" />}
            {cloudDialog && <CloudSyncDialog onClose={() => setCloudDialog(false)} />}
          </div>
        </header>
      )}
      {view === 'editor' ? (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {collapsed.sidebar ? (
            <CollapsedStrip bar="sidebar" label="Objekte" edge="side" />
          ) : (
            <ItemSidebar dropTargetRef={dropTargetRef} />
          )}
          <main className="flex min-h-0 min-w-0 flex-1 flex-col">
            {collapsed.tools ? (
              <CollapsedStrip bar="tools" label="Werkzeuge" edge="top" />
            ) : (
              <div className="relative">
                <LineToolbar />
                <CollapseButton bar="tools" label="Werkzeuge" className="absolute top-2 right-2" />
              </div>
            )}
            <div className="relative flex min-h-0 flex-1">
              <div className="relative min-h-0 min-w-0 flex-1">
                {figuresOpen ? <Figures3dView /> : <PitchStage dropTargetRef={dropTargetRef} />}
                <MaximizeButton />
              </div>
              {fieldPanel && <FieldPanel />}
            </div>
            <NotesPanel />
            {collapsed.timeline ? (
              <CollapsedStrip bar="timeline" label="Zeitleiste" edge="bottom">
                <button type="button" className={`${buttonClass} ml-auto`} onClick={togglePlayback}>
                  {playing ? '❚❚ Pause' : '▶ Abspielen'}
                </button>
              </CollapsedStrip>
            ) : (
              <div className="relative">
                <Timeline />
                <CollapseButton bar="timeline" label="Zeitleiste" className="absolute top-2 right-2" />
              </div>
            )}
          </main>
        </div>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col">
          {isTeamGame(view) && <TeambuildingBar />}
          <div className="min-h-0 flex-1">
          {view === 'library' ? (
            <LibraryView />
          ) : view === 'sessions' ? (
            <SessionsView />
          ) : view === 'journal' ? (
            <JournalView />
          ) : view === 'board' ? (
            <BoardView />
          ) : view === 'tipgame' ? (
            <TipGameView />
          ) : view === 'scouting' ? (
            <ScoutingView />
          ) : view === 'schocken' ? (
            <SchockenView />
          ) : view === 'quiz' ? (
            <QuizView />
          ) : view === 'darts' ? (
            <DartsView />
          ) : view === 'teamform' ? (
            <QuestionnaireView />
          ) : (
            <TeamsView />
          )}
        </div>
        </main>
      )}
      <UpdateBanner />
      {presentSlides && <PresentationMode slides={presentSlides} onClose={() => setPresentSlides(null)} />}
    </div>
  )
}
