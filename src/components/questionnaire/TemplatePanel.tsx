import { useEffect, useState, type ChangeEvent } from 'react'
import { DEFAULT_VALUES, type FormData } from '../../questionnaire/questionnaire'
import { listTeams } from '../../teams/teamDb'
import type { Team } from '../../teams/team'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'
import { crestFromFile } from './crestPicture'
import { TablePanel } from './TablePanel'
import { ClubPanel } from './ClubPanel'

const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)

/** Template: club, season, crest, squad names, the offered values and which parts the sheet shows. */
export function TemplatePanel({ form, onChange }: { form: FormData; onChange: (f: FormData) => void }) {
  const { header, settings } = form
  const [teams, setTeams] = useState<Team[]>([])
  const [error, setError] = useState('')
  const [part, setPart] = useState<'general' | 'club'>('general')
  const [valueText, setValueText] = useState(settings.values.join('\n'))
  const [squadText, setSquadText] = useState(settings.squad.join('\n'))
  useEffect(() => {
    listTeams().then(setTeams).catch(() => {})
  }, [])
  const head = (patch: Partial<FormData['header']>) => onChange({ ...form, header: { ...header, ...patch } })
  const sett = (patch: Partial<FormData['settings']>) => onChange({ ...form, settings: { ...settings, ...patch } })

  async function pickCrest(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      head({ crest: await crestFromFile(file) })
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Das Bild konnte nicht geöffnet werden.')
    }
  }

  function takeTeam(id: string) {
    const t = teams.find((x) => x.id === id)
    if (!t) return
    const names = t.players.map((p) => p.name.trim()).filter(Boolean)
    setSquadText(names.join('\n'))
    onChange({ ...form, header: { ...header, team: header.team || t.name }, settings: { ...settings, squad: names } })
  }

  const field = 'flex flex-col gap-1 text-sm text-slate-300'
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1" role="group" aria-label="Teil der Vorlage">
        <button type="button" aria-pressed={part === 'general'} className={toggleButtonClass(part === 'general')} onClick={() => setPart('general')}>
          Allgemeiner Teil
        </button>
        <button type="button" aria-pressed={part === 'club'} className={toggleButtonClass(part === 'club')} onClick={() => setPart('club')}>
          Vereinsteil
        </button>
      </div>
      {part === 'club' ? (
        <ClubPanel club={form.club} onChange={(club) => onChange({ ...form, club })} />
      ) : (
        <>
      <section className="grid gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3 sm:grid-cols-2">
        <label className={field}>
          Titel
          <input className={inputClass} value={header.title} onChange={(e) => head({ title: e.target.value })} />
        </label>
        <label className={field}>
          Liga
          <input className={inputClass} value={header.league} onChange={(e) => head({ league: e.target.value })} placeholder="z. B. 2. Landesliga West" />
        </label>
        <label className={field}>
          Letztes Spiel der Saison
          <input className={inputClass} value={header.lastMatch} onChange={(e) => head({ lastMatch: e.target.value })} placeholder="z. B. gegen MELK am 7. Juni 2027" />
        </label>
        <label className={field}>
          Saison
          <input className={inputClass} value={header.season} onChange={(e) => head({ season: e.target.value })} />
        </label>
        <label className={field}>
          Verein
          <input className={inputClass} value={header.club} onChange={(e) => head({ club: e.target.value })} />
        </label>
        <label className={field}>
          Mannschaft
          <input className={inputClass} value={header.team} onChange={(e) => head({ team: e.target.value })} placeholder="z. B. Kampfmannschaft" />
        </label>
        <div className="flex items-center gap-2 sm:col-span-2">
          {header.crest && <img src={header.crest} alt="Vereinswappen" className="h-12 w-12 object-contain" />}
          <label className={`${buttonClass} cursor-pointer`}>
            🛡 Wappen wählen / tauschen
            <input type="file" accept="image/*" className="sr-only" onChange={pickCrest} />
          </label>
          {header.crest && (
            <button type="button" className={buttonClass} onClick={() => head({ crest: '' })}>
              Wappen entfernen
            </button>
          )}
        </div>
        {error && <p className="text-sm text-red-400 sm:col-span-2">{error}</p>}
      </section>

      <TablePanel settings={settings} club={header.club || header.team} onChange={(s) => onChange({ ...form, settings: s })} />

      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <h3 className="font-semibold text-white">Kader (für die Namensvorschläge)</h3>
        {teams.length > 0 && (
          <select className={inputClass} value="" onChange={(e) => takeTeam(e.target.value)} aria-label="Kader aus Mannschaft übernehmen">
            <option value="">Aus einer Mannschaft übernehmen …</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.players.length})
              </option>
            ))}
          </select>
        )}
        <textarea className={`${inputClass} py-2`} rows={5} value={squadText} placeholder="Ein Name pro Zeile" onChange={(e) => (setSquadText(e.target.value), sett({ squad: lines(e.target.value) }))} />
      </section>

      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <h3 className="font-semibold text-white">Werte zur Auswahl</h3>
        <textarea className={`${inputClass} py-2`} rows={8} value={valueText} onChange={(e) => (setValueText(e.target.value), sett({ values: lines(e.target.value).length ? lines(e.target.value) : DEFAULT_VALUES }))} />
        <label className={`${field} w-40`}>
          Wie viele ankreuzen?
          <input className={inputClass} type="number" min={1} max={15} value={settings.pickCount} onChange={(e) => sett({ pickCount: Math.min(15, Math.max(1, Number(e.target.value) || 5)) })} />
        </label>
        <button type="button" className={buttonClass} onClick={() => (setValueText(DEFAULT_VALUES.join('\n')), sett({ values: [...DEFAULT_VALUES] }))}>
          Standardliste (15 Werte) zurückholen
        </button>
      </section>

      <section className="flex flex-wrap gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <h3 className="w-full font-semibold text-white">Welche Teile hat der Bogen?</h3>
        {(
          [
            ['goals', 'Ziele'],
            ['values', 'Werte'],
            ['structure', 'Struktur'],
            ['personal', 'Deine Ziele'],
            ['position', 'Position (2 Felder)'],
            ['selfview', 'Selbstbild (5a)'],
          ] as const
        ).map(([k, name]) => (
          <button key={k} type="button" aria-pressed={settings.sections[k]} className={toggleButtonClass(settings.sections[k])} onClick={() => sett({ sections: { ...settings.sections, [k]: !settings.sections[k] } })}>
            {name}
          </button>
        ))}
        <p className="w-full text-xs text-slate-400">„Motivation“ bleibt immer dabei.</p>
      </section>
        </>
      )}
    </div>
  )
}