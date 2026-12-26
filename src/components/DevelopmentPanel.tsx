import { useState } from 'react'
import { downloadBlob } from '../export/download'
import { canShareFiles, pdfFile, shareFile } from '../export/share'
import { formatDate } from '../sessions/session'
import { todayIso } from '../store/drillHelpers'
import { DEVELOPMENT_SORTS, developmentRows, sinceText, sortDevelopment, STALE_DAYS, type DevelopmentSort, type ObservationFilter } from '../teams/development'
import { RATING_AREAS } from '../teams/playerProfile'
import { playerLabel, setPlayerProfile, type Team, type TeamPlayer } from '../teams/team'
import { ObservationsDialog } from './ObservationsDialog'
import { PlayerProfileDialog } from './PlayerProfileDialog'
import { ShareReady } from './ShareReady'
import { buttonClass, inputClass } from './ui'

const SORT_KEY = 'trainingsplaner.developmentSort'

function storedSort(): DevelopmentSort {
  try {
    const v = localStorage.getItem(SORT_KEY)
    return DEVELOPMENT_SORTS.some((s) => s.key === v) ? (v as DevelopmentSort) : 'squad'
  } catch {
    return 'squad'
  }
}

/**
 * "Entwicklung" of a team: every player with the latest assessment, open goals and how long ago
 * the last assessment was; opens the profile and makes the "Entwicklungsbogen" PDF.
 */
