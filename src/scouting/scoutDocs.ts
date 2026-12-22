// "Dokumente" for a player in focus: a filing list of contracts, reports, videos, statistics extracts …
// Only the entry is kept (title, kind, date, link or place of storage); the files themselves stay where
// they are (cloud, e-mail, folder), so the device storage and the backup stay small.

export type DocKind = 'contract' | 'report' | 'video' | 'stats' | 'medical' | 'consent' | 'other'

export const DOC_KINDS: { key: DocKind; name: string; icon: string }[] = [
  { key: 'contract', name: 'Vertrag / Vereinbarung', icon: '📝' },
  { key: 'report', name: 'Bericht / Gutachten', icon: '📄' },
  { key: 'video', name: 'Video', icon: '🎬' },
  { key: 'stats', name: 'Statistik / Verbandsauszug', icon: '📊' },
  { key: 'medical', name: 'Medizinisch', icon: '🩺' },
  { key: 'consent', name: 'Einverständnis / Freigabe', icon: '✍' },
  { key: 'other', name: 'Sonstiges', icon: '📎' },
]

export interface ScoutDoc {
  id: string
  title: string
  kind: DocKind
  /** JJJJ-MM-TT or '' */
  date: string
  /** Web link (http/https) or '' */
  url: string
  /** Where the original is (e.g. "Ordner Scouting, Büro") */
  place: string
  note: string
  /** Valid until JJJJ-MM-TT or '' (e.g. consent, medical check) */
  until: string
}

export const MAX_DOCS = 60

export const docKindOf = (key: DocKind) => DOC_KINDS.find((k) => k.key === key) ?? DOC_KINDS[DOC_KINDS.length - 1]

export function createDoc(id: string, today: string): ScoutDoc {
  return { id, title: '', kind: 'other', date: today, url: '', place: '', note: '', until: '' }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '')

/** Checked documents (for loading and files). */
export function docsFrom(value: unknown): ScoutDoc[] {
  const out: ScoutDoc[] = []
  for (const d of Array.isArray(value) ? value : []) {
    if (!isRecord(d) || typeof d.id !== 'string' || !d.id || out.length >= MAX_DOCS || out.some((x) => x.id === d.id)) continue
    out.push({
      id: d.id,
      title: text(d.title, 120),
      kind: DOC_KINDS.some((k) => k.key === d.kind) ? (d.kind as DocKind) : 'other',
      date: day(d.date),
      url: typeof d.url === 'string' && d.url.length <= 500 && /^https?:\/\/\S+$/i.test(d.url) ? d.url : '',
      place: text(d.place, 120),
      note: text(d.note, 1000),
      until: day(d.until),
    })
  }
  return out
}

/** Newest first; without date last. */
export const sortedDocs = (list: ScoutDoc[]): ScoutDoc[] => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))

/** Documents whose validity ended before `today` or ends within `soonDays` days. */
export function docsExpiring(list: ScoutDoc[], today: string, soonDays = 30): { doc: ScoutDoc; days: number }[] {
  const t = Date.parse(`${today}T00:00:00Z`)
  return list
    .filter((d) => d.until)
    .map((doc) => ({ doc, days: Math.round((Date.parse(`${doc.until}T00:00:00Z`) - t) / 86400000) }))
    .filter((x) => x.days <= soonDays)
    .sort((a, b) => a.days - b.days)
}
