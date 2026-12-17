// Football quiz: single choice (one right answer out of four). Two ways to play:
// alone on the device, or as a pub/canteen quiz ("Kantinenquiz") the host leads for teams.

export interface QuizQuestion {
  id: string
  /** Category key (see CATEGORIES) or a custom name. */
  cat: string
  q: string
  /** answers[0] is right; the others are wrong. Shown shuffled. */
  answers: [string, string, string, string]
  /** Own question (typed in or pasted). */
  own?: boolean
}

/** A question as shown: answers in a fixed random order, `right` = index of the right one. */
export interface ShownQuestion {
  id: string
  cat: string
  q: string
  options: string[]
  right: number
}

/** Estimate question for a tie (closest guess wins). */
export interface Estimate {
  q: string
  value: number
}

export class QuizError extends Error {}

export type Rng = () => number

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function show(q: QuizQuestion, rng: Rng): ShownQuestion {
  const order = shuffle([0, 1, 2, 3], rng)
  return { id: q.id, cat: q.cat, q: q.q, options: order.map((i) => q.answers[i]), right: order.indexOf(0) }
}

/** Picks `count` questions from the chosen categories (all if none), avoiding the recently asked ones when possible. */
export function pick(all: QuizQuestion[], cats: string[], count: number, rng: Rng, recent: string[] = []): QuizQuestion[] {
  const pool = cats.length ? all.filter((q) => cats.includes(q.cat)) : all
  const seen = new Set(recent)
  const fresh = shuffle(pool.filter((q) => !seen.has(q.id)), rng)
  const old = shuffle(pool.filter((q) => seen.has(q.id)), rng)
  return [...fresh, ...old].slice(0, Math.max(0, count))
}

// ---------- Own questions ----------

/**
 * Reads own questions from text, one per line: "Frage; Richtig; Falsch; Falsch; Falsch"
 * (also | or Tab). A line "# Kategorie" sets the category for the lines below.
 */
export function parseQuestions(text: string, makeId: () => string): { questions: QuizQuestion[]; bad: string[] } {
  const questions: QuizQuestion[] = []
  const bad: string[] = []
  let cat = 'Eigene'
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('#')) {
      cat = line.replace(/^#+/, '').trim().slice(0, 40) || 'Eigene'
      continue
    }
    const sep = line.includes('\t') ? '\t' : line.includes('|') ? '|' : ';'
    const parts = line.split(sep).map((p) => p.trim()).filter(Boolean)
    if (parts.length !== 5 || new Set(parts.slice(1).map((p) => p.toLowerCase())).size !== 4) {
      bad.push(line)
      continue
    }
    questions.push({ id: makeId(), cat, q: parts[0].slice(0, 300), answers: parts.slice(1).map((p) => p.slice(0, 120)) as QuizQuestion['answers'], own: true })
  }
  return { questions, bad }
}

export function questionsToText(list: QuizQuestion[]): string {
  const out: string[] = []
  let cat = ''
  for (const q of list) {
    if (q.cat !== cat) {
      cat = q.cat
      out.push(`# ${cat}`)
    }
    out.push([q.q, ...q.answers].join('; '))
  }
  return out.join('\n')
}

// ---------- Playing alone ----------

export interface SoloGame {
  questions: ShownQuestion[]
  /** Chosen option per question (-1 = time ran out); shorter while playing. */
  picks: number[]
  /** Seconds per question; 0 = no clock. */
  seconds: number
  startedAt: number
}

export function soloScore(g: SoloGame): number {
  return g.picks.filter((p, i) => p === g.questions[i]?.right).length
}

/** Longest run of right answers. */
export function bestStreak(g: SoloGame): number {
  let best = 0
  let run = 0
  g.picks.forEach((p, i) => {
    run = p === g.questions[i]?.right ? run + 1 : 0
    best = Math.max(best, run)
  })
  return best
}

