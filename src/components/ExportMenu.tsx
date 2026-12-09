import { useRef, useState, type ReactNode } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { totalDuration } from '../animation/interpolate'
import { useDrillStore } from '../store/drillStore'
import type { VideoFormat, VideoProgress } from '../video/exportVideo'
import type { DropdownItem } from './Dropdown'
import { TacticSheetDialog } from './TacticSheetDialog'
import { ShareReady } from './ShareReady'
import { canShareFiles, shareFile } from '../export/share'
import { buttonClass } from './ui'

type ExportKind = 'png' | 'pdf' | 'card' | 'cards' | VideoFormat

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
  const canAnimate = useDrillStore((s) => totalDuration(s.scenes) > 0)
  const [busy, setBusy] = useState(false)
  const [videoProgress, setVideoProgress] = useState<VideoProgress | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [readyToShare, setReadyToShare] = useState<File | null>(null)
  const title = useDrillStore((s) => s.title)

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
      if (kind === 'png' || kind === 'pdf') {
        const { exportPdf, exportPng } = await import('../export/exportDrill')
        await (kind === 'png' ? exportPng() : exportPdf())
      } else if (kind === 'card' || kind === 'cards') {
        const { exportDrillCard } = await import('../export/exportDrill')
        await exportDrillCard(kind === 'card' ? 'a5' : 'a4x2')
      } else {
        const controller = new AbortController()
        abortRef.current = controller
        setVideoProgress({ phase: 'recording', progress: 0 })
        const { exportVideo } = await import('../video/exportVideo')
        await exportVideo(kind, setVideoProgress, controller.signal)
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
        hint: item.video && !canAnimate ? 'Braucht mindestens zwei Szenen' : undefined,
        onSelect: () => void runExport(item.kind),
      }
    }),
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
      {videoProgress && <VideoProgressDialog progress={videoProgress} onCancel={() => abortRef.current?.abort()} />}
    </>
  )
  return { items, busy, dialogs }
}

function VideoProgressDialog({ progress, onCancel }: { progress: VideoProgress; onCancel: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const percent = progress.phase === 'preparing' ? null : Math.round(progress.progress * 100)
  const text = {
    recording: 'Video wird aufgenommen …',
    preparing: 'MP4-Umwandlung wird vorbereitet …',
    converting: 'Video wird in MP4 umgewandelt …',
  }[progress.phase]
  const hint = {
    recording: 'Die Aufnahme läuft in Echtzeit. Bitte lass dieses Fenster im Vordergrund.',
    preparing: 'Beim ersten Mal wird der Umwandler geladen (ca. 30 MB).',
    converting: 'Das kann etwas dauern.',
  }[progress.phase]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-progress-title"
        className="outline-none w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
      >
        <h2 id="video-progress-title" className="text-base font-semibold text-white">
          {text}
        </h2>
        <p className="mt-1 text-sm text-slate-400">{hint}</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-700">
          <div
            className={`h-full bg-emerald-500 transition-[width] ${percent === null ? 'w-1/3 animate-pulse' : ''}`}
            style={percent === null ? undefined : { width: `${percent}%` }}
          />
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-slate-400 tabular-nums">{percent === null ? '' : `${percent} %`}</span>
          <button type="button" className={buttonClass} onClick={onCancel}>
            Abbrechen
          </button>
        </div>
      </div>
    </div>
  )
}
