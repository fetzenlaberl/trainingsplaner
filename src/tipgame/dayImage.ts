// Tip game: a match day as a picture for the group chat (drawn on a canvas, no foreign graphics).
// Open day: the matches with kick-off as an invitation to tip. With results: scores, points of the
// day with the day winner and the top of the overall ranking.

import { competitionColor, competitionOf, dayPoints, dayWinners, ranking, type TipDay, type TipGame } from './tipGame'

export interface ImageMatch {
  home: string
  away: string
  homeColor: string
  awayColor: string
  /** "2:1", or the kick-off ("Sa 15:30") while open */
  score: string
  done: boolean
  competition: string
  /** colour of the competition (game.colors), '' without */
  stripe: string
}

export interface DayImageModel {
  title: string
  day: string
  /** "Sa 1.8. – So 2.8." from the dates of the matches, '' without */
  dates: string
  matches: ImageMatch[]
  /** all matches finished / some / none */
  state: 'open' | 'running' | 'done'
  /** points of the day, best first (only players who tipped), winners marked */
  dayTop: { name: string; points: number; winner: boolean }[]
  /** overall ranking (top 10) */
  table: { rank: number; name: string; points: number }[]
  /** more players than shown in the table */
  more: number
}

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

function dayText(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return ''
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`
}

export function dayImageModel(game: TipGame, day: TipDay, top = 10): DayImageModel {
  const team = (id: string) => game.teams.find((t) => t.id === id)
  const matches = day.matches.map((m): ImageMatch => {
    const h = team(m.home)
    const a = team(m.away)
    const when = [dayText(m.date), m.time].filter(Boolean).join(' ')
    return {
      home: h?.name ?? '?',
      away: a?.name ?? '?',
      homeColor: h?.color ?? '#64748b',
      awayColor: a?.color ?? '#64748b',
      score: m.result ? `${m.result.home}:${m.result.away}` : when || '–:–',
      done: !!m.result,
      competition: competitionOf(game, m),
      stripe: competitionColor(game, m) ?? '',
    }
  })
  const finished = matches.filter((m) => m.done).length
  const dates = [...new Set(day.matches.map((m) => m.date).filter(Boolean))].sort()
  const points = dayPoints(game, day)
  const winners = dayWinners(game, day)
  const tipped = game.players.filter((p) => day.matches.some((m) => m.result && game.tips[m.id]?.[p.id]))
  const dayTop = tipped
    .map((p) => ({ name: p.name, points: points[p.id] ?? 0, winner: winners.includes(p.id) }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'))
    .slice(0, 5)
  const all = ranking(game)
  return {
    title: game.season && !game.name.includes(game.season) ? `${game.name} ${game.season}` : game.name,
    day: day.name,
    dates: dates.length ? (dates.length === 1 ? dayText(dates[0]) : `${dayText(dates[0])} – ${dayText(dates[dates.length - 1])}`) : '',
    matches,
    state: finished === 0 ? 'open' : finished === matches.length ? 'done' : 'running',
    dayTop: finished ? dayTop : [],
    table: finished || all.some((r) => r.points > 0) ? all.slice(0, top).map((r) => ({ rank: r.rank, name: r.name, points: r.points })) : [],
    more: Math.max(0, all.length - top),
  }
}

// ---------------------------------------------------------------- drawing

const W = 1080
const PAD = 56
const C = {
  bg: '#0b1220',
  card: '#111a2e',
  line: '#1f2a44',
  text: '#f1f5f9',
  soft: '#94a3b8',
  accent: '#34d399',
  gold: '#fbbf24',
}
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/** Text cut with "…" to fit the width. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Little shirt in the club colour (own simple shape). */
function shirt(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.beginPath()
  ctx.moveTo(-8, -14)
  ctx.lineTo(-20, -8)
  ctx.lineTo(-16, 0)
  ctx.lineTo(-11, -2)
  ctx.lineTo(-11, 15)
  ctx.lineTo(11, 15)
  ctx.lineTo(11, -2)
  ctx.lineTo(16, 0)
  ctx.lineTo(20, -8)
  ctx.lineTo(8, -14)
  ctx.quadraticCurveTo(0, -8, -8, -14)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.stroke()
  ctx.restore()
}

const MATCH_H = 84
const ROW_H = 52

/** Height of the picture for a model. */
export function imageHeight(m: DayImageModel): number {
  let h = PAD + 180 + m.matches.length * MATCH_H + 24
  if (m.dayTop.length) h += 90 + m.dayTop.length * ROW_H
  if (m.table.length) h += 90 + m.table.length * ROW_H + (m.more ? 40 : 0)
  if (m.state === 'open') h += 70
  return h + PAD
}

/** Draws the picture on a canvas 1080 px wide. */
export function drawDayImage(canvas: HTMLCanvasElement, m: DayImageModel): void {
  const H = imageHeight(m)
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, H)
  // a green glow at the top
  const glow = ctx.createLinearGradient(0, 0, 0, 260)
  glow.addColorStop(0, 'rgba(52,211,153,0.22)')
  glow.addColorStop(1, 'rgba(52,211,153,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, 260)
  ctx.textBaseline = 'middle'

  let y = PAD
  ctx.fillStyle = C.accent
  ctx.font = `600 30px ${FONT}`
  ctx.fillText(fit(ctx, `🎯 ${m.title}`, W - 2 * PAD), PAD, y + 16)
  ctx.fillStyle = C.text
  ctx.font = `800 64px ${FONT}`
  ctx.fillText(fit(ctx, m.day, W - 2 * PAD), PAD, y + 76)
  ctx.fillStyle = C.soft
  ctx.font = `400 28px ${FONT}`
  const status = m.state === 'open' ? 'Jetzt tippen!' : m.state === 'running' ? 'Zwischenstand' : 'Endstand'
  ctx.fillText([m.dates, status].filter(Boolean).join(' · '), PAD, y + 126)
  y += 180

  // matches
  for (const x of m.matches) {
    roundRect(ctx, PAD, y, W - 2 * PAD, MATCH_H - 12, 16)
    ctx.fillStyle = C.card
    ctx.fill()
    if (x.stripe) {
      ctx.fillStyle = x.stripe
      ctx.fillRect(PAD, y + 10, 6, MATCH_H - 32)
    }
    const mid = y + (MATCH_H - 12) / 2
    const center = W / 2
    const scoreW = x.done ? 130 : 210
    ctx.font = `600 32px ${FONT}`
    ctx.fillStyle = C.text
    ctx.textAlign = 'right'
    ctx.fillText(fit(ctx, x.home, center - scoreW / 2 - PAD - 80), center - scoreW / 2 - 56, mid)
    ctx.textAlign = 'left'
    ctx.fillText(fit(ctx, x.away, center - scoreW / 2 - PAD - 80), center + scoreW / 2 + 56, mid)
    shirt(ctx, center - scoreW / 2 - 28, mid, x.homeColor)
    shirt(ctx, center + scoreW / 2 + 28, mid, x.awayColor)
    roundRect(ctx, center - scoreW / 2, mid - 26, scoreW, 52, 12)
    ctx.fillStyle = x.done ? C.accent : C.line
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.fillStyle = x.done ? '#052e1c' : C.soft
    ctx.font = x.done ? `800 36px ${FONT}` : `600 26px ${FONT}`
    ctx.fillText(fit(ctx, x.score, scoreW - 16), center, mid + 1)
    ctx.textAlign = 'left'
    y += MATCH_H
  }
  y += 24

  const heading = (text: string) => {
    ctx.fillStyle = C.text
    ctx.font = `700 38px ${FONT}`
    ctx.fillText(text, PAD, y + 40)
    y += 90
  }
  const row = (left: string, name: string, right: string, strong: boolean, gold: boolean) => {
    ctx.fillStyle = strong ? C.line : 'transparent'
    if (strong) {
      roundRect(ctx, PAD, y, W - 2 * PAD, ROW_H - 6, 10)
      ctx.fill()
    }
    const mid = y + (ROW_H - 6) / 2
    ctx.font = `700 30px ${FONT}`
    ctx.fillStyle = gold ? C.gold : C.soft
    ctx.fillText(left, PAD + 16, mid)
    ctx.fillStyle = C.text
    ctx.font = `${strong ? 700 : 500} 30px ${FONT}`
    ctx.fillText(fit(ctx, name, W - 2 * PAD - 300), PAD + 110, mid)
    ctx.textAlign = 'right'
    ctx.font = `700 30px ${FONT}`
    ctx.fillStyle = gold ? C.gold : C.text
    ctx.fillText(right, W - PAD - 16, mid)
    ctx.textAlign = 'left'
    y += ROW_H
  }

  if (m.dayTop.length) {
    heading(m.state === 'done' ? '🏅 Spieltag' : '🏅 Spieltag bisher')
    m.dayTop.forEach((r, i) => row(r.winner ? '🏅' : `${i + 1}.`, r.name, `${r.points} P.`, r.winner, r.winner))
  }
  if (m.table.length) {
    heading('🏆 Gesamtwertung')
    const medals = ['🥇', '🥈', '🥉']
    for (const r of m.table) row(medals[r.rank - 1] ?? `${r.rank}.`, r.name, `${r.points} P.`, r.rank === 1, r.rank === 1)
    if (m.more) {
      ctx.fillStyle = C.soft
      ctx.font = `400 26px ${FONT}`
      ctx.fillText(`… und ${m.more} weitere`, PAD + 16, y + 16)
      y += 40
    }
  }
  if (m.state === 'open') {
    ctx.fillStyle = C.accent
    ctx.font = `700 34px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText('Tipps bis zum Anpfiff abgeben ⚽', W / 2, y + 36)
    ctx.textAlign = 'left'
  }
}

/** The picture as PNG. */
export function dayImageBlob(m: DayImageModel): Promise<Blob> {
  const canvas = document.createElement('canvas')
  drawDayImage(canvas, m)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht erstellt werden.'))), 'image/png'))
}

/** "spieltag-3-spieltag.png" */
export function dayImageName(game: Pick<TipGame, 'name'>, day: Pick<TipDay, 'name'>): string {
  const slug = (s: string) =>
    s
      .toLocaleLowerCase('de')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  return `${slug(game.name) || 'tippspiel'}-${slug(day.name) || 'spieltag'}.png`
}
