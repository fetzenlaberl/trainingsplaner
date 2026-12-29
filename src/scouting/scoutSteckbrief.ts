// Reads a player profile PDF ("Steckbrief": running text with tables) into the same preview rows as the
// CSV/PDF template. Works on the text lines of the PDF, so it also runs without a browser. What the
// profile only derives or guesses ("abgeleitet", "vermutlich", a star in the table) is listed as uncertain,
// missing parts are simply left out.

import { linesOf, pdfTexts } from '../teams/homePlanImport'
import { rowsFromRecords, type ImportRead, type TemplateKey } from './scoutTemplate'
import type { ScoutPlayer } from './scout'
import type { ScoutStatLine, StatKey } from './scoutStats'

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Lines of one profile: footers and page breaks are removed. */
function prepare(lines: string[]): string[] {
  return lines.map(clean).filter((l) => l && !/^\d+\s*\/\s*\d+$/.test(l) && l !== '\f')
}

const HEADINGS = /^(Stammdaten|Karriere|Aktuelle Saison|Saison \d{4}\/\d{2}|Stärken und Schwächen|Stärken|Schwächen|Transfer-Einschätzung.*|Offene Fragen|Quellen)$/

const KEYS = ['Person', 'Geboren', 'Jahrgang', 'Nationalität', 'Verein', 'Liga', 'Position', 'Ausbildung', 'Auswahl', 'Stammverein', 'Größe, starker Fuß, Wohnort', 'Größe', 'Starker Fuß', 'Wohnort']

/** True when the lines look like a profile ("Steckbrief …" and a "Stammdaten" block). */
export function isSteckbrief(lines: string[]): boolean {
  const l = prepare(lines)
  return /^Steckbrief\s+\S/.test(l[0] ?? '') && l.includes('Stammdaten')
}

const POSITION_WORDS: [RegExp, string][] = [
  [/torwart|tormann/i, 'TW'],
  [/innenverteidiger/i, 'IV'],
  [/linksverteidiger|linker verteidiger/i, 'LV'],
  [/rechtsverteidiger|rechter verteidiger/i, 'RV'],
  [/defensives mittelfeld|sechser/i, 'ZDM'],
  [/offensives mittelfeld|zehner/i, 'ZOM'],
  [/linke außenbahn|links außen|linker flügel/i, 'LA'],
  [/rechte außenbahn|rechts außen|rechter flügel/i, 'RA'],
  [/stürmer|sturm|angriff/i, 'ST'],
  [/mittelfeld|achter/i, 'ZM'],
]

/** Position codes in the order the text names them. */
export function positionsFromText(text: string): string[] {
  const hits: { at: number; code: string }[] = []
  for (const [re, code] of POSITION_WORDS) {
    const m = re.exec(text)
    if (m && !hits.some((h) => h.code === code)) hits.push({ at: m.index, code })
  }
  // "Mittelfeld" inside "defensives/offensives Mittelfeld" must not count twice
  return hits.sort((a, b) => a.at - b.at).map((h) => h.code).filter((c, _, all) => !(c === 'ZM' && (all.includes('ZDM') || all.includes('ZOM'))))
}

function sections(lines: string[]) {
  const out: { name: string; lines: string[] }[] = [{ name: 'Kopf', lines: [] }]
  for (const l of lines) {
    if (HEADINGS.test(l)) out.push({ name: l, lines: [] })
    else out[out.length - 1].lines.push(l)
  }
  return out
}

/** "label: text" of a bullet, "(belegt)" dropped and "(abgeleitet)" kept. */
function bulletText(raw: string): { text: string; uncertain: boolean } {
  const uncertain = /\(abgeleitet/i.test(raw)
  const text = clean(raw.replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s*\(belegt(?:,\s*([^)]*))?\)/i, (_, extra) => (extra ? ` (${extra})` : '')).replace(/\s+:/, ':'))
  return { text, uncertain }
}

function bullets(block: string[]): string[] {
  const out: string[] = []
  for (const l of block) {
    if (/^[•·\-–]/.test(l) || !out.length) out.push(l)
    else out[out.length - 1] += ` ${l}`
  }
  return out
}

