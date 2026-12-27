import { HELP_FAQ } from './helpFaq'
import { HELP_SECTIONS } from './helpSections'

export interface HelpHit {
  kind: 'topic' | 'faq'
  id: string
  sectionId?: string
  title: string
  /** Short excerpt around the match */
  snippet: string
  score: number
}

function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 'ss')
    // Typing "ue" for "ü" must match too, so the digraphs collapse on both sides
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
}

function snippetOf(body: string, words: string[]): string {
  const folded = fold(body)
  const at = words.map((w) => folded.indexOf(w)).filter((i) => i >= 0)
  const start = at.length ? Math.max(0, Math.min(...at) - 30) : 0
  const cut = body.slice(start, start + 120).trim()
  return `${start > 0 ? '… ' : ''}${cut}${start + 120 < body.length ? ' …' : ''}`
}

function scoreOf(title: string, body: string, words: string[]): number | null {
  const t = fold(title)
  const b = fold(body)
  let score = 0
  for (const w of words) {
    const inTitle = t.includes(w)
    const inBody = b.includes(w)
    if (!inTitle && !inBody) return null
    score += (inTitle ? 5 : 0) + (inBody ? 1 : 0)
  }
  return score
}

/** All words must appear (umlauts folded); titles count more than text. */
export function searchHelp(query: string): HelpHit[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const hits: HelpHit[] = []
  for (const s of HELP_SECTIONS) {
    for (const t of s.topics) {
      const body = [...(t.text ?? []), ...(t.steps ?? []), t.keywords ?? '', s.title].join(' ')
      const score = scoreOf(t.title, body, words)
      if (score !== null) hits.push({ kind: 'topic', id: t.id, sectionId: s.id, title: `${s.icon} ${t.title}`, snippet: snippetOf([...(t.text ?? []), ...(t.steps ?? [])].join(' '), words), score })
    }
  }
  for (const f of HELP_FAQ) {
    const body = [...f.answer, f.keywords ?? ''].join(' ')
    const score = scoreOf(f.question, body, words)
    if (score !== null) hits.push({ kind: 'faq', id: f.id, title: `❓ ${f.question}`, snippet: snippetOf(f.answer.join(' '), words), score })
  }
  return hits.sort((a, b) => b.score - a.score)
}
