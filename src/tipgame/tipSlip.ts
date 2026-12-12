// Phase 2 of the tip game: the game master sends a "Tippschein" (tip slip) per match day as a link
// (packed into the part after "#", never sent to a server). A fellow player opens it in the app,
// tips and sends the tips back as a message with a short code; the game master pastes the
// messages and the app reads the tips (also plain lines like "Alpha - Beta 2:1" and WhatsApp exports).

import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { fromBase64Url, toBase64Url } from '../share/shareLink'
import { findTeam, kickoff, MAX_GOALS, type Score, type TipDay, type TipGame, type TipRules } from './tipGame'

const HASH_KEY = 'tippschein'
const LINK_VERSION = '1'
const CODE_PREFIX = 'TIPP1.'

export class TipSlipError extends Error {}

export interface SlipTeam {
  name: string
  short: string
  color: string
}

export interface SlipMatch {
  id: string
  home: SlipTeam
  away: SlipTeam
  date: string
  time: string
}

/** What the link carries: enough to tip without the game master's data. */
export interface TipSlip {
  game: string
  gameName: string
  day: string
  dayName: string
  rules: TipRules
  matches: SlipMatch[]
  players: { id: string; name: string }[]
  /** Joker allowed (one match counts twice) */
  joker?: boolean
}

/** What a fellow player sends back. */
export interface TipReply {
  game: string
  day: string
  /** Player id from the slip, or empty for a name typed in */
  playerId: string
  name: string
  tips: { match: string; score: Score }[]
  /** When the tips were sent (device time, "YYYY-MM-DDTHH:MM") */
  at: string
  /** Match id of the joker */
  joker?: string
}

// ---------------------------------------------------------------- slip

export function slipFromGame(game: TipGame, day: TipDay): TipSlip {
  const team = (id: string): SlipTeam => {
    const t = game.teams.find((x) => x.id === id)
    return { name: t?.name ?? '?', short: t?.short ?? '?', color: t?.color ?? '#64748b' }
  }
  return {
    game: game.id,
    gameName: game.name,
    day: day.id,
    dayName: day.name,
    rules: game.rules,
    matches: day.matches.map((m) => ({ id: m.id, home: team(m.home), away: team(m.away), date: m.date, time: m.time })),
    players: game.players.map((p) => ({ id: p.id, name: p.name })),
    ...(game.jokerOn ? { joker: true } : {}),
  }
}

const pack = (value: unknown) => toBase64Url(deflateSync(strToU8(JSON.stringify(value)), { level: 9 }))
function unpack(text: string): unknown {
  return JSON.parse(strFromU8(inflateSync(fromBase64Url(text))))
}

/** Compact arrays keep the link short (it also goes into a QR code). */
export function encodeSlipHash(slip: TipSlip): string {
  const t = (x: SlipTeam) => [x.name, x.short, x.color]
  const data = [
    slip.game,
    slip.gameName,
    slip.day,
    slip.dayName,
    [slip.rules.tendency, slip.rules.homeGoals, slip.rules.awayGoals, slip.rules.difference],
    slip.matches.map((m) => [m.id, ...t(m.home), ...t(m.away), m.date, m.time]),
    slip.players.map((p) => [p.id, p.name]),
    ...(slip.joker ? [1] : []),
  ]
  return `#${HASH_KEY}=${LINK_VERSION}.${pack(data)}`
}

export function slipUrl(slip: TipSlip, base: string): string {
  return base.replace(/#.*$/, '') + encodeSlipHash(slip)
}

export const hasSlipHash = (hash: string) => new RegExp(`^#?${HASH_KEY}=`).test(hash)

const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.slice(0, max) : '')
const int = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 20 ? v : fallback)

