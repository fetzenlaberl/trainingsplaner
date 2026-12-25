import { principleAverages } from './club'
import { medianOf, roleCounts, valueCounts, type FormData } from './questionnaire'

// Manifest: the agreement of the players, drafted from the evaluation of the questionnaire in the style of
// the original sheet ("Absatz 1: Motivation … Erklärung"). The trainer edits every text before it is printed.
// Votes about single children (captain, room mates, command) are never part of it.

export interface ManifestSection {
  key: string
  heading: string
  body: string
}

export interface Manifest {
  /** "erarbeitet im Jänner/Februar 2024 in Eggenburg (Jürgen Fangmeyer)" */
  credit: string
  /** "Vereinbarung der Spieler des SK Eggenburg" */
  subtitle: string
  sections: ManifestSection[]
  declaration: string
  slogan: string
}

const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

export function monthYear(now: Date): string {
  return `${MONTHS[now.getMonth()]} ${now.getFullYear()}`
}

const clean = (t: string) => t.trim().replace(/\s+/g, ' ')

/** Reasons said at least twice come first; the rest follows in the order given (no duplicates, at most `max`). */
export function topReasons(reasons: string[], max = 8): string[] {
  const seen = new Map<string, { text: string; n: number }>()
  for (const r of reasons.map(clean).filter(Boolean)) {
    const k = r.toLowerCase()
    const e = seen.get(k) ?? { text: r, n: 0 }
    e.n++
    seen.set(k, e)
  }
  return [...seen.values()].sort((a, b) => b.n - a.n).slice(0, max).map((e) => e.text)
}

/** "Teamgeist (15), Kommunikation (11)": the values with the most votes. */
export function valueLine(form: FormData, max = 8): { name: string; count: number }[] {
  return valueCounts(form.answers, form.settings.values).filter((v) => v.count > 0).slice(0, max)
}

/** What the players wrote about a value (anonymous, at most `max` short answers). */
export function valueMeanings(form: FormData, value: string, max = 3): string[] {
  return form.answers
    .map((a) => clean(a.valueNotes[value] ?? ''))
    .filter((t) => t.length > 3)
    .slice(0, max)
}

