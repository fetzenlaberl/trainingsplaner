import { useRef, useState, type ReactNode } from 'react'
import { totalDuration } from '../animation/interpolate'
import { playScenes } from '../animation/playScenes'
import { useDrillStore } from '../store/drillStore'
import { usePrintCropStore } from '../store/printCropStore'
import type { VideoFormat, VideoProgress } from '../video/exportVideo'
import type { DropdownItem } from './Dropdown'
import { TacticSheetDialog } from './TacticSheetDialog'
import { ShareReady } from './ShareReady'
import { drillCrop } from '../export/drillCrop'
import { canShareFiles, shareFile } from '../export/share'
import { VideoProgressDialog } from './VideoProgressDialog'
import { useFiguresExport } from './useFiguresExport'

type ExportKind = 'png' | 'pngCrop' | 'mp4Crop' | 'pdf' | 'scenes' | 'card' | 'cards' | VideoFormat

const CROP_HINTS = {
  ok: 'Nur der Teil des Felds mit der Übung, dafür größer',
  '3d': 'Nur in der flachen Ansicht (ohne 3D)',
  full: 'Die Übung füllt das Feld schon (oder es ist leer)',
}

const PRINT_CROP_HINTS = {
  ok: 'Gilt für PDF, Übungskarten, Einheiten, Reihen und Heimprogramme: nur der Teil des Felds mit der Übung, dafür größer',
  '3d': 'Gilt für PDF und Übungskarten – diese Szene ist in 3D und wird ganz gedruckt',
  full: 'Gilt für PDF und Übungskarten – diese Übung wird ganz gedruckt',
}

/** Whether "Nur Ausschnitt" is possible */
function cropState(crop: ReturnType<typeof drillCrop>): keyof typeof CROP_HINTS {
  return typeof crop === 'string' ? crop : 'ok'
}

const MENU_ITEMS: { kind: ExportKind; label: string; video: boolean }[] = [
  { kind: 'png', label: 'Bild (PNG)', video: false },
  { kind: 'pdf', label: 'PDF', video: false },
  { kind: 'webm', label: 'Video (WebM)', video: true },
  { kind: 'mp4', label: 'Video (MP4)', video: true },
]

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

/**
 * Export entries (image, PDF, video, tactic sheet) for a menu, plus the dialogs they open
 * (progress of a video, tactic sheet); render `dialogs` next to the menu.
 */
