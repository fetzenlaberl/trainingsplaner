import { useState } from 'react'
import { OpponentToFocus } from '../scouting/OpponentToFocus'
import { downloadBlob } from '../../export/download'
import { fileNameFromTitle } from '../../model/serialize'
import type { Match } from '../../teams/match'
import { PITCH_LENGTH, PITCH_WIDTH, type MatchTag, type TagSide } from '../../teams/matchTagData'
import { sortedOpponents } from '../../teams/matchTags'
import { tagCsv } from '../../teams/tagExport'
import { TAG_ACTIONS, type TagActionId } from '../../teams/tagActions'
import {
  cellText,
  comparisonRows,
  filterTags,
  HEAT_COLS,
  HEAT_ROWS,
  heatGrid,
  opponentPlayerRows,
  ownPlayerRows,
  PLAYER_ACTIONS,
  playRows,
  tagPeriods,
  type PlayRow,
  type ComparisonRow,
  type PlayerTagRow,
} from '../../teams/tagStats'
import type { Position } from '../../teams/team'
import { MatchRatingTable } from './MatchRatingTable'
import { goalZoneCounts, GOAL_ZONE_LABELS } from '../../teams/tagGoal'
import { GOAL_ZONES } from '../../teams/matchTagData'
import { TagPitch } from './TagPitch'

const card = 'rounded-xl border border-slate-700 bg-slate-900 p-4'
const select = 'min-h-10 rounded-lg border border-slate-600 bg-slate-800 px-2 text-sm text-slate-100'

