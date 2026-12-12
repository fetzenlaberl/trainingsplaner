import { useState } from 'react'
import { ranking, type TipGame } from '../../tipgame/tipGame'
import { bestDays, headToHead, pointsCurve, scoreFrequencies, surpriseMatches, tableHistory, type PointsCurve } from '../../tipgame/tipStats'
import { inputClass } from '../ui'
import { TeamName } from './TipParts'

/** Categorical slots for the dark surface (validated: CVD and normal-vision separation, 3:1 contrast). */
const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05']
const MAX_HIGHLIGHT = SERIES.length
const OTHER = '#475569'

const box = 'flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3'

type Measure = 'points' | 'rank'

/** Cumulative points (or rank) per match day; highlighted players in colour, the others grey. */
function CurveChart({ curve, highlight, measure }: { curve: PointsCurve; highlight: string[]; measure: Measure }) {
  const [hover, setHover] = useState<number | null>(null)
  // Drawn at its real width, so the labels keep their size on the phone
  const [W, setW] = useState(640)
  const watchSize = (el: HTMLDivElement | null) => {
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))))
    observer.observe(el)
    return () => observer.disconnect()
  }
  const H = W < 480 ? 220 : 260
  const pad = { l: 34, r: W < 480 ? 78 : 96, t: 12, b: 28 }
  const n = curve.days.length
  const value = (s: PointsCurve['series'][number], i: number) => (measure === 'points' ? s.points[i] : s.ranks[i])
  const maxPoints = Math.max(1, ...curve.series.flatMap((s) => s.points))
  const maxRank = Math.max(1, curve.series.length)
  const x = (i: number) => pad.l + (n <= 1 ? (W - pad.l - pad.r) / 2 : (i / (n - 1)) * (W - pad.l - pad.r))
  const y = (v: number) =>
    measure === 'points' ? pad.t + (1 - v / maxPoints) * (H - pad.t - pad.b) : pad.t + ((v - 1) / Math.max(1, maxRank - 1)) * (H - pad.t - pad.b)
  const ticks = measure === 'points' ? [0, Math.round(maxPoints / 2), maxPoints] : [1, Math.ceil(maxRank / 2), maxRank].filter((v, i, a) => a.indexOf(v) === i)
  const path = (s: PointsCurve['series'][number]) => s.points.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(value(s, i)).toFixed(1)}`).join(' ')
  const colored = highlight.map((id, k) => ({ s: curve.series.find((x) => x.playerId === id), color: SERIES[k] })).filter((c) => c.s)
  const others = curve.series.filter((s) => !highlight.includes(s.playerId))

  // End labels: nudge apart where they would overlap, with a thin leader to the line end
  const ends = colored
    .map((c) => ({ ...c, y0: y(value(c.s!, n - 1)) }))
    .sort((a, b) => a.y0 - b.y0)
    .reduce<{ y: number; y0: number; color: string; name: string }[]>((acc, c) => {
      const prev = acc.at(-1)
      acc.push({ y: Math.max(c.y0, prev ? prev.y + 14 : -Infinity), y0: c.y0, color: c.color, name: c.s!.name })
      return acc
    }, [])

  function pick(clientX: number, rect: DOMRect) {
    const px = ((clientX - rect.left) / rect.width) * W
    let best = 0
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i
    setHover(best)
  }

  const tip =
    hover !== null
      ? [...curve.series]
          .sort((a, b) => b.points[hover] - a.points[hover])
          .slice(0, 8)
          .map((s) => ({ s, color: SERIES[highlight.indexOf(s.playerId)] ?? OTHER }))
      : []
  return (
    <div className="relative" ref={watchSize}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        height={H}
        className="w-full touch-pan-y select-none"
        role="img"
        aria-label={measure === 'points' ? 'Punktekurve der Mitspieler' : 'Platzverlauf der Mitspieler'}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#1e293b" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#94a3b8">
              {measure === 'rank' ? `${t}.` : t}
            </text>
          </g>
        ))}
        {curve.days.map((d, i) =>
          n <= 8 || i % Math.ceil(n / 8) === 0 || i === n - 1 ? (
            <text key={d.id} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="#94a3b8">
              {d.name.replace(/\.?\s*Spieltag/i, '.')}
            </text>
          ) : null,
        )}
        {others.map((s) => (
          <path key={s.playerId} d={path(s)} fill="none" stroke={OTHER} strokeWidth={1} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {colored.map(({ s, color }) => (
          <g key={s!.playerId}>
            <path d={path(s!)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {n === 1 && <circle cx={x(0)} cy={y(value(s!, 0))} r={4} fill={color} stroke="#0f172a" strokeWidth={2} />}
          </g>
        ))}
        {ends.map((e) => (
          <g key={e.name}>
            <line x1={x(n - 1)} y1={e.y0} x2={x(n - 1) + 8} y2={e.y} stroke={e.color} strokeWidth={1} />
            <circle cx={x(n - 1) + 12} cy={e.y} r={3.5} fill={e.color} />
            <text x={x(n - 1) + 19} y={e.y + 4} fontSize={11} fill="#e2e8f0">
              {e.name.length > 11 ? `${e.name.slice(0, 10)}…` : e.name}
            </text>
          </g>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#94a3b8" strokeWidth={1} />
            {colored.map(({ s, color }) => (
              <circle key={s!.playerId} cx={x(hover)} cy={y(value(s!, hover))} r={4} fill={color} stroke="#0f172a" strokeWidth={2} />
            ))}
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-1 rounded-lg border border-slate-600 bg-slate-800/95 px-2 py-1 text-xs text-slate-200 shadow-lg"
          style={x(hover) / W > 0.5 ? { right: `${(1 - x(hover) / W) * 100 + 2}%` } : { left: `${(x(hover) / W) * 100 + 2}%` }}
        >
          <p className="font-semibold">{curve.days[hover].name}</p>
          {tip.map(({ s, color }) => (
            <p key={s.playerId} className="flex items-center gap-1.5 tabular-nums">
              <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
              <span className="flex-1">{s.name}</span>
              <span>
                {s.points[hover]} P. · {s.ranks[hover]}.
              </span>
            </p>
          ))}
          {curve.series.length > tip.length && <p className="text-slate-400">…</p>}
        </div>
      )}
    </div>
  )
}

/** "Statistik" of a tip game. */
export function TipStats({ game }: { game: TipGame }) {
  const curve = pointsCurve(game)
  const [chosen, setChosen] = useState<string[] | null>(null)
  const [measure, setMeasure] = useState<Measure>('points')
  const [asTable, setAsTable] = useState(false)
  const top = ranking(game)
    .slice(0, 3)
    .map((r) => r.playerId)
  const highlight = (chosen ?? top).filter((id) => game.players.some((p) => p.id === id))
  const [a, setA] = useState<string>('')
  const [b, setB] = useState<string>('')
  const pa = game.players.find((p) => p.id === a) ?? game.players[0]
  const pb = game.players.find((p) => p.id === b) ?? game.players.find((p) => p.id !== pa?.id)
  const freq = scoreFrequencies(game)
  const best = bestDays(game)
  const surprises = surpriseMatches(game)
  const history = tableHistory(game)
  const team = (id: string) => game.teams.find((t) => t.id === id)

  function toggle(id: string) {
    const now = highlight.includes(id) ? highlight.filter((x) => x !== id) : [...highlight, id].slice(-MAX_HIGHLIGHT)
    setChosen(now)
  }

  if (curve.days.length === 0) return <p className="text-sm text-slate-400">Noch keine Ergebnisse – die Statistik füllt sich mit dem ersten Spieltag.</p>
  const h2h = pa && pb ? headToHead(game, pa.id, pb.id) : null
  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Punktekurve" className={box}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="flex-1 text-sm font-semibold text-white">{measure === 'points' ? 'Punktekurve' : 'Platzverlauf'}</h3>
          <div role="group" aria-label="Darstellung" className="flex gap-1 rounded-lg bg-slate-800 p-1">
            {(
              [
                ['points', 'Punkte'],
                ['rank', 'Platz'],
              ] as const
            ).map(([k, name]) => (
              <button key={k} type="button" aria-pressed={measure === k} onClick={() => setMeasure(k)} className={`min-h-8 rounded-md px-2.5 text-sm ${measure === k ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}>
                {name}
              </button>
            ))}
            <button type="button" aria-pressed={asTable} onClick={() => setAsTable(!asTable)} className={`min-h-8 rounded-md px-2.5 text-sm ${asTable ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}>
              Als Tabelle
            </button>
          </div>
        </div>
        <div role="group" aria-label="Hervorheben" className="flex flex-wrap gap-1">
          {game.players.map((p) => {
            const k = highlight.indexOf(p.id)
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={k >= 0}
                onClick={() => toggle(p.id)}
                className={`flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs ${k >= 0 ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
              >
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: k >= 0 ? SERIES[k] : OTHER }} />
                {p.name}
              </button>
            )
          })}
        </div>
        {asTable ? (
          <div className="overflow-x-auto">
            <table className="text-sm text-slate-200">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="sticky left-0 bg-slate-900 px-2 pb-1 text-left">Mitspieler</th>
                  {curve.days.map((d) => (
                    <th key={d.id} className="px-2 pb-1 text-right font-normal whitespace-nowrap">
                      {d.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...curve.series]
                  .sort((x, y) => y.points[curve.days.length - 1] - x.points[curve.days.length - 1])
                  .map((s) => (
                    <tr key={s.playerId} className="border-t border-slate-800">
                      <td className="sticky left-0 bg-slate-900 px-2 py-1 whitespace-nowrap">{s.name}</td>
                      {s.points.map((v, i) => (
                        <td key={i} className="px-2 py-1 text-right tabular-nums">
                          {measure === 'points' ? v : `${s.ranks[i]}.`}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <CurveChart curve={curve} highlight={highlight} measure={measure} />
        )}
        <p className="text-xs text-slate-500">Bis zu {MAX_HIGHLIGHT} Mitspieler antippen, um sie farbig hervorzuheben (zuerst die drei Besten); die anderen bleiben grau. Mit dem Finger oder der Maus über die Kurve fahren zeigt die Stände.</p>
      </section>

      {h2h && pa && pb && (
        <section aria-label="Direktvergleich" className={box}>
          <h3 className="text-sm font-semibold text-white">Direktvergleich</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select className={inputClass} aria-label="Mitspieler 1" value={pa.id} onChange={(e) => setA(e.target.value)}>
              {game.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <span className="text-slate-400">gegen</span>
            <select className={inputClass} aria-label="Mitspieler 2" value={pb.id} onChange={(e) => setB(e.target.value)}>
              {game.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-sm text-slate-200 tabular-nums">
            Spieltage gewonnen: <b>{pa.name} {h2h.winsA}</b> · {h2h.draws} gleich · <b>{pb.name} {h2h.winsB}</b> — Punkte {h2h.totalA} : {h2h.totalB} — {h2h.sameTips}× genau gleich getippt
          </p>
          <div className="overflow-x-auto">
            <table className="text-xs text-slate-300 tabular-nums">
              <tbody>
                <tr>
                  <th className="pr-2 text-left font-semibold">{pa.name}</th>
                  {h2h.days.map((d, i) => (
                    <td key={i} className={`px-1.5 text-center ${d.a > d.b ? 'font-bold text-emerald-300' : ''}`}>
                      {d.a}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="pr-2 text-left font-semibold">{pb.name}</th>
                  {h2h.days.map((d, i) => (
                    <td key={i} className={`px-1.5 text-center ${d.b > d.a ? 'font-bold text-emerald-300' : ''}`}>
                      {d.b}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <section aria-label="Häufigste Ergebnisse" className={box}>
          <h3 className="text-sm font-semibold text-white">Häufigste Tipps und Ergebnisse</h3>
          <div className="grid grid-cols-2 gap-3 text-sm text-slate-200">
            {(
              [
                ['Getippt', freq.tips, freq.tipCount],
                ['Wirklich', freq.results, freq.resultCount],
              ] as const
            ).map(([title, list, total]) => (
              <div key={title}>
                <p className="mb-1 text-xs text-slate-400">
                  {title} ({total})
                </p>
                <ul className="flex flex-col gap-0.5">
                  {list.map((c) => (
                    <li key={c.score} className="flex items-center gap-2 tabular-nums">
                      <span className="w-9 font-semibold">{c.score}</span>
                      <span className="h-2 rounded-r bg-slate-500" style={{ width: `${Math.max(4, (c.count / Math.max(1, list[0].count)) * 70)}%` }} />
                      <span className="text-xs text-slate-400">{c.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
        <section aria-label="Bestwerte" className={box}>
          <h3 className="text-sm font-semibold text-white">Beste Spieltage</h3>
          <ol className="text-sm text-slate-200">
            {best.map((d, i) => (
              <li key={i} className="flex gap-2 tabular-nums">
                <span className="w-5 text-slate-400">{i + 1}.</span>
                <span className="flex-1">
                  {d.name} <span className="text-xs text-slate-400">({d.day})</span>
                </span>
                <b>{d.points} P.</b>
              </li>
            ))}
          </ol>
          <h3 className="mt-2 text-sm font-semibold text-white">Überraschungen</h3>
          <ol className="text-sm text-slate-200">
            {surprises.map((s, i) => (
              <li key={i} className="flex gap-2 tabular-nums">
                <span className="flex-1">
                  {s.label} {s.result}
                </span>
                <span className="text-xs text-slate-400">
                  Tendenz {s.hits} von {s.tips}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {history.days.length > 1 && (
        <section aria-label="Tabellenverlauf" className={box}>
          <h3 className="text-sm font-semibold text-white">Tabellenverlauf (Platz nach jedem Spieltag)</h3>
          <div className="overflow-x-auto">
            <table className="text-sm text-slate-200">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="sticky left-0 bg-slate-900 px-2 pb-1 text-left">Mannschaft</th>
                  {history.days.map((d, i) => (
                    <th key={i} className="px-1.5 pb-1 font-normal whitespace-nowrap">
                      {d.replace(/\.?\s*Spieltag/i, '.')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.teams.map((t) => (
                  <tr key={t.teamId} className="border-t border-slate-800">
                    <td className="sticky left-0 max-w-44 bg-slate-900 px-2 py-1">
                      <TeamName team={team(t.teamId)} />
                    </td>
                    {history.days.map((_, i) => {
                      const r = t.ranks[i]
                      const before = t.ranks[i - 1]
                      return (
                        <td key={i} className="px-1.5 py-1 text-center tabular-nums">
                          {r ? `${r}.` : '·'}
                          {r && before && r < before && <span className="text-emerald-400">↑</span>}
                          {r && before && r > before && <span className="text-rose-400">↓</span>}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
