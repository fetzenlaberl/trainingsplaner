import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { downloadBlob } from '../export/download'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { decryptBackup, encryptBackup, isEncryptedBackup, WrongPasswordError } from '../library/backupCrypto'
import { useBackupDialog } from '../library/backupDialogStore'
import { collectBackup, deviceOnlyCounts, deviceOnlyText, isStorageProtected, protectStorage, restoreBackup, type DeviceOnlyCounts } from '../library/backupIO'
import { serializeBackup } from '../library/library'
import { DrillFileError } from '../model/serialize'
import { saveLastBackup } from '../settings/backupReminder'
import { buttonClass, inputClass } from './ui'

const MIN_PASSWORD = 6

const todayStamp = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const dateTime = (ms: number) => new Date(ms).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/**
 * "Datensicherung": one file with everything (also squads, match reports, journal, attendance and
 * home programmes, which are only synced when Google Drive is connected), optionally with a password; reading
 * a backup back; protecting the browser storage against being cleared.
 */
export function BackupDialog() {
  const { open, hide, lastBackup, backedUp } = useBackupDialog()
  if (!open) return null
  return <BackupWindow onClose={hide} lastBackup={lastBackup} backedUp={backedUp} />
}

function BackupWindow({ onClose, lastBackup, backedUp }: { onClose: () => void; lastBackup: number | null; backedUp: (at: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const fileRef = useRef<HTMLInputElement>(null)
  const [counts, setCounts] = useState<DeviceOnlyCounts | null>(null)
  const [protectedState, setProtected] = useState<boolean | null>(null)
  const [encrypt, setEncrypt] = useState(false)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  /** An encrypted file waiting for its password */
  const [locked, setLocked] = useState<string | null>(null)
  const [openPassword, setOpenPassword] = useState('')
  /** Something was read in: reloading shows it everywhere */
  const [restored, setRestored] = useState(false)
  const canShare = typeof navigator.canShare === 'function'

  useEffect(() => {
    let cancelled = false
    collectBackup().then((b) => !cancelled && setCounts(deviceOnlyCounts(b)), console.error)
    isStorageProtected().then((p) => !cancelled && setProtected(p), console.error)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const passwordProblem = encrypt ? (password.length < MIN_PASSWORD ? `Passwort mit mindestens ${MIN_PASSWORD} Zeichen` : password !== repeat ? 'Die beiden Passwörter sind verschieden' : null) : null

  async function makeFile(): Promise<File> {
    const text = serializeBackup(await collectBackup())
    const body = encrypt ? await encryptBackup(text, password) : text
    const name = `trainingsplaner-sicherung-${todayStamp()}${encrypt ? '-verschluesselt' : ''}.json`
    return new File([body], name, { type: 'application/json' })
  }

  function done() {
    const at = Date.now()
    saveLastBackup(at)
    backedUp(at)
    setMessage({ text: `Gesichert am ${dateTime(at)}.${encrypt ? ' Ohne das Passwort lässt sich die Datei nicht öffnen – gut merken!' : ''}` })
    void protectStorage().then(setProtected)
  }

  async function save(share: boolean) {
    if (passwordProblem) return
    setBusy(true)
    setMessage(null)
    try {
      const file = await makeFile()
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Trainingsplaner-Sicherung' })
        } catch (err) {
          if ((err as Error).name === 'AbortError') return
          throw err
        }
      } else downloadBlob(file, file.name)
      done()
    } catch (err) {
      console.error(err)
      setMessage({ text: 'Die Sicherung konnte nicht erstellt werden.', error: true })
    } finally {
      setBusy(false)
    }
  }

  async function restore(text: string) {
    setBusy(true)
    setMessage(null)
    try {
      const result = await restoreBackup(text)
      setLocked(null)
      setOpenPassword('')
      setMessage({ text: result.summary })
      setRestored(result.stored > 0)
      collectBackup().then((b) => setCounts(deviceOnlyCounts(b)), console.error)
    } catch (err) {
      console.error(err)
      setMessage({ text: `Einlesen fehlgeschlagen: ${err instanceof DrillFileError ? err.message : 'Die Datei konnte nicht gelesen werden.'}`, error: true })
    } finally {
      setBusy(false)
    }
  }

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    if (isEncryptedBackup(text)) {
      setLocked(text)
      setMessage({ text: 'Diese Sicherung ist verschlüsselt – Passwort eingeben.' })
      return
    }
    await restore(text)
  }

  async function unlock() {
    if (!locked) return
    setBusy(true)
    try {
      const text = await decryptBackup(locked, openPassword)
      await restore(text)
    } catch (err) {
      setBusy(false)
      setMessage({ text: err instanceof WrongPasswordError ? err.message : 'Die Datei konnte nicht gelesen werden.', error: true })
    }
  }

  const old = lastBackup === null ? 'noch nie' : dateTime(lastBackup)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Datensicherung"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-2xl border border-slate-700 bg-slate-900 p-4 text-slate-200 outline-none sm:rounded-2xl"
      >
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-lg font-semibold text-white">💾 Datensicherung</h2>
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
        <p className="text-sm">
          Letzte Sicherung: <strong>{old}</strong>
        </p>
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-100">
          <strong>Auf diesem Gerät:</strong> {counts ? deviceOnlyText(counts) : '…'}. Mannschaften, Spielberichte, Anwesenheit, Heimprogramme, Journal, „Im Fokus“, Schocken, Quiz und Darts gleichen mit Google Drive ab, wenn es verbunden ist – sonst sind sie bei Verlust des Geräts oder geleertem Browser nur in einer Sicherungsdatei noch da.
        </div>
        <p className="text-sm text-slate-300">
          Speicher im Browser:{' '}
          {protectedState === true ? (
            <span className="text-emerald-300">✓ geschützt (der Browser löscht die Daten nicht von selbst)</span>
          ) : protectedState === false ? (
            <>
              <span className="text-amber-300">nicht geschützt</span>{' '}
              <button type="button" className="underline" onClick={() => void protectStorage().then(setProtected)}>
                schützen
              </button>
              <span className="block text-xs text-slate-400">Klappt meist, wenn die App installiert ist („⋯ → App installieren“).</span>
            </>
          ) : (
            'unbekannt'
          )}
        </p>

        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 p-3" aria-label="Sicherung speichern">
          <h3 className="text-sm font-semibold text-white">Sicherung speichern</h3>
          <p className="text-xs text-slate-400">Eine Datei mit allem: Übungen, Einheiten, Woche, Saison, Mannschaften mit Kader, Spielberichte, Anwesenheit, Heimprogramme, Journal, Zeichenbrett, Designs, eigene Rasen, Reihen, Tippspiele, Spieler im Fokus, Schocken, Quiz und Darts.</p>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={encrypt} onChange={(e) => setEncrypt(e.target.checked)} />
            Mit Passwort verschlüsseln (empfohlen, wenn die Datei in eine Cloud oder per Mail geht)
          </label>
          {encrypt && (
            <div className="grid grid-cols-2 gap-2">
              <input type="password" className={inputClass} placeholder="Passwort" aria-label="Passwort" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              <input type="password" className={inputClass} placeholder="Noch einmal" aria-label="Passwort wiederholen" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" />
              {passwordProblem && <span className="col-span-2 text-xs text-amber-300">{passwordProblem}</span>}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${buttonClass} bg-emerald-700 text-white hover:bg-emerald-600`} disabled={busy || !!passwordProblem} onClick={() => void save(false)}>
              💾 Als Datei speichern
            </button>
            {canShare && (
              <button type="button" className={buttonClass} disabled={busy || !!passwordProblem} onClick={() => void save(true)} title="z. B. in Google Drive, OneDrive, Dateien oder per Mail ablegen">
                📤 Teilen / ablegen …
              </button>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 p-3" aria-label="Sicherung einlesen">
          <h3 className="text-sm font-semibold text-white">Sicherung einlesen</h3>
          <p className="text-xs text-slate-400">Holt alles aus einer Sicherungsdatei zurück, z. B. auf einem neuen Gerät. Was hier schon neuer ist, bleibt.</p>
          {locked ? (
            <div className="flex flex-wrap gap-2">
              <input type="password" className={`${inputClass} flex-1`} placeholder="Passwort der Sicherung" aria-label="Passwort der Sicherung" value={openPassword} onChange={(e) => setOpenPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void unlock()} autoFocus />
              <button type="button" className={buttonClass} disabled={busy || !openPassword} onClick={() => void unlock()}>
                Öffnen
              </button>
            </div>
          ) : (
            <div>
              <button type="button" className={buttonClass} disabled={busy} onClick={() => fileRef.current?.click()}>
                📂 Datei wählen …
              </button>
              <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void pickFile(e)} />
            </div>
          )}
        </section>
        {message && (
          <p role="status" className={`text-sm ${message.error ? 'text-red-300' : 'text-emerald-300'}`}>
            {message.text}
            {restored && (
              <button type="button" className={`${buttonClass} ml-2`} onClick={() => window.location.reload()}>
                ↻ App neu laden
              </button>
            )}
          </p>
        )}
      </div>
    </div>
  )
}
