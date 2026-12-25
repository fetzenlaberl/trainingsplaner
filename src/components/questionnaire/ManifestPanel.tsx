import { useState } from 'react'
import { draftManifest, signerNames } from '../../questionnaire/manifest'
import { exportManifestPdf } from '../../questionnaire/manifestPdf'
import type { FormData } from '../../questionnaire/questionnaire'
import { buttonClass, inputClass } from '../ui'

/** Manifest: draft from the evaluation, edit every text, print as PDF with crest and signature page. */
export function ManifestPanel({ form, onChange }: { form: FormData; onChange: (f: FormData) => void }) {
  const m = form.manifest
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function draft() {
    if (m && !window.confirm('Den Entwurf neu aus der Auswertung erstellen? Deine Änderungen am Manifest gehen verloren.')) return
    onChange({ ...form, manifest: draftManifest(form) })
  }

  async function pdf() {
    if (!m) return
    setBusy(true)
    setError('')
    try {
      await exportManifestPdf(m, form.header.crest, form.header.club.trim(), signerNames(form))
    } catch {
      setError('Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(false)
    }
  }

  if (!m) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-slate-700 bg-slate-900 p-4">
        <p className="text-sm text-slate-300">
          Aus den abgegebenen Bögen entsteht ein Entwurf des Manifests: Motivation, Mannschaftsziele, Werte mit Stimmenzahl, Struktur und Spielprinzipien, Tugenden und die Erklärung. Du kannst jeden Text danach ändern. Stimmen zu einzelnen Kindern (Kapitän, Zimmer, Kommando) kommen nie hinein.
        </p>
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={form.answers.length === 0} onClick={draft}>
          📜 Entwurf aus der Auswertung erstellen
        </button>
        {form.answers.length === 0 && <p className="text-xs text-slate-400">Dafür braucht es mindestens einen abgegebenen Bogen.</p>}
      </div>
    )
  }

  const edit = (patch: Partial<typeof m>) => onChange({ ...form, manifest: { ...m, ...patch } })
  const editSection = (i: number, patch: Partial<(typeof m.sections)[number]>) => edit({ sections: m.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const area = `${inputClass} w-full py-2`

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={busy} onClick={pdf}>
          📄 Als PDF (mit Unterschriften)
        </button>
        <button type="button" className={buttonClass} onClick={draft}>
          ↻ Neuer Entwurf
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <p className="text-xs text-slate-400">Die Unterschriftenseite nennt den Kader (siehe Vorlage) oder alle, die einen Bogen abgegeben haben.</p>
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        Zeile unter dem Wappen
        <input className={inputClass} value={m.credit} onChange={(e) => edit({ credit: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        Vereinbarung
        <input className={inputClass} value={m.subtitle} onChange={(e) => edit({ subtitle: e.target.value })} />
      </label>
      {m.sections.map((s, i) => (
        <section key={s.key + i} className="flex flex-col gap-1 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <span className="text-xs text-slate-400">Absatz {i + 1}</span>
          <input className={`${inputClass} font-semibold`} aria-label={`Überschrift Absatz ${i + 1}`} value={s.heading} onChange={(e) => editSection(i, { heading: e.target.value })} />
          <textarea className={area} rows={Math.min(14, Math.max(4, s.body.split('\n').length + 1))} aria-label={`Text Absatz ${i + 1}`} value={s.body} onChange={(e) => editSection(i, { body: e.target.value })} />
          <button type="button" className={`${buttonClass} self-start`} onClick={() => edit({ sections: m.sections.filter((_, j) => j !== i) })}>
            Absatz entfernen
          </button>
        </section>
      ))}
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        Erklärung
        <textarea className={area} rows={3} value={m.declaration} onChange={(e) => edit({ declaration: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        Leitspruch am Ende
        <input className={inputClass} value={m.slogan} onChange={(e) => edit({ slogan: e.target.value })} placeholder="z. B. voigas Egge" />
      </label>
    </div>
  )
}
