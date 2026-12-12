// Text formatting in the journal with a few plain marks, so entries stay ordinary text (search,
// export and old entries keep working): **bold**, *italic*, ++underlined++, ==highlighted== (also
// =={g}green==, {r} red, {b} blue), "# " / "## " headings, "- " lists, "1. " numbered lists,
// "- [ ] " / "- [x] " checklists, "> " hint boxes and "---" dividers. The editor shows all of it
// without the marks (src/components/JournalEditor.tsx); the marks are only the stored form.

/** Highlight colours: yellow, green, red, blue */
export type MarkColor = 'y' | 'g' | 'r' | 'b'
export const MARK_COLORS: MarkColor[] = ['y', 'g', 'r', 'b']

export interface Span {
  text: string
  bold: boolean
  italic: boolean
  /** Only set when on, so plain spans stay { text, bold, italic } */
  underline?: boolean
  mark?: MarkColor
}

export type JournalBlock =
  | { kind: 'heading'; level: 1 | 2; spans: Span[] }
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'bullet'; spans: Span[] }
  | { kind: 'number'; number: number; spans: Span[] }
  | { kind: 'check'; checked: boolean; line: number; spans: Span[] }
  | { kind: 'quote'; spans: Span[] }
  | { kind: 'rule' }
  | { kind: 'blank' }

const INLINE = /\*\*(.+?)\*\*(?!\*)|\+\+(.+?)\+\+|==(?:\{([ygrb])\})?(.+?)==|\*(?!\s)(.+?)\*|(?<![\w])_(?!\s)(.+?)_(?![\w])/g

/** Bold, italic, underlined and highlighted text inside a line (marks may nest); unclosed marks stay as they are. */
export function parseInline(text: string): Span[] {
  const spans: Span[] = []
  const re = new RegExp(INLINE.source, 'g')
  let last = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) spans.push({ text: text.slice(last, m.index), bold: false, italic: false })
    if (m[1] !== undefined) {
      // Italic inside bold: **fett *und kursiv***
      for (const inner of parseInline(m[1])) spans.push({ ...inner, bold: true })
    } else if (m[2] !== undefined) {
      for (const inner of parseInline(m[2])) spans.push({ ...inner, underline: true })
    } else if (m[4] !== undefined) {
      for (const inner of parseInline(m[4])) spans.push({ ...inner, mark: (m[3] as MarkColor | undefined) ?? 'y' })
    } else {
      for (const inner of parseInline(m[5] ?? m[6])) spans.push({ ...inner, italic: true })
    }
    last = m.index + m[0].length
  }
  if (last < text.length) spans.push({ text: text.slice(last), bold: false, italic: false })
  return spans.filter((s) => s.text !== '')
}

const sameStyle = (a: Span, b: Span) => a.bold === b.bold && a.italic === b.italic && !!a.underline === !!b.underline && a.mark === b.mark

/**
 * Spans back to text with marks (the editor's stored form). Marks nest in a fixed order –
 * highlight outside, then underline, bold, italic – and spaces stay outside the marks.
 */
export function spansToText(spans: Span[]): string {
  const merged: Span[] = []
  for (const s of spans) {
    if (s.text === '') continue
    const prev = merged.at(-1)
    if (prev && sameStyle(prev, s)) merged[merged.length - 1] = { ...prev, text: prev.text + s.text }
    else merged.push({ ...s })
  }
  type Key = 'mark' | 'underline' | 'bold' | 'italic'
  const ORDER: Key[] = ['mark', 'underline', 'bold', 'italic']
  const on = (s: Span | null, k: Key): string | false => (s ? (k === 'mark' ? (s.mark ?? false) : !!s[k] && 'x') : false)
  const open = (k: Key, s: Span) => (k === 'mark' ? (s.mark === 'y' ? '==' : `=={${s.mark}}`) : k === 'underline' ? '++' : k === 'bold' ? '**' : '*')
  const close = (k: Key) => (k === 'mark' ? '==' : k === 'underline' ? '++' : k === 'bold' ? '**' : '*')
  let out = ''
  let active: Key[] = []
  let current: Span | null = null
  const closeFrom = (i: number) => {
    for (let k = active.length - 1; k >= i; k--) out += close(active[k])
    active = active.slice(0, i)
  }
  // Pieces: the text of each span split into leading spaces, core and trailing spaces. Spaces only
  // keep the marks of the text on both sides, so no mark starts or ends with a space.
  const raw: { text: string; style: Span | null }[] = []
  for (const s of merged) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s.text)!
    if (m[1]) raw.push({ text: m[1], style: null })
    if (m[2]) raw.push({ text: m[2], style: s })
    if (m[3]) raw.push({ text: m[3], style: null })
  }
  const pieces: Span[] = raw.map((p, i) => {
    if (p.style) return { ...p.style, text: p.text }
    const prev = raw.slice(0, i).reverse().find((q) => q.style)?.style
    const next = raw.slice(i + 1).find((q) => q.style)?.style
    const both = (k: 'bold' | 'italic' | 'underline') => !!(prev?.[k] && next?.[k])
    return {
      text: p.text,
      bold: both('bold'),
      italic: both('italic'),
      ...(both('underline') ? { underline: true } : {}),
      ...(prev?.mark && prev.mark === next?.mark ? { mark: prev.mark } : {}),
    }
  })
  for (const s of pieces) {
    // Keep the outer marks both spans share, close from the first difference on.
    let keep = 0
    while (keep < active.length && on(s, active[keep]) && on(s, active[keep]) === on(current, active[keep])) keep++
    closeFrom(keep)
    for (const k of ORDER)
      if (on(s, k) && !active.includes(k)) {
        out += open(k, s)
        active.push(k)
      }
    out += s.text
    current = s
  }
  closeFrom(0)
  return out
}

