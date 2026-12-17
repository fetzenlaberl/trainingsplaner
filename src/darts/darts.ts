// Darts scoreboard (x01): pure rules and statistics. The board itself is real; the app only counts.

/** How a leg has to be finished. */
export type OutRule = 'double' | 'single' | 'master'
/** How the scoring starts. */
export type InRule = 'straight' | 'double'

export interface DartsSettings {
  /** Points to start with (301, 501, 701 …). */
  start: number
  out: OutRule
  in: InRule
  /** Legs needed to win a set (or the match, when sets = 1). */
  legs: number
  /** Sets needed to win the match; 1 = play legs only. */
  sets: number
}

/** One dart: mult 1/2/3, value 1–20 or 25 (bull ring; 2×25 = bull), 0 = miss. */
export interface Dart {
  mult: 1 | 2 | 3
  value: number
}

/** One visit (up to three darts) of one player. */
export interface Visit {
  player: number
  /** Points that counted (0 on a bust). */
  scored: number
  /** Darts thrown in this visit (1–3). */
  darts: number
  bust: boolean
  checkout: boolean
  /** Single darts, when entered dart by dart. */
  detail?: Dart[]
}

export interface Leg {
  /** Player index who threw first. */
  starter: number
  visits: Visit[]
  winner?: number
}

export interface DartsMatch {
  id: string
  createdAt: number
  settings: DartsSettings
  players: string[]
  legs: Leg[]
  /** Set when the match is over. */
  winner?: number
}

export class DartsError extends Error {}

export const DEFAULT_SETTINGS: DartsSettings = { start: 501, out: 'double', in: 'straight', legs: 3, sets: 1 }
export const START_OPTIONS = [101, 170, 301, 501, 701, 901]

/** Scores that three darts can never make. */
const IMPOSSIBLE = new Set([163, 166, 169, 172, 173, 175, 176, 178, 179])

export function dartPoints(d: Dart): number {
  return d.value * d.mult
}

export function dartLabel(d: Dart): string {
  if (d.value === 0) return 'Daneben'
  if (d.value === 25) return d.mult === 2 ? 'Bull' : '25'
  return `${d.mult === 3 ? 'T' : d.mult === 2 ? 'D' : ''}${d.value}`
}

export function validDart(d: Dart): boolean {
  if (d.value === 0) return true
  if (d.value === 25) return d.mult !== 3
  return Number.isInteger(d.value) && d.value >= 1 && d.value <= 20
}

/** Can this dart finish the leg under the rule? */
function finishes(d: Dart, out: OutRule): boolean {
  if (out === 'single') return true
  if (out === 'double') return d.mult === 2
  return d.mult >= 2
}

/** Does this dart open the leg for double in? */
function opens(d: Dart): boolean {
  return d.mult === 2
}

export function possibleVisitScore(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= 180 && !IMPOSSIBLE.has(n)
}

export function createMatch(id: string, players: string[], settings: DartsSettings, now: number, starter = 0): DartsMatch {
  const names = players.map((p) => p.trim().slice(0, 30)).filter(Boolean)
  if (names.length < 1) throw new DartsError('Mindestens einen Spieler eintragen.')
  if (names.length > 8) throw new DartsError('Höchstens 8 Spieler.')
  if (!Number.isInteger(settings.start) || settings.start < 2 || settings.start > 1001) throw new DartsError('Startpunkte zwischen 2 und 1001.')
  const s: DartsSettings = { ...settings, legs: clampInt(settings.legs, 1, 21), sets: clampInt(settings.sets, 1, 13) }
  return { id, createdAt: now, settings: s, players: names, legs: [{ starter: starter % names.length, visits: [] }] }
}

function clampInt(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)))
}

export function currentLeg(m: DartsMatch): Leg {
  return m.legs[m.legs.length - 1]
}

/** Has the player already opened the leg (double in)? */
export function isOpen(m: DartsMatch, leg: Leg, player: number): boolean {
  if (m.settings.in === 'straight') return true
  return leg.visits.some((v) => v.player === player && v.scored > 0)
}

/** Points still needed by each player in a leg. */
export function remaining(m: DartsMatch, leg: Leg = currentLeg(m)): number[] {
  return m.players.map((_, p) => m.settings.start - leg.visits.filter((v) => v.player === p).reduce((s, v) => s + v.scored, 0))
}

