// The description of a drill as ordered blocks (heading, text, bullet points), shared by the PDF
// pages and the read-only view on the phone.

import { coachingPoints, SECTION_FIELDS, type DrillSections } from './drillSections'

export interface DescriptionBlock {
  heading?: string
  text?: string
  bullets?: string[]
}

/** Info line, introduction, then the filled sections; empty parts are left out. */
export function descriptionBlocks(description: string, sections: DrillSections | undefined, infoLine = ''): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = []
  const add = (block: DescriptionBlock) => {
    if (block.text?.trim() || (block.bullets && block.bullets.length > 0)) blocks.push(block.text ? { ...block, text: block.text.trim() } : block)
  }
  add({ text: infoLine })
  add({ text: description })
  add({ heading: 'Organisation', text: sections?.organisation ?? '' })
  add({ heading: 'Ablauf', text: sections?.procedure ?? '' })
  add({ heading: 'Coaching-Punkte', bullets: coachingPoints(sections) })
  const variations = [sections?.easier?.trim() ? `Leichter: ${sections.easier.trim()}` : '', sections?.harder?.trim() ? `Schwerer: ${sections.harder.trim()}` : '']
    .filter(Boolean)
    .join('\n')
  add({ heading: 'Variationen', text: variations })
  return blocks
}

/** Filled parts to fold out during the training; the coaching points are always shown there and left out here. */
export function foldableParts(description: string, sections: DrillSections | undefined): { heading: string; text: string }[] {
  return [
    { heading: 'Beschreibung', text: description },
    ...SECTION_FIELDS.filter(({ key }) => key !== 'coaching').map(({ key, label }) => ({ heading: label, text: sections?.[key] ?? '' })),
  ]
    .map((part) => ({ ...part, text: part.text.trim() }))
    .filter((part) => part.text !== '')
}

/** Blocks as plain text (e.g. for a plain text field or sharing). */
export function blocksToText(blocks: DescriptionBlock[]): string {
  return blocks
    .map((b) => [b.heading ? `${b.heading}:` : '', b.text ?? '', ...(b.bullets ?? []).map((p) => `• ${p}`)].filter(Boolean).join('\n'))
    .join('\n\n')
}

/** One printed line: bold heading, text, or bullet point (following lines of a point indented). */
export interface PrintLine {
  text: string
  bold: boolean
  indent: number
  /** Extra space above this line */
  gap: number
}

/** Breaks blocks into printed lines with a measuring function (e.g. jsPDF's splitTextToSize). */
export function printLines(
  blocks: DescriptionBlock[],
  blockGap: number,
  split: (text: string, width: number) => string[],
  width: number,
  bulletIndent: number,
): PrintLine[] {
  const lines: PrintLine[] = []
  blocks.forEach((block, i) => {
    let gap = i === 0 ? 0 : blockGap
    const push = (text: string, bold: boolean, indent: number) => {
      lines.push({ text, bold, indent, gap })
      gap = 0
    }
    if (block.heading) push(block.heading, true, 0)
    if (block.text) for (const line of split(block.text, width)) push(line, false, 0)
    for (const point of block.bullets ?? []) {
      split(point, width - bulletIndent).forEach((line, k) => push(k === 0 ? `•\u00A0${line}` : line, false, k === 0 ? 0 : bulletIndent))
    }
  })
  return lines
}
