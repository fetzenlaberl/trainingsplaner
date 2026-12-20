// Scouting report of one player as PDF (A4) and the list of players as CSV for Excel.

import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { MARK_LEVELS } from '../teams/performance'
import { safeCell } from '../teams/tagExport'
import { hexRgb } from '../teams/ratingsExport'
import {
  ageText,
  areaAverage,
  AREAS,
  BUILDS,
  dateText,
  FEET,
  overallAverage,
  positionList,
  PRIORITIES,
  reportSummary,
  sortedReports,
  STATUSES,
  type ScoutPlayer,
} from './scout'
import { rolesText } from './scoutRoles'
import { dealCosts, ELIGIBILITY, euro, OUTCOMES, PIPELINE, pipelineProgress, TRIAL_STATES } from './scoutDeal'
import { fitGrade, FIT_RATINGS, gradeText, loadScenario, loadTransferWeights, principleName, SCENARIOS, TRANSFER_CRITERIA, transferGrade, weightsOf } from './scoutTransfer'
import { careerLines, derive, formCompare, sumValues, STAT_COMPETITIONS, STAT_SCOPES } from './scoutStats'
import { referenceConflicts, sortedReferences } from './scoutRefs'
import { clubSinceText } from './scout'
import { mainFit, profileName, type ProfileKey, type Weights } from './scoutFit'
import { timeText, videoLink } from './scoutVideo'

const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')
const num = (v: number | null) => (v === null ? '' : String(v).replace('.', ','))

export function scoutsCsv(players: ScoutPlayer[], today: string, own: Partial<Record<ProfileKey, Weights>>): string {
  const out = [
    line([
      'Name',
      'Alter',
      'Geboren',
      'Größe',
      'Fuß',
      'Verein',
      'Mannschaft',
      'Liga',
      'Positionen',
      'Status',
      'Priorität',
      'Niveau',
      'Potenzial',
      ...AREAS.map((a) => `Ø ${a.name}`),
      'Ø gesamt',
      'Eignung',
      'Sichtungen',
      'Ø Sichtung',
      'Zuletzt gesehen',
      'Stärken',
      'Schwächen',
      'Charakter',
      'Vertrag/Wechsel',
      'Nationalität',
      'Herkunftsort',
      'Höchste Liga',
      'Beim Verein seit',
      'Spielertyp',
      'ÖFB-Profil',
      'Transfermarkt-Profil',
      'Video-/Highlight-Link',
      'Zuletzt aktualisiert',
      'Pflichtspiele Karriere',
      'Pflichtspieltore Karriere',
      'Pflichtspielminuten Karriere',
    ]),
  ]
  for (const p of players) {
    const s = reportSummary(p)
    const fit = mainFit(p, own)
    out.push(
      line([
        p.name,
        ageText(p.born, today).split(' ')[0] || '',
        p.born.length === 10 ? dateText(p.born) : p.born,
        p.height,
        FEET.find((f) => f.key === p.foot)?.name ?? '',
        p.club,
        p.squad,
        p.league,
        p.positions.join(', '),
        STATUSES.find((x) => x.key === p.status)!.name,
        p.priority,
        p.level || '',
        p.potential || '',
        ...AREAS.map((a) => num(areaAverage(p, a.key))),
        num(overallAverage(p)),
        fit?.fit.score ? `${num(fit.fit.score)} (${profileName(fit.profile)}, ${fit.fit.coverage} % bewertet)` : '',
        s.count || '',
        num(s.average),
        s.last ? dateText(s.last) : '',
        p.strengths.join(', '),
        p.weaknesses.join(', '),
        [...p.traits, p.character].filter(Boolean).join(', '),
        p.availability,
        p.nationality ?? '',
        p.origin ?? '',
        p.highestLeague ?? '',
        p.clubSince ? clubSinceText(p.clubSince) : '',
        rolesText(p.roles ?? []),
        p.oefbLink ?? '',
        p.tmLink ?? '',
        p.videoLink ?? '',
        p.updatedAt ? dateText(new Date(p.updatedAt).toISOString().slice(0, 10)) : '',
        ...(() => {
          const c = sumValues(careerLines(p.stats ?? []))
          return [c.games ?? '', c.goals ?? '', c.minutes ?? '']
        })(),
      ]),
    )
  }
  return '﻿' + out.join('\r\n') + '\r\n'
}