/** Who throws next in the current leg. */
export function nextPlayer(m: DartsMatch): number {
  const leg = currentLeg(m)
  return (leg.starter + leg.visits.length) % m.players.length
}

/** Legs per set index: which set each leg belongs to and the wins inside it. */
export function standing(m: DartsMatch): { sets: number[]; legs: number[]; setNo: number } {
  const n = m.players.length
  const sets = new Array(n).fill(0)
  let legs = new Array(n).fill(0)
  let setNo = 1
  for (const leg of m.legs) {
    if (leg.winner === undefined) continue
    legs[leg.winner] += 1
    if (legs[leg.winner] >= m.settings.legs) {
      sets[leg.winner] += 1
      if (m.settings.sets > 1) {
        legs = new Array(n).fill(0)
        setNo += 1
      }
    }
  }
  return { sets, legs, setNo }
}

function matchWinner(m: DartsMatch): number | undefined {
  const st = standing(m)
  if (m.settings.sets > 1) {
    const w = st.sets.findIndex((s) => s >= m.settings.sets)
    return w >= 0 ? w : undefined
  }
  const w = st.legs.findIndex((l) => l >= m.settings.legs)
  return w >= 0 ? w : undefined
}

/** After a leg is won: start the next leg (the starter moves on) or end the match. */
function afterVisit(m: DartsMatch): DartsMatch {
  const leg = currentLeg(m)
  if (leg.winner === undefined) return m
  const winner = matchWinner(m)
  if (winner !== undefined) return { ...m, winner }
  return { ...m, legs: [...m.legs, { starter: (m.legs[0].starter + m.legs.length) % m.players.length, visits: [] }] }
}

function pushVisit(m: DartsMatch, visit: Visit): DartsMatch {
  const leg = currentLeg(m)
  const nextLeg: Leg = { ...leg, visits: [...leg.visits, visit], winner: visit.checkout ? visit.player : undefined }
  return afterVisit({ ...m, legs: [...m.legs.slice(0, -1), nextLeg] })
}

/**
 * Enter the total of a visit (keypad). A finish needs the darts used (1–3);
 * the player confirms it ended on the right segment. A total that is too high or leaves 1 (double out) is a bust.
 */
export function enterTotal(m: DartsMatch, total: number, finishDarts = 3): DartsMatch {
  if (m.winner !== undefined) throw new DartsError('Das Spiel ist vorbei.')
  if (!possibleVisitScore(total)) throw new DartsError(`${total} kann man mit drei Darts nicht werfen.`)
  const player = nextPlayer(m)
  const rest = remaining(m)[player]
  const after = rest - total
  const minRest = m.settings.out === 'single' ? 0 : 2
  if (total === 0 || after < 0 || (after > 0 && after < minRest)) {
    return pushVisit(m, { player, scored: 0, darts: 3, bust: total !== 0, checkout: false })
  }
  if (after === 0) {
    if (m.settings.out !== 'single' && total > 170) throw new DartsError('Mehr als 170 kann man nicht auschecken.')
    const darts = clampInt(finishDarts, 1, 3)
    if (minDarts(total, m.settings.out) > darts) throw new DartsError(`${total} geht nicht mit ${darts} Dart${darts > 1 ? 's' : ''}.`)
    return pushVisit(m, { player, scored: total, darts, bust: false, checkout: true })
  }
  return pushVisit(m, { player, scored: total, darts: 3, bust: false, checkout: false })
}

/** Result of a visit entered dart by dart, before it is booked. */
export function scoreDarts(m: DartsMatch, darts: Dart[]): Visit {
  const player = nextPlayer(m)
  const leg = currentLeg(m)
  let rest = remaining(m)[player]
  let open = isOpen(m, leg, player)
  let scored = 0
  const used: Dart[] = []
  for (const d of darts.slice(0, 3)) {
    if (!validDart(d)) throw new DartsError('Diesen Dart gibt es nicht.')
    used.push(d)
    if (!open && opens(d)) open = true
    if (!open) continue
    const pts = dartPoints(d)
    const after = rest - pts
    const minRest = m.settings.out === 'single' ? 0 : 2
    if (after < 0 || (after > 0 && after < minRest) || (after === 0 && !finishes(d, m.settings.out))) {
      return { player, scored: 0, darts: used.length, bust: true, checkout: false, detail: used }
    }
    rest = after
    scored += pts
    if (rest === 0) return { player, scored, darts: used.length, bust: false, checkout: true, detail: used }
  }
  return { player, scored, darts: used.length, bust: false, checkout: false, detail: used }
}

