// A4 dossier of a player in focus: page 1 is the profile at a glance (photo, key figures, radar,
// form curve, strengths/weaknesses), page 2 and following the details (observations, trial trainings,
// statistics, references, documents). The transfer part and contact only with `confidential`.

import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { MARK_LEVELS } from '../teams/performance'
import { hexRgb } from '../teams/ratingsExport'
import { ageText, dateText, overallAverage, positionList, PRIORITIES, reportSummary, sortedReports, STATUSES, type ScoutPlayer } from './scout'
import { CHART_COLORS, formSeries, radarPoint, radarPolygon, radarValues } from './scoutChart'
import { mainFit, profileName, type ProfileKey, type Weights } from './scoutFit'
import { decisionName, sortedTrials, trialAverage } from './scoutTrial'
import { docKindOf, sortedDocs } from './scoutDocs'
import { infoKindName, referenceConflicts, sortedReferences } from './scoutRefs'
import { careerLines, derive, sumValues } from './scoutStats'
import { rolesText } from './scoutRoles'
import { dealCosts, euro } from './scoutDeal'
import { gradeText, loadScenario, loadTransferWeights, transferGrade, weightsOf } from './scoutTransfer'

const M = 14
const W = 210
const H = 297
const colorOf = (mark: number) => MARK_LEVELS.find((l) => l.mark === Math.round(mark))?.color ?? '#94a3b8'

export interface DossierOptions {
  /** Contact, contract and transfer figures */
  confidential: boolean
}

/** Text lines of the details part, without drawing (also used by the tests). */
export function dossierDetails(p: ScoutPlayer, options: DossierOptions): { title: string; lines: string[] }[] {
  const out: { title: string; lines: string[] }[] = []
  const reports = sortedReports(p)
  if (reports.length) out.push({ title: 'Sichtungen', lines: reports.slice(0, 12).map((r) => `${dateText(r.date)} · ${r.match || 'Sichtung'}${r.minutes ? ` · ${r.minutes} Min.` : ''}${r.mark ? ` · Note ${r.mark}` : ''}${r.notes ? ` – ${r.notes.replace(/\s+/g, ' ').slice(0, 160)}` : ''}`) })
  const trials = sortedTrials(p.trials ?? [])
  if (trials.length) out.push({ title: 'Probetrainings', lines: trials.map((t) => `${dateText(t.date)}${t.place ? ` · ${t.place}` : ''}${trialAverage(t) !== null ? ` · Ø ${String(trialAverage(t)).replace('.', ',')}` : ''} · ${decisionName(t.decision)}${t.notes ? ` – ${t.notes.replace(/\s+/g, ' ').slice(0, 160)}` : ''}`) })
  const career = careerLines(p.stats ?? [])
  if (career.length) {
    const v = sumValues(career)
    const d = derive(v)
    const parts = [v.games !== undefined ? `${v.games} Spiele` : '', v.minutes !== undefined ? `${v.minutes} Min.` : '', v.goals !== undefined ? `${v.goals} Tore` : '', v.assists !== undefined ? `${v.assists} Assists` : '', d.goalsPer90 !== null ? `${String(d.goalsPer90).replace('.', ',')} Tore/90` : ''].filter(Boolean)
    if (parts.length) out.push({ title: 'Statistik (Pflichtspiele, Karriere)', lines: [parts.join(' · ')] })
  }
  const refs = sortedReferences(p.references ?? [])
  if (refs.length) out.push({ title: 'Referenzen', lines: refs.slice(0, 8).map((r) => `${[r.source, r.role].filter(Boolean).join(', ') || 'Quelle offen'} (${infoKindName(r.kind)}): ${r.quote.replace(/\s+/g, ' ').slice(0, 200)}`) })
  const docs = sortedDocs(p.docs ?? [])
  if (docs.length) out.push({ title: 'Dokumente', lines: docs.map((d) => `${docKindOf(d.kind).name}: ${d.title || '–'}${d.date ? ` (${dateText(d.date)})` : ''}${d.place ? ` · ${d.place}` : ''}`) })
  if (options.confidential) {
    const lines = [p.availability && `Vertrag/Wechsel: ${p.availability}`, p.contact && `Ansprechpartner: ${p.contact}`].filter((x): x is string => !!x)
    const costs = dealCosts(p.deal)
    if (costs.halfSeason !== null) lines.push(`Kosten Halbserie ${euro(costs.halfSeason)}${costs.season !== null ? ` · Saison ${euro(costs.season)}` : ''}`)
    if (lines.length) out.push({ title: 'Transfer (vertraulich)', lines })
  }
  return out
}

