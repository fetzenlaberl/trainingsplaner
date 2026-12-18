import type { Estimate, PubQuiz, QuizQuestion } from './quiz'
import { estimatesFrom, questionKey } from './quizImport'

// Quiz data stays on this device (localStorage): own questions, best results, a running pub quiz.
const KEY = 'trainingsplaner-quiz'

export interface QuizData {
  own: QuizQuestion[]
  /** Own estimate questions for the tie-break of the pub quiz (used instead of the built-in ones) */
  estimates?: Estimate[]
  /** Best result per number of questions, e.g. { "10": 9 }. */
  best: Record<string, number>
  /** Ids of the last asked questions (so a new game brings fresh ones first). */
  recent: string[]
  /** Team names of the last pub quiz. */
  lastTeams: string[]
  pub: PubQuiz | null
}

export function emptyQuiz(): QuizData {
  return { own: [], best: {}, recent: [], lastTeams: [], pub: null }
}

/** Checks stored or backed-up quiz data; whatever is broken falls back to empty. */
export function quizFromData(value: unknown): QuizData {
  try {
    const raw = value as Partial<QuizData> | null
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyQuiz()
    const own = Array.isArray(raw.own)
      ? raw.own.filter((q): q is QuizQuestion => !!q && typeof q.q === 'string' && Array.isArray(q.answers) && q.answers.length === 4)
      : []
    const pub = raw.pub && Array.isArray(raw.pub.rounds) && Array.isArray(raw.pub.teams) && raw.pub.step ? raw.pub : null
    const estimates = estimatesFrom(raw.estimates)
    return {
      own,
      ...(estimates.length ? { estimates } : {}),
      best: raw.best && typeof raw.best === 'object' ? Object.fromEntries(Object.entries(raw.best).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))) : {},
      recent: Array.isArray(raw.recent) ? raw.recent.filter((x) => typeof x === 'string').slice(0, 200) : [],
      lastTeams: Array.isArray(raw.lastTeams) ? raw.lastTeams.filter((x) => typeof x === 'string') : [],
      pub,
    }
  } catch {
    return emptyQuiz()
  }
}

export function loadQuiz(): QuizData {
  try {
    return quizFromData(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return emptyQuiz()
  }
}

/** Something worth keeping in a backup. */
export const hasQuizData = (d: QuizData) => d.own.length > 0 || (d.estimates?.length ?? 0) > 0 || Object.keys(d.best).length > 0 || d.pub !== null

/**
 * Backup into this device: own questions are added (same id = the one here stays), the better best
 * result counts, a running pub quiz here stays (otherwise the one from the backup).
 */
export function mergeQuiz(here: QuizData, backup: QuizData): QuizData {
  const ids = new Set(here.own.map((q) => q.id))
  const best: Record<string, number> = { ...backup.best }
  for (const [k, v] of Object.entries(here.best)) best[k] = Math.max(v, best[k] ?? 0)
  const known = new Set((here.estimates ?? []).map((e) => questionKey(e.q)))
  const estimates = [...(here.estimates ?? []), ...(backup.estimates ?? []).filter((e) => !known.has(questionKey(e.q)))]
  return {
    own: [...here.own, ...backup.own.filter((q) => !ids.has(q.id))],
    ...(estimates.length ? { estimates } : {}),
    best,
    recent: here.recent.length ? here.recent : backup.recent,
    lastTeams: here.lastTeams.length ? here.lastTeams : backup.lastTeams,
    pub: here.pub ?? backup.pub,
  }
}

export function saveQuiz(d: QuizData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}