export function decodeSlipHash(hash: string): TipSlip {
  const match = new RegExp(`^#?${HASH_KEY}=([^.&]+)\\.([A-Za-z0-9_-]+)`).exec(hash)
  if (!match) throw new TipSlipError('Der Link enthält keinen Tippschein.')
  if (match[1] !== LINK_VERSION) throw new TipSlipError('Der Tippschein stammt aus einer neueren Version des Trainingsplaners. Bitte die App aktualisieren.')
  let data: unknown
  try {
    data = unpack(match[2])
  } catch {
    throw new TipSlipError('Der Link ist unvollständig oder beschädigt. Bitte den ganzen Link noch einmal öffnen.')
  }
  if (!Array.isArray(data) || data.length < 7 || !Array.isArray(data[4]) || !Array.isArray(data[5]) || !Array.isArray(data[6])) throw new TipSlipError('Der Tippschein ist beschädigt.')
  const [game, gameName, day, dayName, rules, matches, players] = data as [unknown, unknown, unknown, unknown, unknown[], unknown[], unknown[]]
  const team = (a: unknown[], i: number): SlipTeam => ({ name: str(a[i]), short: str(a[i + 1], 4), color: /^#[0-9a-f]{6}$/i.test(str(a[i + 2])) ? str(a[i + 2]) : '#64748b' })
  return {
    game: str(game),
    gameName: str(gameName) || 'Tippspiel',
    day: str(day),
    dayName: str(dayName),
    rules: { tendency: int(rules[0], 3), homeGoals: int(rules[1], 1), awayGoals: int(rules[2], 1), difference: int(rules[3], 0) },
    matches: matches.filter((m): m is unknown[] => Array.isArray(m) && typeof m[0] === 'string').map((m) => ({ id: m[0] as string, home: team(m, 1), away: team(m, 4), date: str(m[7], 10), time: str(m[8], 5) })),
    players: players.filter((p): p is unknown[] => Array.isArray(p) && typeof p[0] === 'string').map((p) => ({ id: p[0] as string, name: str(p[1], 80) })),
    ...(data[7] === 1 ? { joker: true } : {}),
  }
}

// ---------------------------------------------------------------- reply

export function replyCode(r: TipReply): string {
  return CODE_PREFIX + pack([r.game, r.day, r.playerId, r.name, r.at, r.tips.map((t) => [t.match, t.score.home, t.score.away]), ...(r.joker ? [r.joker] : [])])
}

function decodeReply(code: string): TipReply | null {
  try {
    const d = unpack(code)
    if (!Array.isArray(d) || d.length < 6 || !Array.isArray(d[5])) return null
    const tips = (d[5] as unknown[])
      .filter((t): t is [string, number, number] => Array.isArray(t) && typeof t[0] === 'string' && [t[1], t[2]].every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_GOALS))
      .map(([match, home, away]) => ({ match, score: { home, away } }))
    const joker = str(d[6])
    return { game: str(d[0]), day: str(d[1]), playerId: str(d[2]), name: str(d[3], 80).trim(), at: str(d[4], 16), tips, ...(joker ? { joker } : {}) }
  } catch {
    return null
  }
}

const scoreText = (s: Score) => `${s.home}:${s.away}`

/** The message a fellow player sends: readable lines for the group plus the code for the app. */
export function replyMessage(slip: TipSlip, reply: TipReply): string {
  const lines = slip.matches.flatMap((m) => {
    const t = reply.tips.find((x) => x.match === m.id)
    return t ? [`${m.home.name} – ${m.away.name} ${scoreText(t.score)}${reply.joker === m.id ? ' 🃏 Joker' : ''}`] : []
  })
  return [`🎯 Meine Tipps · ${slip.gameName} · ${slip.dayName}`, `Name: ${reply.name}`, ...lines, '', replyCode(reply)].join('\n')
}

/** Message of the game master to the group: the slip link and the deadline. */
export function slipMessage(slip: TipSlip, url: string, deadlineText: string): string {
  return [
    `🎯 ${slip.gameName} – ${slip.dayName}`,
    deadlineText ? `Tipps bitte bis ${deadlineText}!` : 'Bitte tippen!',
    '',
    ...slip.matches.map((m) => `${m.home.name} – ${m.away.name}`),
    '',
    `Tippschein öffnen: ${url}`,
    'Dort tippen und mit „Tipps senden“ hier in die Gruppe schicken.',
  ].join('\n')
}

// ---------------------------------------------------------------- reading the replies

export interface ReadTip {
  matchId: string
  score: Score
  /** Sent after the kick-off of this match */
  late: boolean
}

export interface ReadReply {
  /** Known player id, or null = new player with `name` */
  playerId: string | null
  name: string
  dayId: string
  tips: ReadTip[]
  /** When it was sent ("YYYY-MM-DDTHH:MM"), empty if unknown */
  at: string
  /** Read from a code (true) or from plain lines */
  coded: boolean
  /** Match id of the joker, `jokerLate` = set after its kick-off */
  joker?: string
  jokerLate?: boolean
}

export interface RepliesRead {
  replies: ReadReply[]
  /** Codes of another tip game */
  otherGame: number
  /** Codes that could not be read (cut off) */
  broken: number
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')

function playerFor(game: TipGame, id: string, name: string): string | null {
  if (id && game.players.some((p) => p.id === id)) return id
  const f = fold(name)
  return game.players.find((p) => fold(p.name) === f)?.id ?? null
}

const CHAT_START = /^\[?(\d{1,2})\.(\d{1,2})\.(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\]?\s*(?:[-–]\s*)?([^:]{1,60}):\s*(.*)$/
const pad = (n: number) => String(n).padStart(2, '0')

interface ChatMessage {
  sender: string
  at: string
  text: string
}

/** Splits pasted chat text into messages (WhatsApp lines "[12.09.26, 14:03] Pia: …" or "12.09.26, 14:03 - Pia: …"). */
function chatMessages(text: string): ChatMessage[] {
  const messages: ChatMessage[] = []
  let current: ChatMessage | null = null
  for (const line of text.split(/\r?\n/)) {
    const m = CHAT_START.exec(line.trim())
    if (m) {
      const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
      current = { sender: m[6].trim(), at: `${year}-${pad(+m[2])}-${pad(+m[1])}T${pad(+m[4])}:${m[5]}`, text: m[7] }
      messages.push(current)
    } else if (current) current.text += '\n' + line
    else {
      current = { sender: '', at: '', text: line }
      messages.push(current)
    }
  }
  // Pasted without chat lines: blank lines separate the messages
  if (messages.length === 1 && !messages[0].sender) return text.split(/\r?\n\s*\r?\n/).filter((t) => t.trim()).map((t) => ({ sender: '', at: '', text: t }))
  return messages
}

const LINE_SCORE = /(\d{1,2})\s*:\s*(\d{1,2})\s*$/
const JOKER_MARK = /🃏|\bjoker\b/giu

/** Plain lines "Alpha - Beta 2:1" of a message for the matches of a day. */
function plainTips(game: TipGame, day: TipDay, text: string): { matchId: string; score: Score }[] {
  const tips: { matchId: string; score: Score }[] = []
  for (const line of text.split(/\r?\n/)) {
    const raw = line.replace(JOKER_MARK, ' ')
    const sm = LINE_SCORE.exec(raw.trim())
    if (!sm) continue
    const rest = raw.trim().slice(0, sm.index)
    const parts = rest.split(/\s+(?:-|–|—|vs\.?|gegen|:)\s+/i).map((x) => x.trim())
    if (parts.length !== 2) continue
    const home = findTeam(game, parts[0])
    const away = findTeam(game, parts[1])
    const m = home && away ? day.matches.find((x) => x.home === home.id && x.away === away.id) : undefined
    if (m && !tips.some((t) => t.matchId === m.id)) tips.push({ matchId: m.id, score: { home: Math.min(MAX_GOALS, +sm[1]), away: Math.min(MAX_GOALS, +sm[2]) } })
  }
  return tips
}

/**
 * Reads tips from pasted messages: codes from the tip slip (any day of this game) and, for the
 * given day, plain lines with the sender (WhatsApp) or a "Name: …" line. The latest message per
 * player and day wins.
 */
export function readReplies(text: string, game: TipGame, day: TipDay | undefined): RepliesRead {
  const read: RepliesRead = { replies: [], otherGame: 0, broken: 0 }
  const byKey = new Map<string, ReadReply>()
  const put = (r: ReadReply) => byKey.set(`${r.playerId ?? 'new:' + fold(r.name)}|${r.dayId}`, r)
  for (const msg of chatMessages(text)) {
    const codes = [...msg.text.matchAll(/TIPP1\.([A-Za-z0-9_-]+)/g)]
    if (codes.length) {
      for (const c of codes) {
        const reply = decodeReply(c[1])
        if (!reply) {
          read.broken++
          continue
        }
        if (reply.game !== game.id) {
          read.otherGame++
          continue
        }
        const d = game.days.find((x) => x.id === reply.day)
        if (!d || !reply.name) {
          read.broken++
          continue
        }
        const at = msg.at || reply.at
        const tips = reply.tips.flatMap((t) => {
          const m = d.matches.find((x) => x.id === t.match)
          if (!m) return []
          const k = kickoff(m)
          return [{ matchId: m.id, score: t.score, late: !!at && k !== null && at >= k }]
        })
        const jm = reply.joker ? d.matches.find((x) => x.id === reply.joker) : undefined
        const jk = jm ? kickoff(jm) : null
        if (tips.length)
          put({ playerId: playerFor(game, reply.playerId, reply.name), name: reply.name, dayId: d.id, tips, at, coded: true, ...(jm ? { joker: jm.id, jokerLate: !!at && jk !== null && at >= jk } : {}) })
      }
      continue
    }
    if (!day) continue
    const tips = plainTips(game, day, msg.text)
    if (!tips.length) continue
    const nameLine = /^\s*name\s*:\s*(.+)$/im.exec(msg.text)
    const name = (nameLine?.[1] ?? msg.sender).trim().slice(0, 80)
    if (!name) continue
    const jokerLine = msg.text.split(/\r?\n/).find((l) => new RegExp(JOKER_MARK.source, 'iu').test(l))
    const jokerMatch = jokerLine ? plainTips(game, day, jokerLine)[0]?.matchId : undefined
    const jm = jokerMatch ? day.matches.find((x) => x.id === jokerMatch) : undefined
    const jk = jm ? kickoff(jm) : null
    put({
      playerId: playerFor(game, '', name),
      name,
      dayId: day.id,
      tips: tips.map((t) => {
        const m = day.matches.find((x) => x.id === t.matchId)!
        const k = kickoff(m)
        return { ...t, late: !!msg.at && k !== null && msg.at >= k }
      }),
      at: msg.at,
      coded: false,
      ...(jm ? { joker: jm.id, jokerLate: !!msg.at && jk !== null && msg.at >= jk } : {}),
    })
  }
  read.replies = [...byKey.values()]
  return read
}

/**
 * Writes the chosen replies: new names become fellow players, tips sent after kick-off only when
 * `withLate`. Returns the game and how many tips were stored.
 */
export function applyReplies(game: TipGame, replies: ReadReply[], withLate: boolean, now: number, newId: (prefix: string) => string): { game: TipGame; stored: number; added: string[] } {
  const players = [...game.players]
  const tips = { ...game.tips }
  const jokers = { ...(game.jokers ?? {}) }
  const added: string[] = []
  let stored = 0
  for (const r of replies) {
    let playerId = r.playerId
    if (!playerId) {
      const f = fold(r.name)
      playerId = players.find((p) => fold(p.name) === f)?.id ?? null
      if (!playerId) {
        playerId = newId('tp')
        players.push({ id: playerId, name: r.name })
        added.push(r.name)
      }
    }
    for (const t of r.tips) {
      if (t.late && !withLate) continue
      tips[t.matchId] = { ...(tips[t.matchId] ?? {}), [playerId]: t.score }
      stored++
    }
    if (game.jokerOn && r.joker && (!r.jokerLate || withLate)) jokers[r.dayId] = { ...(jokers[r.dayId] ?? {}), [playerId]: r.joker }
  }
  const next: TipGame = { ...game, players, tips, updatedAt: now }
  if (Object.keys(jokers).length) next.jokers = jokers
  return { game: next, stored, added }
}