export function soloVerdict(score: number, total: number): string {
  const share = total ? score / total : 0
  if (share === 1) return 'Weltklasse – alles richtig! 🏆'
  if (share >= 0.8) return 'Champions-League-Niveau! ⭐'
  if (share >= 0.6) return 'Starke Leistung, Stammplatz! 💪'
  if (share >= 0.4) return 'Solide – Luft nach oben. 👍'
  return 'Ab auf die Trainingsplatz-Bank. 😉'
}

// ---------- Pub / canteen quiz ----------

export interface PubRound {
  name: string
  questions: ShownQuestion[]
}

export interface PubQuiz {
  id: string
  createdAt: number
  teams: string[]
  rounds: PubRound[]
  /** Joker: each team doubles the points of one round it picks. */
  joker: boolean
  /** team index → round index with the joker. */
  jokers: Record<number, number>
  /** question id → team indexes that answered right. */
  marks: Record<string, number[]>
  estimate?: Estimate
  /** team index → guess for the estimate question. */
  guesses: Record<number, number>
  /** Where the host is. */
  step: { round: number; index: number; phase: 'ask' | 'reveal' | 'table' | 'final' }
}

export interface PubSetup {
  teams: string[]
  rounds: number
  perRound: number
  /** One category per round (cycled); empty = mixed. */
  cats: string[]
  joker: boolean
}

export function catName(cat: string): string {
  return CATEGORIES.find((c) => c.key === cat)?.name ?? cat
}

export function createPubQuiz(id: string, setup: PubSetup, all: QuizQuestion[], estimates: Estimate[], rng: Rng, now: number): PubQuiz {
  const teams = setup.teams.map((t) => t.trim().slice(0, 40)).filter(Boolean)
  if (teams.length < 1) throw new QuizError('Mindestens ein Team eintragen.')
  if (teams.length > 20) throw new QuizError('Höchstens 20 Teams.')
  const rounds: PubRound[] = []
  const used: string[] = []
  for (let r = 0; r < Math.max(1, Math.min(10, setup.rounds)); r += 1) {
    const cat = setup.cats.length ? setup.cats[r % setup.cats.length] : ''
    const qs = pick(all.filter((q) => !used.includes(q.id)), cat ? [cat] : [], setup.perRound, rng)
    if (qs.length === 0) break
    used.push(...qs.map((q) => q.id))
    rounds.push({ name: cat ? catName(cat) : 'Gemischt', questions: qs.map((q) => show(q, rng)) })
  }
  if (rounds.length === 0) throw new QuizError('Für diese Auswahl gibt es keine Fragen.')
  return {
    id,
    createdAt: now,
    teams,
    rounds,
    joker: setup.joker,
    jokers: {},
    marks: {},
    estimate: estimates.length ? estimates[Math.floor(rng() * estimates.length)] : undefined,
    guesses: {},
    step: { round: 0, index: 0, phase: 'ask' },
  }
}

export function toggleMark(p: PubQuiz, qid: string, team: number): PubQuiz {
  const now = p.marks[qid] ?? []
  const next = now.includes(team) ? now.filter((t) => t !== team) : [...now, team].sort((a, b) => a - b)
  return { ...p, marks: { ...p.marks, [qid]: next } }
}

export function setJoker(p: PubQuiz, team: number, round: number | null): PubQuiz {
  const jokers = { ...p.jokers }
  if (round === null) delete jokers[team]
  else jokers[team] = round
  return { ...p, jokers }
}

export function roundPoints(p: PubQuiz, round: number, team: number): number {
  const base = p.rounds[round].questions.filter((q) => (p.marks[q.id] ?? []).includes(team)).length
  return p.joker && p.jokers[team] === round ? base * 2 : base
}

export interface PubRow {
  team: number
  name: string
  perRound: number[]
  total: number
  place: number
  guess?: number
}