export function draftManifest(form: FormData, now: Date = new Date()): Manifest {
  const { header, club, answers } = form
  const name = header.club.trim() || 'unseres Vereins'
  const sections: ManifestSection[] = []

  const reasons = topReasons(answers.flatMap((a) => a.reasons))
  sections.push({
    key: 'motivation',
    heading: 'Motivation',
    body: reasons.length
      ? `Uns motiviert: ${reasons.join('; ')}.\nWir wollen als Team erfolgreich sein und dabei auch unsere persönlichen Ziele verwirklichen. Wir identifizieren uns voll mit ${name}.`
      : `Wir wollen als Team erfolgreich sein und dabei auch unsere persönlichen Ziele verwirklichen. Wir identifizieren uns voll mit ${name}.`,
  })

  const dream = medianOf(answers.map((a) => a.dream))
  const min = medianOf(answers.map((a) => a.minimum))
  const guess = medianOf(answers.map((a) => a.guessPlace))
  const goals: string[] = ['Immer versuchen, maximale Leistung abzurufen und maximalen Punktegewinn zu erreichen.']
  const m = club.mountain
  if (m.start !== null) goals.push(`Wir starten von Platz ${m.start}${m.min !== null ? `, unser Minimalziel ist Platz ${m.min}` : ''}${m.max !== null ? ` und unser Maximalziel Platz ${m.max}` : ''}.`)
  if (dream !== null || min !== null) {
    goals.push(`Die Mannschaft strebt ${dream !== null ? `Platz ${dream}` : 'einen guten Platz'} an${min !== null ? ` und als Minimalziel Platz ${min}` : ''}.`)
  }
  if (guess !== null) goals.push(`Unser gemeinsamer Tipp für die Abschlusstabelle: Platz ${guess}.`)
  goals.push('Jeder Spieler und die Mannschaft verpflichten sich, die gemeinsamen Ziele mit absoluter Einsatzbereitschaft, Durchhaltevermögen, Zusammenhalt, Wertschätzung und Respekt zu verfolgen.')
  sections.push({ key: 'goals', heading: 'Mannschaftsziele', body: goals.join('\n') })

  const values = valueLine(form)
  const lines = values.map((v) => {
    const meanings = valueMeanings(form, v.name)
    return `${v.name} (${v.count})${meanings.length ? ` – ${meanings.join(' / ')}` : ''}`
  })
  sections.push({ key: 'values', heading: 'unsere Werte', body: lines.length ? lines.join('\n') : 'Die Werte der Mannschaft werden aus den Fragebögen ergänzt.' })

  const roles = roleCounts(answers).filter((r) => r.count > 0)
  const roleText = roles.length ? `Wir sehen uns als ausgewogene Mischung: ${roles.map((r) => `${r.count} × ${r.name}`).join(', ')}.\n` : ''
  const principlesText = club.principles.length ? `Unsere Spielprinzipien:\n${club.principles.map((p) => `${p.code}: ${p.text}`).join('\n')}` : ''
  const phil = club.coach.philosophy.trim()
  const weakest = principleAverages(answers, club.principles).filter((p) => p.average !== null).slice(0, 3)
  const focus = weakest.length ? `\nSchwerpunkte der Vorbereitung (aus eurer Selbsteinschätzung): ${weakest.map((p) => `${p.code} ${p.text}`).join('; ')}.` : ''
  if (roleText || principlesText || phil) {
    sections.push({ key: 'principles', heading: 'Struktur und Spielprinzipien', body: [roleText.trim(), phil, principlesText].filter(Boolean).join('\n') + focus })
  }

  if (club.virtues.length) {
    sections.push({ key: 'virtues', heading: 'Unsere Tugenden', body: club.virtues.map((v) => `${v.name}${v.meaning ? ` – ${v.meaning}` : ''}`).join('\n') })
  }

  return {
    credit: `erarbeitet im ${monthYear(now)}${header.club.trim() ? ` in ${header.club.trim()}` : ''}${club.coach.name.trim() ? ` (${club.coach.name.trim()})` : ''}`,
    subtitle: `Vereinbarung der Spieler ${header.club.trim() ? `des ${header.club.trim()}` : 'der Mannschaft'}${header.team.trim() ? ` – ${header.team.trim()}` : ''}`,
    sections,
    declaration: `Erklärung: Ich erkenne (${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}) die Mannschaftsziele, die gemeinsamen Werte und Spielphilosophie ${header.club.trim() ? `des ${header.club.trim()}` : 'der Mannschaft'} an, identifiziere mich mit den Inhalten und werde alles dafür tun, diese umzusetzen.`,
    slogan: club.tag.trim(),
  }
}

/** Names for the signature page: the squad, or the players who handed in a sheet. */
export function signerNames(form: FormData): string[] {
  const names = form.settings.squad.length ? form.settings.squad : form.answers.map((a) => a.player)
  return [...new Set(names.map((n) => n.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'))
}

export function manifestFromData(v: unknown): Manifest | null {
  if (!v || typeof v !== 'object') return null
  const m = v as Partial<Manifest>
  const t = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '')
  const sections = Array.isArray(m.sections)
    ? m.sections.slice(0, 12).flatMap((s) => (s && typeof s === 'object' && typeof (s as ManifestSection).body === 'string' ? [{ key: t((s as ManifestSection).key, 20), heading: t((s as ManifestSection).heading, 80), body: t((s as ManifestSection).body, 6000) }] : []))
    : []
  return sections.length ? { credit: t(m.credit, 160), subtitle: t(m.subtitle, 160), sections, declaration: t(m.declaration, 600), slogan: t(m.slogan, 80) } : null
}
