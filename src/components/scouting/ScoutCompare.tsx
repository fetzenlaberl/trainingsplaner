import { useState } from 'react'
import { rolesText } from '../../scouting/scoutRoles'
import { ageText, areaAverage, AREAS, FEET, overallAverage, positionList, reportSummary, sortScouts, STATUSES, type ScoutPlayer } from '../../scouting/scout'
import { bestMarks, fitOf, profileOf, PROFILES, weightsFor, type ProfileKey, type Weights } from '../../scouting/scoutFit'
import { inputClass } from '../ui'
import { MarkBadge } from './ScoutParts'
import { ScoutFormCurve, ScoutRadar } from './ScoutCharts'

const MAX_COMPARE = 3

/** Two or three players side by side; the best mark of a row is framed. */
export function ScoutCompare({ players, today, weights, initial, onOpen }: { players: ScoutPlayer[]; today: string; weights: Partial<Record<ProfileKey, Weights>>; initial: string[]; onOpen: (id: string) => void }) {
  const choices = sortScouts(players, 'name')
  const [ids, setIds] = useState<string[]>(() => {
    const start = initial.filter((id) => players.some((p) => p.id === id))
    for (const p of sortScouts(players, 'priority')) if (start.length < 2 && !start.includes(p.id)) start.push(p.id)
    return start.slice(0, MAX_COMPARE)
  })
  const chosen = ids.flatMap((id) => players.filter((p) => p.id === id))
  const [profile, setProfile] = useState<ProfileKey>(() => profileOf(chosen[0]?.positions[0] ?? null) ?? 'ZM')
  const best = bestMarks(chosen)

  if (players.length < 2) return <p className="text-sm text-slate-400">Zum Vergleichen braucht es mindestens zwei Spieler.</p>

  const row = (label: string, cells: (p: ScoutPlayer) => React.ReactNode, strong = false) => (
    <tr className="border-t border-slate-800">
      <th className={`sticky left-0 bg-slate-900 px-2 py-1.5 text-left text-xs ${strong ? 'font-semibold text-slate-200' : 'font-normal text-slate-400'}`}>{label}</th>
      {chosen.map((p) => (
        <td key={p.id} className="px-2 py-1.5 text-sm text-slate-200">
          {cells(p)}
        </td>
      ))}
    </tr>
  )
  const mark = (p: ScoutPlayer, key: string) => {
    const m = p.ratings[key] ?? 0
    return <span className={`inline-block rounded ${best[key] === m && m ? 'ring-2 ring-white' : ''}`}>{<MarkBadge value={m || null} />}</span>
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        {Array.from({ length: MAX_COMPARE }, (_, i) => (
          <label key={i} className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-slate-400">
            Spieler {i + 1}
            <select
              className={inputClass}
              value={ids[i] ?? ''}
              onChange={(e) => {
                const next = [...ids]
                if (e.target.value) next[i] = e.target.value
                else next.splice(i, 1)
                setIds(next.filter((id, k) => id && next.indexOf(id) === k))
              }}
            >
              <option value="">{i < 2 ? 'Bitte wählen' : '– keiner –'}</option>
              {choices.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || 'Ohne Namen'}
                  {p.club ? ` (${p.club})` : ''}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-slate-400">
          Eignung als
          <select className={inputClass} value={profile} onChange={(e) => setProfile(e.target.value as ProfileKey)}>
            {PROFILES.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {chosen.length >= 2 && (
        <div className="grid gap-4 rounded-xl border border-slate-700 bg-slate-900 p-3 md:grid-cols-2">
          <div>
            <h3 className="mb-1 text-xs font-semibold text-slate-300">Radar (Ø je Bereich)</h3>
            <ScoutRadar players={chosen} />
          </div>
          <div>
            <h3 className="mb-1 text-xs font-semibold text-slate-300">Formkurve (Noten der Sichtungen)</h3>
            <ScoutFormCurve players={chosen} />
          </div>
        </div>
      )}
      {chosen.length >= 2 && (
        <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900">
          <table className="w-full">
            <thead>
              <tr>
                <th className="sticky left-0 bg-slate-900" />
                {chosen.map((p) => (
                  <th key={p.id} className="px-2 py-2 text-left">
                    <button type="button" className="text-sm font-semibold text-emerald-300 underline-offset-2 hover:underline" onClick={() => onOpen(p.id)}>
                      {p.name || 'Ohne Namen'}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {row('Alter', (p) => ageText(p.born, today) || '–')}
              {row('Größe / Fuß', (p) => [p.height ? `${p.height} cm` : '', FEET.find((f) => f.key === p.foot)?.name ?? ''].filter(Boolean).join(' · ') || '–')}
              {row('Verein', (p) => [p.club, p.squad, p.league].filter(Boolean).join(' · ') || '–')}
              {row('Positionen', (p) => positionList(p.positions) || '–')}
              {row('Spielertyp', (p) => rolesText(p.roles ?? []) || '–')}
              {row('Nationalität / Herkunft', (p) => [p.nationality, p.origin].filter(Boolean).join(' · ') || '–')}
              {row('Höchste Liga', (p) => p.highestLeague || '–')}
              {row('Status', (p) => `${STATUSES.find((s) => s.key === p.status)!.icon} ${STATUSES.find((s) => s.key === p.status)!.name} · ${p.priority}`)}
              {row(
                `Eignung ${PROFILES.find((x) => x.key === profile)!.name}`,
                (p) => {
                  const f = fitOf(p, weightsFor(profile, weights))
                  return (
                    <span className="flex items-center gap-1">
                      <MarkBadge value={f.score} /> <span className="text-xs text-slate-400">{f.coverage} % bewertet</span>
                    </span>
                  )
                },
                true,
              )}
              {row('Niveau / Potenzial', (p) => (
                <span className="flex gap-1">
                  <MarkBadge value={p.level || null} />
                  <MarkBadge value={p.potential || null} />
                </span>
              ))}
              {row('Ø gesamt', (p) => <MarkBadge value={overallAverage(p)} />, true)}
              {row('Sichtungen', (p) => {
                const s = reportSummary(p)
                return s.count ? (
                  <span className="flex items-center gap-1">
                    {s.count}× <MarkBadge value={s.average} />
                  </span>
                ) : (
                  '–'
                )
              })}
              {AREAS.flatMap((a) => [
                <tr key={a.key} className="border-t border-slate-700 bg-slate-950/40">
                  <th className="sticky left-0 bg-slate-950 px-2 py-1.5 text-left text-xs font-semibold text-slate-200">{a.name}</th>
                  {chosen.map((p) => (
                    <td key={p.id} className="px-2 py-1.5">
                      <MarkBadge value={areaAverage(p, a.key)} />
                    </td>
                  ))}
                </tr>,
                ...a.criteria.map((c) => (
                  <tr key={c.key} className="border-t border-slate-800">
                    <th className="sticky left-0 bg-slate-900 px-2 py-1 pl-4 text-left text-xs font-normal text-slate-400">{c.name}</th>
                    {chosen.map((p) => (
                      <td key={p.id} className="px-2 py-1">
                        {mark(p, c.key)}
                      </td>
                    ))}
                  </tr>
                )),
              ])}
              {row('Stärken', (p) => <span className="text-xs whitespace-pre-line">{p.strengths.join('\n') || '–'}</span>)}
              {row('Schwächen', (p) => <span className="text-xs whitespace-pre-line">{p.weaknesses.join('\n') || '–'}</span>)}
              {row('Charakter', (p) => <span className="text-xs">{p.traits.join(', ') || '–'}</span>)}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">Weiß umrandet = beste Note der Zeile. Eignung = gewichteter Schnitt der Merkmale für das gewählte Positionsprofil (Gewichte unter „⚖ Gewichtung“).</p>
    </div>
  )
}
