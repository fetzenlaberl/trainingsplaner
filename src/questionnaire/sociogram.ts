import type { Answer, FormData } from './questionnaire'

// Sociogram of the squad from the answers about room mates, command and captain.
// Only for the trainer team: it shows who is chosen by whom, so it never goes into a PDF or the manifest.

export type EdgeKind = 'room' | 'command' | 'captain'

export interface Edge {
  from: string
  to: string
  kind: EdgeKind
}

export interface Votes {
  name: string
  room: number
  command: number
  captain: number
  total: number
  /** Whether the name belongs to the squad or to a player who handed in a sheet */
  known: boolean
}

export interface Sociogram {
  nodes: string[]
  edges: Edge[]
  votes: Votes[]
  /** Pairs who chose each other as room mates */
  mutualRoom: [string, string][]
  /** Players nobody chose for anything */
  unchosen: string[]
  /** Names that were typed but are in no list (typos or players outside the squad) */
  unknown: string[]
}

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** The listed name a typed name stands for: exact match, else a unique first name / prefix match. */
export function matchName(typed: string, names: string[]): string | null {
  const k = key(typed)
  if (!k) return null
  const exact = names.find((n) => key(n) === k)
  if (exact) return exact
  const part = names.filter((n) => key(n).startsWith(`${k} `) || key(n).startsWith(k) || key(n).split(' ').includes(k))
  return part.length === 1 ? part[0] : null
}

export function buildSociogram(form: FormData): Sociogram {
  const listed = [...new Set([...form.settings.squad, ...form.answers.map((a) => a.player)].map((n) => n.trim()).filter(Boolean))]
  const edges: Edge[] = []
  const unknown = new Set<string>()
  const extra = new Set<string>()

  const add = (from: Answer, typed: string, kind: EdgeKind) => {
    if (!typed.trim()) return
    const target = matchName(typed, listed)
    const to = target ?? typed.trim()
    if (!target) {
      unknown.add(typed.trim())
      extra.add(to)
    }
    const me = matchName(from.player, listed) ?? from.player.trim()
    if (key(me) === key(to)) return
    if (!edges.some((e) => e.from === me && e.to === to && e.kind === kind)) edges.push({ from: me, to, kind })
  }
  for (const a of form.answers) {
    a.roommates.forEach((n) => add(a, n, 'room'))
    a.commanders.forEach((n) => add(a, n, 'command'))
    ;[a.captain, a.captain2].forEach((n) => add(a, n, 'captain'))
  }

  const nodes = [...listed, ...extra]
  const votes: Votes[] = nodes.map((name) => {
    const count = (k: EdgeKind) => edges.filter((e) => e.to === name && e.kind === k).length
    const room = count('room')
    const command = count('command')
    const captain = count('captain')
    return { name, room, command, captain, total: room + command + captain, known: !extra.has(name) }
  })
  votes.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'de'))

  const mutualRoom: [string, string][] = []
  const rooms = edges.filter((e) => e.kind === 'room')
  for (const e of rooms) if (e.from < e.to && rooms.some((o) => o.from === e.to && o.to === e.from)) mutualRoom.push([e.from, e.to])

  return {
    nodes,
    edges,
    votes,
    mutualRoom,
    unchosen: votes.filter((v) => v.known && v.total === 0).map((v) => v.name),
    unknown: [...unknown],
  }
}

/** Places `n` nodes on a circle (0–1 coordinates), the first one at the top. */
export function circleLayout(n: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, n)
    return { x: 0.5 + 0.42 * Math.cos(a), y: 0.5 + 0.42 * Math.sin(a) }
  })
}
