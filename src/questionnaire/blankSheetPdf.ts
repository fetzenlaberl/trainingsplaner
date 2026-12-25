import { downloadBlob } from '../export/download'
import { Flow, MARGIN, PAGE_H, PAGE_W, drawPitch, titleBlock } from './pdfParts'
import type { FormData } from './questionnaire'
import { ROLES } from './questionnaire'
import { ownRowIndex } from './tableImport'
import * as T from './texts'

const fileName = (club: string, what: string) => `${what}${club ? `-${club.replace(/[^\p{L}\p{N}]+/gu, '-')}` : ''}.pdf`

/** The empty sheet for printing: same order and wording as the on-screen form, with lines and boxes to fill in by hand. */
export async function exportBlankSheetPdf(form: FormData): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { header, settings, club } = form
  const sec = settings.sections
  const f = new Flow(doc)
  doc.setProperties({ title: `${header.title} ${header.club}`.trim() })

  titleBlock(f, header, '')
  f.para('NAME:', { size: 11, style: 'bold' })
  f.para('Datum:', { size: 11, style: 'bold' })
  f.gap(4)

  const mot = T.motivation(header)
  f.heading('1. UNSERE MOTIVATION:')
  f.para(mot.intro, { size: 9 })
  f.para(mot.question, { size: 9 })
  f.heading('Nenne 3 Gründe:', 11)
  for (const n of ['1.', '2.', '3.']) {
    f.para(n, { size: 10 })
    f.lines(2)
  }

  if (sec.goals) {
    f.ensure(60)
    f.heading('2. UNSERE ZIELE')
    f.para(T.goalsIntro(header), { size: 9 })
    f.para('Beantworte die folgenden Fragen:', { size: 10, style: 'bold' })
    f.para('2.1 Welchen Tabellenplatz strebst du an ?   im Traum: ........   mindestens: ........', { size: 10 })
    f.para('2.2 Welche Teams sind in der Abschlusstabelle auf jeden Fall hinter uns ?', { size: 10, style: 'bold' })
    const own = ownRowIndex(settings.table, settings.ownTeam || header.club || header.team)
    if (settings.table.length) {
      for (const [i, r] of settings.table.entries()) {
        f.ensure(6)
        doc.setDrawColor(0)
        if (i !== own) doc.rect(MARGIN, f.y + 0.8, 3.5, 3.5)
        f.para(`${r.name}  ${r.points}`, { size: 10, indent: 6, style: i === own ? 'bold' : 'italic' })
      }
    } else f.lines(3)
  }

  if (sec.values) {
    f.ensure(70)
    f.heading('3. UNSERE WERTE')
    f.para(T.VALUES_INTRO, { size: 9 })
    for (const q of T.VALUES_QUESTIONS) f.para(q, { size: 9, indent: 2 })
    f.para(T.VALUES_TASK.replace('5 Attribute', `${settings.pickCount} Attribute`), { size: 10, style: 'bold' })
    f.gap(2)
    const colW = (PAGE_W - 2 * MARGIN) / 3
    settings.values.forEach((v, i) => {
      if (i % 3 === 0) f.ensure(9)
      const x = MARGIN + (i % 3) * colW
      doc.setDrawColor(0)
      doc.setLineWidth(0.3)
      doc.rect(x, f.y + 1, 3.8, 3.8)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.text(v.toUpperCase(), x + 6, f.y + 4.2)
      if (i % 3 === 2 || i === settings.values.length - 1) f.gap(8)
    })
    f.para('Was bedeuten sie für dich?', { size: 10, style: 'bold' })
    f.lines(6)
  }

  if (sec.structure) {
    f.ensure(90)
    f.heading('4. UNSERE STRUKTUR')
    f.para(T.STRUCTURE_INTRO, { size: 9 })
    T.STRUCTURE_ROLES.forEach((r, i) => f.para(`${i + 1}. ${r}`, { size: 9, indent: 2 }))
    f.para(T.STRUCTURE_ASK, { size: 9 })
    f.para(`ICH SEHE MICH ALS ${ROLES.map((r) => r.name).join(' / ')}: ................................`, { size: 10, style: 'bold' })
    f.para('4.1. Mit welchen drei Spielern würdest du in einem TRAININGSLAGER am liebsten das Zimmer teilen?', { size: 10 })
    f.lines(1)
    f.para('4.2. Welche zwei Spieler sollten deiner Meinung nach auf dem Platz das Kommando übernehmen?', { size: 10 })
    f.lines(1)
    f.para('4.3. Welcher Spieler sollte deiner Meinung der Kapitän sein?      Nr1                              Nr2', { size: 10 })
    f.lines(1)
  }

  if (sec.personal) {
    f.ensure(100)
    f.heading('5. DEINE ZIELE')
    f.para(T.PERSONAL_INTRO, { size: 9 })
    T.PERSONAL_QUESTIONS.forEach((q, i) => {
      f.para(`${i + 1}. ${q}`, { size: 10 })
      f.lines(3)
    })
    f.para('Welcher Platz?   wie viele Punkte ?', { size: 10, style: 'bold' })
    if (settings.table.length) {
      const own = ownRowIndex(settings.table, settings.ownTeam || header.club || header.team)
      doc.setFontSize(8.5)
      for (const [i, r] of settings.table.entries()) {
        f.ensure(4.6)
        doc.setFont('helvetica', i === own ? 'bold' : 'normal')
        doc.text(`${r.rank}.`, MARGIN, f.y + 3)
        doc.text(r.name, MARGIN + 9, f.y + 3)
        doc.text(`${r.played ?? ''}`, MARGIN + 80, f.y + 3, { align: 'right' })
        doc.text(r.goals, MARGIN + 100, f.y + 3, { align: 'right' })
        doc.text(`${r.points}`, MARGIN + 115, f.y + 3, { align: 'right' })
        f.gap(4.4)
      }
      f.gap(3)
    }
  }

  if (sec.position) {
    doc.addPage()
    f.y = MARGIN
    f.para(T.POSITION_INTRO, { size: 9.5 })
    f.gap(2)
    const w = (PAGE_W - 2 * MARGIN - 10) / 2
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('eigener Ballbesitz', MARGIN, f.y + 4)
    doc.text('Gegnerballbesitz', MARGIN + w + 10, f.y + 4)
    f.gap(7)
    const h = drawPitch(doc, MARGIN, f.y, w, null, '', 'own')
    drawPitch(doc, MARGIN + w + 10, f.y, w, null, '', 'opp')
    f.gap(h + 4)
    f.para('Begründe deine Antwort:', { size: 10, style: 'bold' })
    f.lines(2)
  }

  if (sec.selfview) {
    f.ensure(90)
    f.heading('5a. DEIN SELBSTBILD')
    T.SELFVIEW_QUESTIONS.forEach((q, i) => {
      f.para(`${i + 1}. ${q}`, { size: 10 })
      f.lines(i === 1 ? 1 : 3)
    })
  }

  if (club.principles.length) {
    f.ensure(80)
    f.heading(`UNSER VEREIN${header.club ? `: ${header.club.toUpperCase()}` : ''}`)
    f.para('Wie sicher sitzt jedes Prinzip bei dir?  (1 = unklar … 5 = sitzt)', { size: 10, style: 'bold' })
    for (const p of club.principles) {
      f.ensure(8)
      f.para(`${p.code}  ${p.text}`, { size: 9.5 })
      f.y -= 5.5
      for (let n = 1; n <= 5; n++) {
        doc.setDrawColor(0)
        doc.rect(PAGE_W - MARGIN - 6 * (6 - n) + 1, f.y + 0.5, 4.5, 4.5)
        doc.setFontSize(6)
        doc.text(String(n), PAGE_W - MARGIN - 6 * (6 - n) + 3.25, f.y + 3.8, { align: 'center' })
      }
      f.gap(6.5)
    }
    f.para('An welchen 3 Prinzipien willst du zuerst arbeiten?  ........   ........   ........', { size: 10 })
    f.para('Was brauchst du vom Trainer und vom Verein, um das Ziel zu erreichen?', { size: 10, style: 'bold' })
    f.lines(3)
  }

  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(120)
    doc.text(`${header.title}${header.club ? ` · ${header.club}` : ''} · Saison ${header.season} · Seite ${p}/${pages}`, PAGE_W / 2, PAGE_H - 8, { align: 'center' })
  }
  downloadBlob(doc.output('blob'), fileName(header.club, 'Fragebogen-leer'))
}
