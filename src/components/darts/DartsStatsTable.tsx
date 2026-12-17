import { matchStats, standing, type DartsMatch } from '../../darts/darts'

/** Averages, high scores and finishes per player. */
export function DartsStatsTable({ match }: { match: DartsMatch }) {
  const stats = matchStats(match)
  const st = standing(match)
  const sets = match.settings.sets > 1
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-slate-200">
        <thead>
          <tr className="text-left text-xs text-slate-400">
            <th className="px-2 py-1">Spieler</th>
            {sets && <th className="px-2 py-1 text-right">Sätze</th>}
            <th className="px-2 py-1 text-right">Legs</th>
            <th className="px-2 py-1 text-right" title="Drei-Dart-Schnitt">Ø</th>
            <th className="px-2 py-1 text-right" title="Schnitt der ersten 9 Darts je Leg">Ø 9</th>
            <th className="px-2 py-1 text-right">100+</th>
            <th className="px-2 py-1 text-right">140+</th>
            <th className="px-2 py-1 text-right">180</th>
            <th className="px-2 py-1 text-right" title="Höchstes Finish">Finish</th>
            <th className="px-2 py-1 text-right" title="Wenigste Darts in einem gewonnenen Leg">Bestes Leg</th>
            <th className="px-2 py-1 text-right">Darts</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s, i) => (
            <tr key={i} className="border-t border-slate-800">
              <td className="px-2 py-1 font-semibold">
                {match.winner === i ? '🏆 ' : ''}
                {s.name}
              </td>
              {sets && <td className="px-2 py-1 text-right">{st.sets[i]}</td>}
              <td className="px-2 py-1 text-right">{s.legsWon}</td>
              <td className="px-2 py-1 text-right font-semibold text-emerald-300">{s.average.toFixed(1)}</td>
              <td className="px-2 py-1 text-right">{s.first9.toFixed(1)}</td>
              <td className="px-2 py-1 text-right">{s.tons}</td>
              <td className="px-2 py-1 text-right">{s.tons140}</td>
              <td className="px-2 py-1 text-right">{s.max}</td>
              <td className="px-2 py-1 text-right">{s.highestFinish || '–'}</td>
              <td className="px-2 py-1 text-right">{s.bestLeg || '–'}</td>
              <td className="px-2 py-1 text-right">{s.darts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
