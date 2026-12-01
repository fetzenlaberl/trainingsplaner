import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { importFile, type ImportTarget } from '../import/importActions'
import { downloadBlob } from '../export/download'
import { isEditorDirty, saveToLibraryWithFeedback, unlinkEditor } from '../library/libraryActions'
import { useLibraryLink } from '../library/libraryStore'
import { DrillFileError, fileNameFromTitle, parseDrill, serializeDrill } from '../model/serialize'
import { currentDrill, useDrillStore } from '../store/drillStore'
import { usePlaybackStore } from '../store/playbackStore'
import { templateDrill, type DrillTemplate } from '../model/templates'
import { DetailsDialog } from './DetailsDialog'
import { ShareDialog } from '../share/ShareDialog'
import { FieldTemplateDialog } from './FieldTemplateDialog'
import { PhaseOfPlayDialog } from './PhaseOfPlayDialog'
import { NoticeBanner } from './NoticeBanner'
import { DesignDialog } from './DesignDialog'
import { applyDesign, setPlayerNames, type Design } from '../design/design'
import type { Drill } from '../model/types'
import { Dropdown } from './Dropdown'
import { useExportMenu } from './ExportMenu'
import { buttonClass, inputClass } from './ui'

/** Drill with changed name tags and, if chosen, in a design. */
function styled(drill: Drill, design: Design | null, names: Record<string, string>): Drill {
  const named = setPlayerNames(drill, names)
  return design ? applyDesign(named, design) : named
}

const DISCARD_QUESTION =
  'Die Übung im Editor hat Änderungen, die nicht in der Bibliothek gespeichert sind. Trotzdem fortfahren?'