export function downloadScoutsCsv(players: ScoutPlayer[], today: string, own: Partial<Record<ProfileKey, Weights>>): void {
  downloadBlob(new Blob([scoutsCsv(players, today, own)], { type: 'text/csv;charset=utf-8' }), `Spieler-im-Fokus-${today}.csv`)
}

const M = 14
const W = 210
const H = 297
const colorOf = (mark: number) => MARK_LEVELS.find((l) => l.mark === Math.round(mark))?.color ?? '#94a3b8'

/** Scouting report: profile, assessment with coloured marks, strengths, character, observations. */
export async function exportScoutPdf(p: ScoutPlayer, today: string, own: Partial<Record<ProfileKey, Weights>>): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Scouting-Bericht ${p.name}` })
  let y = M + 4
  const need = (h: number) => {
    if (y + h > H - M) {
      doc.addPage()
      y = M + 4
    }
  }
  const heading = (t: string) => {
    need(12)
    y += 2
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(t, M, y)
    y += 5.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
  }
  const para = (t: string, x = M, width = W - 2 * M) => {
    for (const l of doc.splitTextToSize(t, width) as string[]) {
      need(4.6)
      doc.text(l, x, y)
      y += 4.4
    }
  }
  const badge = (value: number | null, x: number, yy: number) => {
    if (!value) {
      doc.text('–', x + 4, yy, { align: 'center' })
      return
    }
    const [r, g, b] = hexRgb(colorOf(value))
    doc.setFillColor(r, g, b)
    doc.roundedRect(x, yy - 3.4, 8, 4.6, 0.8, 0.8, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.text(Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ','), x + 4, yy, { align: 'center' })
    doc.setTextColor(0, 0, 0)
    doc.setFont('helvetica', 'normal')
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(p.name || 'Ohne Namen', M, y)
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(`Scouting-Bericht · Stand ${dateText(today)}`, W - M, y, { align: 'right' })
  y += 7
  const facts: [string, string][] = [
    ['Alter', ageText(p.born, today) || '–'],
    ['Größe', p.height ? `${p.height} cm` : '–'],
    ['Fuß', FEET.find((f) => f.key === p.foot)?.name ?? '–'],
    ['Körperbau', BUILDS.find((b) => b.key === p.build)?.name ?? '–'],
    ['Verein', [p.club, p.squad].filter(Boolean).join(' ') || '–'],
    ['Liga', p.league || '–'],
    ['Positionen', positionList(p.positions) || '–'],
    ['Spielertyp', rolesText(p.roles ?? []) || '–'],
    ['Nationalität', p.nationality || '–'],
    ['Herkunftsort', p.origin || '–'],
    ['Höchste Liga', p.highestLeague || '–'],
    ['Beim Verein seit', p.clubSince ? clubSinceText(p.clubSince) : '–'],
    ['Aktualisiert', p.updatedAt ? dateText(new Date(p.updatedAt).toISOString().slice(0, 10)) : '–'],
    ['Status', `${STATUSES.find((s) => s.key === p.status)!.name} · Priorität ${PRIORITIES.find((x) => x.key === p.priority)!.name}`],
  ]
  facts.forEach(([k, v], i) => {
    const x = i % 2 === 0 ? M : W / 2
    if (i % 2 === 0) need(5)
    doc.setFont('helvetica', 'bold')
    doc.text(`${k}:`, x, y)
    doc.setFont('helvetica', 'normal')
    doc.text((doc.splitTextToSize(v, W / 2 - M - 22) as string[])[0], x + 22, y)
    if (i % 2 === 1) y += 5
  })
  if (p.availability) {
    doc.setFont('helvetica', 'bold')
    doc.text('Vertrag/Wechsel:', M, y)
    doc.setFont('helvetica', 'normal')
    para(p.availability, M + 30, W - 2 * M - 30)
  }

  heading('Einschätzung')
  const fit = mainFit(p, own)
  doc.text('Niveau', M, y)
  badge(p.level || null, M + 16, y)
  doc.text('Potenzial', M + 30, y)
  badge(p.potential || null, M + 48, y)
  doc.text('Ø gesamt', M + 62, y)
  badge(overallAverage(p), M + 79, y)
  if (fit?.fit.score) {
    doc.text(`Eignung ${profileName(fit.profile)}`, M + 93, y)
    badge(fit.fit.score, M + 93 + doc.getTextWidth(`Eignung ${profileName(fit.profile)}`) + 3, y)
    doc.text(`(${fit.fit.coverage} % bewertet)`, M + 93 + doc.getTextWidth(`Eignung ${profileName(fit.profile)}`) + 14, y)
  }
  y += 7
  const colW = (W - 2 * M) / 2
  const startY = y
  let maxY = y
  AREAS.forEach((a, i) => {
    const x = M + (i % 2) * colW
    if (i % 2 === 0 && i > 0) y = maxY + 2
    let yy = i % 2 === 0 ? y : y
    doc.setFont('helvetica', 'bold')
    doc.text(a.name, x, yy)
    badge(areaAverage(p, a.key), x + colW - 14, yy)
    doc.setFont('helvetica', 'normal')
    yy += 5
    for (const c of a.criteria) {
      doc.text(c.name, x + 2, yy)
      badge(p.ratings[c.key] ?? null, x + colW - 14, yy)
      yy += 5
    }
    maxY = Math.max(maxY, yy)
  })
  y = Math.max(maxY, startY) + 1
  doc.setFontSize(7.5)
  doc.text('Noten: 1 schwach · 2 unter Durchschnitt · 3 Durchschnitt · 4 gut · 5 sehr gut', M, y)
  doc.setFontSize(9)
  y += 3

  if (p.strengths.length || p.weaknesses.length) {
    heading('Stärken und Schwächen')
    const rows = Math.max(p.strengths.length, p.weaknesses.length)
    doc.setFont('helvetica', 'bold')
    doc.text('Stärken', M, y)
    doc.text('Schwächen', W / 2, y)
    doc.setFont('helvetica', 'normal')
    y += 5
    for (let i = 0; i < rows; i++) {
      need(4.6)
      if (p.strengths[i]) doc.text(`+ ${(doc.splitTextToSize(p.strengths[i], W / 2 - M - 6) as string[])[0]}`, M, y)
      if (p.weaknesses[i]) doc.text(`– ${(doc.splitTextToSize(p.weaknesses[i], W / 2 - M - 6) as string[])[0]}`, W / 2, y)
      y += 4.6
    }
  }
  if (p.traits.length || p.character) {
    heading('Charakter')
    if (p.traits.length) para(p.traits.join(' · '))
    if (p.character) para(p.character)
  }
  const reports = sortedReports(p)
  if (reports.length) {
    const s = reportSummary(p)
    heading(`Sichtungen (${s.count}×${s.minutes ? `, ${s.minutes} Min.` : ''}${s.average ? `, Ø ${String(s.average).replace('.', ',')}` : ''})`)
    for (const r of reports) {
      need(9)
      badge(r.mark || null, M, y)
      doc.setFont('helvetica', 'bold')
      doc.text(dateText(r.date), M + 10, y)
      doc.setFont('helvetica', 'normal')
      const meta = [r.match, r.position ? `als ${r.position}` : '', r.minutes !== null ? `${r.minutes} Min.` : '', r.observer ? `von ${r.observer}` : ''].filter(Boolean).join(' · ')
      doc.text((doc.splitTextToSize(meta, W - 2 * M - 32) as string[])[0] ?? '', M + 30, y)
      y += 4.6
      if (r.notes) para(r.notes, M + 10, W - 2 * M - 10)
      for (const v of r.videos ?? []) para(`Video: ${v.at ? `${timeText(v.at)} ` : ''}${v.label ? `${v.label}: ` : ''}${videoLink(v)}`, M + 10, W - 2 * M - 10)
      y += 1
    }
  }
  const fitEntries = Object.entries(p.fit ?? {})
  if (fitEntries.length) {
    const g = fitGrade(p)
    heading(`Trainer-Fit${g !== null ? ` (Ø Schulnote ${gradeText(g)})` : ''}`)
    para(fitEntries.map(([k, r]) => `${principleName(k)}: ${FIT_RATINGS.find((x) => x.key === r)?.name ?? r}`).join(' · '))
  }
  const scenario = loadScenario()
  const weights = weightsOf(scenario, loadTransferWeights())
  const tr = transferGrade(p, weights)
  if (tr.grade !== null) {
    heading(`Transfernote ${gradeText(tr.grade)} · Datenabdeckung ${tr.coverage} % · ${SCENARIOS.find((s) => s.key === scenario)?.name}`)
    para(TRANSFER_CRITERIA.map((c) => `${c.name} ${weights[c.key]} %: ${p.transferGrades?.[c.key] ?? 'offen'}`).join(' · '))
    para('Schulnoten: 1 = sehr gut, 5 = schwach. Offene Kriterien zählen nicht.')
  }
  const prog = pipelineProgress(p.pipeline)
  const d = p.deal
  if (d || prog.done > 0 || p.pipeline?.outcome || p.pipeline?.followUp) {
    heading(`Transfer (Schritt ${prog.done} von ${prog.total}${p.pipeline?.outcome ? `, ${OUTCOMES.find((o) => o.key === p.pipeline?.outcome)?.name}` : ''})`)
    if (prog.done) para(PIPELINE.map((st) => `${p.pipeline?.steps && st.key in p.pipeline.steps ? '[x]' : '[ ]'} ${st.name}`).join(' · '))
    const yn = (v?: string) => (v === 'yes' ? 'ja' : v === 'no' ? 'nein' : 'offen')
    if (d) {
      para(
        [
          `Periode ${d.period ?? 'offen'}`,
          `Vertrag ${d.contractLength ?? 'offen'}`,
          `Training ${d.trainingsPerWeek !== undefined ? `${d.trainingsMin ? 'mind. ' : ''}${d.trainingsPerWeek}× pro Woche` : 'offen'}`,
          `Individuell ${yn(d.individualTraining)}`,
          `Wintervorbereitung ${yn(d.winterPrep)}`,
          `Wechselbereitschaft ${yn(d.willingToMove)}`,
          `Sofort verfügbar ${yn(d.availableNow)}`,
          `Spielberechtigung ${ELIGIBILITY.find((e) => e.key === d.eligibility)?.name ?? 'offen'}`,
          `Probetraining ${TRIAL_STATES.find((t) => t.key === d.trial)?.name ?? 'offen'}`,
        ].join(' · '),
      )
      const c = dealCosts(d)
      para(`Ablöse ${d.fee !== undefined ? euro(d.fee) : 'offen'} · Gehalt ${d.salary !== undefined ? euro(d.salary) : 'offen'}/Monat · Punkteprämie ${d.pointsBonus !== undefined ? euro(d.pointsBonus) : 'offen'} · Fahrtkosten ${d.travel !== undefined ? euro(d.travel) : 'offen'}`)
      if (c.halfSeason !== null) para(`Kosten: Halbserie ${euro(c.halfSeason)} · Saison ${euro(c.season)} · pro geplantem Einsatz ${euro(c.perPlannedGame)}${c.perPlayedGame !== null ? ` · pro absolviertem Spiel ${euro(c.perPlayedGame)}` : ''}`)
    }
    if (p.pipeline?.followUp) para(`Wiedervorlage ${dateText(p.pipeline.followUp.date)}: ${p.pipeline.followUp.note}`)
  }
  const stats = p.stats ?? []
  if (stats.length) {
    heading('Statistik')
    const n = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? '–' : String(Number(v.toFixed(d))).replace('.', ','))
    const career = careerLines(stats)
    if (career.length) {
      const sum = sumValues(career)
      const d = derive(sum)
      para(`Karriere (Pflichtspiele): ${n(sum.games, 0)} Spiele, ${n(sum.goals, 0)} Tore, ${n(sum.minutes, 0)} Min. · Tore/Spiel ${n(d.goalsPerGame)} · Tore/90 ${n(d.goalsPer90)} · Min./Tor ${n(d.minutesPerGoal, 0)}`)
    }
    const form = formCompare(stats)
    if (form.length > 1) para(`Formvergleich (Tore/90): ${form.map((f) => `${f.label} ${n(f.goalsPer90)}`).join(' · ')}`)
    for (const scope of STAT_SCOPES) {
      for (const l of stats.filter((x) => x.scope === scope.key)) {
        const v = l.values
        const d = derive(v)
        const parts = [
          v.games !== undefined ? `${v.games} Sp.` : '',
          v.goals !== undefined ? `${v.goals} Tore` : '',
          v.assists !== undefined ? `${v.assists} Ass.` : '',
          v.minutes !== undefined ? `${v.minutes} Min.` : '',
          d.goalsPer90 !== null ? `${n(d.goalsPer90)} Tore/90` : '',
          v.yellow !== undefined || v.yellowRed !== undefined || v.red !== undefined ? `Karten ${v.yellow ?? 0}/${v.yellowRed ?? 0}/${v.red ?? 0}` : '',
        ].filter(Boolean)
        para(`${scope.name} ${l.label || ''} · ${STAT_COMPETITIONS.find((c) => c.key === l.competition)?.name}${l.kind ? ` [${l.kind}]` : ''}: ${parts.join(', ') || 'keine Zahlen'}`)
      }
    }
  }
  const refs = sortedReferences(p.references ?? [])
  if (refs.length) {
    heading(`Referenzen (${refs.length})`)
    const conflicts = referenceConflicts(refs)
    if (conflicts.length) para(`Widersprüchliche Einschätzung: ${conflicts.map((c) => `${AREAS.flatMap((a) => a.criteria).find((x) => x.key === c.criterion)?.name ?? c.criterion} (${c.low} bis ${c.high})`).join(', ')}`)
    for (const r of refs) {
      need(9)
      doc.setFont('helvetica', 'bold')
      doc.text(`[${r.kind}] ${[r.source, r.role].filter(Boolean).join(', ') || 'Referenz'}${r.date ? ` · ${dateText(r.date)}` : ''}${r.period ? ` · ${r.period}` : ''}`, M, y)
      doc.setFont('helvetica', 'normal')
      y += 4.6
      if (r.quote) para(`„${r.quote}“`, M + 4, W - 2 * M - 4)
      const abilities = Object.entries(r.criteria).map(([k, m]) => `${AREAS.flatMap((a) => a.criteria).find((x) => x.key === k)?.name ?? k}${m ? ` ${m}` : ''}`)
      if (abilities.length || r.reliability) para(`${abilities.length ? `Betrifft: ${abilities.join(', ')}` : ''}${abilities.length && r.reliability ? ' · ' : ''}${r.reliability ? `Verlässlichkeit ${r.reliability}/5` : ''}`, M + 4, W - 2 * M - 4)
      y += 1
    }
  }
  if (p.notes) {
    heading('Notizen')
    para(p.notes)
  }
  if (p.links.length) {
    heading('Links')
    for (const l of p.links) para(l)
  }
  downloadBlob(doc.output('blob'), `${fileNameFromTitle(`Scouting ${p.name || 'Spieler'}`)}.pdf`)
}
