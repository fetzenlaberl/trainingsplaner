// Ball designs of the tip game (src/components/tipgame/BallBadge.tsx) as ball designs of the editor.
// A ball item stores the design in its `color` as 'ball:<key>' (like 'training'), so old files
// stay valid and need no new file version. Drawn on the canvas, so they stay sharp in every export.

import type { BallEra } from '../tipgame/badges'
import { BALL_ERAS } from '../tipgame/badges'
import { BALL_GEOMETRY } from './ballGeometry'
import ink01 from '../assets/tipgame/fetzenlaberl-01-ink.png'
import ink02 from '../assets/tipgame/fetzenlaberl-02-ink.png'
import ink04 from '../assets/tipgame/fetzenlaberl-04-ink.png'
import ink08 from '../assets/tipgame/fetzenlaberl-08-ink.png'
import ink14 from '../assets/tipgame/fetzenlaberl-14-ink.png'
import ink15 from '../assets/tipgame/fetzenlaberl-15-ink.png'

export const BALL_LOOK_PREFIX = 'ball:'

/** Fango's Fetzenlaberl logos as a ball face (white ball, logo in dark blue) */
export const LOGO_BALLS = [
  { key: 'logo01', name: 'Fetzenlaberl Wappen', url: ink01 },
  { key: 'logo02', name: 'Fetzenlaberl Kreis', url: ink02 },
  { key: 'logo08', name: 'Fetzenlaberl Sterne', url: ink08 },
  { key: 'logo15', name: 'Fetzenlaberl 1935', url: ink15 },
  { key: 'logo04', name: 'Fetzenlaberl Mannschaft', url: ink04 },
  { key: 'logo14', name: 'Fetzenlaberl Mannschaft 1935', url: ink14 },
] as const

export type BallLook = BallEra | (typeof LOGO_BALLS)[number]['key']

const LOOK_KEYS = new Set<string>([...BALL_ERAS.map((e) => e.key), ...LOGO_BALLS.map((l) => l.key)])

/** The design behind a ball color ('ball:ballRag' …), or null for a plain color / the training ball. */
export function ballLookOf(color: string): BallLook | null {
  if (!color.startsWith(BALL_LOOK_PREFIX)) return null
  const key = color.slice(BALL_LOOK_PREFIX.length)
  return LOOK_KEYS.has(key) ? (key as BallLook) : null
}

const SWATCHES: Record<BallEra, string> = {
  ballRag: 'radial-gradient(circle at 35% 30%, #fbf6ea, #a8987a)',
  ball1900: 'radial-gradient(circle at 35% 30%, #d9b07a, #5c3a18)',
  ball1930: 'radial-gradient(circle at 35% 30%, #9a6232, #2a1808)',
  ball1950: 'radial-gradient(circle at 35% 30%, #ffd58a, #9c5a12)',
  ball1970: 'radial-gradient(circle at 35% 30%, #ffffff, #1f2328)',
  ball1990: 'radial-gradient(circle at 35% 30%, #ffffff, #dc2626)',
  ballModern: 'radial-gradient(circle at 35% 30%, #ffffff, #2563eb)',
  ballWinter: 'radial-gradient(circle at 35% 30%, #fdba74, #f97316)',
  ballNight: 'radial-gradient(circle at 35% 30%, #4b5563, #16a34a)',
  ballGold: 'radial-gradient(circle at 35% 30%, #fde047, #a16207)',
}

/** Entries for the ball design pickers: [value, name, swatch]. */
export const BALL_LOOK_STYLES: { value: string; name: string; swatch: string }[] = [
  ...BALL_ERAS.map((e) => ({ value: BALL_LOOK_PREFIX + e.key, name: e.name, swatch: SWATCHES[e.key] })),
  ...LOGO_BALLS.map((l) => ({ value: BALL_LOOK_PREFIX + l.key, name: `${l.name} (Logo-Ball)`, swatch: 'radial-gradient(circle at 35% 30%, #ffffff, #cbd5e1)' })),
]

// Fixed team colours for the designs that take one in the tip game.
const MODERN = '#2563eb'
const CLUB_1990 = '#dc2626'
const NIGHT = '#16a34a'

const R = 17
const C = 20

type Ctx = CanvasRenderingContext2D

function shade(hex: string, f: number): string {
  const ch = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  const out = ch.map((c) => Math.round(f < 1 ? c * f : c + (255 - c) * (f - 1)))
  return `#${out.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`
}

function radial(c: Ctx, cx: number, cy: number, r: number, stops: [number, string][]): CanvasGradient {
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, r)
  for (const [o, col] of stops) g.addColorStop(o, col)
  return g
}

