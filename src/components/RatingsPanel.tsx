import { MarkSelect, MotmButton } from './MarkSelect'
import { QuickRatingSheet } from './QuickRatingSheet'
import { useState } from 'react'
import {
  DEFAULT_CRITERIA,
  isMotm,
  markColor,
  markText,
  notPlayed,
  MAX_CRITERIA,
  ratingTotal,
  teamAverage,
  weightSum,
  withCriteria,
  withDetailed,
  withMotm,
  withNote,
  withPart,
  withScore,
  withSuggestedZeros,
  type RatingCriterion,
  type Ratings,
} from '../teams/performance'
import { playerLabel, type TeamPlayer } from '../teams/team'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass } from './ui'
import { ratingsCsv, ratingsPdf } from '../teams/ratingsExport'
import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'

/**
 * "⭐ Bewertung" for a match or a training: one mark 0–5 per player (performance, not effort; 0 =
 * not played) or the detailed mode with weighted criteria of the team, plus the "Man of the
 * Match"; always editable afterwards.
 */
export function RatingsPanel({
  ratings,
  players,
  teamCriteria,
  onChange,
  onTeamCriteria,
  hint,
  sheet,
  suggestZero = [],
  quickHints,
}: {
  ratings: Ratings | undefined
  players: TeamPlayer[]
  /** Criteria of the team (missing = the default set) */
  teamCriteria: RatingCriterion[] | undefined
  onChange: (r: Ratings | null) => void
  /** Stores changed criteria at the team */
  onTeamCriteria: (criteria: RatingCriterion[]) => void
  /** Who is listed, e.g. "Spieler im Kader des Spiels" */
  hint: string
  /** Title and line below for the PDF/CSV sheet, e.g. "Bewertung U13 – FC Beispiel" */
  sheet?: { title: string; subtitle: string }
  /** Players pre-set to "not played" when "⚡ Schnell bewerten" opens (e.g. bench without minutes) */
  suggestZero?: string[]
  /** Short line per player in the quick sheet, e.g. "67 Min." */
  quickHints?: Record<string, string>
}) {
  const [open, setOpen] = useState(() => ratings !== undefined)
  const [editing, setEditing] = useState(false)
  const [noteFor, setNoteFor] = useState<string | null>(null)
  const [quick, setQuick] = useState(false)
  function openQuick() {
    const next = withSuggestedZeros(ratings, suggestZero)
    if (next !== ratings) onChange(next ?? null)
    setQuick(true)
  }
  const team = teamCriteria ?? DEFAULT_CRITERIA
  const detailed = ratings?.detailed === true
  const criteria = detailed ? (ratings?.criteria ?? team) : team
  const rated = players.filter((p) => ratingTotal(ratings, p.id) !== null).length
  const average = teamAverage(
    ratings,
    players.map((p) => p.id),
  )
  const motm = players.find((p) => isMotm(ratings, p.id))
  const differs = detailed && JSON.stringify(ratings?.criteria ?? []) !== JSON.stringify(team)

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900/60" aria-label="Bewertung">
      <div className="flex flex-wrap items-center gap-1 pr-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 px-3 py-2 text-left">
          <span className="text-slate-400">{open ? '▾' : '▸'}</span>
          <span className="font-semibold text-white">⭐ Bewertung</span>
          <span className="text-sm text-slate-400">
            {rated ? `${rated} von ${players.length} bewertet · Ø ${markText(average)}` : 'Leistung 0–5, auch nachträglich'}
          </span>
          {motm && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300">🏆 {playerLabel(motm) || 'Ohne Namen'}</span>}
        </button>
        {players.length > 0 && (
          <button type="button" className={`${buttonClass} bg-emerald-800 hover:bg-emerald-700`} onClick={openQuick} title="Große farbige Knöpfe 0–5 und 🏆 – gut für das Handy am Platz">
            ⚡ Schnell bewerten
          </button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-2 border-t border-slate-700 p-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span role="group" aria-label="Art der Bewertung" className="flex overflow-hidden rounded-md border border-slate-600">
              {[
                [false, 'Eine Note'],
                [true, 'Eigenschaften'],
              ].map(([value, label]) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={detailed === value}
                  onClick={() => onChange(withDetailed(ratings, value as boolean, team))}
                  className={`min-h-9 px-3 ${detailed === value ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                >
                  {label as string}
                </button>
              ))}
            </span>
            {detailed && (
              <button type="button" className={buttonClass} aria-expanded={editing} onClick={() => setEditing(!editing)} title="Eigenschaften und Gewichtung der Mannschaft">
                ⚙ Eigenschaften
              </button>
            )}
            {differs && (
              <button
                type="button"
                className={buttonClass}
                title="Die aktuellen Eigenschaften der Mannschaft für dieses Spiel/Training verwenden"
                onClick={() => ratings && onChange(withCriteria(ratings, team))}
              >
                ↻ Eigenschaften der Mannschaft übernehmen
              </button>
            )}
            <span className="text-xs text-slate-400">{hint}</span>
            {sheet && rated > 0 && (
              <span className="ml-auto flex gap-1">
                <button
                  type="button"
                  className={buttonClass}
                  title="Bewertungsblatt als PDF (nur für das Trainerteam)"
                  onClick={() =>
                    ratingsPdf(ratings, players, sheet.title, sheet.subtitle)
                      .then(({ blob, fileName }) => downloadBlob(blob, fileName))
                      .catch((err) => {
                        console.error(err)
                        window.alert('Das PDF konnte nicht erstellt werden.')
                      })
                  }
                >
                  📄 PDF
                </button>
                <button
                  type="button"
                  className={buttonClass}
                  title="Bewertung als Tabelle für Excel"
                  onClick={() => downloadBlob(new Blob([ratingsCsv(ratings, players)], { type: 'text/csv;charset=utf-8' }), `${fileNameFromTitle(sheet.title)}.csv`)}
                >
                  CSV
                </button>
              </span>
            )}
          </div>
          {detailed && editing && (
            <CriteriaEditor
              criteria={team}
              onChange={(next) => {
                onTeamCriteria(next)
                if (ratings) onChange(withCriteria(ratings, next))
              }}
            />
          )}
          {players.length === 0 ? (
            <p className="text-sm text-slate-400">Noch keine Spieler – zuerst die Spieler eintragen.</p>
          ) : detailed ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400">
                    <th className="px-2 py-1 font-normal">Spieler</th>
                    {criteria.map((c) => (
                      <th key={c.id} className="px-1 py-1 text-center font-normal" title={`${c.name} – Gewichtung ${c.weight} %`}>
                        <span className="block max-w-20 truncate">{c.name}</span>
                        <span className="text-[10px] text-slate-500">{c.weight} %</span>
                      </th>
                    ))}
                    <th className="px-2 py-1 text-center font-normal">Gesamt</th>
                    <th className="px-1 py-1 text-center font-normal" title="Nicht eingesetzt (0) / Man of the Match">
                      0 · 🏆
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => {
                    const total = ratingTotal(ratings, p.id)
                    const out = notPlayed(ratings, p.id)
                    return (
                      <tr key={p.id} className={`border-t border-slate-800 ${out ? 'opacity-50' : ''}`}>
                        <td className="px-2 py-1 whitespace-nowrap text-slate-200">{playerLabel(p) || 'Ohne Namen'}</td>
                        {criteria.map((c) => (
                          <td key={c.id} className="px-1 py-1 text-center">
                            <MarkSelect
                              value={ratings?.players[p.id]?.parts?.[c.id]}
                              label={`${c.name} ${playerLabel(p)}`}
                              onChange={(n) => onChange(withPart(ratings, p.id, c.id, n))}
                            />
                          </td>
                        ))}
                        <td className="px-2 py-1 text-center font-bold tabular-nums" style={total !== null ? { color: markColor(total) } : undefined}>
                          {markText(total)}
                        </td>
                        <td className="px-1 py-1">
                          <span className="flex items-center justify-center gap-0.5">
                            <button
                              type="button"
                              aria-pressed={out}
                              aria-label={`Nicht eingesetzt: ${playerLabel(p)}`}
                              title={out ? 'Nicht eingesetzt (0) – nochmal tippen entfernt' : 'Nicht eingesetzt (0)'}
                              onClick={() => onChange(withScore(ratings, p.id, out ? null : 0))}
                              className={`h-9 min-w-9 rounded-md text-sm font-bold ${out ? 'bg-slate-400 text-slate-900' : 'text-slate-500 hover:bg-slate-800'}`}
                            >
                              0
                            </button>
                            <MotmButton active={isMotm(ratings, p.id)} disabled={out} name={playerLabel(p)} onToggle={() => onChange(withMotm(ratings, p.id))} />
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-slate-800 rounded-lg border border-slate-700">
              {players.map((p) => {
                const r = ratings?.players[p.id]
                return (
                  <li key={p.id} className="flex flex-col gap-1 px-3 py-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-32 flex-1 text-sm text-slate-200">{playerLabel(p) || 'Ohne Namen'}</span>
                      {r?.note && noteFor !== p.id && <span className="max-w-48 truncate text-xs text-slate-400" title={r.note}>📝 {r.note}</span>}
                      <button
                        type="button"
                        className="flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
                        aria-label={`Notiz ${playerLabel(p)}`}
                        title="Kurze Notiz"
                        onClick={() => setNoteFor(noteFor === p.id ? null : p.id)}
                      >
                        ✎
                      </button>
                      <MarkSelect wide zero value={r?.score} label={`Note ${playerLabel(p)} (0–5)`} onChange={(n) => onChange(withScore(ratings, p.id, n))} />
                      <MotmButton active={isMotm(ratings, p.id)} disabled={notPlayed(ratings, p.id)} name={playerLabel(p)} onToggle={() => onChange(withMotm(ratings, p.id))} />
                    </div>
                    {noteFor === p.id && (
                      <input
                        className={`${inputClass} text-sm`}
                        aria-label={`Notiz zu ${playerLabel(p)}`}
                        placeholder="z. B. stark im Zweikampf, Passspiel unsauber"
                        maxLength={300}
                        // eslint-disable-next-line jsx-a11y/no-autofocus
                        autoFocus
                        value={r?.note ?? ''}
                        onChange={(e) => onChange(withNote(ratings, p.id, e.target.value))}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <p className="text-xs text-slate-500">
            Note für die Leistung, nicht für die Anstrengung: 5 = sehr gut (blau), 4 = gut (grün), 3 = Durchschnitt (gelb), 2 = schwach (orange), 1 = Totalversager (rot), 0 = nicht eingesetzt (grau, zählt in keinem Schnitt). 🏆 = Man of the Match (einer pro Spiel/Training).
            {detailed && ' Gesamt = Punkte 1–5 gewichtet nach Prozent (fehlende Eigenschaften zählen nicht).'}
          </p>
        </div>
      )}
      {quick && (
        <QuickRatingSheet
          title={sheet?.title ?? hint}
          players={players}
          ratings={ratings}
          hints={quickHints}
          onChange={onChange}
          onClose={() => setQuick(false)}
        />
      )}
    </section>
  )
}

let counter = 0
const newCriterionId = () => `c${Date.now().toString(36)}${++counter}`

/** Names and weights of the team's criteria; the weights should add up to 100 %. */
function CriteriaEditor({ criteria, onChange }: { criteria: RatingCriterion[]; onChange: (c: RatingCriterion[]) => void }) {
  const sum = weightSum(criteria)
  const set = (id: string, change: Partial<RatingCriterion>) => onChange(criteria.map((c) => (c.id === id ? { ...c, ...change } : c)))
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-800/40 p-2">
      <p className="text-xs text-slate-400">Gelten für alle Spiele und Trainings dieser Mannschaft (bereits bewertete behalten ihre, bis du „übernehmen“ tippst).</p>
      {criteria.map((c) => (
        <div key={c.id} className="flex items-center gap-2">
          <input className={`${inputClass} min-w-0 flex-1 text-sm`} aria-label="Name der Eigenschaft" maxLength={40} value={c.name} onChange={(e) => set(c.id, { name: e.target.value })} />
          <input
            type="number"
            min={0}
            max={100}
            className={`${inputClass} w-20 text-sm`}
            aria-label={`Gewichtung ${c.name} in Prozent`}
            value={c.weight}
            onChange={(e) => set(c.id, { weight: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
          />
          <span className="text-sm text-slate-400">%</span>
          <button type="button" className={dangerButtonClass} aria-label={`${c.name} entfernen`} disabled={criteria.length <= 1} onClick={() => onChange(criteria.filter((x) => x.id !== c.id))}>
            <TrashIcon />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={buttonClass}
          disabled={criteria.length >= MAX_CRITERIA}
          onClick={() => onChange([...criteria, { id: newCriterionId(), name: 'Neue Eigenschaft', weight: 0 }])}
        >
          + Eigenschaft
        </button>
        <button type="button" className={buttonClass} onClick={() => onChange(DEFAULT_CRITERIA)}>
          Standard
        </button>
        <span className={`text-sm font-semibold ${sum === 100 ? 'text-emerald-400' : 'text-amber-300'}`}>Gesamtwert = {sum} %</span>
        {sum !== 100 && <span className="text-xs text-amber-300">sollte 100 % sein (gerechnet wird trotzdem anteilig)</span>}
      </div>
    </div>
  )
}