/** Book darts entered one by one. A visit with fewer than three darts only ends on a bust or finish (unless forced). */
export function enterDarts(m: DartsMatch, darts: Dart[]): DartsMatch {
  if (m.winner !== undefined) throw new DartsError('Das Spiel ist vorbei.')
  if (darts.length === 0) throw new DartsError('Noch kein Dart eingetragen.')
  const v = scoreDarts(m, darts)
  return pushVisit(m, { ...v, darts: v.bust || v.checkout ? v.darts : 3 })
}

/** Is this visit already over after these darts (bust, checkout or three darts)? */
export function visitOver(m: DartsMatch, darts: Dart[]): boolean {
  if (darts.length >= 3) return true
  if (darts.length === 0) return false
  const v = scoreDarts(m, darts)
  return v.bust || v.checkout
}

/** Take back the last visit (also across a finished leg). */
export function undoVisit(m: DartsMatch): DartsMatch {
  const legs = m.legs.map((l) => ({ ...l, visits: [...l.visits] }))
  let leg = legs[legs.length - 1]
  if (leg.visits.length === 0 && legs.length > 1) {
    legs.pop()
    leg = legs[legs.length - 1]
  }
  if (leg.visits.length === 0) return m
  leg.visits.pop()
  leg.winner = undefined
  return { ...m, legs, winner: undefined }
}

// ---------- Checkout suggestions ----------

const ALL_DARTS: Dart[] = (() => {
  const list: Dart[] = []
  for (let v = 20; v >= 1; v -= 1) for (const mult of [3, 2, 1] as const) list.push({ mult, value: v })
  list.push({ mult: 2, value: 25 }, { mult: 1, value: 25 })
  return list
})()

