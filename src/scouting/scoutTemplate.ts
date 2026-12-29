// Template for "Im Fokus": the basic facts of players as CSV (Excel) or PDF form, to fill in and read
// in again. The same columns are used by the CSV and the PDF form. Reading never writes anything:
// it only makes a preview; known players stay untouched unless the user chooses otherwise.

import { parsePosition, parseCsvRows, detectSeparator } from '../teams/teamCsv'
import type { Position } from '../teams/team'
import { safeCell } from '../teams/tagExport'
import { rolesFromText, roleName } from './scoutRoles'
import { BUILDS, createScout, FEET, linkOk, parseBorn, parseClubSince, clubSinceText, PRIORITIES, SCOUT_POSITIONS, STATUSES, type ScoutPlayer } from './scout'
import { findKnown } from './scoutFile'
import type { ScoutDeal } from './scoutDeal'
import { careerValue, withCareerValue, type ScoutStatLine, type StatKey } from './scoutStats'

export const MAX_IMPORT_ROWS = 500

/** The fields a template can fill (a part of `ScoutPlayer`). */
/** Template columns that fill the career line "Pflichtspiele gesamt" of the statistics. */
export const STAT_COLUMNS = { careerGames: 'games', careerGoals: 'goals', careerMinutes: 'minutes', careerAssists: 'assists', careerYellow: 'yellow', careerYellowRed: 'yellowRed', careerRed: 'red' } as const satisfies Record<string, StatKey>
export type StatTemplateKey = keyof typeof STAT_COLUMNS
const isStatKey = (k: string): k is StatTemplateKey => k in STAT_COLUMNS

/** Template columns that fill the transfer data (`player.deal`). */
export const DEAL_COLUMNS = { dealPeriod: 'period', dealContract: 'contractLength', dealTrainings: 'trainingsPerWeek', dealFee: 'fee', dealSalary: 'salary', dealBonus: 'pointsBonus', dealTravel: 'travel' } as const satisfies Record<string, keyof ScoutDeal>
export type DealTemplateKey = keyof typeof DEAL_COLUMNS
const isDealKey = (k: string): k is DealTemplateKey => k in DEAL_COLUMNS

export type TemplatePatch = Partial<Record<StatTemplateKey | Exclude<DealTemplateKey, 'dealPeriod' | 'dealContract'>, number>> & Partial<Record<'dealPeriod' | 'dealContract', string>> & Partial<Pick<ScoutPlayer, 'name' | 'born' | 'club' | 'squad' | 'league' | 'height' | 'foot' | 'build' | 'positions' | 'level' | 'potential' | 'status' | 'priority' | 'strengths' | 'weaknesses' | 'availability' | 'contact' | 'links' | 'notes' | 'nationality' | 'origin' | 'highestLeague' | 'clubSince' | 'roles' | 'oefbLink' | 'tmLink' | 'videoLink'>>

export type TemplateKey = keyof TemplatePatch

export interface TemplateColumn {
  key: TemplateKey
  /** Header in the CSV and label in the PDF */
  header: string
  /** Short hint for the PDF and the instructions */
  hint: string
  example: string
  /** Other header spellings that are understood */
  aliases: string[]
  /** Long text: a multi-line field in the PDF */
  long?: boolean
}

