import type { PubQuiz, QuizQuestion } from './quiz'

// Quiz data stays on this device (localStorage): own questions, best results, a running pub quiz.
const KEY = 'trainingsplaner-quiz'

export interface QuizData {
  own: QuizQuestion[]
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

export function loadQuiz(): QuizData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<QuizData> | null
    if (!raw || typeof raw !== 'object') return emptyQuiz()
    const own = Array.isArray(raw.own)
      ? raw.own.filter((q): q is QuizQuestion => !!q && typeof q.q === 'string' && Array.isArray(q.answers) && q.answers.length === 4)
      : []
    const pub = raw.pub && Array.isArray(raw.pub.rounds) && Array.isArray(raw.pub.teams) && raw.pub.step ? raw.pub : null
    return {
      own,
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
      recent: Array.isArray(raw.recent) ? raw.recent.filter((x) => typeof x === 'string').slice(0, 200) : [],
      lastTeams: Array.isArray(raw.lastTeams) ? raw.lastTeams.filter((x) => typeof x === 'string') : [],
      pub,
    }
  } catch {
    return emptyQuiz()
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
