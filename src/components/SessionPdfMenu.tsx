import { useState } from 'react'
import { canShareFiles, pdfFile, shareFile } from '../export/share'
import { downloadBlob } from '../export/download'
import type { TrainingSession } from '../sessions/session'
import { Popover } from './Popover'
import { PrintCropCheck, PrintScenesCheck } from './PrintCropCheck'
import { ShareReady } from './ShareReady'
import { buttonClass } from './ui'

type Kind = 'full' | 'compact' | 'sheet'

const KINDS: { kind: Kind; label: string; hint: string }[] = [
  { kind: 'full', label: 'Ausführlich', hint: 'Ablauf, danach jede Übung auf einer eigenen Seite' },
  { kind: 'compact', label: 'Kompakt', hint: 'Ablauf, danach zwei Übungen pro Seite – dünnes Heft für Co-Trainer' },
  { kind: 'sheet', label: 'Plan (1 Seite)', hint: 'Für den Platz: Ablauf mit Uhrzeiten, kleine Bilder, Material' },
]

/** "📄 PDF" menu of a session: three kinds, each to download or (on tablets and phones) to share. */
export function SessionPdfMenu({ session }: { session: TrainingSession }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [ready, setReady] = useState<File | null>(null)
  const share = canShareFiles()

  async function make(kind: Kind, how: 'download' | 'share') {
    setBusy(`${kind}-${how}`)
    try {
      const pdf = await import('../sessions/sessionPdf')
      const { blob, fileName } = kind === 'sheet' ? await pdf.sessionSheetPdf(session) : await pdf.sessionPdf(session, kind === 'compact')
      if (how === 'download') downloadBlob(blob, fileName)
      else {
        const file = pdfFile(blob, fileName)
        const result = await shareFile(file, session.title)
        if (result === 'blocked') setReady(file)
        if (result === 'unsupported') downloadBlob(blob, fileName)
      }
    } catch (err) {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Popover label={busy ? 'PDF wird erstellt …' : '📄 PDF'} title="PDF der Einheit herunterladen oder teilen" width="w-80">
        <div className="border-b border-slate-800 pb-2">
          <PrintCropCheck />
          <p className="text-xs text-slate-400">Kleine Übungen größer – für „Ausführlich“ und „Kompakt“</p>
          <PrintScenesCheck />
          <p className="text-xs text-slate-400">Ablauf in Bildern bei Übungen mit mehreren Szenen – für „Ausführlich“</p>
        </div>
        {KINDS.map(({ kind, label, hint }) => (
          <div key={kind} className="flex flex-col gap-1.5 border-b border-slate-800 pb-2 last:border-b-0 last:pb-0">
            <div>
              <p className="text-sm font-semibold text-slate-100">{label}</p>
              <p className="text-xs text-slate-400">{hint}</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" className={`${buttonClass} text-xs`} disabled={busy !== null} onClick={() => void make(kind, 'download')}>
                ⬇ Herunterladen
              </button>
              {share && (
                <button type="button" className={`${buttonClass} text-xs`} disabled={busy !== null} onClick={() => void make(kind, 'share')}>
                  ↗ Teilen
                </button>
              )}
            </div>
          </div>
        ))}
      </Popover>
      {ready && <ShareReady file={ready} title={session.title} onClose={() => setReady(null)} />}
    </>
  )
}