/** Title, the file menu (new, details, templates, open/save, export, import), library save and undo/redo. */
export function FileBar() {
  const title = useDrillStore((s) => s.title)
  const setTitle = useDrillStore((s) => s.setTitle)
  const canUndo = useDrillStore((s) => s.past.length > 0)
  const canRedo = useDrillStore((s) => s.future.length > 0)
  const undo = useDrillStore((s) => s.undo)
  const redo = useDrillStore((s) => s.redo)
  const drillJson = useDrillStore((s) => serializeDrill(currentDrill(s)))
  const savedJson = useLibraryLink((s) => s.savedJson)
  const inLibrary = useLibraryLink((s) => s.libraryId !== null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const importTargetRef = useRef<ImportTarget>('item')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [fieldTemplatesOpen, setFieldTemplatesOpen] = useState<false | 'fields' | 'fango'>(false)
  const [templateDesign, setTemplateDesign] = useState<Drill | null>(null)
  const [phaseOfPlayOpen, setPhaseOfPlayOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const closeNotice = useCallback(() => setNotice(null), [])
  const [designOpen, setDesignOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  /** Drill read from a file, waiting for the design choice */
  const [opening, setOpening] = useState<Drill | null>(null)
  const [saving, setSaving] = useState(false)
  const dirty = drillJson !== savedJson
  const exportMenu = useExportMenu()

  function handleNew() {
    if (isEditorDirty() && !window.confirm(DISCARD_QUESTION)) return
    usePlaybackStore.getState().stop()
    useDrillStore.getState().newDrill()
    unlinkEditor(serializeDrill(currentDrill(useDrillStore.getState())))
  }

  function handleTemplate(template: DrillTemplate) {
    if (isEditorDirty() && !window.confirm(DISCARD_QUESTION)) return
    usePlaybackStore.getState().stop()
    useDrillStore.getState().loadDrill(templateDrill(template))
    unlinkEditor(null)
  }

  function handleFieldTemplate(drill: Drill) {
    if (isEditorDirty() && !window.confirm(DISCARD_QUESTION)) return
    const fango = fieldTemplatesOpen === 'fango'
    setFieldTemplatesOpen(false)
    // Fango templates first offer a design for the pitch and the players.
    if (fango) setTemplateDesign(drill)
    else loadTemplate(drill)
  }

  function handlePhaseOfPlay(drill: Drill) {
    if (isEditorDirty() && !window.confirm(DISCARD_QUESTION)) return
    setPhaseOfPlayOpen(false)
    loadTemplate(drill)
    setNotice('Weitere Szene: Mannschaft → Auf System ausrichten')
  }

  function loadTemplate(drill: Drill) {
    setTemplateDesign(null)
    usePlaybackStore.getState().stop()
    useDrillStore.getState().loadDrill(drill)
    unlinkEditor(null)
  }

  function handleSaveFile() {
    const state = useDrillStore.getState()
    const blob = new Blob([serializeDrill(currentDrill(state))], { type: 'application/json' })
    downloadBlob(blob, `${fileNameFromTitle(state.title)}.json`)
  }

  async function handleOpenFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // allow opening the same file again
    if (!file) return
    try {
      const drill = parseDrill(await file.text())
      if (isEditorDirty() && !window.confirm(DISCARD_QUESTION)) return
      // Before it is loaded, the drill can be put into a design (or stay as it is).
      setOpening(drill)
    } catch (err) {
      const message = err instanceof DrillFileError ? err.message : 'Die Datei konnte nicht gelesen werden.'
      window.alert(`Öffnen fehlgeschlagen: ${message}`)
    }
  }

  function finishOpen(drill: Drill, design: Design | null, names: Record<string, string>) {
    setOpening(null)
    usePlaybackStore.getState().stop()
    useDrillStore.getState().loadDrill(styled(drill, design, names))
    unlinkEditor(null) // a drill from a file is not in the library yet
  }

  function handleApplyDesign(design: Design | null, names: Record<string, string>) {
    setDesignOpen(false)
    useDrillStore.getState().applyDesign(design, names)
  }

  function startImport(target: ImportTarget) {
    importTargetRef.current = target
    const input = importInputRef.current
    if (!input) return
    input.accept = target === 'text' ? '.txt,.md,text/plain' : 'image/*,.pdf,application/pdf'
    input.click()
  }

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const error = await importFile(file, importTargetRef.current)
    if (error) window.alert('Import fehlgeschlagen: ' + error)
  }

  async function handleSaveToLibrary() {
    setSaving(true)
    await saveToLibraryWithFeedback()
    setSaving(false)
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <input
        className={`${inputClass} w-40 min-w-0 lg:w-56`}
        value={title}
        aria-label="Titel der Übung"
        placeholder="Titel der Übung"
        onChange={(e) => setTitle(e.target.value)}
      />
      <Dropdown
        label="Datei"
        items={[
          { section: 'Übung', label: 'Neue Übung', onSelect: handleNew },
          { section: 'Übung', label: 'Details …', hint: 'Beschreibung, Kategorie, Spieler, Dauer', onSelect: () => setDetailsOpen(true) },
          {
            section: 'Übung',
            label: '🎨 Design …',
            hint: 'Feld, Farben, Spieler und Linien per Klick umstellen',
            onSelect: () => setDesignOpen(true),
          },
          {
            section: 'Übung',
            label: 'In Bibliothek speichern',
            hint: 'Strg+S',
            disabled: saving,
            onSelect: () => void handleSaveToLibrary(),
          },
          {
            section: 'Neu aus Vorlage',
            label: 'Trainingsfelder …',
            hint: 'Feldgrößen 1:1–9:9, Torvarianten, Y-Pass',
            onSelect: () => setFieldTemplatesOpen('fields'),
          },
          {
            section: 'Neu aus Vorlage',
            label: 'Fango Grafiken …',
            hint: 'Standards, Grundordnungen, Spieleröffnung, Trainingsformen',
            onSelect: () => setFieldTemplatesOpen('fango'),
          },
          {
            section: 'Neu aus Vorlage',
            label: 'Phase of Play …',
            hint: 'Beide Teams aufgestellt: Feldteil, Systeme, Blockhöhe, Ziele',
            onSelect: () => setPhaseOfPlayOpen(true),
          },
          {
            section: 'Neu aus Vorlage',
            label: 'Perspektive leer',
            hint: 'Ganzfeld hochkant mit Korridoren, 3D-Ansicht an',
            onSelect: () => handleTemplate('perspective'),
          },
          {
            section: 'Neu aus Vorlage',
            label: 'Perspektive mit Dummys',
            hint: 'Dazu gelbe Dummys als Gegner',
            onSelect: () => handleTemplate('perspectiveDummies'),
          },
          { section: 'Datei', label: 'Datei öffnen …', onSelect: () => fileInputRef.current?.click() },
          { section: 'Datei', label: 'Als Datei speichern', hint: 'JSON-Datei herunterladen', onSelect: handleSaveFile },
          {
            section: 'Datei',
            label: '🔗 Als Link teilen …',
            hint: 'QR-Code, Teilen oder Link kopieren – ohne Hochladen',
            onSelect: () => setShareOpen(true),
          },
          ...exportMenu.items,
          {
            section: 'Importieren',
            label: 'Bild oder PDF aufs Feld …',
            hint: 'Foto, PNG, JPG oder erste PDF-Seite als Objekt',
            onSelect: () => startImport('item'),
          },
          {
            section: 'Importieren',
            label: 'Hintergrundbild …',
            hint: 'Bild oder PDF statt Rasen, z. B. Foto vom eigenen Platz',
            onSelect: () => startImport('background'),
          },
          {
            section: 'Importieren',
            label: 'Text als Textfeld …',
            hint: 'Textdatei (.txt)',
            onSelect: () => startImport('text'),
          },
        ]}
      />
      <input ref={importInputRef} type="file" className="hidden" onChange={(e) => void handleImport(e)} />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleOpenFile}
      />
      <button
        type="button"
        className={dirty ? buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600') : buttonClass}
        title={dirty ? 'Ungespeicherte Änderungen – in der Übungsbibliothek speichern (Strg+S)' : inLibrary ? 'In der Bibliothek gespeichert' : 'In der Übungsbibliothek speichern (Strg+S)'}
        disabled={saving}
        onClick={handleSaveToLibrary}
      >
        {saving ? 'Speichert …' : dirty ? '● Speichern' : inLibrary ? '✓ Gespeichert' : 'Speichern'}
      </button>
      <div role="group" aria-label="Verlauf" className="flex gap-1">
        <button
          type="button"
          className={`${buttonClass} w-10 justify-center px-0 text-base`}
          title="Rückgängig (Strg+Z)"
          aria-label="Rückgängig"
          disabled={!canUndo}
          onClick={undo}
        >
          ↶
        </button>
        <button
          type="button"
          className={`${buttonClass} w-10 justify-center px-0 text-base`}
          title="Wiederholen (Strg+Y)"
          aria-label="Wiederholen"
          disabled={!canRedo}
          onClick={redo}
        >
          ↷
        </button>
      </div>
      {exportMenu.dialogs}
      {detailsOpen && <DetailsDialog onClose={() => setDetailsOpen(false)} />}
      {shareOpen && <ShareDialog onClose={() => setShareOpen(false)} />}
      {fieldTemplatesOpen && (
        <FieldTemplateDialog set={fieldTemplatesOpen} onChoose={handleFieldTemplate} onClose={() => setFieldTemplatesOpen(false)} />
      )}
      {phaseOfPlayOpen && <PhaseOfPlayDialog onChoose={handlePhaseOfPlay} onClose={() => setPhaseOfPlayOpen(false)} />}
      {notice && <NoticeBanner text={notice} onClose={closeNotice} />}
      {designOpen && (
        <DesignDialog
          mode="apply"
          drill={currentDrill(useDrillStore.getState())}
          onChoose={handleApplyDesign}
          onClose={() => setDesignOpen(false)}
        />
      )}
      {templateDesign && (
        <DesignDialog
          mode="template"
          drill={templateDesign}
          onChoose={(design, names) => loadTemplate(styled(templateDesign, design, names))}
          onClose={() => setTemplateDesign(null)}
        />
      )}
      {opening && (
        <DesignDialog
          mode="open"
          drill={opening}
          onChoose={(design, names) => finishOpen(opening, design, names)}
          onClose={() => setOpening(null)}
        />
      )}
    </div>
  )
}