/** A line of the editor: its kind and its formatted text. */
export type LineKind = 'paragraph' | 'h1' | 'h2' | 'bullet' | 'number' | 'check' | 'quote' | 'rule'
export interface EditorLine {
  kind: LineKind
  checked?: boolean
  spans: Span[]
}

/** Lines back to the stored text; numbered lists count up within each run of numbered lines. */
export function linesToText(lines: EditorLine[]): string {
  let n = 0
  return lines
    .map((l) => {
      n = l.kind === 'number' ? n + 1 : 0
      const text = spansToText(l.spans)
      switch (l.kind) {
        case 'h1':
          return `# ${text}`
        case 'h2':
          return `## ${text}`
        case 'bullet':
          return `- ${text}`
        case 'number':
          return `${n}. ${text}`
        case 'check':
          return `- [${l.checked ? 'x' : ' '}] ${text}`
        case 'quote':
          return `> ${text}`
        case 'rule':
          return '---'
        default:
          return text
      }
    })
    .join('\n')
}

/** The stored text as editor lines (blank lines become empty paragraphs). */
export function textToLines(text: string): EditorLine[] {
  return parseJournalText(text).map((b): EditorLine => {
    switch (b.kind) {
      case 'blank':
        return { kind: 'paragraph', spans: [] }
      case 'rule':
        return { kind: 'rule', spans: [] }
      case 'heading':
        return { kind: b.level === 1 ? 'h1' : 'h2', spans: b.spans }
      case 'check':
        return { kind: 'check', checked: b.checked, spans: b.spans }
      default:
        return { kind: b.kind, spans: b.spans }
    }
  })
}

/** The entry as blocks, one per line. */
export function parseJournalText(text: string): JournalBlock[] {
  return text.split('\n').map((line, i): JournalBlock => {
    let m: RegExpExecArray | null
    if (line.trim() === '') return { kind: 'blank' }
    if (/^\s*-{3,}\s*$/.test(line)) return { kind: 'rule' }
    if ((m = /^\s*> ?(.*)$/.exec(line))) return { kind: 'quote', spans: parseInline(m[1]) }
    if ((m = /^\s*[-*] \[( |x|X)\] ?(.*)$/.exec(line))) return { kind: 'check', checked: m[1] !== ' ', line: i, spans: parseInline(m[2]) }
    if ((m = /^(#{1,2}) (.*)$/.exec(line))) return { kind: 'heading', level: m[1].length as 1 | 2, spans: parseInline(m[2]) }
    if ((m = /^\s*[-*•] (.*)$/.exec(line))) return { kind: 'bullet', spans: parseInline(m[1]) }
    if ((m = /^\s*(\d{1,3})[.)] (.*)$/.exec(line))) return { kind: 'number', number: Number(m[1]), spans: parseInline(m[2]) }
    return { kind: 'paragraph', spans: parseInline(line) }
  })
}

/** Text has any formatting mark (then the formatted view is worth showing). */
export function hasFormatting(text: string): boolean {
  return parseJournalText(text).some((b) => b.kind !== 'paragraph' && b.kind !== 'blank') || new RegExp(INLINE.source).test(text)
}

/** Text without the marks (for one-line previews in the list). */
export function plainText(text: string): string {
  return parseJournalText(text)
    .map((b) => {
      if (b.kind === 'blank') return ''
      if (b.kind === 'rule') return '———'
      const t = b.spans.map((s) => s.text).join('')
      return b.kind === 'check' ? `${b.checked ? '☑' : '☐'} ${t}` : b.kind === 'bullet' ? `• ${t}` : b.kind === 'number' ? `${b.number}. ${t}` : b.kind === 'quote' ? `› ${t}` : t
    })
    .join('\n')
}

/** Ticks or unticks the checklist item in a line. */
export function toggleCheck(text: string, line: number): string {
  const lines = text.split('\n')
  const l = lines[line]
  if (l === undefined) return text
  lines[line] = l.replace(/^(\s*[-*] \[)( |x|X)(\])/, (_, a: string, mark: string, b: string) => `${a}${mark === ' ' ? 'x' : ' '}${b}`)
  return lines.join('\n')
}
