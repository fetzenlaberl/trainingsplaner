// "Inhalte" as CSV for Excel: one row per category (minutes, share, target, note), then the tags.
import { CATEGORIES } from '../model/serialize'
import { csvCell } from '../teams/load'
import type { ContentTargets } from '../teams/team'
import { CONTENT_KEYS, contentLabel, percent, TARGET_FLAG_TEXT, targetFlag, type ContentSummary, type TagMinutes } from './content'

const decimal = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',')

export function contentCsv(summary: ContentSummary, targets: ContentTargets | null, tags: TagMinutes[]): string {
  const rows: (string | number)[][] = [['Kategorie', 'Minuten', 'Anteil %', 'Soll %', 'Hinweis']]
  for (const k of CONTENT_KEYS) {
    if (k === 'none' && !summary.byCategory.none) continue
    const share = percent(summary.byCategory[k], summary.minutes)
    const target = k === 'none' ? undefined : targets?.[k]
    const flag = targetFlag(share, target)
    rows.push([contentLabel(k), summary.byCategory[k], decimal(share), target ?? '', flag ? TARGET_FLAG_TEXT[flag] : ''])
  }
  rows.push(['Gesamt', summary.minutes, summary.minutes ? '100' : '0', targets ? CATEGORIES.reduce((s, c) => s + (targets[c] ?? 0), 0) : '', ''])
  if (tags.length > 0) {
    rows.push([])
    rows.push(['Schlagwort', 'Minuten'])
    for (const t of tags) rows.push([t.tag, t.minutes])
  }
  return '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n'
}