export const TEMPLATE_COLUMNS: TemplateColumn[] = [
  { key: 'name', header: 'Name', hint: 'Pflicht', example: 'Max Muster', aliases: ['spieler', 'spielername', 'vor und nachname', 'vollstaendiger name', 'player', 'player name', 'full name'] },
  { key: 'born', header: 'Geboren', hint: 'TT.MM.JJJJ oder nur JJJJ', example: '14.03.2008', aliases: ['geburtsdatum', 'jahrgang', 'jg', 'geburtsjahr', 'born', 'geb', 'geburtstag', 'geb datum', 'geb dat', 'dob', 'birthday', 'date of birth', 'year of birth', 'jahr'] },
  { key: 'club', header: 'Verein', hint: 'aktueller Verein', example: 'SV Nordtal', aliases: ['club', 'klub', 'aktueller verein', 'vereinsname', 'verein aktuell', 'current club'] },
  { key: 'squad', header: 'Mannschaft', hint: 'z. B. U17, KM', example: 'U17', aliases: ['team', 'altersklasse', 'kader', 'age group', 'squad'] },
  { key: 'league', header: 'Liga', hint: 'Spielklasse', example: 'Landesliga', aliases: ['klasse', 'spielklasse', 'liga klasse', 'league', 'meisterschaft'] },
  { key: 'nationality', header: 'Nationalität', hint: 'z. B. Österreich', example: 'Österreich', aliases: ['nationalitaet', 'staatsbuergerschaft', 'staatsangehoerigkeit', 'nation', 'land', 'nationality'] },
  { key: 'origin', header: 'Herkunftsort', hint: 'Heimatort / Wohnort', example: 'Krems', aliases: ['herkunft', 'wohnort', 'heimatort', 'ort', 'geburtsort', 'hometown', 'residence'] },
  { key: 'highestLeague', header: 'Höchste Liga', hint: 'höchste gespielte Spielklasse', example: 'Regionalliga', aliases: ['hoechste liga', 'hoechste spielklasse', 'hoechste gespielte liga', 'highest league'] },
  { key: 'clubSince', header: 'Beim Verein seit', hint: 'MM.JJJJ oder JJJJ', example: '07.2021', aliases: ['seit', 'vereinszugehoerigkeit', 'im verein seit', 'club since', 'joined'] },
  { key: 'height', header: 'Größe (cm)', hint: '100 bis 230', example: '178', aliases: ['groesse', 'grosse', 'height', 'koerpergroesse', 'cm', 'groesse cm'] },
  { key: 'foot', header: 'Fuß', hint: 'Rechts, Links oder Beidfüßig', example: 'Rechts', aliases: ['fuss', 'starker fuss', 'foot'] },
  { key: 'build', header: 'Körperbau', hint: 'Zierlich, Schlank, Athletisch oder Kräftig', example: 'Athletisch', aliases: ['koerperbau', 'statur', 'build'] },
  { key: 'positions', header: 'Positionen', hint: 'Kürzel, die erste ist die Hauptposition (z. B. ZM, ZOM)', example: 'ZM, ZOM', aliases: ['position', 'pos', 'positionen', 'hauptposition', 'spielposition', 'positions'] },
  { key: 'roles', header: 'Spielertyp', hint: 'Rollen mit | trennen, z. B. Tiefenstürmer', example: 'Tiefenstürmer | Pressingstürmer', long: true, aliases: ['rolle', 'rollen', 'rollenprofil', 'spielertyp rolle', 'role', 'roles', 'player type'] },
  { key: 'level', header: 'Niveau', hint: '1 bis 5', example: '4', aliases: ['level', 'aktuelles niveau', 'staerke'] },
  { key: 'potential', header: 'Potenzial', hint: '1 bis 5', example: '5', aliases: ['potential', 'entwicklungspotenzial'] },
  { key: 'status', header: 'Status', hint: 'z. B. Beobachten, Interessant, Kontakt', example: 'Interessant', aliases: ['stand', 'beobachtungsstatus'] },
  { key: 'priority', header: 'Priorität', hint: 'A, B oder C', example: 'B', aliases: ['prioritaet', 'prio', 'priority'] },
  { key: 'oefbLink', header: 'ÖFB-Profil', hint: 'Web-Adresse mit https://', example: 'https://www.ofb.at/…', aliases: ['oefb', 'oefb link', 'oefb profil link', 'ofb profil', 'ofb'] },
  { key: 'tmLink', header: 'Transfermarkt-Profil', hint: 'Web-Adresse mit https://', example: 'https://www.transfermarkt.at/…', aliases: ['transfermarkt link', 'tm profil', 'tm link', 'transfermarkt profil'] },
  { key: 'videoLink', header: 'Video-/Highlight-Link', hint: 'Web-Adresse mit https://', example: 'https://www.youtube.com/…', aliases: ['video', 'video link', 'highlights', 'highlight link', 'highlight', 'video highlight link'] },
  { key: 'careerGames', header: 'Pflichtspiele Karriere', hint: 'Zahl', example: '262', aliases: ['pflichtspiele', 'spiele karriere', 'einsaetze', 'einsaetze karriere', 'appearances'] },
  { key: 'careerGoals', header: 'Pflichtspieltore Karriere', hint: 'Zahl', example: '173', aliases: ['pflichtspieltore', 'tore karriere', 'tore', 'goals'] },
  { key: 'careerMinutes', header: 'Pflichtspielminuten Karriere', hint: 'Zahl', example: '22264', aliases: ['pflichtspielminuten', 'minuten karriere', 'minuten', 'minutes'] },
  { key: 'careerAssists', header: 'Assists Karriere', hint: 'Zahl', example: '40', aliases: ['assists', 'vorlagen', 'torvorlagen'] },
  { key: 'careerYellow', header: 'Gelbe Karten Karriere', hint: 'Zahl', example: '37', aliases: ['gelbe karten', 'gelb', 'gelbe'] },
  { key: 'careerYellowRed', header: 'Gelb-Rote Karten Karriere', hint: 'Zahl', example: '4', aliases: ['gelb rote karten', 'gelb rot', 'gelbrote'] },
  { key: 'careerRed', header: 'Rote Karten Karriere', hint: 'Zahl', example: '2', aliases: ['rote karten', 'rot', 'rote'] },
  { key: 'dealPeriod', header: 'Transferperiode', hint: 'z. B. FJ 2027', example: 'FJ 2027', aliases: ['transferfenster', 'wechselperiode', 'periode'] },
  { key: 'dealContract', header: 'Vertragsdauer', hint: 'z. B. bis 06/2027', example: '1 Jahr', aliases: ['vertragslaenge', 'laufzeit', 'contract length'] },
  { key: 'dealTrainings', header: 'Trainings pro Woche', hint: 'Zahl', example: '1', aliases: ['trainings', 'trainingseinheiten', 'training pro woche', 'trainings woche'] },
  { key: 'dealFee', header: 'Ablöse (€)', hint: 'Betrag in Euro', example: '0', aliases: ['abloese', 'ablosesumme', 'abloesesumme', 'transferfee', 'fee'] },
  { key: 'dealSalary', header: 'Gehalt pro Monat (€)', hint: 'Betrag in Euro', example: '300', aliases: ['gehalt', 'gehaltsvorstellung', 'monatsgehalt', 'salary'] },
  { key: 'dealBonus', header: 'Punkteprämie (€)', hint: 'Betrag je Punkt', example: '20', aliases: ['punktepraemie', 'praemie', 'bonus'] },
  { key: 'dealTravel', header: 'Fahrtkosten je Fahrt (€)', hint: 'Betrag in Euro', example: '10', aliases: ['fahrtkosten', 'fahrtkosten fahrt', 'reisekosten', 'travel'] },
  { key: 'strengths', header: 'Stärken', hint: 'mehrere mit | trennen', example: 'Passspiel | Spielübersicht', aliases: ['staerken', 'strengths'], long: true },
  { key: 'weaknesses', header: 'Schwächen', hint: 'mehrere mit | trennen', example: 'Kopfball | schwacher linker Fuß', aliases: ['schwaechen', 'weaknesses'], long: true },
  { key: 'availability', header: 'Vertrag/Wechsel', hint: 'Vertrag, Wechselbereitschaft, Kosten', example: 'Vertrag bis 06/2027', aliases: ['vertrag', 'wechsel', 'verfuegbarkeit', 'vertrag wechsel'], long: true },
  { key: 'contact', header: 'Ansprechpartner', hint: 'nur was nötig ist', example: 'Trainer Huber', aliases: ['kontakt', 'contact', 'telefon', 'ansprechperson'], long: true },
  { key: 'links', header: 'Link', hint: 'Web-Adresse mit https://, mehrere mit |', example: 'https://example.org/max-muster', aliases: ['links', 'url', 'web', 'transfermarkt', 'profil', 'homepage', 'website'] },
  { key: 'notes', header: 'Notizen', hint: 'freier Text', example: 'Gesehen beim Turnier in Krems', aliases: ['notiz', 'bemerkung', 'bemerkungen', 'anmerkung', 'notes', 'kommentar', 'info', 'comment', 'beschreibung'], long: true },
]

