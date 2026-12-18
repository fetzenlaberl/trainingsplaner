// Own quiz questions from a file: CSV/text (also from Excel, with or without a header row, values in
// quotes), PDF lines or the app's own question file (JSON). Estimate questions ("Frage; Zahl") are
// for the tie-break of the pub quiz. Plus the file of all own questions and an empty template.

import type { Estimate, QuizQuestion } from './quiz'

export const QUESTION_FILE_KIND = 'trainingsplaner-quizfragen'

export interface QuestionImport {
  questions: QuizQuestion[]
  estimates: Estimate[]
  /** Lines that are neither a question nor an estimate */
  bad: string[]
  /** Questions/estimates already there (same text) and left out */
  doubles: number
}

/** Question text for comparing: lower case, no accents, letters and digits only. */
export const questionKey = (q: string) =>
  q
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')

/** Splits a CSV line; values in "…" may contain the separator, "" is a quote. */
export function splitLine(line: string, sep: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (c === '"') quoted = false
      else cur += c
    } else if (c === '"' && !cur.trim()) {
      quoted = true
      cur = ''
    } else if (c === sep) {
      out.push(cur.trim())
      cur = ''
    } else cur += c
  }
  out.push(cur.trim())
  return out
}

const sepOf = (line: string) => (line.includes('\t') ? '\t' : line.includes(';') ? ';' : line.includes('|') ? '|' : ',')

/** "2.400", "2400", "1,5", "-3" → number; null when it is not just a number. */
export function numberOf(text: string): number | null {
  const t = text.replace(/\s/g, '')
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''))
  if (/^-?\d+(,\d+)?$/.test(t)) return Number(t.replace(',', '.'))
  if (/^-?\d+\.\d+$/.test(t)) return Number(t)
  return null
}

const looksLikeHeader = (parts: string[]) => parts.some((p) => /^(frage|question)$/i.test(p)) && parts.some((p) => /richtig|antwort|falsch|answer|l[öo]sung|wert|zahl/i.test(p))

type Parsed = { cat: string; q: string; answers?: QuizQuestion['answers']; value?: number }

function fromLines(text: string): { items: Parsed[]; bad: string[] } {
  const items: Parsed[] = []
  const bad: string[] = []
  let cat = 'Eigene'
  let first = true
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('#')) {
      cat = line.replace(/^#+/, '').trim().slice(0, 40) || 'Eigene'
      continue
    }
    const parts = splitLine(line, sepOf(line)).filter(Boolean)
    if (first && looksLikeHeader(parts)) {
      first = false
      continue
    }
    first = false
    // optional category column in front: "Thema; Frage; Richtig; Falsch; Falsch; Falsch"
    const withCat = parts.length === 6 ? { cat: parts[0].slice(0, 40), rest: parts.slice(1) } : { cat, rest: parts }
    const [q, ...answers] = withCat.rest
    if (withCat.rest.length === 5 && new Set(answers.map((a) => a.toLowerCase())).size === 4) {
      items.push({ cat: withCat.cat, q, answers: answers.map((a) => a.slice(0, 120)) as QuizQuestion['answers'] })
      continue
    }
    const value = parts.length === 2 ? numberOf(parts[1]) : null
    if (value !== null && Number.isFinite(value)) {
      items.push({ cat, q: parts[0], value })
      continue
    }
    bad.push(line.slice(0, 200))
  }
  return { items, bad }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')