const num = (s: string) => Number(s.replace(/\./g, ''))

const COLS: [RegExp, StatKey | 'perGame'][] = [
  [/Min\.? pro Spiel/i, 'perGame'],
  [/Spiele/i, 'games'],
  [/Tore/i, 'goals'],
  [/Minuten/i, 'minutes'],
  [/Gelb/i, 'yellow'],
]

/** Column order of a table header line like "Saison Verein Spiele Minuten Min. pro Spiel Tore Gelb". */
function headerColumns(line: string): (StatKey | 'perGame')[] | null {
  if (!/^Saison\b/.test(line)) return null
  const found: { at: number; key: StatKey | 'perGame' }[] = []
  for (const [re, key] of COLS) {
    const m = re.exec(line)
    if (m) found.push({ at: m.index, key })
  }
  // "Min. pro Spiel" also contains "Spiel": drop a games hit that lies inside it
  const per = found.find((f) => f.key === 'perGame')
  const cols = found.filter((f) => !(f.key === 'games' && per && Math.abs(f.at - per.at) < 14 && f.at >= per.at))
  const keys = cols.sort((a, b) => a.at - b.at).map((c) => c.key)
  return keys.includes('games') ? keys : null
}

function statRows(lines: string[], uncertain: string[]): ScoutStatLine[] {
  const out: ScoutStatLine[] = []
  let cols: (StatKey | 'perGame')[] | null = null
  for (const raw of lines) {
    const header = headerColumns(raw)
    if (header) {
      cols = header
      continue
    }
    if (!cols || !/^\d{4}(\/\d{2}| bis \d{4})/.test(raw)) continue
    let line = raw
    let red: number | undefined
    line = line.replace(/\+\s*(\d+)\s*Rot\b/i, (_, n) => {
      red = Number(n)
      return ''
    })
    // columns from the right: as many numbers as the header has columns
    const m = new RegExp(`^(.*?)((?:\\s+\\d[\\d.]*){${cols.length}})\\s*$`).exec(clean(line))
    if (!m) continue
    const nums = m[2].trim().split(/\s+/).map(num)
    const values: Partial<Record<StatKey, number>> = {}
    cols.forEach((c, i) => {
      if (c !== 'perGame' && Number.isFinite(nums[i])) values[c] = nums[i]
    })
    if (red !== undefined) values.red = red
    const label = clean(m[1].replace(/\*/g, '')).slice(0, 40)
    const idx = out.length + 1
    out.push({ id: `st-${idx}`, scope: 'season', label, competition: 'league', kind: 'STAT', values })
    if (/\*|vermutlich|abgeleitet|\?/i.test(raw)) uncertain.push(`Statistik „${label}“: Zuordnung vom Steckbrief nur abgeleitet oder vermutet.`)
  }
  return out
}