const LISTS: TemplateKey[] = ['positions', 'strengths', 'weaknesses', 'links', 'roles']

/** Lower case, no accents or punctuation, no bracket part: "Größe (cm)" → "groesse". */
export const foldHeader = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const HEADER_LOOKUP = new Map<string, TemplateKey>(TEMPLATE_COLUMNS.flatMap((c) => [c.header, ...c.aliases, c.key].map((h) => [foldHeader(h), c.key] as const)))

/** Which template column a header belongs to (null = unknown). */
export const columnOfHeader = (header: string): TemplateKey | null => HEADER_LOOKUP.get(foldHeader(header)) ?? null

/** Name split over two columns (first and last name) is joined to "Vorname Nachname". */
export type NameKey = 'firstName' | 'lastName'
export type ColumnTarget = TemplateKey | NameKey
const FIRST = new Set(['vorname', 'first name', 'firstname', 'given name'])
const LAST = new Set(['nachname', 'familienname', 'zuname', 'last name', 'lastname', 'surname', 'family name'])
const targetOfHeader = (header: string): ColumnTarget | null => {
  const f = foldHeader(header)
  return columnOfHeader(header) ?? (FIRST.has(f) ? 'firstName' : LAST.has(f) ? 'lastName' : null)
}
export const targetName = (t: ColumnTarget) => (t === 'firstName' ? 'Vorname' : t === 'lastName' ? 'Nachname' : TEMPLATE_COLUMNS.find((c) => c.key === t)!.header)

