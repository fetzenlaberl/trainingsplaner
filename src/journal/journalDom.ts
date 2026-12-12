// The journal editor's page (a contentEditable element) to and from editor lines. Each line is a
// top-level <div data-k="kind">; bold/italic/underline/highlight are <b>, <i>, <u> and spans with a
// background colour – the tags the browser's own commands produce as well.

import { MARK_COLORS, type EditorLine, type LineKind, type MarkColor, type Span } from './journalFormat'

/** Highlight colours (also used to recognise them again when reading the page). */
export const MARK_CSS: Record<MarkColor, string> = { y: '#fde047', g: '#86efac', r: '#fca5a5', b: '#93c5fd' }
export const MARK_NAMES: Record<MarkColor, string> = { y: 'Gelb', g: 'Grün', r: 'Rot', b: 'Blau' }
const MARK_RGB: Record<MarkColor, [number, number, number]> = { y: [253, 224, 71], g: [134, 239, 172], r: [252, 165, 165], b: [147, 197, 253] }

const KINDS: LineKind[] = ['paragraph', 'h1', 'h2', 'bullet', 'number', 'check', 'quote', 'rule']

const escapeHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function spanHtml(s: Span): string {
  // Several spaces in a row would collapse in the page; keep them as no-break spaces.
  let h = escapeHtml(s.text).replace(/ {2}/g, '  ')
  if (s.italic) h = `<i>${h}</i>`
  if (s.bold) h = `<b>${h}</b>`
  if (s.underline) h = `<u>${h}</u>`
  if (s.mark) h = `<span style="background-color: ${MARK_CSS[s.mark]};">${h}</span>`
  return h
}

/** The page's HTML for these lines (an empty page still gets one empty line to type into). */
export function linesToHtml(lines: EditorLine[]): string {
  const list = lines.length ? lines : [{ kind: 'paragraph' as const, spans: [] }]
  return list
    .map((l) => {
      if (l.kind === 'rule') return '<div data-k="rule" contenteditable="false"><hr></div>'
      const attrs = `${l.kind === 'paragraph' ? '' : ` data-k="${l.kind}"`}${l.kind === 'check' && l.checked ? ' data-c="1"' : ''}`
      const inner = l.spans.map(spanHtml).join('')
      return `<div${attrs}>${inner || '<br>'}</div>`
    })
    .join('')
}

/** Nearest highlight colour to a CSS colour (null = transparent / none). */
export function markFromCss(color: string): MarkColor | null {
  const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(color)
  if (!m) {
    const hex = /^#([0-9a-f]{6})$/i.exec(color.trim())
    if (!hex) return null
    const n = Number.parseInt(hex[1], 16)
    return nearest([n >> 16, (n >> 8) & 255, n & 255])
  }
  if (m[4] !== undefined && Number(m[4]) === 0) return null
  return nearest([Number(m[1]), Number(m[2]), Number(m[3])])
}

function nearest(rgb: [number, number, number]): MarkColor {
  let best: MarkColor = 'y'
  let bestD = Infinity
  for (const c of MARK_COLORS) {
    const d = MARK_RGB[c].reduce((sum, v, i) => sum + (v - rgb[i]) ** 2, 0)
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return best
}

interface Style {
  bold: boolean
  italic: boolean
  underline: boolean
  mark: MarkColor | null
}

function styleOf(el: HTMLElement, parent: Style): Style {
  const tag = el.tagName
  const st = el.style
  const s = { ...parent }
  if (tag === 'B' || tag === 'STRONG') s.bold = true
  if (tag === 'I' || tag === 'EM') s.italic = true
  if (tag === 'U') s.underline = true
  if (tag === 'MARK') s.mark = 'y'
  if (st.fontWeight) s.bold = st.fontWeight === 'bold' || st.fontWeight === 'bolder' || Number(st.fontWeight) >= 600
  if (st.fontStyle) s.italic = st.fontStyle === 'italic' || st.fontStyle === 'oblique'
  const deco = st.textDecorationLine || st.textDecoration
  if (deco) s.underline = deco.includes('underline')
  if (st.backgroundColor) s.mark = markFromCss(st.backgroundColor)
  return s
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'UL', 'OL', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE'])

function kindOf(el: HTMLElement): LineKind {
  const k = el.dataset.k as LineKind | undefined
  if (k && KINDS.includes(k)) return k
  if (el.tagName === 'H1') return 'h1'
  if (/^H[2-6]$/.test(el.tagName)) return 'h2'
  if (el.tagName === 'BLOCKQUOTE') return 'quote'
  return 'paragraph'
}

/**
 * Reads the page back into lines. Copes with what browsers make of a contentEditable: text
 * directly in the page, <br> inside a line, nested <div>s after pressing Enter, <hr>.
 */
export function linesFromPage(root: HTMLElement): EditorLine[] {
  const lines: EditorLine[] = []
  let current: EditorLine | null = null
  const plain: Style = { bold: false, italic: false, underline: false, mark: null }

  const startLine = (kind: LineKind, checked = false) => {
    current = { kind, spans: [], ...(kind === 'check' ? { checked } : {}) }
    lines.push(current)
    return current
  }
  const addText = (text: string, style: Style) => {
    const t = text.replace(/ /g, ' ').replace(/[​\n\r]/g, '')
    if (!t) return
    const line = current ?? startLine('paragraph')
    line.spans.push({ text: t, bold: style.bold, italic: style.italic, ...(style.underline ? { underline: true } : {}), ...(style.mark ? { mark: style.mark } : {}) })
  }

  const walkInline = (node: Node, style: Style, kind: LineKind) => {
    if (node.nodeType === Node.TEXT_NODE) {
      addText(node.textContent ?? '', style)
      return
    }
    if (!(node instanceof HTMLElement)) return
    if (node.tagName === 'BR') {
      // A <br> at the very end of a line only keeps the empty line open in the browser.
      if (node.nextSibling === null && node.parentElement !== root) return
      if (current === null) startLine('paragraph')
      startLine(kind === 'check' || kind === 'bullet' || kind === 'number' || kind === 'quote' ? kind : 'paragraph')
      return
    }
    if (node.tagName === 'HR' || node.dataset.k === 'rule') {
      startLine('rule')
      current = null
      return
    }
    if (BLOCK_TAGS.has(node.tagName)) {
      const k = node.dataset.k || node.tagName !== 'DIV' ? kindOf(node) : kind === 'h1' || kind === 'h2' ? 'paragraph' : kind
      if (node.tagName === 'UL' || node.tagName === 'OL') {
        for (const child of node.childNodes) walkInline(child, style, node.tagName === 'OL' ? 'number' : 'bullet')
        current = null
        return
      }
      const kindHere = node.tagName === 'LI' ? kind : k
      startLine(kindHere, node.dataset.c === '1')
      for (const child of node.childNodes) walkInline(child, styleOf(node, style), kindHere)
      current = null
      return
    }
    const s = styleOf(node, style)
    for (const child of node.childNodes) walkInline(child, s, kind)
  }

  for (const child of root.childNodes) {
    if (child instanceof HTMLElement && (BLOCK_TAGS.has(child.tagName) || child.tagName === 'HR')) {
      current = null
      walkInline(child, plain, 'paragraph')
    } else walkInline(child, plain, 'paragraph')
  }
  return lines
}