/** Setup darts: trebles from the top first, bull ring, then singles. */
const SETUP_ORDER = [
  ...[20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((value) => ({ mult: 3 as const, value })),
  { mult: 1 as const, value: 25 },
  { mult: 2 as const, value: 25 },
  ...[20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((value) => ({ mult: 1 as const, value })),
  ...[20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((value) => ({ mult: 2 as const, value })),
]
/** Favourite finishing doubles (the ones that split nicely). */
const DOUBLE_ORDER = [20, 16, 18, 12, 10, 8, 14, 6, 4, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1, 25]

function finishRank(d: Dart, out: OutRule): number {
  if (d.mult === 2) return DOUBLE_ORDER.indexOf(d.value)
  if (out === 'master' && d.mult === 3) return 30 + (20 - d.value)
  if (out === 'single') return 60 + SETUP_ORDER.findIndex((s) => s.mult === d.mult && s.value === d.value)
  return 999
}
function setupRank(d: Dart): number {
  return SETUP_ORDER.findIndex((s) => s.mult === d.mult && s.value === d.value)
}

/** The usual double-out finishes from 61 up (three darts in hand). */
const TABLE: Record<number, string> = {
  61: 'T15 D8', 62: 'T10 D16', 63: 'T13 D12', 64: 'T16 D8', 65: 'T19 D4', 66: 'T10 D18', 67: 'T17 D8', 68: 'T20 D4', 69: 'T19 D6', 70: 'T18 D8',
  71: 'T13 D16', 72: 'T16 D12', 73: 'T19 D8', 74: 'T14 D16', 75: 'T17 D12', 76: 'T20 D8', 77: 'T19 D10', 78: 'T18 D12', 79: 'T19 D11', 80: 'T20 D10',
  81: 'T19 D12', 82: 'Bull D16', 83: 'T17 D16', 84: 'T20 D12', 85: 'T15 D20', 86: 'T18 D16', 87: 'T17 D18', 88: 'T20 D14', 89: 'T19 D16', 90: 'T20 D15',
  91: 'T17 D20', 92: 'T20 D16', 93: 'T19 D18', 94: 'T18 D20', 95: 'T19 D19', 96: 'T20 D18', 97: 'T19 D20', 98: 'T20 D19', 99: 'T19 10 D16', 100: 'T20 D20',
  101: 'T17 Bull', 102: 'T20 10 D16', 103: 'T19 10 D18', 104: 'T18 Bull', 105: 'T20 13 D16', 106: 'T20 10 D18', 107: 'T19 Bull', 108: 'T20 16 D16', 109: 'T20 17 D16', 110: 'T20 Bull',
  111: 'T20 19 D16', 112: 'T20 20 D16', 113: 'T20 13 D20', 114: 'T20 14 D20', 115: 'T20 15 D20', 116: 'T20 16 D20', 117: 'T20 17 D20', 118: 'T20 18 D20', 119: 'T19 T12 D13', 120: 'T20 20 D20',
  121: 'T20 T11 D14', 122: 'T18 T18 D7', 123: 'T19 T16 D9', 124: 'T20 T16 D8', 125: '25 T20 D20', 126: 'T19 T19 D6', 127: 'T20 T17 D8', 128: 'T18 T14 D16', 129: 'T19 T16 D12', 130: 'T20 T20 D5',
  131: 'T20 T13 D16', 132: 'T20 T16 D12', 133: 'T20 T19 D8', 134: 'T20 T14 D16', 135: 'T20 T17 D12', 136: 'T20 T20 D8', 137: 'T20 T19 D10', 138: 'T20 T18 D12', 139: 'T19 T14 D20', 140: 'T20 T20 D10',
  141: 'T20 T19 D12', 142: 'T20 T14 D20', 143: 'T20 T17 D16', 144: 'T20 T20 D12', 145: 'T20 T15 D20', 146: 'T20 T18 D16', 147: 'T20 T17 D18', 148: 'T20 T16 D20', 149: 'T20 T19 D16', 150: 'T20 T18 D18',
  151: 'T20 T17 D20', 152: 'T20 T20 D16', 153: 'T20 T19 D18', 154: 'T20 T18 D20', 155: 'T20 T19 D19', 156: 'T20 T20 D18', 157: 'T20 T19 D20', 158: 'T20 T20 D19', 160: 'T20 T20 D20',
  161: 'T20 T17 Bull', 164: 'T20 T18 Bull', 167: 'T20 T19 Bull', 170: 'T20 T20 Bull',
}

export function parseDart(token: string): Dart | null {
  const t = token.trim().toUpperCase()
  if (t === 'BULL' || t === 'DB' || t === 'D25') return { mult: 2, value: 25 }
  if (t === '25' || t === 'SB') return { mult: 1, value: 25 }
  const m = /^([TDS]?)(\d{1,2})$/.exec(t)
  if (!m) return null
  const d: Dart = { mult: m[1] === 'T' ? 3 : m[1] === 'D' ? 2 : 1, value: Number(m[2]) }
  return validDart(d) && d.value > 0 ? d : null
}

/** Double out from 2 to 60: leave a favourite double (D16, D20, D8). */
function lowFinish(score: number): string | null {
  if (score < 2 || score > 60) return null
  if (score % 2 === 0 && score <= 40) return `D${score / 2}`
  if (score === 50) return 'Bull'
  if (score <= 40) {
    for (const dbl of [16, 8, 4, 2, 1]) if (score - dbl * 2 >= 1 && score - dbl * 2 <= 20) return `${score - dbl * 2} D${dbl}`
  }
  if (score - 32 <= 20) return `${score - 32} D16`
  return `${score - 40} D20`
}

/** The standard double-out finish for three darts, or null for bogey numbers and above 170. */
export function standardCheckout(score: number): Dart[] | null {
  const text = TABLE[score] ?? lowFinish(score)
  if (!text) return null
  const darts = text.split(' ').map(parseDart)
  return darts.every((d): d is Dart => d !== null) ? darts : null
}

/** Fewest darts that can finish this score (Infinity if none within 3). */
export function minDarts(score: number, out: OutRule): number {
  return checkout(score, out, 3)?.length ?? Infinity
}

/** A good way to finish `score` with at most `dartsLeft` darts, or null. */
export function checkout(score: number, out: OutRule, dartsLeft = 3): Dart[] | null {
  if (score < 1 || dartsLeft < 1) return null
  if (out !== 'single' && score < 2) return null
  if (out === 'double') {
    const std = standardCheckout(score)
    if (std && std.length <= dartsLeft) return std
  }
  const finishers = ALL_DARTS.filter((d) => finishes(d, out))
  const found: { darts: Dart[]; cost: number }[] = []
  const consider = (darts: Dart[]) => {
    const last = darts[darts.length - 1]
    const cost = finishRank(last, out) * 100 + darts.slice(0, -1).reduce((s, d) => s + setupRank(d), 0)
    if (!found[0] || cost < found[0].cost) found[0] = { darts, cost }
  }
  for (const f of finishers) if (dartPoints(f) === score) consider([f])
  const best = (): Dart[] | null => (found.length ? found[0].darts : null)
  if (found.length || dartsLeft < 2) return best()
  for (const a of SETUP_ORDER) for (const f of finishers) if (dartPoints(a) + dartPoints(f) === score) consider([a, f])
  if (found.length || dartsLeft < 3) return best()
  for (const a of SETUP_ORDER)
    for (const b of SETUP_ORDER) {
      if (setupRank(b) < setupRank(a)) continue
      for (const f of finishers) if (dartPoints(a) + dartPoints(b) + dartPoints(f) === score) consider([a, b, f])
    }
  return best()
}

// ---------- Statistics ----------

export interface PlayerStats {
  name: string
  points: number
  darts: number
  /** Three-dart average. */
  average: number
  /** Average over the first nine darts of each leg. */
  first9: number
  tons: number
  tons140: number
  max: number
  highestFinish: number
  /** Fewest darts in a won leg. */
  bestLeg: number
  legsWon: number
  busts: number
}

export function matchStats(m: DartsMatch): PlayerStats[] {
  return m.players.map((name, p) => {
    let points = 0
    let darts = 0
    let f9Points = 0
    let f9Darts = 0
    let tons = 0
    let tons140 = 0
    let max = 0
    let highestFinish = 0
    let bestLeg = 0
    let legsWon = 0
    let busts = 0
    for (const leg of m.legs) {
      const mine = leg.visits.filter((v) => v.player === p)
      mine.forEach((v, i) => {
        points += v.scored
        darts += v.darts
        if (i < 3) {
          f9Points += v.scored
          f9Darts += v.darts
        }
        if (v.scored === 180) max += 1
        else if (v.scored >= 140) tons140 += 1
        else if (v.scored >= 100) tons += 1
        if (v.bust) busts += 1
        if (v.checkout) highestFinish = Math.max(highestFinish, v.scored)
      })
      if (leg.winner === p) {
        legsWon += 1
        const used = mine.reduce((s, v) => s + v.darts, 0)
        bestLeg = bestLeg === 0 ? used : Math.min(bestLeg, used)
      }
    }
    return {
      name,
      points,
      darts,
      average: darts ? round2((points / darts) * 3) : 0,
      first9: f9Darts ? round2((f9Points / f9Darts) * 3) : 0,
      tons,
      tons140,
      max,
      highestFinish,
      bestLeg,
      legsWon,
      busts,
    }
  })
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Short text of the result to share in a chat. */
export function resultText(m: DartsMatch): string {
  const st = standing(m)
  const stats = matchStats(m)
  const score = m.settings.sets > 1 ? st.sets.join(' : ') + ' Sätze' : st.legs.join(' : ') + ' Legs'
  const head = `🎯 Darts ${m.settings.start} (${outName(m.settings.out)}) – ${m.players.join(' vs. ')}: ${score}`
  const lines = stats.map((s) => `${s.name}: Ø ${s.average.toFixed(1)}, 180er ${s.max}, höchstes Finish ${s.highestFinish || '–'}`)
  const win = m.winner !== undefined ? `🏆 ${m.players[m.winner]}` : 'läuft noch'
  return [head, win, ...lines].join('\n')
}

export function outName(o: OutRule): string {
  return o === 'double' ? 'Double Out' : o === 'master' ? 'Master Out' : 'Single Out'
}
