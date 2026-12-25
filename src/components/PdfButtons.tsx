import { useState } from 'react'
import { downloadBlob } from '../export/download'
import { canShareFiles, pdfFile, shareFile } from '../export/share'
import { ShareReady } from './ShareReady'
import { buttonClass } from './ui'

interface PdfButtonsProps {
  label: string
  title: string
  /** Title handed to the other app when sharing */
  shareTitle: string
  disabled?: boolean
  make: () => Promise<{ blob: Blob; fileName: string }>
}

/** A PDF button (download), with "↗ Teilen" next to it where the device can hand files to other apps. */
export function PdfButtons({ label, title, shareTitle, disabled = false, make }: PdfButtonsProps) {
  const [busy, setBusy] = useState(false)
  /** Finished, but the browser wants a fresh tap before it opens the share sheet */
  const [ready, setReady] = useState<File | null>(null)

  async function run(how: 'download' | 'share') {
    setBusy(true)
    setReady(null)
    try {
      const { blob, fileName } = await make()
      const file = pdfFile(blob, fileName)
      const result = how === 'share' ? await shareFile(file, shareTitle) : 'unsupported'
      if (result === 'blocked') setReady(file)
      if (result === 'unsupported') downloadBlob(blob, fileName)
    } catch (err) {
      console.error(err)
      window.alert(how === 'share' ? 'Das PDF konnte nicht geteilt werden.' : 'Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className={buttonClass} disabled={busy || disabled} title={title} onClick={() => void run('download')}>
        {busy ? 'PDF wird erstellt …' : label}
      </button>
      {canShareFiles() && (
        <button
          type="button"
          className={buttonClass}
          disabled={busy || disabled}
          title="Das PDF an WhatsApp, Mail oder andere Apps geben"
          aria-label={`${label} teilen`}
          onClick={() => void run('share')}
        >
          ↗ Teilen
        </button>
      )}
      {ready && <ShareReady file={ready} title={shareTitle} onClose={() => setReady(null)} />}
    </>
  )
}
