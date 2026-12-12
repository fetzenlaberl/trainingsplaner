// "Zuletzt benutzt" in the template windows: the last few templates a drill was started from
// (kept on this device only).

const STORAGE_KEY = 'trainingsplaner.recentTemplates'
export const MAX_RECENT = 6

export type TemplateKind = 'size' | 'overview' | 'variant' | 'ypass' | 'extra' | 'fango'

export interface RecentTemplate {
  kind: TemplateKind
  key: string
  name: string
  hint: string
}

const KINDS: TemplateKind[] = ['size', 'overview', 'variant', 'ypass', 'extra', 'fango']

export function parseRecent(value: unknown): RecentTemplate[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(
      (v): v is RecentTemplate =>
        typeof v === 'object' && v !== null && KINDS.includes((v as RecentTemplate).kind) && typeof (v as RecentTemplate).key === 'string' && typeof (v as RecentTemplate).name === 'string',
    )
    .map((v) => ({ kind: v.kind, key: v.key, name: v.name, hint: typeof v.hint === 'string' ? v.hint : '' }))
    .slice(0, MAX_RECENT)
}

/** The list with this template first (no duplicates). */
export function withRecent(list: RecentTemplate[], t: RecentTemplate): RecentTemplate[] {
  return [t, ...list.filter((r) => !(r.kind === t.kind && r.key === t.key))].slice(0, MAX_RECENT)
}

export function loadRecentTemplates(): RecentTemplate[] {
  try {
    return parseRecent(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'))
  } catch {
    return []
  }
}

export function rememberTemplate(t: RecentTemplate): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withRecent(loadRecentTemplates(), t)))
  } catch {
    // Not important: the list just stays as it was.
  }
}

/** Search in template names and hints (all words must appear). */
export function matchesTemplate(t: { name: string; hint?: string }, query: string): boolean {
  const words = query.toLocaleLowerCase('de').split(/\s+/).filter(Boolean)
  const text = `${t.name} ${t.hint ?? ''}`.toLocaleLowerCase('de')
  return words.every((w) => text.includes(w))
}
