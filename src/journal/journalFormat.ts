// Text formatting in the journal with a few plain marks, so entries stay ordinary text (search,
// export and old entries keep working): **bold**, *italic*, "# " / "## " headings, "- " lists,
// "1. " numbered lists and "- [ ] " / "- [x] " checklists.

export interface Span {
  text: string
  bold: boolean
  italic: boolean
}

export type JournalBlock =
  | { kind: 'heading'; level: 1 | 2; spans: Span[] }
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'bullet'; spans: Span[] }
  | { kind: 'number'; number: number; spans: Span[] }
  | { kind: 'check'; checked: boolean; line: number; spans: Span[] }
  | { kind: 'blank' }

/** **bold** and *italic* (also _italic_) inside a line; unclosed marks stay as they are. */
export function parseInline(text: string): Span[] {
  const spans: Span[] = []
  const re = /\*\*(.+?)\*\*(?!\*)|\*(?!\s)(.+?)\*|(?<![\w])_(?!\s)(.+?)_(?![\w])/g
  let last = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) spans.push({ text: text.slice(last, m.index), bold: false, italic: false })
    if (m[1] !== undefined) {
      // Italic inside bold: **fett *und kursiv***
      for (const inner of parseInline(m[1])) spans.push({ ...inner, bold: true })
    } else spans.push({ text: m[2] ?? m[3], bold: false, italic: true })
    last = m.index + m[0].length
  }
  if (last < text.length) spans.push({ text: text.slice(last), bold: false, italic: false })
  return spans.filter((s) => s.text !== '')
}

/** The entry as blocks, one per line. */
export function parseJournalText(text: string): JournalBlock[] {
  return text.split('\n').map((line, i): JournalBlock => {
    let m: RegExpExecArray | null
    if (line.trim() === '') return { kind: 'blank' }
    if ((m = /^\s*[-*] \[( |x|X)\] ?(.*)$/.exec(line))) return { kind: 'check', checked: m[1] !== ' ', line: i, spans: parseInline(m[2]) }
    if ((m = /^(#{1,2}) (.*)$/.exec(line))) return { kind: 'heading', level: m[1].length as 1 | 2, spans: parseInline(m[2]) }
    if ((m = /^\s*[-*•] (.*)$/.exec(line))) return { kind: 'bullet', spans: parseInline(m[1]) }
    if ((m = /^\s*(\d{1,3})[.)] (.*)$/.exec(line))) return { kind: 'number', number: Number(m[1]), spans: parseInline(m[2]) }
    return { kind: 'paragraph', spans: parseInline(line) }
  })
}

/** Text has any formatting mark (then the formatted view is worth showing). */
export function hasFormatting(text: string): boolean {
  return parseJournalText(text).some((b) => b.kind !== 'paragraph' && b.kind !== 'blank') || /\*\*.+?\*\*|\*(?!\s).+?\*|(?<![\w])_(?!\s).+?_(?![\w])/.test(text)
}

/** Text without the marks (for one-line previews in the list). */
export function plainText(text: string): string {
  return parseJournalText(text)
    .map((b) => {
      if (b.kind === 'blank') return ''
      const t = b.spans.map((s) => s.text).join('')
      return b.kind === 'check' ? `${b.checked ? '☑' : '☐'} ${t}` : b.kind === 'bullet' ? `• ${t}` : b.kind === 'number' ? `${b.number}. ${t}` : t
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

export type FormatKind = 'bold' | 'italic' | 'heading' | 'bullet' | 'number' | 'check'

export interface Edit {
  text: string
  start: number
  end: number
}

/** Puts marks around the selection (or removes them if they are already there). */
function wrap(text: string, start: number, end: number, mark: string): Edit {
  const before = text.slice(start - mark.length, start)
  const after = text.slice(end, end + mark.length)
  if (before === mark && after === mark) {
    return { text: text.slice(0, start - mark.length) + text.slice(start, end) + text.slice(end + mark.length), start: start - mark.length, end: end - mark.length }
  }
  const inner = text.slice(start, end) || (mark === '**' ? 'fett' : 'kursiv')
  return { text: text.slice(0, start) + mark + inner + mark + text.slice(end), start: start + mark.length, end: start + mark.length + inner.length }
}

const PREFIX: Record<'heading' | 'bullet' | 'check', RegExp> = {
  heading: /^#{1,2} /,
  bullet: /^\s*[-*•] (?!\[)/,
  check: /^\s*[-*] \[( |x|X)\] /,
}
const ANY_PREFIX = /^(#{1,2} |\s*[-*] \[( |x|X)\] |\s*[-*•] |\s*\d{1,3}[.)] )/

/** Starts every selected line with the mark of a list or heading; again = remove it. */
function prefixLines(text: string, start: number, end: number, kind: 'heading' | 'bullet' | 'number' | 'check'): Edit {
  const from = text.lastIndexOf('\n', start - 1) + 1
  const toBreak = text.indexOf('\n', end)
  const to = toBreak === -1 ? text.length : toBreak
  const lines = text.slice(from, to).split('\n')
  const has = (l: string) => (kind === 'number' ? /^\s*\d{1,3}[.)] /.test(l) : PREFIX[kind].test(l))
  const remove = lines.every(has)
  const changed = lines.map((l, i) => {
    const bare = l.replace(ANY_PREFIX, '')
    if (remove) return bare
    const mark = kind === 'heading' ? '# ' : kind === 'bullet' ? '- ' : kind === 'check' ? '- [ ] ' : `${i + 1}. `
    return mark + bare
  })
  const block = changed.join('\n')
  return { text: text.slice(0, from) + block + text.slice(to), start: from, end: from + block.length }
}

/** Applies a button of the format bar to the text and selection of the text field. */
export function applyFormat(text: string, start: number, end: number, kind: FormatKind): Edit {
  if (kind === 'bold') return wrap(text, start, end, '**')
  if (kind === 'italic') return wrap(text, start, end, '*')
  return prefixLines(text, start, end, kind)
}