function disc(c: Ctx, fill: CanvasGradient | string): void {
  c.beginPath()
  c.arc(C, C, R, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
}

function stroke(c: Ctx, d: string, color: string, width: number, alpha = 1): void {
  c.save()
  c.globalAlpha = alpha
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = 'round'
  c.stroke(new Path2D(d))
  c.restore()
}

function pts(points: number[], close: boolean): string {
  let d = ''
  for (let i = 0; i < points.length; i += 2) d += `${i ? 'L' : 'M'}${C + points[i] * R} ${C + points[i + 1] * R}`
  return close ? `${d}Z` : d
}

function leather(c: Ctx, era: 'ball1900' | 'ball1930' | 'ball1950'): void {
  const [light, mid, dark, seam] =
    era === 'ball1900' ? ['#d9b07a', '#a8773f', '#5c3a18', '#4a2e12'] : era === 'ball1930' ? ['#9a6232', '#5e3818', '#2a1808', '#22140a'] : ['#ffd58a', '#f0a23a', '#9c5a12', '#8a4d0e']
  disc(c, radial(c, 0.36 * 40, 0.32 * 40, 0.75 * 40, [[0, light], [0.55, mid], [1, dark]]))
  const paths =
    era === 'ball1930'
      ? ['M3.4 16 Q20 10.5 36.6 16', 'M3.4 24 Q20 29.5 36.6 24', 'M20 13 V27', 'M12 3.6 Q16.5 9 15.5 14.2', 'M28 3.6 Q23.5 9 24.5 14.2', 'M12 36.4 Q16.5 31 15.5 25.8', 'M28 36.4 Q23.5 31 24.5 25.8']
      : ['M14 4.4 Q10.5 20 14 35.6', 'M26 4.4 Q29.5 20 26 35.6', 'M20 3 V37', 'M3.6 14.5 Q8.5 12.6 12.4 13.6', 'M3.6 25.5 Q8.5 27.4 12.4 26.4', 'M3 20 H11.8', 'M36.4 14.5 Q31.5 12.6 27.6 13.6', 'M36.4 25.5 Q31.5 27.4 27.6 26.4', 'M37 20 H28.2']
  for (const d of paths) stroke(c, d, seam, 0.8, 0.85)
  if (era !== 'ball1950') {
    c.fillStyle = dark
    c.beginPath()
    c.roundRect(18.6, 6, 2.8, 10, 1.2)
    c.fill()
    for (const y of [7.2, 9.2, 11.2, 13.2, 15]) stroke(c, `M17.4 ${y} L22.6 ${y + 0.9}`, '#f1e3c4', 0.75)
  } else {
    c.fillStyle = dark
    c.beginPath()
    c.arc(20, 9, 0.9, 0, Math.PI * 2)
    c.fill()
  }
}

function panels(c: Ctx, color: string, base = '#eef1f4', seam = '#8b95a1'): void {
  disc(c, radial(c, 0.36 * 40, 0.32 * 40, 0.75 * 40, [[0, shade(base, 1.6)], [0.6, base], [1, shade(base, 0.75)]]))
  for (const s of BALL_GEOMETRY.seams) stroke(c, pts(s, false), seam, 0.5)
  for (const p of BALL_GEOMETRY.pentagons) {
    const d = new Path2D(pts(p.points, true))
    c.fillStyle = shade(color, 0.75 + 0.25 * p.facing)
    c.fill(d)
    c.strokeStyle = shade(color, 0.55)
    c.lineWidth = 0.4
    c.lineJoin = 'round'
    c.stroke(d)
  }
}

function rag(c: Ctx): void {
  disc(c, radial(c, 0.36 * 40, 0.32 * 40, 0.8 * 40, [[0, '#fbf6ea'], [0.6, '#e6dcc4'], [1, '#a8987a']]))
  c.save()
  c.globalAlpha = 0.18
  c.fillStyle = '#8a7a5c'
  for (const [x, y, rx, ry] of [[12, 18, 5, 3.5], [27, 18, 5.5, 4], [14, 30, 4.5, 3], [27, 30, 4, 3]]) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
  for (const d of ['M6 13 C12 15 15 11 20 13 C25 15 29 10 35 12', 'M20 13 C18 19 21 24 19 30 C18 33 19 35 20 37', 'M4.5 24 C10 22 14 27 19 25 C24 23 30 28 35.5 25', 'M11 6.5 C13 10 11 13 13 16', 'M28 31 C26 28 28 26 27 23']) {
    stroke(c, d, '#3b3326', 0.7)
    c.save()
    c.setLineDash([0.45, 1.5])
    stroke(c, d, '#3b3326', 2.4)
    c.restore()
  }
}

function modern(c: Ctx): void {
  disc(c, radial(c, 0.36 * 40, 0.32 * 40, 0.75 * 40, [[0, '#ffffff'], [0.6, '#f1f3f6'], [1, '#bcc3cc']]))
  const blade = new Path2D('M20 20 C20.5 12 27 5.5 36.5 8.5 C32.5 12.5 30 17.5 30.8 25.5 C27.2 22 23.8 20.4 20 20 Z')
  for (const a of [0, 120, 240]) {
    c.save()
    c.translate(20, 20)
    c.rotate((a * Math.PI) / 180)
    c.translate(-20, -20)
    const g = c.createLinearGradient(0, 0, 40, 40)
    g.addColorStop(0, shade(MODERN, 1.25))
    g.addColorStop(1, shade(MODERN, 0.7))
    c.fillStyle = g
    c.fill(blade)
    stroke(c, 'M20 20 C23 14.5 27.5 11.3 33 11.2', '#0f172a', 0.45, 0.35)
    c.restore()
  }
  c.beginPath()
  c.arc(C, C, 2.2, 0, Math.PI * 2)
  c.fillStyle = '#ffffff'
  c.fill()
  c.strokeStyle = '#9aa4b0'
  c.lineWidth = 0.4
  c.stroke()
}

// Logo masks, loaded once; a ball with a logo repaints itself when its picture has arrived.
const logoImages = new Map<string, HTMLImageElement>()
const logoInk = new Map<string, HTMLCanvasElement>()

function logoCanvas(key: string, url: string, onLoad: () => void): HTMLCanvasElement | null {
  const ready = logoInk.get(key)
  if (ready) return ready
  if (typeof document === 'undefined') return null
  let img = logoImages.get(key)
  if (!img) {
    img = new Image()
    logoImages.set(key, img)
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img!.naturalWidth
      canvas.height = img!.naturalHeight
      const x = canvas.getContext('2d')
      if (!x) return
      x.drawImage(img!, 0, 0)
      x.globalCompositeOperation = 'source-in'
      x.fillStyle = '#1e3a8a'
      x.fillRect(0, 0, canvas.width, canvas.height)
      logoInk.set(key, canvas)
      const callbacks = [...waiting]
      waiting.clear()
      for (const cb of callbacks) cb()
    }
    img.src = url
  }
  waiting.add(onLoad)
  return null
}
const waiting = new Set<() => void>()