export function DevelopmentPanel({ team, onChange }: { team: Team; onChange: (change: Partial<Team>) => void }) {
  const today = todayIso()
  const [sort, setSort] = useState<DevelopmentSort>(storedSort)
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  /** Off every time the page opens: the sheet often goes to parents */
  const [withNotes, setWithNotes] = useState(false)
  const hasNotes = team.players.some((p) => p.profile?.observations?.length)
  /** "Alle Beobachtungen"; hidden while a profile is open, so closing that leads back to the list */
  const [listOpen, setListOpen] = useState(false)
  const [filter, setFilter] = useState<ObservationFilter>({ playerId: null, range: 'season' })
  const [ready, setReady] = useState<{ file: File; title: string } | null>(null)
  const rows = sortDevelopment(developmentRows(team, today), sort)
  const due = rows.filter((r) => r.stale).length
  const openPlayer = team.players.find((p) => p.id === openId) ?? null
  const share = canShareFiles()

  async function makePdf(player: TeamPlayer, how: 'download' | 'share') {
    setBusy(player.id)
    try {
      const { developmentPdf } = await import('../teams/developmentPdf')
      const { blob, fileName } = await developmentPdf(team, player, today, withNotes)
      if (how === 'download') downloadBlob(blob, fileName)
      else {
        const file = pdfFile(blob, fileName)
        const result = await shareFile(file, fileName)
        if (result === 'blocked') setReady({ file, title: fileName })
        if (result === 'unsupported') downloadBlob(blob, fileName)
      }
    } catch (err) {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-semibold text-white">
          Entwicklung{' '}
          <span className="font-normal text-slate-400">
            · {due === 0 ? 'alle aktuell eingeschätzt' : `${due} Spieler länger als ${STALE_DAYS / 7} Wochen nicht eingeschätzt`}
          </span>
        </h2>
        <select
          className={inputClass}
          aria-label="Sortieren"
          value={sort}
          onChange={(e) => {
            const v = e.target.value as DevelopmentSort
            setSort(v)
            try {
              localStorage.setItem(SORT_KEY, v)
            } catch {
              // Not remembered; still sorted now.
            }
          }}
        >
          {DEVELOPMENT_SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      {hasNotes && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className={buttonClass} onClick={() => setListOpen(true)} title="Beobachtungen der ganzen Mannschaft, die neueste oben">
            📝 Alle Beobachtungen
          </button>
          <label className="flex min-h-10 items-center gap-2 text-sm text-slate-200" title="Die Beobachtungen aus dem Spielerprofil mit in den Entwicklungsbogen drucken">
            <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} />
            Beobachtungen ins PDF
          </label>
        </div>
      )}
      {rows.length === 0 && <p className="text-sm text-slate-400">Noch keine Spieler im Kader.</p>}
      <ul className="flex flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.player.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-slate-700 bg-slate-900 p-2 pl-3">
            <button
              type="button"
              className="flex min-h-10 min-w-40 flex-1 flex-col items-start text-left"
              onClick={() => setOpenId(r.player.id)}
              title="Entwicklung öffnen"
            >
              <span className="font-semibold text-slate-100">{playerLabel(r.player) || 'Ohne Namen'}</span>
              <span className={`text-xs ${r.stale ? 'text-amber-300' : 'text-slate-400'}`}>
                Eingeschätzt: {sinceText(r.daysSince)}
                {r.stale && r.daysSince !== null ? ' – wieder fällig' : ''}
              </span>
              {r.lastNote ? (
                <span className="line-clamp-2 text-xs break-words text-slate-300">
                  📝 {sinceText(r.noteDays)}: {r.lastNote.text.trim()}
                </span>
              ) : (
                sort === 'notes' && <span className="text-xs text-slate-400">📝 noch nichts notiert</span>
              )}
              {(r.talkDays !== null || r.nextTalk || sort === 'talks') && (
                <span className="text-xs text-slate-300">
                  💬 {r.talkDays === null ? 'noch kein Gespräch' : `Gespräch ${sinceText(r.talkDays)}`}
                  {r.nextTalk && <span className="text-amber-300"> · geplant am {formatDate(r.nextTalk)}</span>}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400" aria-label="Letzte Einschätzung">
              {RATING_AREAS.map(({ key, name, short }) => (
                <span key={key} className="flex flex-col items-center" title={name}>
                  <span>{short}</span>
                  <span className="text-sm font-semibold text-slate-200">{r.latest?.scores[key] ?? '–'}</span>
                </span>
              ))}
              <span className="flex flex-col items-center" title="Schnitt der letzten Einschätzung">
                <span>Ø</span>
                <span className="text-sm font-semibold text-emerald-300">{r.average?.toLocaleString('de') ?? '–'}</span>
              </span>
            </div>
            <span className={`w-28 text-xs ${r.overdueGoals ? 'text-amber-300' : 'text-slate-400'}`}>
              {r.openGoals} {r.openGoals === 1 ? 'Ziel' : 'Ziele'} offen
              {r.overdueGoals ? `, ${r.overdueGoals} überfällig` : ''}
              {r.reachedGoals ? ` · ${r.reachedGoals} erreicht` : ''}
            </span>
            <div className="flex gap-1.5">
              <button type="button" className={buttonClass} onClick={() => setOpenId(r.player.id)} aria-label="Entwicklung" title="Entwicklung öffnen">
                📈
              </button>
              <button
                type="button"
                className={buttonClass}
                disabled={busy !== null}
                onClick={() => void makePdf(r.player, 'download')}
                title="Entwicklungsbogen als PDF (z. B. für das Elterngespräch)"
              >
                {busy === r.player.id ? '…' : '📄 PDF'}
              </button>
              {share && (
                <button type="button" className={buttonClass} disabled={busy !== null} onClick={() => void makePdf(r.player, 'share')} aria-label="Entwicklungsbogen teilen" title="Entwicklungsbogen teilen">
                  ↗
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500">
        Tipp: alle 4–6 Wochen kurz einschätzen. Die Daten werden mit dem Kader über Google Drive abgeglichen (wenn verbunden) und kommen in die Sicherungsdatei.
      </p>
      {listOpen && !openPlayer && <ObservationsDialog team={team} today={today} filter={filter} onFilter={setFilter} onOpen={setOpenId} onClose={() => setListOpen(false)} />}
      {openPlayer && (
        <PlayerProfileDialog
          team={team}
          player={openPlayer}
          onChange={(profile) => onChange({ players: setPlayerProfile(team.players, openPlayer.id, profile) })}
          onClose={() => setOpenId(null)}
        />
      )}
      {ready && <ShareReady file={ready.file} title={ready.title} onClose={() => setReady(null)} />}
    </div>
  )
}
