import type { PublicStandings } from '../../tipgame/online'

/** The ranking of an online tip game as fellow players see it (computed by the game master's app). */
export function TipOnlineRanking({ standings, me }: { standings: PublicStandings | null; me: string }) {
  if (!standings)
    return <p className="text-sm text-slate-300">Die Rangliste kommt, sobald der Spielleiter seine App einmal mit der neuen Version geöffnet hat.</p>
  if (!standings.rows.length) return <p className="text-sm text-slate-300">Noch keine Mitspieler.</p>
  const leader = standings.rows[0]
  const mine = standings.rows.find((r) => r.p === me)
  return (
    <section aria-label="Rangliste" className="flex flex-col gap-2">
      <p className="text-xs text-slate-400">
        {standings.matches ? `Nach ${standings.matches} ${standings.matches === 1 ? 'Spiel' : 'Spielen'} mit Ergebnis` : 'Noch keine Ergebnisse'}
        {standings.lastDay ? ` · zuletzt ${standings.lastDay}` : ''}
        {' · '}aktualisiert, wenn der Spielleiter abgleicht
      </p>
      {mine && standings.matches > 0 && (
        <p className="rounded-lg bg-emerald-900/40 px-3 py-2 text-sm text-emerald-100">
          Du bist auf Platz <span className="font-semibold">{mine.r}</span> mit {mine.pts} Punkten
          {mine.p !== leader.p && leader.pts > mine.pts ? ` – ${leader.pts - mine.pts} hinter ${leader.n}` : mine.r === 1 ? ' – ganz vorne! 👑' : ''}.
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-xs text-slate-400">
            <tr>
              <th scope="col" className="px-2 py-1.5 text-right">
                Pl.
              </th>
              <th scope="col" className="px-2 py-1.5 text-left">
                Name
              </th>
              <th scope="col" className="px-2 py-1.5 text-right">
                Punkte
              </th>
              <th scope="col" className="px-2 py-1.5 text-right" title="Volltreffer (genaues Ergebnis)">
                🎯
              </th>
              <th scope="col" className="px-2 py-1.5 text-right" title="Richtige Tendenz">
                Tend.
              </th>
              {standings.lastDay && (
                <th scope="col" className="px-2 py-1.5 text-right" title={`Punkte am letzten Spieltag (${standings.lastDay})`}>
                  Letzter
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {standings.rows.map((r) => (
              <tr key={r.p} className={`border-t border-slate-800 ${r.p === me ? 'bg-emerald-950/60 font-semibold text-white' : ''}`} aria-current={r.p === me ? 'true' : undefined}>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.r}</td>
                <td className="max-w-[10rem] truncate px-2 py-1.5">
                  {r.r === 1 && standings.matches > 0 ? '👑 ' : ''}
                  {r.n}
                  {r.dw > 0 && <span className="ml-1 text-xs text-amber-200" title="Spieltagssiege">🏅{r.dw > 1 ? r.dw : ''}</span>}
                </td>
                <td className="px-2 py-1.5 text-right font-semibold tabular-nums">{r.pts}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.ex}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.td}</td>
                {standings.lastDay && <td className="px-2 py-1.5 text-right tabular-nums text-slate-300">{r.last ?? '–'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {standings.expert && (
        <p className="text-xs text-amber-200">
          🎓 {standings.expert.name} (läuft außer Konkurrenz): {standings.expert.pts} Punkte
        </p>
      )}
    </section>
  )
}