export function useExportMenu(): { items: DropdownItem[]; busy: boolean; dialogs: ReactNode } {
  const canAnimate = useDrillStore((s) => totalDuration(playScenes(s.scenes, s.stepTiming)) > 0)
  const sceneCount = useDrillStore((s) => s.scenes.length)
  const pictureCrop = useDrillStore((s) => cropState(drillCrop('picture', s)))
  const videoCrop = useDrillStore((s) => cropState(drillCrop('video', s)))
  const printCrop = usePrintCropStore()
  const [busy, setBusy] = useState(false)
  const [videoProgress, setVideoProgress] = useState<VideoProgress | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [readyToShare, setReadyToShare] = useState<File | null>(null)
  const title = useDrillStore((s) => s.title)
  const figures = useFiguresExport()

  async function shareCard() {
    setBusy(true)
    try {
      const { shareableDrillCard } = await import('../export/exportDrill')
      const file = await shareableDrillCard('a5')
      if ((await shareFile(file, title)) === 'blocked') setReadyToShare(file)
    } catch (err) {
      console.error(err)
      window.alert('Teilen hat nicht geklappt. Bitte versuche es noch einmal.')
    } finally {
      setBusy(false)
    }
  }

  async function runExport(kind: ExportKind) {
    setBusy(true)
    try {
      if (kind === 'png' || kind === 'pngCrop' || kind === 'pdf') {
        const { exportPdf, exportPng } = await import('../export/exportDrill')
        await (kind === 'pdf' ? exportPdf() : exportPng(kind === 'pngCrop'))
      } else if (kind === 'scenes') {
        const { exportSceneSheet } = await import('../export/sceneSheetPdf')
        await exportSceneSheet()
      } else if (kind === 'card' || kind === 'cards') {
        const { exportDrillCard } = await import('../export/exportDrill')
        await exportDrillCard(kind === 'card' ? 'a5' : 'a4x2')
      } else {
        const controller = new AbortController()
        abortRef.current = controller
        setVideoProgress({ phase: 'recording', progress: 0 })
        const { exportVideo } = await import('../video/exportVideo')
        await exportVideo(kind === 'webm' ? 'webm' : 'mp4', setVideoProgress, controller.signal, kind === 'mp4Crop')
      }
    } catch (err) {
      if (!isAbort(err)) {
        console.error(err)
        const { VideoExportError } = await import('../video/recordAnimation')
        window.alert(
          err instanceof VideoExportError
            ? `Export fehlgeschlagen: ${err.message}`
            : 'Export fehlgeschlagen. Bitte versuche es noch einmal.',
        )
      }
    } finally {
      abortRef.current = null
      setVideoProgress(null)
      setBusy(false)
    }
  }

  const items: DropdownItem[] = [
    ...MENU_ITEMS.map((item) => {
      const disabled = busy || (item.video && !canAnimate)
      return {
        section: 'Exportieren',
        label: item.label,
        disabled,
        hint: item.video && !canAnimate ? 'Braucht zwei Szenen oder Pfeile an Spielern und Ball' : undefined,
        onSelect: () => void runExport(item.kind),
      }
    }),
    {
      section: 'Exportieren',
      label: 'Bild nur Ausschnitt (PNG)',
      hint: CROP_HINTS[pictureCrop],
      disabled: busy || pictureCrop !== 'ok',
      onSelect: () => void runExport('pngCrop'),
    },
    {
      section: 'Exportieren',
      label: 'Video nur Ausschnitt (MP4)',
      hint: canAnimate ? CROP_HINTS[videoCrop] : 'Braucht zwei Szenen oder Pfeile an Spielern und Ball',
      disabled: busy || !canAnimate || videoCrop !== 'ok',
      onSelect: () => void runExport('mp4Crop'),
    },
    {
      section: 'Exportieren',
      label: 'Bild 3D-Figuren (PNG)',
      hint: 'Die aktuelle Stelle mit echten Spielerfiguren, Kamera wie in „3D-Figuren“',
      disabled: busy || figures.busy,
      onSelect: () => void figures.exportPicture(),
    },
    {
      section: 'Exportieren',
      label: 'Video 3D-Figuren (MP4)',
      hint: figures.canVideo ? 'Die ganze Übung mit echten Spielerfiguren, 1920 × 1080' : 'Braucht zwei Szenen oder Pfeile an Spielern und Ball',
      disabled: busy || figures.busy || !figures.canVideo,
      onSelect: () => void figures.exportVideo(),
    },
    {
      section: 'Exportieren',
      label: '🔍 Nur Ausschnitt drucken',
      hint: PRINT_CROP_HINTS[pictureCrop],
      checked: printCrop.on,
      toggle: true,
      disabled: busy,
      onSelect: printCrop.toggle,
    },
    {
      section: 'Exportieren',
      label: 'Ablauf in Bildern (PDF)',
      hint: sceneCount > 1 ? `Alle ${sceneCount} Szenen mit Nummer und Bildunterschrift, danach die Beschreibung` : 'Braucht mindestens zwei Szenen',
      disabled: busy || sceneCount < 2,
      onSelect: () => void runExport('scenes'),
    },
    {
      section: 'Exportieren',
      label: 'Übungskarte A5 (PDF)',
      hint: 'Bild, Ablauf und Coaching-Punkte kompakt – zum Mitnehmen',
      disabled: busy,
      onSelect: () => void runExport('card'),
    },
    {
      section: 'Exportieren',
      label: '2 Übungskarten auf A4 (PDF)',
      hint: 'Zweimal dieselbe Karte, mit Schnittlinie',
      disabled: busy,
      onSelect: () => void runExport('cards'),
    },
    ...(canShareFiles()
      ? [
          {
            section: 'Exportieren',
            label: 'Übungskarte teilen …',
            hint: 'A5-Karte als PDF an WhatsApp, Mail, AirDrop …',
            disabled: busy,
            onSelect: () => void shareCard(),
          },
        ]
      : []),
    {
      section: 'Exportieren',
      label: 'Taktikblatt (PDF) …',
      hint: 'Felder mit Notizen, Datum, Thema, Wappen',
      disabled: busy,
      onSelect: () => setSheetOpen(true),
    },
  ]
  const dialogs = (
    <>
      {sheetOpen && <TacticSheetDialog onClose={() => setSheetOpen(false)} />}
      {readyToShare && <ShareReady file={readyToShare} title={title} onClose={() => setReadyToShare(null)} />}
      {figures.dialog}
      {videoProgress && <VideoProgressDialog progress={videoProgress} onCancel={() => abortRef.current?.abort()} />}
    </>
  )
  return { items, busy: busy || figures.busy, dialogs }
}
