import { dateText, MAX_MARK, type ScoutPlayer } from '../../scouting/scout'
import { CHART_COLORS, formSeries, formTrend, radarPoint, radarPolygon, radarValues } from '../../scouting/scoutChart'
import { reportSummary } from '../../scouting/scout'

function Legend({ players }: { players: ScoutPlayer[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-slate-300">
      {players.map((p, i) => (
        <span key={p.id} className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i] }} />
          {p.name || 'Ohne Namen'}
        </span>
      ))}
    </div>
  )
}

/** Radar over the five areas; one polygon per player. */
export function ScoutRadar({ players, size = 260 }: { players: ScoutPlayer[]; size?: number }) {
  const cx = size / 2
  const cy = size / 2
  const radius = size / 2 - 38
  const all = players.map((p) => radarValues(p))
  const axes = all[0] ?? radarValues(players[0])
  return (
    <figure className="flex flex-col items-center gap-2">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="Radar der Einschätzung">
        {Array.from({ length: MAX_MARK }, (_, i) => i + 1).map((ring) => (
          <polygon key={ring} points={axes.map((_, k) => radarPoint(k, axes.length, ring, radius, cx, cy).join(',')).join(' ')} fill="none" stroke="#334155" strokeWidth={ring === MAX_MARK ? 1.5 : 0.75} />
        ))}
        {axes.map((a, k) => {
          const [x, y] = radarPoint(k, axes.length, MAX_MARK, radius, cx, cy)
          const [lx, ly] = radarPoint(k, axes.length, MAX_MARK + 0.9, radius, cx, cy)
          return (
            <g key={a.key}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="#334155" strokeWidth={0.75} />
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={10} fill="#cbd5e1">
                {a.name}
              </text>
            </g>
          )
        })}
        {all.map((values, i) => {
          const pts = radarPolygon(values.map((v) => v.value), radius, cx, cy)
          return pts ? <polygon key={players[i].id} points={pts} fill={CHART_COLORS[i]} fillOpacity={0.18} stroke={CHART_COLORS[i]} strokeWidth={2} /> : null
        })}
      </svg>
      <Legend players={players} />
    </figure>
  )
}

/** Form curve: marks of the observations over time, one line per player. */
export function ScoutFormCurve({ players, width = 420, height = 200 }: { players: ScoutPlayer[]; width?: number; height?: number }) {
  const { from, to, series } = formSeries(players)
  const pad = { l: 28, r: 12, t: 12, b: 24 }
  const w = width - pad.l - pad.r
  const h = height - pad.t - pad.b
  const px = (x: number) => pad.l + x * w
  const py = (mark: number) => pad.t + h - ((mark - 1) / (MAX_MARK - 1)) * h
  const empty = series.every((s) => s.length === 0)
  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-lg" role="img" aria-label="Formkurve der Sichtungen">
        {Array.from({ length: MAX_MARK }, (_, i) => i + 1).map((m) => (
          <g key={m}>
            <line x1={pad.l} x2={width - pad.r} y1={py(m)} y2={py(m)} stroke="#334155" strokeWidth={0.75} />
            <text x={pad.l - 6} y={py(m)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="#94a3b8">
              {m}
            </text>
          </g>
        ))}
        {series.map((s, i) => (
          <g key={players[i].id}>
            {s.length > 1 && <polyline points={s.map((pt) => `${px(pt.x)},${py(pt.mark)}`).join(' ')} fill="none" stroke={CHART_COLORS[i]} strokeWidth={2} />}
            {s.map((pt) => (
              <circle key={pt.date + pt.mark} cx={px(pt.x)} cy={py(pt.mark)} r={3.5} fill={CHART_COLORS[i]} />
            ))}
          </g>
        ))}
        {from && (
          <>
            <text x={pad.l} y={height - 6} fontSize={10} fill="#94a3b8">
              {dateText(from)}
            </text>
            {to !== from && (
              <text x={width - pad.r} y={height - 6} textAnchor="end" fontSize={10} fill="#94a3b8">
                {dateText(to)}
              </text>
            )}
          </>
        )}
        {empty && (
          <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={12} fill="#94a3b8">
            Noch keine bewerteten Sichtungen
          </text>
        )}
      </svg>
      <Legend players={players} />
      <ul className="text-xs text-slate-400">
        {players.map((p) => {
          const t = formTrend(reportSummary(p).marks)
          return t === null ? null : (
            <li key={p.id}>
              {p.name || 'Ohne Namen'}: {t > 0 ? '▲ steigend' : t < 0 ? '▼ fallend' : '▬ gleichbleibend'} ({t > 0 ? '+' : ''}
              {String(t).replace('.', ',')})
            </li>
          )
        })}
      </ul>
    </figure>
  )
}
