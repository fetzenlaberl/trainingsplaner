// Geometry for the radar and the form curve in "Spieler im Fokus" (pure, so it can be tested).
import { AREAS, areaAverage, MAX_MARK, reportSummary, type AreaKey, type ScoutPlayer } from './scout'

/** Colours of up to three players in the charts (also used for the legend). */
export const CHART_COLORS = ['#34d399', '#60a5fa', '#fbbf24']

export interface RadarPoint {
  key: AreaKey
  name: string
  /** Mark of the area (null = not judged) */
  value: number | null
}

/** One value per area (technique … personality) for the radar. */
export const radarValues = (p: ScoutPlayer): RadarPoint[] => AREAS.map((a) => ({ key: a.key, name: a.name, value: areaAverage(p, a.key) }))

/** Point on the radar: axis `index` of `count`, starting at the top, going clockwise; value 0…MAX_MARK. */
export function radarPoint(index: number, count: number, value: number, radius: number, cx: number, cy: number): [number, number] {
  const angle = -Math.PI / 2 + (index / count) * Math.PI * 2
  const r = (Math.max(0, Math.min(MAX_MARK, value)) / MAX_MARK) * radius
  return [Math.round((cx + Math.cos(angle) * r) * 10) / 10, Math.round((cy + Math.sin(angle) * r) * 10) / 10]
}

/** Closed polygon of a player ('' if fewer than 3 areas are judged; missing areas count as 0). */
export function radarPolygon(values: (number | null)[], radius: number, cx: number, cy: number): string {
  if (values.filter((v) => v !== null).length < 3) return ''
  return values.map((v, i) => radarPoint(i, values.length, v ?? 0, radius, cx, cy).join(',')).join(' ')
}

export interface FormPoint {
  date: string
  mark: number
  /** 0…1 position on the shared time axis */
  x: number
}

/** Observation marks of several players on one shared time axis (oldest left). */
export function formSeries(players: ScoutPlayer[]): { from: string; to: string; series: FormPoint[][] } {
  const marks = players.map((p) => reportSummary(p).marks)
  const dates = marks.flat().map((m) => m.date).sort()
  const from = dates[0] ?? ''
  const to = dates[dates.length - 1] ?? ''
  const span = from && to ? Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) : 0
  return {
    from,
    to,
    series: marks.map((list) => list.map((m) => ({ date: m.date, mark: m.mark, x: span ? (Date.parse(`${m.date}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / span : 0.5 }))),
  }
}

/** Trend of the last marks: difference of the average of the newer half to the older half (null = fewer than 3 marks). */
export function formTrend(marks: { mark: number }[]): number | null {
  if (marks.length < 3) return null
  const half = Math.floor(marks.length / 2)
  const avg = (l: { mark: number }[]) => l.reduce((s, m) => s + m.mark, 0) / l.length
  return Math.round((avg(marks.slice(marks.length - half)) - avg(marks.slice(0, half))) * 10) / 10
}