function fromJson(value: unknown): { items: Parsed[]; bad: string[] } | null {
  const root = value as { kind?: unknown; questions?: unknown; estimates?: unknown } | unknown[] | null
  const questions = Array.isArray(root) ? root : root && typeof root === 'object' && Array.isArray(root.questions) ? root.questions : null
  if (!questions) return null
  const items: Parsed[] = []
  const bad: string[] = []
  for (const x of questions) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const q = str(o.q ?? o.frage ?? o.question)
    const cat = (str(o.cat ?? o.thema ?? o.kategorie) || 'Eigene').slice(0, 40)
    const answers = Array.isArray(o.answers) ? o.answers.map(str) : [str(o.richtig ?? o.right), str(o.falsch1), str(o.falsch2), str(o.falsch3)]
    if (q && answers.length === 4 && answers.every(Boolean) && new Set(answers.map((a) => a.toLowerCase())).size === 4) items.push({ cat, q, answers: answers.map((a) => a.slice(0, 120)) as QuizQuestion['answers'] })
    else bad.push(q || JSON.stringify(x).slice(0, 120))
  }
  const estimates = !Array.isArray(root) && root && typeof root === 'object' && Array.isArray(root.estimates) ? root.estimates : []
  for (const x of estimates) {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const q = str(o.q ?? o.frage)
    const value = typeof o.value === 'number' ? o.value : numberOf(str(o.value ?? o.wert))
    if (q && value !== null && Number.isFinite(value)) items.push({ cat: 'Eigene', q, value })
  }
  return { items, bad }
}

/**
 * Reads questions and estimates from the text of a file (or pasted text). Questions already among
 * `existing` (same text) are left out, also doubles inside the file.
 */
export function readQuestions(text: string, existing: { own: QuizQuestion[]; estimates: Estimate[] }, makeId: () => string): QuestionImport {
  const trimmed = text.trim()
  let parsed: { items: Parsed[]; bad: string[] } | null = null
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      parsed = fromJson(JSON.parse(trimmed))
    } catch {
      parsed = null
    }
  }
  parsed ??= fromLines(text)
  const seen = new Set([...existing.own.map((q) => questionKey(q.q)), ...existing.estimates.map((e) => `#${questionKey(e.q)}`)])
  const out: QuestionImport = { questions: [], estimates: [], bad: parsed.bad, doubles: 0 }
  for (const it of parsed.items) {
    const key = it.answers ? questionKey(it.q) : `#${questionKey(it.q)}`
    if (!questionKey(it.q)) continue
    if (seen.has(key)) {
      out.doubles++
      continue
    }
    seen.add(key)
    if (it.answers) out.questions.push({ id: makeId(), cat: it.cat, q: it.q.slice(0, 300), answers: it.answers, own: true })
    else out.estimates.push({ q: it.q.slice(0, 300), value: it.value! })
  }
  return out
}

/** All own questions and estimates as a file to keep or pass on (opens again with "Datei laden"). */
export function questionFile(own: QuizQuestion[], estimates: Estimate[]): string {
  return JSON.stringify({ kind: QUESTION_FILE_KIND, version: 1, questions: own.map((q) => ({ cat: q.cat, q: q.q, answers: q.answers })), estimates }, null, 1)
}

/** Empty template for Excel (semicolons, UTF-8 with BOM so Excel shows the umlauts). */
export function templateCsv(): string {
  return (
    '﻿' +
    [
      'Thema;Frage;Richtige Antwort;Falsch 1;Falsch 2;Falsch 3',
      'Unser Verein;In welchem Jahr wurde unser Verein gegründet?;1946;1950;1932;1961',
      'Unser Verein;Wie heißt unser Platz?;Waldstadion;Seestadion;Bergarena;Flussplatz',
      '',
      '# Schätzfragen (nur Frage und Zahl – für den Gleichstand im Kantinenquiz)',
      'Wie viele Zuschauer kamen zum Derby 1998?;2400',
    ].join('\r\n') +
    '\r\n'
  )
}

/** Checked own estimates (stored or from a backup). */
export function estimatesFrom(v: unknown): Estimate[] {
  return (Array.isArray(v) ? v : []).flatMap((x) => {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    return typeof o.q === 'string' && o.q.trim() && typeof o.value === 'number' && Number.isFinite(o.value) ? [{ q: o.q.trim().slice(0, 300), value: o.value }] : []
  })
}
