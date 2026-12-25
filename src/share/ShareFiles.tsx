import { useState } from 'react'
import { PrintCropCheck } from '../components/PrintCropCheck'
import { buttonClass } from '../components/ui'
import { downloadBlob } from '../export/download'
import { drillCrop } from '../export/drillCrop'
import { canShareFiles, shareFile } from '../export/share'
import { useDrillStore } from '../store/drillStore'
import { usePrintCropStore } from '../store/printCropStore'

type Kind = 'card' | 'pdf' | 'scenes' | 'png'

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'card', label: '🗂 Übungskarte A5' },
  { kind: 'pdf', label: '📄 PDF' },
  { kind: 'scenes', label: '🎬 Ablauf in Bildern' },
  { kind: 'png', label: '🖼 Bild' },
]

/** Builds the file; the export code is loaded on demand. */
async function build(kind: Kind): Promise<File> {
  if (kind === 'scenes') {
    const { blob, fileName } = await (await import('../export/sceneSheetPdf')).sceneSheetPdf()
    return new File([blob], fileName, { type: 'application/pdf' })
  }
  const { drillCardPdf, drillPdf, drillPng } = await import('../export/exportDrill')
  const { blob, fileName } = await (kind === 'card' ? drillCardPdf('a5') : kind === 'pdf' ? drillPdf() : drillPng(usePrintCropStore.getState().on))
  return new File([blob], fileName, { type: kind === 'png' ? 'image/png' : 'application/pdf' })
}

/** "Als Datei" in the share window of the phone: card, PDF, picture sequence or picture of the open drill for other apps. */
export function ShareFiles({ title, hasNames }: { title: string; hasNames: boolean }) {
  const [busy, setBusy] = useState<Kind | null>(null)
  /** Finished, but the browser wants a fresh tap before it opens the share sheet */
  const [ready, setReady] = useState<File | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const sceneCount = useDrillStore((s) => s.scenes.length)
  const cropOn = usePrintCropStore((s) => s.on)
  const wholeField = useDrillStore((s) => typeof drillCrop('picture', s) === 'string')
  const share = canShareFiles()

  async function handOver(file: File) {
    const result = await shareFile(file, title)
    setReady(result === 'blocked' ? file : null)
    if (result === 'unsupported') {
      downloadBlob(file, file.name)
      setMessage(`✓ „${file.name}“ heruntergeladen.`)
    }
  }

  async function run(work: () => Promise<void>) {
    setMessage(null)
    try {
      await work()
    } catch (err) {
      console.error(err)
      setMessage('Das hat nicht geklappt. Bitte versuche es noch einmal.')
    }
  }

  async function make(kind: Kind) {
    setBusy(kind)
    setReady(null)
    await run(async () => handOver(await build(kind)))
    setBusy(null)
  }

  return (
    <section aria-labelledby="share-files" className="flex flex-col gap-2 border-t border-slate-700 pt-3">
      <h3 id="share-files" className="text-sm font-semibold text-white">
        Als Datei
      </h3>
      <p className="text-xs text-slate-400">
        {share ? 'Zum Anschauen und Drucken – an WhatsApp, Mail und andere Apps.' : 'Zum Anschauen und Drucken – wird auf dieses Gerät heruntergeladen.'}
        {hasNames && ' Namensschilder sind im Bild zu sehen.'}
      </p>
      <PrintCropCheck label="Nur Ausschnitt" />
      {cropOn && wholeField && <p className="text-xs text-slate-400">Diese Szene wird ganz gezeigt (3D-Ansicht, oder die Übung füllt das Feld).</p>}
      <div className="grid grid-cols-2 gap-2">
        {KINDS.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            className={buttonClass}
            disabled={busy !== null || (kind === 'scenes' && sceneCount < 2)}
            title={kind === 'scenes' && sceneCount < 2 ? 'Braucht mindestens zwei Szenen' : undefined}
            onClick={() => void make(kind)}
          >
            {busy === kind ? 'Wird erstellt …' : label}
          </button>
        ))}
      </div>
      {ready && (
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => void run(() => handOver(ready))}>
          Datei ist fertig – jetzt teilen
        </button>
      )}
      {message && (
        <p role="status" className="text-sm text-slate-200">
          {message}
        </p>
      )}
    </section>
  )
}