/** One profile (lines of the PDF) → cells of the template columns plus statistic lines. */
export function steckbriefFromLines(rawLines: string[]): { cells: Partial<Record<TemplateKey, string>>; stats: ScoutStatLine[]; uncertain: string[] } {
  const lines = prepare(rawLines)
  const uncertain: string[] = []
  const cells: Partial<Record<TemplateKey, string>> = {}
  const secs = sections(lines)
  const sec = (name: RegExp) => secs.filter((s) => name.test(s.name))
  const text = (s: { lines: string[] }[]) => clean(s.flatMap((x) => x.lines).join(' '))

  cells.name = clean(lines[0].replace(/^Steckbrief\s+/, ''))

  // Stammdaten: key + value, lines without a key continue the previous value
  const facts = new Map<string, string>()
  let last = ''
  for (const l of sec(/^Stammdaten$/).flatMap((s) => s.lines)) {
    if (/^Merkmal\b/.test(l)) continue
    const key = KEYS.find((k) => l === k || l.startsWith(`${k} `))
    if (key) {
      last = key
      facts.set(key, clean(l.slice(key.length)))
    } else if (last) facts.set(last, `${facts.get(last)} ${l}`)
  }
  const fact = (...keys: string[]) => keys.map((k) => facts.get(k)).find((v) => v && !/^nicht gefunden$/i.test(v))

  const person = fact('Person')
  const bornFull = /\b(\d{2}\.\d{2}\.\d{4})\b/.exec(fact('Geboren') ?? person ?? '')?.[1]
  const bornYear = /Jahrgang\s+(\d{4})/.exec(person ?? '')?.[1] ?? /^(\d{4})\b/.exec(fact('Geboren') ?? '')?.[1]
  if (bornFull || bornYear) cells.born = bornFull ?? bornYear
  const nation = fact('Nationalität') ?? (person && /,\s*([A-ZÄÖÜ][\p{L}-]+)\s*$/u.exec(person)?.[1])
  if (nation) cells.nationality = nation

  const club = fact('Verein')
  if (club) {
    cells.club = clean(club.split(/[,;]/)[0])
    const since = /\bseit\s+(?:\d{1,2}\.)?(\d{1,2})\.(\d{4})/.exec(club)
    if (since) cells.clubSince = `${since[1].padStart(2, '0')}.${since[2]}`
  }
  const league = fact('Liga')
  if (league) cells.league = clean(league.replace(/\([^)]*\)/g, ''))
  const pos = fact('Position')
  if (pos) {
    const codes = positionsFromText(pos)
    if (codes.length) {
      cells.positions = codes.join(', ')
      uncertain.push(`Positionen „${codes.join(', ')}“ aus dem Freitext abgeleitet („${pos.slice(0, 80)}“) – die erste gilt als Hauptposition.`)
    }
  }
  const height = /(\d{3})\s*cm/.exec(fact('Größe') ?? '')?.[1]
  if (height) cells.height = height
  const foot = /(rechts|links|beidfüßig)/i.exec(fact('Starker Fuß') ?? '')?.[1]
  if (foot) cells.foot = foot

  // strengths and weaknesses
  const sw = sec(/^(Stärken|Schwächen)$/)
  for (const [name, key] of [['Stärken', 'strengths'], ['Schwächen', 'weaknesses']] as const) {
    const items = bullets(sw.filter((s) => s.name === name).flatMap((s) => s.lines)).map(bulletText).filter((b) => b.text)
    if (!items.length) continue
    cells[key] = items.map((b) => b.text.replace(/\|/g, '/')).join(' | ')
    for (const b of items) if (b.uncertain) uncertain.push(`${name === 'Stärken' ? 'Stärke' : 'Schwäche'} „${b.text.slice(0, 50)}“ ist im Steckbrief nur abgeleitet.`)
  }

  // notes: intro, assessment, criteria table and open questions
  const parts: string[] = []
  const intro = text(secs.slice(0, 1)).replace(/^\d{1,2}\.\s+\p{L}+\.?\s+\d{4}\s+[·•]\s+[^.]*?(?=[A-ZÄÖÜ])/u, '')
  const introLines = secs[0].lines.slice(1).filter((l) => !/^(Stand:\s*)?\d{1,2}\.\s*\p{L}+\.?\s+\d{4}/u.test(l) || l.length > 40)
  parts.push(clean(introLines.join(' ')) || intro)
  const assess = sec(/^Transfer-Einschätzung/)
  const crit: string[] = []
  const prose: string[] = []
  for (const l of assess.flatMap((s) => s.lines)) {
    if (/^Kriterium\b/.test(l)) continue
    const m = /^(.+?)\s+(\d|offen\b.*)$/.exec(l)
    if (m && l.length < 60 && !/^[•·]/.test(l)) crit.push(`${m[1]}: ${m[2]}`)
    else prose.push(l.replace(/^[•·]\s*/, ''))
  }
  if (prose.length) parts.push(`Einschätzung: ${clean(prose.join(' '))}`)
  if (crit.length) parts.push(`Kriterien: ${crit.join('; ')}.`)
  const open = sec(/^Offene Fragen$/).flatMap((s) => s.lines).map((l) => l.replace(/^[^\p{L}\p{N}]+/u, ''))
  if (open.length) parts.push(`Offen: ${open.join(' ')}`)
  const note = clean(parts.filter(Boolean).join(' '))
  if (note) cells.notes = note.slice(0, 4000)
  if (/probetraining/i.test(parts[0] ?? '')) {
    cells.status = 'Interessant'
    uncertain.push('Status „Interessant“ aus der Empfehlung Probetraining abgeleitet.')
  }

  // statistics: season table(s), the "Saison 2026/27" sentence and a career sentence
  const stats = statRows(lines, uncertain)
  const cur = secs.find((s) => /^Saison \d{4}\/\d{2}$/.test(s.name))
  if (cur) {
    const m = /(\d+) Spiele, (\d+) Tore, (\d[\d.]*) Minuten[^.]*?(?:und )?(\d+) Gelb/.exec(clean(cur.lines.join(' ')))
    if (m) {
      const season = cur.name.replace('Saison ', '')
      stats.unshift({ id: 'st-0', scope: 'season', label: `${season} (Gesamtzahlen)`, competition: 'league', kind: 'STAT', values: { games: Number(m[1]), goals: Number(m[2]), minutes: num(m[3]), yellow: Number(m[4]) } })
      uncertain.push(`Statistik „${season} (Gesamtzahlen)“: der Steckbrief nennt Liga und Testspiele zusammen; der Eintrag steht als Meisterschaft.`)
    }
  }
  const careerAll = clean(lines.join(' '))
  const career = /(?:Seit|Gesamt seit)\s+(\d{4}\/\d{2})[^:.]*?:\s*(\d+) Spiele,(?:\s*(\d[\d.]*) Minuten,)?\s*(\d+) Tore(?:,\s*(\d+) Gelbe)?/.exec(careerAll)
  if (career) {
    const values: Partial<Record<StatKey, number>> = { games: Number(career[2]), goals: Number(career[4]) }
    if (career[3]) values.minutes = num(career[3])
    if (career[5]) values.yellow = Number(career[5])
    stats.push({ id: 'st-c', scope: 'career', label: `Karriere seit ${career[1]}`.slice(0, 40), competition: 'mandatory', kind: 'STAT', values })
    uncertain.push(`Statistik „Karriere seit ${career[1]}“: Zeitraum und Wettbewerbe nur so, wie sie im Text stehen.`)
  }
  stats.forEach((s, i) => (s.id = `st-${i + 1}`))
  return { cells, stats, uncertain }
}