// --- reading one value ---------------------------------------------------

const splitList = (v: string) =>
  v
    .split(/\s*[|\r\n]+\s*/)
    .map((x) => x.trim())
    .filter(Boolean)

/** Reads the text of one template cell into the field; returns the value or a reason it was not understood. */
function readValue(key: TemplateKey, raw: string): { value: unknown } | { problem: string } {
  const v = raw.trim()
  const col = TEMPLATE_COLUMNS.find((c) => c.key === key)!
  const bad = (why: string) => ({ problem: `${col.header} „${v.length > 40 ? `${v.slice(0, 40)}…` : v}“: ${why} – nicht übernommen.` })
  switch (key) {
    case 'name':
      return { value: v.slice(0, 80) }
    case 'club':
      return { value: v.slice(0, 80) }
    case 'squad':
      return { value: v.slice(0, 40) }
    case 'league':
      return { value: v.slice(0, 80) }
    case 'nationality':
      return { value: v.slice(0, 60) }
    case 'origin':
    case 'highestLeague':
      return { value: v.slice(0, 80) }
    case 'clubSince': {
      const since = parseClubSince(v.replace(/,0+$/, '').replace(/[ T]00:00(:00)?$/, ''))
      return since ? { value: since } : bad('nicht lesbar (MM.JJJJ oder JJJJ erwartet)')
    }
    case 'roles': {
      const { keys, unknown } = rolesFromText(v)
      return unknown.length ? bad(`unbekannt: ${unknown.join(', ')}`) : { value: keys }
    }
    case 'oefbLink':
    case 'tmLink':
    case 'videoLink':
      return linkOk(v) ? { value: v } : bad('nur eine Web-Adresse mit http:// oder https://')
    case 'careerGames':
    case 'careerGoals':
    case 'careerMinutes':
    case 'careerAssists':
    case 'careerYellow':
    case 'careerYellowRed':
    case 'careerRed': {
      const n = Number(v.replace(/[.\s]/g, '').replace(',', '.'))
      return Number.isInteger(n) && n >= 0 && n <= 100_000 ? { value: n } : bad('ganze Zahl ab 0 erwartet')
    }
    case 'dealPeriod':
      return { value: v.slice(0, 40) }
    case 'dealContract':
      return { value: v.slice(0, 60) }
    case 'dealTrainings': {
      const n = Number(v.replace(',', '.').replace(/^mind\.?\s*/i, '').replace(/\s*[x×]$/i, ''))
      return Number.isInteger(n) && n >= 0 && n <= 14 ? { value: n } : bad('Zahl von 0 bis 14 erwartet')
    }
    case 'dealFee':
    case 'dealSalary':
    case 'dealBonus':
    case 'dealTravel': {
      const n = Number(v.replace(/[€\s]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'))
      return Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? { value: Math.round(n) } : bad('Betrag in Euro erwartet')
    }
    case 'availability':
      return { value: v.slice(0, 1000) }
    case 'contact':
      return { value: v.slice(0, 500) }
    case 'notes':
      return { value: v.slice(0, 4000) }
    case 'born': {
      // Excel may turn "2008" into "2008,0" or a date into "2008-03-14 00:00:00"
      const born = parseBorn(v.replace(/,0+$/, '').replace(/[ T]00:00(:00)?$/, ''))
      return born ? { value: born } : bad('nicht lesbar (TT.MM.JJJJ oder JJJJ erwartet)')
    }
    case 'height': {
      const m = /^(\d{1,3})(?:[.,](\d+))?\s*(cm|m)?$/i.exec(v)
      if (!m) return bad('keine Zahl')
      let cm = Number(`${m[1]}${m[2] ? `.${m[2]}` : ''}`)
      if (cm < 3) cm *= 100 // "1,78" or "1,78 m"
      cm = Math.round(cm)
      return cm >= 100 && cm <= 230 ? { value: cm } : bad('muss zwischen 100 und 230 cm liegen')
    }
    case 'foot': {
      const f = foldHeader(v)
      const hit = FEET.find((x) => foldHeader(x.name) === f)?.key ?? (['r', 'rechts', 'right'].includes(f) ? 'right' : ['l', 'links', 'left'].includes(f) ? 'left' : ['beide', 'beidfuessig', 'both', 'beidbeinig'].includes(f) ? 'both' : null)
      return hit ? { value: hit } : bad('Rechts, Links oder Beidfüßig erwartet')
    }
    case 'build': {
      const f = foldHeader(v)
      const hit = BUILDS.find((x) => foldHeader(x.name) === f || x.key === f)
      return hit ? { value: hit.key } : bad('Zierlich, Schlank, Athletisch oder Kräftig erwartet')
    }
    case 'positions': {
      const out: Position[] = []
      const unknown: string[] = []
      for (const part of v.split(/[,/|\s]+/).filter(Boolean)) {
        const p = parsePosition(part)
        if (p && SCOUT_POSITIONS.includes(p)) {
          if (!out.includes(p)) out.push(p)
        } else unknown.push(part)
      }
      if (unknown.length) return bad(`unbekannt: ${unknown.join(', ')} (erlaubt: ${SCOUT_POSITIONS.join(', ')})`)
      return { value: out }
    }
    case 'level':
    case 'potential': {
      const n = Number(v.replace(',', '.'))
      return Number.isInteger(n) && n >= 1 && n <= 5 ? { value: n } : bad('1 bis 5 erwartet')
    }
    case 'status': {
      const f = foldHeader(v)
      const hit = STATUSES.find((s) => foldHeader(s.name) === f || s.key === f) ?? (f === 'gespraech' ? STATUSES.find((s) => s.key === 'talks') : undefined)
      return hit ? { value: hit.key } : bad(`erlaubt: ${STATUSES.map((s) => s.name).join(', ')}`)
    }
    case 'priority': {
      const letter = v.trim().charAt(0).toUpperCase()
      return PRIORITIES.some((p) => p.key === letter) ? { value: letter } : bad('A, B oder C erwartet')
    }
    case 'strengths':
    case 'weaknesses':
      return { value: splitList(v).map((x) => x.slice(0, 200)).slice(0, 20) }
    case 'links': {
      const links = splitList(v.replace(/\s+(?=https?:\/\/)/gi, ' | '))
      if (links.some((l) => !/^https?:\/\/\S+$/i.test(l))) return bad('nur Web-Adressen mit http:// oder https://')
      return { value: links.slice(0, 20) }
    }
  }
}

// --- reading a table -----------------------------------------------------

export interface ImportRow {
  /** Line in the file (CSV) or sheet number (PDF) for messages */
  line: number
  patch: TemplatePatch
  /** What was not understood (the rest of the row is still usable) */
  problems: string[]
  /** Already on the device (same id or same name with same year/club) */
  known: ScoutPlayer | null
  /** Another row of the same file has the same player earlier */
  duplicate: boolean
  /** Row cannot be taken (no name) */
  unusable: boolean
  /** Statistic lines read from a profile PDF (only with the profile import) */
  stats?: ScoutStatLine[]
  /** Values the profile only suggests or derives (shown as "unsicher" in the preview) */
  uncertain?: string[]
}

export interface ImportRead {
  rows: ImportRow[]
  /** Columns that were not recognised (ignored) */
  ignored: string[]
  /** The same columns with position in the file and sample values, so the user can assign them by hand (CSV only) */
  unmapped?: { index: number; header: string; samples: string[] }[]
  /** The whole file cannot be used */
  error?: string
  /** Lines or sheets without any content, left out */
  empty: number
}

/** A row of cells keyed by template column; shared by CSV and PDF. */
export function rowsFromRecords(records: { line: number; cells: Partial<Record<TemplateKey, string>> }[], existing: ScoutPlayer[]): { rows: ImportRow[]; empty: number; error?: string } {
  const rows: ImportRow[] = []
  const seen: ScoutPlayer[] = []
  let empty = 0
  for (const rec of records) {
    const filled = (Object.entries(rec.cells) as [TemplateKey, string][]).filter(([, v]) => v.trim())
    if (!filled.length) {
      empty++
      continue
    }
    if (rows.length >= MAX_IMPORT_ROWS) return { rows, empty, error: `Es werden höchstens ${MAX_IMPORT_ROWS} Spieler auf einmal eingelesen. Bitte die Datei teilen.` }
    const patch: Record<string, unknown> = {}
    const problems: string[] = []
    for (const [key, raw] of filled) {
      const r = readValue(key, raw)
      if ('problem' in r) problems.push(r.problem)
      else if (!(LISTS.includes(key) && Array.isArray(r.value) && !r.value.length)) patch[key] = r.value
    }
    const p = patch as TemplatePatch
    const unusable = !p.name?.trim()
    if (unusable) problems.unshift('Ohne Name kann der Spieler nicht übernommen werden.')
    let known: ScoutPlayer | null = null
    let duplicate = false
    if (!unusable) {
      const probe = { ...createScout('probe', 0), ...p } as ScoutPlayer
      known = findKnown(existing, probe)
      duplicate = findKnown(seen, probe) !== null
      seen.push(probe)
    }
    rows.push({ line: rec.line, patch: p, problems, known, duplicate, unusable })
  }
  return { rows, empty }
}

/** Reads the CSV text (semicolon, comma or tab; with or without BOM; lines starting with # are comments).
 *  `mapping` assigns columns the header did not reveal (index in the file → target; null = ignore). */
export function parseTemplateCsv(text: string, existing: ScoutPlayer[], mapping: Record<number, ColumnTarget | null> = {}): ImportRead {
  const clean = text.replace(/^\uFEFF/, '')
  if (!clean.trim()) return { rows: [], ignored: [], empty: 0, error: 'Die Datei ist leer.' }
  const all = parseCsvRows(clean, detectSeparator(clean)).filter((r) => !r[0]?.trim().startsWith('#'))
  // the header is the first line with a known column name; otherwise the first line with content
  let headerAt = all.findIndex((r) => r.some((c) => targetOfHeader(c)))
  if (headerAt < 0) headerAt = all.findIndex((r) => r.some((c) => c.trim()))
  if (headerAt < 0) return { rows: [], ignored: [], empty: 0, error: 'Die Datei ist leer.' }
  const header = all[headerAt]
  const targets = header.map((h, i) => (i in mapping ? mapping[i] : targetOfHeader(h)))
  const body = all.slice(headerAt + 1)
  const unmapped = header
    .map((h, index) => ({ index, header: h.trim() || `Spalte ${index + 1}`, samples: body.map((r) => (r[index] ?? '').trim()).filter(Boolean).slice(0, 2) }))
    .filter((c) => !targets[c.index] && (header[c.index].trim() || c.samples.length))
  const ignored = unmapped.map((c) => c.header)
  const records: { line: number; cells: Partial<Record<TemplateKey, string>> }[] = []
  body.forEach((row, n) => {
    if (row.every((c) => !c.trim())) return
    const cells: Partial<Record<TemplateKey, string>> = {}
    const names: Partial<Record<NameKey, string>> = {}
    targets.forEach((k, c) => {
      if (!k || row[c] === undefined) return
      if (k === 'firstName' || k === 'lastName') names[k] = row[c].trim()
      else cells[k] = row[c]
    })
    if (!cells.name?.trim() && (names.firstName || names.lastName)) cells.name = [names.firstName, names.lastName].filter(Boolean).join(' ')
    records.push({ line: headerAt + n + 2, cells })
  })
  if (!records.length) return { rows: [], ignored, unmapped, empty: 0, error: 'In der Datei steht kein Spieler (nur die Kopfzeile).' }
  const r = rowsFromRecords(records, existing)
  return { ...r, ignored, unmapped }
}

// --- writing -------------------------------------------------------------

const line = (cells: string[]) => cells.map((c) => safeCell(c)).join(';')

/** Empty CSV template with one example line (a comment: not read in). UTF-8 with BOM for Excel. */
export function templateCsv(): string {
  return (
    '﻿' +
    [
      line(TEMPLATE_COLUMNS.map((c) => c.header)),
      line(TEMPLATE_COLUMNS.map((c, i) => (i === 0 ? `# Beispiel (wird nicht eingelesen): ${c.example}` : c.example))),
    ].join('\r\n') +
    '\r\n'
  )
}

const bornText = (born: string) => (born.length === 10 ? `${born.slice(8)}.${born.slice(5, 7)}.${born.slice(0, 4)}` : born)

/** The cell text of one field of a player (the same as the template expects). */
export function cellText(p: ScoutPlayer, key: TemplateKey): string {
  switch (key) {
    case 'born':
      return bornText(p.born)
    case 'height':
      return p.height ? String(p.height) : ''
    case 'foot':
      return FEET.find((f) => f.key === p.foot)?.name ?? ''
    case 'build':
      return BUILDS.find((b) => b.key === p.build)?.name ?? ''
    case 'positions':
      return p.positions.join(', ')
    case 'clubSince':
      return p.clubSince ? clubSinceText(p.clubSince) : ''
    case 'dealPeriod':
    case 'dealContract':
    case 'dealTrainings':
    case 'dealFee':
    case 'dealSalary':
    case 'dealBonus':
    case 'dealTravel': {
      const v = p.deal?.[DEAL_COLUMNS[key]]
      return v === undefined ? '' : String(v)
    }
    case 'careerGames':
    case 'careerGoals':
    case 'careerMinutes':
    case 'careerAssists':
    case 'careerYellow':
    case 'careerYellowRed':
    case 'careerRed': {
      const v = careerValue(p.stats ?? [], STAT_COLUMNS[key])
      return v === undefined ? '' : String(v)
    }
    case 'roles':
      return (p.roles ?? []).map(roleName).join(' | ')
    case 'level':
    case 'potential':
      return p[key] ? String(p[key]) : ''
    case 'status':
      return STATUSES.find((s) => s.key === p.status)?.name ?? ''
    case 'strengths':
    case 'weaknesses':
    case 'links':
      return p[key].join(' | ')
    case 'nationality':
    case 'origin':
    case 'highestLeague':
    case 'oefbLink':
    case 'tmLink':
    case 'videoLink':
      return p[key] ?? ''
    default:
      return p[key]
  }
}

/** Own players in the template's columns: can be edited in Excel and read in again. */
export function playersToTemplateCsv(players: ScoutPlayer[]): string {
  return '﻿' + [line(TEMPLATE_COLUMNS.map((c) => c.header)), ...players.map((p) => line(TEMPLATE_COLUMNS.map((c) => cellText(p, c.key))))].join('\r\n') + '\r\n'
}

// --- taking over ---------------------------------------------------------

/** What to do with a player who is already there. */
export type KnownMode = 'skip' | 'fill' | 'overwrite'

const isEmpty = (v: unknown) => v === '' || v === null || v === undefined || v === 0 || (Array.isArray(v) && !v.length)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** The current value of a template field of a player (statistics columns: the career line). */
function valueOf(p: ScoutPlayer, k: TemplateKey): unknown {
  if (isDealKey(k)) return p.deal?.[DEAL_COLUMNS[k]]
  return isStatKey(k) ? careerValue(p.stats ?? [], STAT_COLUMNS[k]) : p[k]
}

const isIndirect = (k: string) => isStatKey(k) || isDealKey(k)

/** Puts the values of the transfer columns into `deal`. */
function withDeal(p: ScoutPlayer, patch: TemplatePatch, keys: TemplateKey[]): ScoutPlayer {
  const deal: Record<string, unknown> = { ...(p.deal ?? {}) }
  let changed = false
  for (const k of keys) if (isDealKey(k) && patch[k] !== undefined) {
    deal[DEAL_COLUMNS[k]] = patch[k]
    changed = true
  }
  return changed ? { ...p, deal: deal as ScoutDeal } : p
}

/** Fields that would change when the patch is applied to a known player. */
export function changedFields(base: ScoutPlayer, patch: TemplatePatch, mode: KnownMode): TemplateKey[] {
  if (mode === 'skip') return []
  return (Object.keys(patch) as TemplateKey[]).filter((k) => !same(valueOf(base, k), patch[k]) && (mode === 'overwrite' || isEmpty(valueOf(base, k))))
}

/** Puts the values of the statistics columns into the career line. */
function withStats(p: ScoutPlayer, patch: TemplatePatch, keys: TemplateKey[], newId: () => string): ScoutPlayer {
  let lines = p.stats ?? []
  for (const k of keys) if (isStatKey(k) && patch[k] !== undefined) lines = withCareerValue(lines, STAT_COLUMNS[k], patch[k]!, newId)
  return lines === (p.stats ?? []) ? p : { ...p, stats: lines }
}

/** A new player from a row. */
export function newFromRow(patch: TemplatePatch, id: string, now: number): ScoutPlayer {
  const plain: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(patch)) if (!isIndirect(k)) plain[k] = v
  const base = { ...createScout(id, now), ...plain, positions: patch.positions ?? [] } as ScoutPlayer
  const keys = Object.keys(patch) as TemplateKey[]
  return withDeal(withStats(base, patch, keys, () => `st-${id}`), patch, keys)
}

/** The known player with the row applied: only fields that are in the file, nothing is ever cleared. */
export function applyRow(base: ScoutPlayer, patch: TemplatePatch, mode: KnownMode, now: number): ScoutPlayer {
  const keys = changedFields(base, patch, mode)
  if (!keys.length) return base
  const next: Record<string, unknown> = { ...base, updatedAt: now }
  for (const k of keys) if (!isIndirect(k)) next[k] = patch[k]
  return withDeal(withStats(next as unknown as ScoutPlayer, patch, keys, () => `st-${base.id}`), patch, keys)
}

export const fieldName = (key: TemplateKey) => TEMPLATE_COLUMNS.find((c) => c.key === key)!.header
