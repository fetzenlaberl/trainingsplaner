import { downloadBlob } from '../export/download'
import { Flow, MARGIN, PAGE_H, PAGE_W, drawPitch, markText, titleBlock } from './pdfParts'
import { ROLES, medianOf, type Answer, type FormData } from './questionnaire'

const text = (s: string) => s.trim() || '–'

/** What goes into one player's agreement (kept apart from the drawing so it can be tested). Nothing about other children. */
export function agreementLines(form: FormData, a: Answer): { heading: string; body: string }[] {
  const { club, settings } = form
  const dream = medianOf(form.answers.map((x) => x.dream))
  const min = medianOf(form.answers.map((x) => x.minimum))
  const m = club.mountain
  const team: string[] = []
  if (m.start !== null) team.push(`Ausgangsposition Platz ${m.start}${m.min !== null ? `, Minimalziel Platz ${m.min}` : ''}${m.max !== null ? `, Maximalziel Platz ${m.max}` : ''}.`)
  if (dream !== null || min !== null) team.push(`Wunsch der Mannschaft: ${dream !== null ? `Platz ${dream}` : '–'}, mindestens ${min !== null ? `Platz ${min}` : '–'}.`)
  team.push('Wir verfolgen die gemeinsamen Ziele mit Einsatzbereitschaft, Zusammenhalt, Wertschätzung und Respekt.')

  const values = a.values.map((v) => `${v}${a.valueNotes[v]?.trim() ? `: ${a.valueNotes[v].trim()}` : ''}`)
  const role = ROLES.find((r) => r.key === a.role)
  const principles = club.principles.filter((p) => a.principleFocus.includes(p.code)).map((p) => `${p.code} ${p.text}`)
  const out = [
    { heading: 'Gemeinsame Mannschaftsziele', body: team.join('\n') },
    { heading: `Meine Werte (${settings.pickCount})`, body: values.length ? values.join('\n') : '–' },
    { heading: 'Meine Rolle', body: role ? role.name : '–' },
    { heading: 'Meine Ziele in dieser Saison', body: text(a.aims) },
    { heading: 'So helfe ich der Mannschaft', body: text(a.help) },
    { heading: 'Daran will ich arbeiten', body: [a.develop, a.improve].map((x) => x.trim()).filter(Boolean).join('\n') || '–' },
  ]
  if (a.fitness) out.push({ heading: 'Meine Fitness (eigene Sicht, 1–10)', body: a.fitness })
  if (principles.length) out.push({ heading: 'Meine Prinzipien-Schwerpunkte', body: principles.join('\n') })
  if (a.needFromCoach.trim()) out.push({ heading: 'Das brauche ich vom Trainer und vom Verein', body: a.needFromCoach.trim() })
  return out
}

function drawAgreement(f: Flow, form: FormData, a: Answer): void {
  const { doc } = f
  const { header } = form
  titleBlock(f, { ...header, title: 'ZIELVEREINBARUNG' }, `Spieler: ${a.player}${a.date ? ` · ${a.date}` : ''}`)
  f.para('Diese Vereinbarung hält fest, was wir gemeinsam und was jeder Einzelne in dieser Saison erreichen will. Wir sprechen sie in der Saison regelmäßig durch.', { size: 9, style: 'italic' })
  for (const s of agreementLines(form, a)) {
    f.heading(s.heading, 11)
    f.para(s.body, { size: 10 })
  }
  if (a.pitchOwn || a.pitchOpp) {
    f.ensure(68)
    f.heading('Meine Position', 11)
    const w = 34
    const y0 = f.y
    drawPitch(doc, MARGIN, y0, w, a.pitchOwn, a.initials, 'own')
    drawPitch(doc, MARGIN + w + 40, y0, w, a.pitchOpp, a.initials, 'opp')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.text(`eigener Ballbesitz: ${markText(a.pitchOwn)}`, MARGIN, y0 + 56)
    doc.text(`Gegnerballbesitz: ${markText(a.pitchOpp)}`, MARGIN + w + 40, y0 + 56)
    f.y = y0 + 60
    if (a.positionReason.trim()) f.para(a.positionReason.trim(), { size: 9.5 })
  }
  f.ensure(30)
  const y = f.y + 14
  doc.setDrawColor(0)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, y, MARGIN + 52, y)
  doc.line(MARGIN + 62, y, MARGIN + 114, y)
  doc.line(MARGIN + 124, y, PAGE_W - MARGIN, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text('Spieler', MARGIN, y + 4)
  doc.text('Trainer', MARGIN + 62, y + 4)
  doc.text('Datum', MARGIN + 124, y + 4)
  f.y = y + 8
}

/** Agreement of one player, or of all players (one after the other) as one PDF. */
export async function exportAgreementPdf(form: FormData, answers: Answer[]): Promise<void> {
  if (!answers.length) return
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Zielvereinbarung ${answers.length === 1 ? answers[0].player : form.header.club}`.trim() })
  answers.forEach((a, i) => {
    if (i > 0) doc.addPage()
    const f = new Flow(doc)
    drawAgreement(f, form, a)
  })
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(120)
    doc.text(`Zielvereinbarung · ${form.header.club || form.header.team} · Saison ${form.header.season}`, PAGE_W / 2, PAGE_H - 8, { align: 'center' })
  }
  const name = answers.length === 1 ? answers[0].player : form.header.club || 'Mannschaft'
  downloadBlob(doc.output('blob'), `Zielvereinbarung-${name.replace(/[^\p{L}\p{N}]+/gu, '-')}.pdf`)
}