/** Evaluation of the live tagging in the match report (only shown when something was tagged). */
export function TagAnalysis({ match, teamName, positions = {} }: { match: Match; teamName: string; positions?: Record<string, Position | null> }) {
  const [period, setPeriod] = useState('all')
  const [focusId, setFocusId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const all = match.tags ?? []
  if (all.length === 0) return null
  const tags = filterTags(all, period, match)
  const scouting = match.tagMode === 'scouting'
  const own = ownPlayerRows(match, tags, period === 'all')
  const opponents = scouting ? opponentPlayerRows(match, tags) : []

  return (
    <section className={`${card} flex flex-col gap-4`} aria-label="Analyse">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-semibold text-white">🏷 Analyse</h3>
        <select className={select} value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Zeitraum">
          {tagPeriods(match).map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="min-h-10 rounded-lg bg-slate-800 px-3 text-sm font-semibold text-slate-100 hover:bg-slate-700"
          onClick={() =>
            downloadBlob(
              new Blob([tagCsv(match, teamName)], { type: 'text/csv;charset=utf-8' }),
              `${fileNameFromTitle(`Analyse ${match.date} ${match.opponent}`)}.csv`,
            )
          }
        >
          CSV
        </button>
      </div>
      <p className="-mt-2 text-xs text-slate-400">
        Nur erfasste Aktionen: {tags.length} von {all.length} im gewählten Zeitraum ({scouting ? 'Gegnerbeobachtung' : 'eigenes Spiel'}). Quoten nur aus
        Aktionen mit Ergebnis. Ändern im Live-Spiel unter „Analyse“ → „Liste“.
      </p>

      <Comparison rows={comparisonRows(tags)} opponent={match.opponent || 'Gegner'} />
      {!scouting && <MatchRatingTable match={match} positions={positions} />}
      <PlayerTable title="Unsere Spieler" rows={own} withMinutes />
      {opponents.length > 0 && <PlayerTable title="Gegnerspieler" rows={opponents} withMinutes={false} onFocus={setFocusId} />}
      {notice && (
        <p role="status" className="-mt-2 text-sm text-emerald-300">
          {notice}
        </p>
      )}
      {focusId && match.opponentPlayers?.some((p) => p.id === focusId) && (
        <OpponentToFocus
          match={match}
          teamName={teamName}
          opponent={match.opponentPlayers.find((p) => p.id === focusId)!}
          onClose={() => setFocusId(null)}
          onDone={(text) => {
            setFocusId(null)
            setNotice(text)
          }}
        />
      )}
      <PlayTable rows={playRows(tags)} title="Spielzüge bei Standards" />
      <GoalZones tags={tags} />
      <Heatmap match={match} tags={tags} />
    </section>
  )
}

export function Comparison({ rows, opponent }: { rows: ComparisonRow[]; opponent: string }) {
  const [details, setDetails] = useState(false)
  // Sub-rows only when they say something; main rows always.
  const shown = rows.filter((r) => !r.indent || (details && ((r.own ?? 0) > 0 || (r.opponent ?? 0) > 0)))
  const value = (r: ComparisonRow, v: number | null) => (v === null ? '–' : r.kind === 'rate' ? `${v} %` : String(v))
  return (
    <div>
      <div className="mb-1 flex items-center">
        <h4 className="mr-auto text-sm font-semibold text-slate-200">Wir und {opponent}</h4>
        <label className="flex min-h-10 items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" className="h-5 w-5" checked={details} onChange={(e) => setDetails(e.target.checked)} />
          Ergebnisse und Orte
        </label>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-slate-400">
            <th className="py-1 text-left font-normal">Aktion</th>
            <th className="w-20 py-1 text-right font-normal">Wir</th>
            <th className="w-20 py-1 text-right font-normal">Gegner</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const max = Math.max(r.own ?? 0, r.opponent ?? 0)
            return (
              <tr key={r.key} className="border-t border-slate-800">
                <td className={`py-1 ${r.indent ? 'pl-4 text-slate-400' : 'text-slate-100'}`}>{r.label}</td>
                <td className={`py-1 text-right tabular-nums ${r.kind === 'count' && max > 0 && r.own === max ? 'font-bold text-emerald-300' : 'text-slate-200'}`}>
                  {value(r, r.own)}
                </td>
                <td className={`py-1 text-right tabular-nums ${r.kind === 'count' && max > 0 && r.opponent === max ? 'font-bold text-red-300' : 'text-slate-200'}`}>
                  {value(r, r.opponent)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function PlayerTable({ title, rows, withMinutes, onFocus }: { title: string; rows: PlayerTagRow[]; withMinutes: boolean; onFocus?: (id: string) => void }) {
  if (rows.length === 0) return null
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-slate-200">{title}</h4>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="text-xs text-slate-400">
              <th className="sticky left-0 bg-slate-900 py-1 pr-3 text-left font-normal">Spieler</th>
              {withMinutes && <th className="px-2 py-1 text-right font-normal">Min.</th>}
              <th className="px-2 py-1 text-right font-normal">Akt.</th>
              {withMinutes && (
                <th className="px-2 py-1 text-right font-normal" title="Aktionen pro 90 Minuten (nur ganzes Spiel)">
                  /90
                </th>
              )}
              {PLAYER_ACTIONS.map((a) => (
                <th key={a.id} className="px-2 py-1 text-right font-normal">
                  {a.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-800 text-slate-200">
                <td className="sticky left-0 bg-slate-900 py-1 pr-3 whitespace-nowrap">
                  {onFocus && (
                    <button type="button" className="mr-1 rounded px-1 hover:bg-slate-700" aria-label={`${r.label} in „Im Fokus“ übernehmen`} title="In „Spieler im Fokus“ übernehmen (mit Sichtungsbericht dieses Spiels)" onClick={() => onFocus(r.id)}>
                      🔭
                    </button>
                  )}
                  {r.label}
                </td>
                {withMinutes && <td className="px-2 py-1 text-right tabular-nums text-slate-400">{r.minutes ?? '?'}</td>}
                <td className="px-2 py-1 text-right font-semibold tabular-nums">{r.total}</td>
                {withMinutes && <td className="px-2 py-1 text-right tabular-nums text-slate-400">{r.per90 === null ? '–' : r.per90.toLocaleString('de-AT')}</td>}
                {PLAYER_ACTIONS.map((a) => (
                  <td key={a.id} className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
                    {cellText(r.actions[a.id])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {withMinutes && <p className="mt-1 text-xs text-slate-500">Zelle: Anzahl · Quote. „/90“ = Aktionen pro 90 Minuten, nur beim ganzen Spiel.</p>}
    </div>
  )
}

function Heatmap({ match, tags }: { match: Match; tags: MatchTag[] }) {
  const [side, setSide] = useState<TagSide>('own')
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [action, setAction] = useState<TagActionId | null>(null)
  const players =
    side === 'own'
      ? match.players.filter((p) => tags.some((t) => t.side === 'own' && t.playerId === p.playerId)).map((p) => ({ id: p.playerId, label: [p.number, p.name].filter(Boolean).join(' ') }))
      : sortedOpponents(match.opponentPlayers ?? [])
          .filter((p) => tags.some((t) => t.side === 'opponent' && t.playerId === p.id))
          .map((p) => ({ id: p.id, label: [p.number, p.name].filter(Boolean).join(' ') }))
  const grid = heatGrid(tags, { side, playerId, action })
  const cw = PITCH_LENGTH / HEAT_COLS
  const ch = PITCH_WIDTH / HEAT_ROWS
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-slate-200">Wo auf dem Feld?</h4>
      <div className="mb-2 flex flex-wrap gap-2">
        <select
          className={select}
          aria-label="Mannschaft"
          value={side}
          onChange={(e) => {
            setSide(e.target.value as TagSide)
            setPlayerId(null)
          }}
        >
          <option value="own">Wir</option>
          <option value="opponent">Gegner</option>
        </select>
        <select className={select} aria-label="Spieler" value={playerId ?? ''} onChange={(e) => setPlayerId(e.target.value || null)}>
          <option value="">Alle Spieler</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <select className={select} aria-label="Aktion" value={action ?? ''} onChange={(e) => setAction((e.target.value || null) as TagActionId | null)}>
          <option value="">Alle Aktionen</option>
          {TAG_ACTIONS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      <div className="mx-auto max-w-xl">
        <TagPitch direction="right" label={`Heatmap: ${grid.placed} Aktionen mit Ort`}>
          {grid.cells.flatMap((row, r) =>
            row.map((count, c) =>
              count === 0 ? null : (
                <rect
                  key={`${r}-${c}`}
                  x={c * cw}
                  y={r * ch}
                  width={cw}
                  height={ch}
                  fill={side === 'own' ? '#f59e0b' : '#ef4444'}
                  fillOpacity={0.2 + 0.6 * (count / grid.max)}
                >
                  <title>{count}</title>
                </rect>
              ),
            ),
          )}
        </TagPitch>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        {grid.placed} mit Ort{grid.unplaced > 0 ? `, ${grid.unplaced} ohne Ort (nicht eingezeichnet)` : ''}. Immer so gezeichnet, als würden wir nach rechts spielen.
      </p>
    </div>
  )
}

/** "Wohin ins Tor?": shots on target and goals per part of the goal, seen from the shooter (only with data). */
function GoalZones({ tags }: { tags: MatchTag[] }) {
  const [side, setSide] = useState<TagSide>('own')
  const counts = goalZoneCounts(tags.filter((t) => t.side === side))
  const known = GOAL_ZONES.reduce((n, z) => n + counts.zones[z].shots, 0)
  if (known === 0 && counts.unknown === 0 && !tags.some((t) => t.goalZone)) return null
  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <h4 className="mr-auto text-sm font-semibold text-slate-200">🥅 Wohin ins Tor?</h4>
        <select className={select} aria-label="Mannschaft des Torschusses" value={side} onChange={(e) => setSide(e.target.value as TagSide)}>
          <option value="own">Wir</option>
          <option value="opponent">Gegner</option>
        </select>
      </div>
      <div className="mx-auto grid max-w-xs grid-cols-3 gap-1 rounded-lg border-4 border-slate-300 p-1">
        {GOAL_ZONES.map((z) => {
          const c = counts.zones[z]
          return (
            <div key={z} className={`flex min-h-14 flex-col items-center justify-center rounded text-xs ${c.shots > 0 ? 'bg-emerald-900/60' : 'bg-slate-800'}`} title={GOAL_ZONE_LABELS[z]}>
              <span className="text-lg font-bold tabular-nums">{c.shots}</span>
              <span className="text-slate-400">{c.goals > 0 ? `${c.goals} Tor${c.goals > 1 ? 'e' : ''}` : GOAL_ZONE_LABELS[z]}</span>
            </div>
          )
        })}
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Schüsse aufs Tor und Tore, aus Sicht des Schützen.{counts.unknown > 0 ? ` ${counts.unknown} ohne Angabe der Ecke.` : ''}
      </p>
    </div>
  )
}

/** Own set pieces per play of the set-piece library ("which corner works?"); nothing without a chosen play. */
export function PlayTable({ rows, title }: { rows: PlayRow[]; title: string }) {
  if (rows.length === 0) return null
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-slate-200">{title}</h4>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-slate-400">
            <th className="py-1 text-left font-normal">Spielzug</th>
            <th className="w-16 py-1 text-right font-normal">gespielt</th>
            <th className="w-24 py-1 text-right font-normal" title="Mit Abschluss oder Tor">
              Abschluss/Tor
            </th>
            <th className="w-14 py-1 text-right font-normal">Tore</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.playId} className="border-t border-slate-800 text-slate-200">
              <td className="py-1">{r.title}</td>
              <td className="py-1 text-right tabular-nums">{r.total}</td>
              <td className="py-1 text-right tabular-nums">
                {r.good} <span className="text-slate-400">({Math.round((r.good / r.total) * 100)} %)</span>
              </td>
              <td className="py-1 text-right font-semibold tabular-nums">{r.goals}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