export async function buildDossierPdf(p: ScoutPlayer, today: string, own: Partial<Record<ProfileKey, Weights>>, options: DossierOptions): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Dossier ${p.name}` })
  const badge = (value: number | null, x: number, y: number, text?: string) => {
    if (!value) {
      doc.text('–', x + 4, y, { align: 'center' })
      return
    }
    doc.setFillColor(...hexRgb(colorOf(value)))
    doc.roundedRect(x, y - 3.4, 9, 4.8, 0.8, 0.8, 'F')
    doc.setTextColor(255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text(text ?? (Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',')), x + 4.5, y, { align: 'center' })
    doc.setTextColor(0)
    doc.setFont('helvetica', 'normal')
  }

  // --- header with photo
  let x0 = M
  if (p.photo) {
    try {
      doc.addImage(p.photo, p.photo.startsWith('data:image/png') ? 'PNG' : p.photo.startsWith('data:image/webp') ? 'WEBP' : 'JPEG', M, M, 30, 40)
      x0 = M + 35
    } catch {
      x0 = M
    }
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text(p.name || 'Ohne Namen', x0, M + 8)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(70)
  const sub = [ageText(p.born, today), [p.club, p.squad].filter(Boolean).join(' '), p.league].filter(Boolean).join(' · ')
  if (sub) doc.text(sub, x0, M + 14)
  const pos = [positionList(p.positions), rolesText(p.roles ?? [])].filter(Boolean).join(' · ')
  if (pos) doc.text(doc.splitTextToSize(pos, W - M - x0)[0] as string, x0, M + 19.5)
  const body = [p.height ? `${p.height} cm` : '', p.nationality ?? ''].filter(Boolean).join(' · ')
  if (body) doc.text(body, x0, M + 25)
  const status = `${STATUSES.find((s) => s.key === p.status)!.name} · Priorität ${PRIORITIES.find((x) => x.key === p.priority)!.name}`
  doc.text(status, x0, M + 30.5)
  doc.setTextColor(0)

  // --- key figures
  let y = M + 38
  const fit = mainFit(p, own)
  const tg = transferGrade(p, weightsOf(...(typeof localStorage === 'undefined' ? (['', {}] as const) : ([loadScenario(), loadTransferWeights()] as const))))
  const figures: [string, number | null, string?][] = [
    ['Niveau', p.level || null],
    ['Potenzial', p.potential || null],
    ['Ø gesamt', overallAverage(p)],
    [fit ? `Eignung ${profileName(fit.profile)}` : 'Eignung', fit?.fit.score ?? null],
  ]
  if (tg.grade !== null) figures.push(['Transfernote (Schulnote)', Math.max(1, Math.min(5, 6 - tg.grade)), gradeText(tg.grade)])
  const startX = x0
  let fx = startX
  doc.setFontSize(8.5)
  for (const [label, v, t] of figures) {
    doc.text(label, fx, y)
    const w = doc.getTextWidth(label) + 1.5
    badge(v, fx + w, y, t)
    fx += w + 13
    if (fx > W - M - 30) {
      fx = startX
      y += 6
    }
  }
  y = Math.max(y + 9, M + 46)

  // --- radar and form curve
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('Profil', M, y)
  doc.text('Form (Noten der Sichtungen)', W / 2 + 4, y)
  y += 4
  const size = 76
  const cx = M + size / 2
  const cy = y + size / 2
  const radius = size / 2 - 13
  const values = radarValues(p)
  doc.setDrawColor(200)
  doc.setLineWidth(0.2)
  for (let ring = 1; ring <= 5; ring++) {
    const pts = values.map((_, i) => radarPoint(i, values.length, ring, radius, cx, cy))
    pts.forEach((pt, i) => {
      const nx = pts[(i + 1) % pts.length]
      doc.line(pt[0], pt[1], nx[0], nx[1])
    })
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  values.forEach((v, i) => {
    const [ex, ey] = radarPoint(i, values.length, 5, radius, cx, cy)
    doc.line(cx, cy, ex, ey)
    const [lx, ly] = radarPoint(i, values.length, 6.9, radius, cx, cy)
    doc.text(`${v.name}${v.value !== null ? ` ${String(v.value).replace('.', ',')}` : ''}`, lx, ly, { align: 'center' })
  })
  const poly = radarPolygon(values.map((v) => v.value), radius, cx, cy)
  if (poly) {
    const pts = poly.split(' ').map((s) => s.split(',').map(Number))
    const [r, g, b] = hexRgb(CHART_COLORS[0])
    doc.setDrawColor(r, g, b)
    doc.setLineWidth(0.7)
    pts.forEach((pt, i) => {
      const nx = pts[(i + 1) % pts.length]
      doc.line(pt[0], pt[1], nx[0], nx[1])
    })
    doc.setLineWidth(0.2)
  } else {
    doc.setTextColor(110)
    doc.text('Zu wenige Bereiche bewertet', cx, cy, { align: 'center' })
    doc.setTextColor(0)
  }
  // form curve
  const gx = W / 2 + 12
  const gw = W - M - gx
  const gh = 50
  const gy = y + 6
  doc.setDrawColor(200)
  doc.setFontSize(7.5)
  for (let m = 1; m <= 5; m++) {
    const yy = gy + gh - ((m - 1) / 4) * gh
    doc.line(gx, yy, gx + gw, yy)
    doc.text(String(m), gx - 3, yy + 1, { align: 'right' })
  }
  const form = formSeries([p])
  const pts = form.series[0].map((pt) => [gx + 2 + pt.x * (gw - 4), gy + gh - ((pt.mark - 1) / 4) * gh] as const)
  if (pts.length) {
    const [r, g, b] = hexRgb(CHART_COLORS[0])
    doc.setDrawColor(r, g, b)
    doc.setFillColor(r, g, b)
    doc.setLineWidth(0.7)
    pts.forEach((pt, i) => i > 0 && doc.line(pts[i - 1][0], pts[i - 1][1], pt[0], pt[1]))
    pts.forEach((pt) => doc.circle(pt[0], pt[1], 1, 'F'))
    doc.setLineWidth(0.2)
    doc.setTextColor(90)
    doc.text(dateText(form.from), gx, gy + gh + 5)
    if (form.to !== form.from) doc.text(dateText(form.to), gx + gw, gy + gh + 5, { align: 'right' })
    const sum = reportSummary(p)
    if (sum.average !== null) doc.text(`${sum.count}× gesehen · Ø ${String(sum.average).replace('.', ',')}`, gx, gy + gh + 10)
    doc.setTextColor(0)
  } else {
    doc.setTextColor(110)
    doc.text('Noch keine bewerteten Sichtungen', gx + gw / 2, gy + gh / 2, { align: 'center' })
    doc.setTextColor(0)
  }
  y += size + 4

  // --- strengths / weaknesses / character
  const half = (W - 2 * M - 8) / 2
  const list = (title: string, items: string[], x: number) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(title, x, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    let yy = y + 5
    for (const item of items.slice(0, 8)) {
      for (const [i, l] of (doc.splitTextToSize(item, half - 4) as string[]).entries()) {
        doc.text(i === 0 ? `• ${l}` : `  ${l}`, x, yy)
        yy += 4.4
      }
    }
    if (!items.length) {
      doc.setTextColor(110)
      doc.text('–', x, yy)
      doc.setTextColor(0)
      yy += 4.4
    }
    return yy
  }
  const endA = list('Stärken', p.strengths, M)
  const endB = list('Schwächen', p.weaknesses, M + half + 8)
  y = Math.max(endA, endB) + 3
  const extra = [p.traits.length ? `Charakter: ${p.traits.join(', ')}` : '', p.character, p.notes && `Notizen: ${p.notes}`].filter(Boolean).join('\n')
  if (extra) {
    doc.setFontSize(9)
    const lines = (doc.splitTextToSize(extra, W - 2 * M) as string[]).slice(0, Math.max(1, Math.floor((H - M - 8 - y) / 4.4)))
    doc.text(lines, M, y)
  }

  // --- details
  const details = dossierDetails(p, options)
  if (details.length) {
    doc.addPage()
    y = M + 4
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text(`${p.name || 'Ohne Namen'} – Details`, M, y)
    y += 8
    for (const section of details) {
      if (y + 14 > H - M) {
        doc.addPage()
        y = M + 4
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10.5)
      doc.text(section.title, M, y)
      y += 5.5
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      for (const line of section.lines) {
        for (const l of doc.splitTextToSize(line, W - 2 * M - 3) as string[]) {
          if (y + 5 > H - M) {
            doc.addPage()
            y = M + 4
          }
          doc.text(l, M + 3, y)
          y += 4.4
        }
        y += 1
      }
      y += 3
    }
  }
  const conflicts = referenceConflicts(p.references ?? [])
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(120)
    doc.text(`Dossier · Stand ${dateText(today)} · Seite ${i}/${pages}${conflicts.length && i === 1 ? ' · Referenzen widersprechen sich' : ''}${options.confidential ? ' · VERTRAULICH' : ''}`, M, H - 8)
    doc.setTextColor(0)
  }
  return doc.output('blob')
}

export async function downloadDossierPdf(p: ScoutPlayer, today: string, own: Partial<Record<ProfileKey, Weights>>, options: DossierOptions): Promise<void> {
  downloadBlob(await buildDossierPdf(p, today, own, options), `${fileNameFromTitle(`Dossier ${p.name || 'Spieler'}`)}.pdf`)
}
