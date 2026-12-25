import { useState, type ChangeEvent } from 'react'
import { downloadBlob } from '../../export/download'
import { decryptForm, encryptForm, isEncryptedFormFile, mergeForms, MIN_PASSWORD } from '../../questionnaire/formBackup'
import type { FormData } from '../../questionnaire/questionnaire'
import { WrongPasswordError } from '../../library/backupCrypto'
import { buttonClass, inputClass } from '../ui'

/** Encrypted backup of the questionnaire as a file: password in the browser, nothing leaves the device. */
export function BackupPanel({ form, onChange }: { form: FormData; onChange: (f: FormData) => void }) {
  const [password, setPassword] = useState('')
  const [file, setFile] = useState<string | null>(null)
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const short = password.length < MIN_PASSWORD

  async function save() {
    setBusy(true)
    try {
      const text = await encryptForm(form, password)
      downloadBlob(new Blob([text], { type: 'application/json' }), `tpex-sicherung-${new Date().toISOString().slice(0, 10)}.tpex.json`)
      setInfo('Sicherung gespeichert. Das Passwort merken: ohne es lässt sie sich nicht mehr öffnen.')
    } catch (e) {
      setInfo(e instanceof Error ? e.message : 'Das Sichern hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const text = await f.text()
    if (!isEncryptedFormFile(text)) return setInfo('Das ist keine verschlüsselte Sicherung.')
    setFile(text)
    setInfo('Datei gewählt. Passwort eingeben und „Zusammenführen“ oder „Ersetzen“ wählen.')
  }

  async function restore(mode: 'merge' | 'replace') {
    if (!file) return
    setBusy(true)
    try {
      const backup = await decryptForm(file, password)
      if (mode === 'replace') {
        if (!window.confirm('Alles auf diesem Gerät (Bögen, Archiv, Vorlage, Manifest) durch die Sicherung ersetzen?')) return
        onChange(backup)
        setInfo(`Ersetzt: ${backup.answers.length} Bögen, ${backup.archive.length} Saisons.`)
      } else {
        onChange(mergeForms(form, backup))
        setInfo(`Zusammengeführt: ${backup.answers.length} Bögen und ${backup.archive.length} Saisons der Sicherung wurden ergänzt.`)
      }
      setFile(null)
      setPassword('')
    } catch (e) {
      setInfo(e instanceof WrongPasswordError ? e.message : e instanceof Error && e.message.startsWith('Das ist keine') ? e.message : 'Die Sicherung konnte nicht geöffnet werden.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <h3 className="font-semibold text-white">🔐 Verschlüsselte Sicherung</h3>
      <p className="text-xs text-slate-400">Sichert Bögen, Archiv, Vorlage, Vereinsteil und Manifest in eine Datei, die nur mit Passwort lesbar ist. Die Antworten werden sonst nirgends gesichert (kein Drive, nicht in der Datensicherung).</p>
      <input className={`${inputClass} max-w-xs`} type="password" autoComplete="new-password" placeholder={`Passwort (mind. ${MIN_PASSWORD} Zeichen)`} value={password} onChange={(e) => setPassword(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={busy || short} onClick={save}>
          💾 Sichern
        </button>
        <label className={`${buttonClass} cursor-pointer`}>
          📂 Sicherung öffnen
          <input type="file" accept=".json,application/json" className="sr-only" onChange={pick} />
        </label>
        {file && (
          <>
            <button type="button" className={buttonClass} disabled={busy || short} onClick={() => restore('merge')}>
              Zusammenführen
            </button>
            <button type="button" className={buttonClass} disabled={busy || short} onClick={() => restore('replace')}>
              Ersetzen
            </button>
          </>
        )}
      </div>
      {info && <p role="status" className="text-sm text-slate-300">{info}</p>}
    </section>
  )
}
