import { calendarFile } from '../../export/calendar'
import { downloadBlob } from '../../export/download'
import { createId } from '../../teams/match'
import { dateText, type ScoutPlayer } from '../../scouting/scout'
import { appointmentEvents, appointments, splitAppointments, visitToReport, type Appointment } from '../../scouting/scoutVisits'
import { buttonClass } from '../ui'

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const dayLabel = (date: string) => `${WEEKDAYS[new Date(`${date}T12:00:00`).getDay()]} ${dateText(date)}`

/** "Termine": all planned observations, upcoming first, past ones waiting for a report; calendar file. */
export function ScoutAppointments({ players, today, onChange, onOpen }: { players: ScoutPlayer[]; today: string; onChange: (p: ScoutPlayer) => void; onOpen: (id: string) => void }) {
  const all = appointments(players)
  const { upcoming, past } = splitAppointments(all, today)

  const card = (a: Appointment, isPast: boolean) => (
    <li key={a.key} className={`flex flex-col gap-2 rounded-xl border bg-slate-900 p-3 ${isPast ? 'border-amber-700/60' : 'border-slate-700'}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-semibold text-white tabular-nums">
          {dayLabel(a.date)}
          {a.time && ` · ${a.time}`}
        </span>
        <span className="min-w-0 flex-1 text-sm text-slate-200">{a.match || 'Ohne Spiel/Anlass'}</span>
        {a.place && <span className="text-xs text-slate-400">📍 {a.place}</span>}
      </div>
      <ul className="flex flex-col gap-1">
        {a.players.map(({ player, visit }) => (
          <li key={visit.id} className="flex flex-wrap items-center gap-2 text-sm text-slate-200">
            <button type="button" className="min-h-9 min-w-0 flex-1 truncate text-left underline-offset-2 hover:underline" onClick={() => onOpen(player.id)}>
              🔭 {player.name || 'Ohne Namen'}
              {player.club && <span className="text-slate-400"> · {player.club}</span>}
              {player.positions.length > 0 && <span className="text-slate-400"> · {player.positions.join('/')}</span>}
            </button>
            {visit.notes && <span className="basis-full pl-6 text-xs text-slate-400 sm:basis-auto">{visit.notes}</span>}
            <button
              type="button"
              className={buttonClass}
              title="Aus dem Termin einen Sichtungsbericht machen"
              onClick={() => {
                const r = visitToReport(player, visit.id, createId('sr'), Date.now())
                if (r) {
                  onChange(r.player)
                  onOpen(player.id)
                }
              }}
            >
              📝 Bericht
            </button>
          </li>
        ))}
      </ul>
    </li>
  )

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-56 flex-1 text-sm text-slate-300">Geplante Sichtungen aller Spieler im Fokus – Termine planst du beim Spieler unter „📅 Sichtung geplant“. Gleicher Tag, gleiche Zeit und gleiches Spiel = ein Termin.</p>
        <button
          type="button"
          className={buttonClass}
          disabled={upcoming.length === 0}
          title="Kommende Termine als Kalender-Datei (.ics) für Google, Apple oder Outlook"
          onClick={() => downloadBlob(new Blob([calendarFile(appointmentEvents(upcoming))], { type: 'text/calendar;charset=utf-8' }), 'Sichtungen.ics')}
        >
          📅 In den Kalender
        </button>
      </div>
      <h3 className="text-sm font-semibold text-white">Kommende Termine ({upcoming.length})</h3>
      {upcoming.length === 0 ? <p className="text-sm text-slate-400">Keine Sichtung geplant.</p> : <ul className="flex flex-col gap-2">{upcoming.map((a) => card(a, false))}</ul>}
      {past.length > 0 && (
        <>
          <h3 className="text-sm font-semibold text-amber-200">Vorbei – noch ohne Bericht ({past.length})</h3>
          <p className="text-xs text-slate-400">„📝 Bericht“ macht daraus einen Sichtungsbericht; nicht mehr gebrauchte Termine löschst du beim Spieler.</p>
          <ul className="flex flex-col gap-2">{past.map((a) => card(a, true))}</ul>
        </>
      )}
    </div>
  )
}