/**
 * Draws a ball design of the editor (`color` = 'ball:<key>') centered at (0, 0) with radius `r`.
 * `onReady` is called when a logo picture arrives later, so the caller can repaint.
 */
export function drawBallLook(c: Ctx, look: BallLook, r: number, onReady: () => void): void {
  c.save()
  c.scale(r / R, r / R)
  c.translate(-C, -C)
  c.beginPath()
  c.arc(C, C, R, 0, Math.PI * 2)
  c.clip()
  const logo = LOGO_BALLS.find((l) => l.key === look)
  if (logo) {
    panels(c, '#ffffff', '#f8fafc', '#cbd5e1')
    // the panels are drawn white on white: only the faint seams stay, the logo sits in the middle
    c.fillStyle = radial(c, 0.36 * 40, 0.32 * 40, 0.75 * 40, [[0, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']])
    c.fillRect(0, 0, 40, 40)
    const ink = logoCanvas(logo.key, logo.url, onReady)
    if (ink) c.drawImage(ink, C - R * 0.68, C - R * 0.68, R * 1.36, R * 1.36)
  } else if (look === 'ball1900' || look === 'ball1930' || look === 'ball1950') leather(c, look)
  else if (look === 'ballModern') modern(c)
  else if (look === 'ballRag') rag(c)
  else if (look === 'ballWinter') panels(c, '#1f2328', '#f97316', '#9a3412')
  else if (look === 'ballGold') panels(c, '#a16207', '#eab308', '#854d0e')
  else if (look === 'ballNight') panels(c, NIGHT, '#2b2f36', '#4b5563')
  else panels(c, look === 'ball1970' ? '#1f2328' : CLUB_1990)
  // shading
  const g = radial(c, 0.35 * 40, 0.3 * 40, 0.8 * 40, [[0, 'rgba(255,255,255,0.55)'], [0.35, 'rgba(255,255,255,0)'], [0.8, 'rgba(0,0,0,0.05)'], [1, 'rgba(0,0,0,0.4)']])
  c.fillStyle = g
  c.fillRect(0, 0, 40, 40)
  c.restore()
}