/** Standings after the rounds up to `upTo` (inclusive). A tie is split by the estimate (closest guess) when given. */
export function pubTable(p: PubQuiz, upTo = p.rounds.length - 1): PubRow[] {
  const rows = p.teams.map((name, team) => {
    const perRound = p.rounds.map((_, r) => (r <= upTo ? roundPoints(p, r, team) : 0))
    return { team, name, perRound, total: perRound.reduce((s, n) => s + n, 0), place: 0, guess: p.guesses[team] }
  })
  const off = (r: PubRow) => (p.estimate && r.guess !== undefined ? Math.abs(r.guess - p.estimate.value) : Infinity)
  rows.sort((a, b) => b.total - a.total || off(a) - off(b) || a.team - b.team)
  rows.forEach((r, i) => {
    const prev = rows[i - 1]
    r.place = prev && prev.total === r.total && off(prev) === off(r) ? prev.place : i + 1
  })
  return rows
}

/** Teams tied for first place (estimate question needed). */
export function tiedForFirst(p: PubQuiz): number[] {
  const rows = pubTable({ ...p, guesses: {} })
  return rows.filter((r) => r.total === rows[0]?.total).map((r) => r.team)
}

/** Next step for the host: ask all questions of a round, then reveal them one by one, then the table. */
export function nextStep(p: PubQuiz): PubQuiz['step'] {
  const { round, index, phase } = p.step
  const n = p.rounds[round].questions.length
  if (phase === 'ask') return index + 1 < n ? { round, index: index + 1, phase } : { round, index: 0, phase: 'reveal' }
  if (phase === 'reveal') return index + 1 < n ? { round, index: index + 1, phase } : { round, index: 0, phase: 'table' }
  if (phase === 'table') return round + 1 < p.rounds.length ? { round: round + 1, index: 0, phase: 'ask' } : { round, index: 0, phase: 'final' }
  return p.step
}

export function prevStep(p: PubQuiz): PubQuiz['step'] {
  const { round, index, phase } = p.step
  const n = p.rounds[round].questions.length
  if (index > 0) return { round, index: index - 1, phase }
  if (phase === 'reveal') return { round, index: n - 1, phase: 'ask' }
  if (phase === 'table') return { round, index: n - 1, phase: 'reveal' }
  if (phase === 'final') return { round, index: 0, phase: 'table' }
  if (round > 0) return { round: round - 1, index: 0, phase: 'table' }
  return p.step
}

/** Standings as a chat message. */
export function pubText(p: PubQuiz): string {
  const rows = pubTable(p)
  return ['⚽ Fußballquiz – Endstand', ...rows.map((r) => `${r.place}. ${r.name} – ${r.total} Punkte`)].join('\n')
}

/** Questions and answers of the quiz for the host to print or send (answer key). */
export function answerKey(p: PubQuiz): string {
  const letters = 'ABCD'
  return p.rounds
    .map((r, ri) =>
      [`Runde ${ri + 1}: ${r.name}`, ...r.questions.map((q, qi) => `${qi + 1}. ${q.q}\n   ${q.options.map((o, i) => `${letters[i]}) ${o}`).join('   ')}\n   ✔ ${letters[q.right]}) ${q.options[q.right]}`)].join('\n'),
    )
    .join('\n\n')
}

/** Categories in use: built-in ones first, then the names of own questions. */
export function categoryKeys(all: QuizQuestion[]): string[] {
  const seen: string[] = []
  for (const q of all) if (!seen.includes(q.cat)) seen.push(q.cat)
  return seen
}

export const CATEGORIES: { key: string; name: string }[] = [
  { key: 'wm', name: 'Weltmeisterschaften' },
  { key: 'em', name: 'Europameisterschaften' },
  { key: 'europa', name: 'Europapokal' },
  { key: 'at', name: 'Österreich' },
  { key: 'de', name: 'Bundesliga' },
  { key: 'regeln', name: 'Regeln' },
  { key: 'legenden', name: 'Stars & Legenden' },
  { key: 'taktik', name: 'Trainer & Taktik' },
]