/** Several profiles → preview rows (statistics and uncertain values travel with the row). */
export function readSteckbriefe(profiles: string[][], existing: ScoutPlayer[]): ImportRead {
  const parsed = profiles.map(steckbriefFromLines)
  const read = rowsFromRecords(parsed.map((p, i) => ({ line: i + 1, cells: p.cells })), existing)
  // rows follow the records one to one (every record has a name)
  read.rows.forEach((row, i) => {
    row.stats = parsed[i].stats
    row.uncertain = parsed[i].uncertain
  })
  return { ...read, ignored: [] }
}

/** The text lines of every page of a PDF file, or null when it is not a profile. */
export async function steckbriefLines(file: File): Promise<string[] | null> {
  const pages = await pdfTexts(file)
  const lines = pages.flatMap((p) => linesOf(p))
  return isSteckbrief(lines) ? lines : null
}

/** Reads profile PDFs; files that are no profile are reported as an error. */
export async function parseSteckbriefPdfs(files: File[], existing: ScoutPlayer[]): Promise<ImportRead> {
  const profiles: string[][] = []
  for (const f of files) {
    const lines = await steckbriefLines(f)
    if (!lines) return { rows: [], ignored: [], empty: 0, error: `„${f.name}“ ist kein Steckbrief (erwartet: Überschrift „Steckbrief …“ und ein Block „Stammdaten“).` }
    profiles.push(lines)
  }
  return readSteckbriefe(profiles, existing)
}
