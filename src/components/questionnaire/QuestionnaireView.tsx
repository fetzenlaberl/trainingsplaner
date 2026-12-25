import { useState } from 'react'
import { exportAgreementPdf } from '../../questionnaire/agreementPdf'
import { exportBlankSheetPdf } from '../../questionnaire/blankSheetPdf'
import { createId } from '../../teams/match'
import { emptyAnswer, upsertAnswer, type Answer, type FormData } from '../../questionnaire/questionnaire'
import { loadForm, saveForm } from '../../questionnaire/questionnaireStorage'
import { buttonClass, dangerButtonClass, toggleButtonClass } from '../ui'
import { AnswerForm } from './AnswerForm'
import { BackupPanel } from './BackupPanel'
import { ProfileTransferPanel } from './ProfileTransferPanel'
import { SeasonPanel } from './SeasonPanel'
import { SociogramPanel } from './SociogramPanel'
import { ManifestPanel } from './ManifestPanel'
import { QuestionnaireResults } from './QuestionnaireResults'
import { TemplatePanel } from './TemplatePanel'

type Tab = 'fill' | 'answers' | 'results' | 'social' | 'seasons' | 'manifest' | 'template'
const TABS: { key: Tab; name: string }[] = [
  { key: 'fill', name: '✍ Ausfüllen' },
  { key: 'answers', name: '📂 Antworten' },
  { key: 'results', name: '📊 Auswertung' },
  { key: 'social', name: '🕸 Soziogramm' },
  { key: 'seasons', name: '📚 Saisons' },
  { key: 'manifest', name: '📜 Manifest' },
  { key: 'template', name: '⚙ Vorlage' },
]

/** Team questionnaire: players fill the sheet one after the other, the trainer sees the overview. */
export function QuestionnaireView() {
  const [form, setForm] = useState<FormData>(() => loadForm())
  const [tab, setTab] = useState<Tab>('fill')
  const [draft, setDraft] = useState<Answer | null>(null)
  const [handOver, setHandOver] = useState(false)
  const [error, setError] = useState('')

  function update(next: FormData) {
    setForm(next)
    setError(saveForm(next) ? '' : 'Speichern hat nicht geklappt (Speicher voll?).')
  }

  async function run(job: () => Promise<void>) {
    try {
      await job()
      setError('')
    } catch {
      setError('Das PDF konnte nicht erstellt werden.')
    }
  }

  const startNew = () => (setDraft(emptyAnswer(createId('bogen'), Date.now())), setHandOver(false))

  function submit() {
    if (!draft) return
    if (!draft.player.trim()) {
      setError('Bitte zuerst den Namen eintragen.')
      return
    }
    update({ ...form, answers: upsertAnswer(form.answers, { ...draft, updatedAt: Date.now() }) })
    setDraft(null)
    setHandOver(true)
  }

  function openAnswer(a: Answer) {
    setDraft(a)
    setHandOver(false)
    setTab('fill')
  }

  const current = draft
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap gap-1 border-b border-slate-700 bg-slate-950 px-3 py-1.5" role="group" aria-label="Fragebogen">
        {TABS.map((t) => (
          <button key={t.key} type="button" aria-pressed={tab === t.key} className={toggleButtonClass(tab === t.key)} onClick={() => setTab(t.key)}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          {tab === 'fill' &&
            (current ? (
              <>
                <AnswerForm form={form} answer={current} onChange={setDraft} />
                <div className="flex gap-2">
                  <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={submit}>
                    ✓ Abgeben
                  </button>
                  <button type="button" className={buttonClass} onClick={() => (setDraft(null), setError(''))}>
                    Abbrechen
                  </button>
                </div>
              </>
            ) : handOver ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 p-8 text-center">
                <p className="text-xl font-semibold text-white">Danke, fertig! 🙌</p>
                <p className="text-slate-300">Bitte gib das Gerät jetzt weiter. Deine Antworten sieht niemand sonst.</p>
                <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={startNew}>
                  Nächster Spieler
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 p-8 text-center">
                <p className="text-slate-300">{form.header.title} – {[form.header.club, form.header.team].filter(Boolean).join(' · ') || 'Verein eintragen unter „Vorlage“'} – Saison {form.header.season}</p>
                <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={startNew}>
                  Neuen Bogen ausfüllen
                </button>
                <button type="button" className={buttonClass} onClick={() => run(() => exportBlankSheetPdf(form))}>
                  🖨 Leeren Bogen zum Drucken (PDF)
                </button>
              </div>
            ))}
          {tab === 'answers' && (
            <div className="flex flex-col gap-2">
              {form.answers.length > 0 && (
                <button type="button" className={`${buttonClass} self-start`} onClick={() => run(() => exportAgreementPdf(form, [...form.answers].sort((a, b) => a.player.localeCompare(b.player, 'de'))))}>
                  📄 Alle Zielvereinbarungen (PDF)
                </button>
              )}
              {form.answers.length > 0 && <ProfileTransferPanel form={form} />}
              <p className="text-xs text-slate-400">Nur für das Trainerteam. Die Antworten bleiben auf diesem Gerät (kein Abgleich, nicht in der Datensicherung).</p>
              {form.answers.length === 0 && <p className="text-sm text-slate-400">Noch kein Bogen abgegeben.</p>}
              {form.answers.map((a) => (
                <div key={a.id} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 p-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-white">{a.player}</div>
                    <div className="text-xs text-slate-400">{a.date} · {a.values.length} Werte{a.captain ? ` · Kapitän: ${a.captain}` : ''}{a.roommates.some(Boolean) ? ` · Zimmer: ${a.roommates.filter(Boolean).join(', ')}` : ''}</div>
                  </div>
                  <button type="button" className={buttonClass} aria-label={`Zielvereinbarung von ${a.player} als PDF`} onClick={() => run(() => exportAgreementPdf(form, [a]))}>
                    📄
                  </button>
                  <button type="button" className={buttonClass} onClick={() => openAnswer(a)}>
                    Ansehen / ändern
                  </button>
                  <button
                    type="button"
                    className={dangerButtonClass}
                    aria-label={`Bogen von ${a.player} löschen`}
                    onClick={() => {
                      if (window.confirm(`Bogen von ${a.player} löschen?`)) update({ ...form, answers: form.answers.filter((x) => x.id !== a.id) })
                    }}
                  >
                    🗑
                  </button>
                </div>
              ))}
            </div>
          )}
          {tab === 'results' && <QuestionnaireResults form={form} />}
          {tab === 'social' && <SociogramPanel form={form} />}
          {tab === 'seasons' && (
            <>
              <SeasonPanel form={form} onChange={update} />
              <BackupPanel form={form} onChange={update} />
            </>
          )}
          {tab === 'manifest' && <ManifestPanel form={form} onChange={update} />}
          {tab === 'template' && <TemplatePanel form={form} onChange={update} />}
        </div>
      </div>
    </div>
  )
}
