import { useCallback, useEffect, useRef, useState } from 'react'
import { linesToText, MARK_COLORS, textToLines, type LineKind, type MarkColor } from '../journal/journalFormat'
import { linesFromPage, linesToHtml, MARK_CSS, MARK_NAMES } from '../journal/journalDom'

interface Props {
  text: string
  onChange: (text: string) => void
  /** Reading: no typing and no bar, ticks still work */
  readOnly?: boolean
  autoFocus?: boolean
  onBlur?: () => void
  placeholder?: string
  className?: string
}

function Tool({ label, title, onClick, pressed, extra = '' }: { label: string; title: string; onClick: () => void; pressed?: boolean; extra?: string }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={pressed}
      // Keeps the selection on the page when tapped.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`min-h-9 min-w-9 shrink-0 rounded-md border px-2 text-sm ${pressed ? 'border-emerald-500 bg-emerald-700 text-white' : 'border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700'} ${extra}`}
    >
      {label}
    </button>
  )
}

const LIST_KINDS: LineKind[] = ['bullet', 'number', 'check', 'quote']

/** Top-level line of the page that holds the node. */
function lineOf(root: HTMLElement, node: Node | null): HTMLElement | null {
  let n: Node | null = node
  while (n && n.parentNode !== root) n = n.parentNode
  return n instanceof HTMLElement && n.parentNode === root ? n : null
}

const kindOf = (el: HTMLElement | null): LineKind => (el?.dataset.k as LineKind | undefined) ?? 'paragraph'

function setKind(el: HTMLElement, kind: LineKind) {
  if (kind === 'paragraph') delete el.dataset.k
  else el.dataset.k = kind
  if (kind !== 'check') delete el.dataset.c
}

/** Markdown-like shortcuts typed at the start of a line: "- ", "1. ", "# ", "## ", "> ", "[] ". */
const SHORTCUTS: [RegExp, LineKind][] = [
  [/^#\s$/, 'h1'],
  [/^##\s$/, 'h2'],
  [/^[-*•]\s$/, 'bullet'],
  [/^1[.)]\s$/, 'number'],
  [/^\[\s?\]\s$/, 'check'],
  [/^>\s$/, 'quote'],
]

/**
 * The journal text as a page that is written on directly (no visible marks): bold, italic,
 * underlined, highlight colours, headings, lists, checklists, hint boxes and dividers. Stored as
 * text with marks (src/journal/journalFormat.ts), so search, export and old entries stay as they were.
 */
export function JournalEditor({ text, onChange, readOnly = false, autoFocus = false, onBlur, placeholder = 'Gedanken und Ideen …', className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  /** Text the page shows right now (written by us), so outside changes are told apart */
  const shown = useRef<string | null>(null)
  const [active, setActive] = useState<{ bold: boolean; italic: boolean; underline: boolean; kind: LineKind }>({ bold: false, italic: false, underline: false, kind: 'paragraph' })

  useEffect(() => {
    const root = ref.current
    if (!root || shown.current === text) return
    root.innerHTML = linesToHtml(textToLines(text))
    shown.current = text
  }, [text])

  useEffect(() => {
    if (autoFocus && !readOnly) ref.current?.focus()
  }, [autoFocus, readOnly])

  const emit = useCallback(() => {
    const root = ref.current
    if (!root) return
    const next = linesToText(linesFromPage(root))
    shown.current = next
    if (next !== text) onChange(next)
  }, [onChange, text])

  // Buttons show what applies at the cursor.
  useEffect(() => {
    if (readOnly) return
    const update = () => {
      const root = ref.current
      const sel = document.getSelection()
      if (!root || !sel || !sel.anchorNode || !root.contains(sel.anchorNode)) return
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        kind: kindOf(lineOf(root, sel.anchorNode)),
      })
    }
    document.addEventListener('selectionchange', update)
    return () => document.removeEventListener('selectionchange', update)
  }, [readOnly])

  /** Makes sure the cursor is on the page (at the end when it was elsewhere) and every line is a <div>. */
  const ensureSelection = (): Selection | null => {
    const root = ref.current
    const sel = document.getSelection()
    if (!root || !sel) return null
    if (!sel.anchorNode || !root.contains(sel.anchorNode)) {
      root.focus()
      const range = document.createRange()
      range.selectNodeContents(root.lastElementChild ?? root)
      range.collapse(false)
      sel.removeAllRanges()
      sel.addRange(range)
    }
    if (!lineOf(root, sel.anchorNode) || lineOf(root, sel.anchorNode)?.tagName !== 'DIV') document.execCommand('formatBlock', false, 'div')
    return sel
  }

  const selectedLines = (): HTMLElement[] => {
    const root = ref.current
    const sel = ensureSelection()
    if (!root || !sel || sel.rangeCount === 0) return []
    const range = sel.getRangeAt(0)
    const lines = [...root.children].filter((c): c is HTMLElement => c instanceof HTMLElement && range.intersectsNode(c))
    const at = lineOf(root, sel.anchorNode)
    return lines.length ? lines : at ? [at] : []
  }

  function inline(command: 'bold' | 'italic' | 'underline') {
    ensureSelection()
    document.execCommand('styleWithCSS', false, 'false')
    document.execCommand(command)
    emit()
  }

  function highlight(color: MarkColor | null) {
    ensureSelection()
    document.execCommand('styleWithCSS', false, 'true')
    document.execCommand('hiliteColor', false, color ? MARK_CSS[color] : 'transparent')
    document.execCommand('styleWithCSS', false, 'false')
    emit()
  }

  function block(kind: LineKind) {
    const lines = selectedLines().filter((l) => l.dataset.k !== 'rule')
    if (lines.length === 0) return
    const off = lines.every((l) => kindOf(l) === kind)
    for (const l of lines) setKind(l, off ? 'paragraph' : kind)
    setActive((a) => ({ ...a, kind: off ? 'paragraph' : kind }))
    emit()
  }

  function divider() {
    const root = ref.current
    const line = selectedLines().at(-1)
    if (!root) return
    const rule = document.createElement('div')
    rule.dataset.k = 'rule'
    rule.contentEditable = 'false'
    rule.appendChild(document.createElement('hr'))
    if (line) line.after(rule)
    else root.appendChild(rule)
    let next = rule.nextElementSibling
    if (!next) {
      next = document.createElement('div')
      next.appendChild(document.createElement('br'))
      rule.after(next)
    }
    const range = document.createRange()
    range.setStart(next, 0)
    range.collapse(true)
    const sel = document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
    emit()
  }

  function clearFormat() {
    ensureSelection()
    document.execCommand('removeFormat')
    highlight(null)
    for (const l of selectedLines()) if (l.dataset.k !== 'rule') setKind(l, 'paragraph')
    emit()
  }

  function onInput(e: React.FormEvent<HTMLDivElement>) {
    const root = ref.current
    const sel = document.getSelection()
    if (root && sel?.anchorNode) {
      const line = lineOf(root, sel.anchorNode)
      const inputType = (e.nativeEvent as InputEvent).inputType
      if (line && inputType === 'insertParagraph') {
        // A new line after a heading is ordinary text; a new tick starts unticked.
        if (kindOf(line) === 'h1' || kindOf(line) === 'h2') setKind(line, 'paragraph')
        delete line.dataset.c
      }
      if (line && kindOf(line) === 'paragraph' && inputType === 'insertText') {
        const start = (line.textContent ?? '').replace(/ /g, ' ')
        const hit = SHORTCUTS.find(([re]) => re.test(start))
        if (hit && sel.anchorNode.nodeType === Node.TEXT_NODE && line.textContent === sel.anchorNode.textContent) {
          sel.anchorNode.textContent = ''
          setKind(line, hit[1])
          if (!line.firstChild || line.textContent === '') line.replaceChildren(document.createElement('br'))
          const range = document.createRange()
          range.setStart(line, 0)
          range.collapse(true)
          sel.removeAllRanges()
          sel.addRange(range)
          setActive((a) => ({ ...a, kind: hit[1] }))
        }
      }
    }
    emit()
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const root = ref.current
    const sel = document.getSelection()
    if (!root || !sel?.anchorNode) return
    const line = lineOf(root, sel.anchorNode)
    if (!line) return
    const empty = (line.textContent ?? '').replace(/[ ​\s]/g, '') === ''
    // Enter on an empty list line, or Backspace at the start of one, ends the list.
    const atStart = sel.isCollapsed && sel.anchorOffset === 0 && (sel.anchorNode === line || sel.anchorNode === line.firstChild || (line.firstChild?.contains(sel.anchorNode) ?? false))
    if (LIST_KINDS.includes(kindOf(line)) || kindOf(line) === 'h1' || kindOf(line) === 'h2') {
      if ((e.key === 'Enter' && !e.shiftKey && empty) || (e.key === 'Backspace' && atStart)) {
        e.preventDefault()
        setKind(line, 'paragraph')
        setActive((a) => ({ ...a, kind: 'paragraph' }))
        emit()
      }
    }
  }

  /** A tap on the box in front of a checklist line ticks it. */
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const root = ref.current
    if (!root) return
    const line = lineOf(root, e.target as Node)
    if (!line || line.dataset.k !== 'check') return
    const left = line.getBoundingClientRect().left
    const fontSize = Number.parseFloat(getComputedStyle(line).fontSize) || 16
    if (e.clientX - left > fontSize * 1.6) return
    e.preventDefault()
    if (line.dataset.c === '1') delete line.dataset.c
    else line.dataset.c = '1'
    emit()
  }

  function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    // Only plain text comes in (no foreign fonts or colours from other pages).
    e.preventDefault()
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
  }

  const sep = (key: string) => <span key={key} aria-hidden className="mx-0.5 w-px shrink-0 self-stretch bg-slate-700" />

  return (
    <div className={`flex min-h-0 flex-col gap-2 ${className}`}>
      {!readOnly && (
        <div role="toolbar" aria-label="Textformat" className="sticky top-0 z-10 -mx-1 flex gap-1 overflow-x-auto bg-slate-900 px-1 py-1 md:flex-wrap">
          <Tool label="F" title="Fett (Strg+B)" onClick={() => inline('bold')} pressed={active.bold} extra="font-bold" />
          <Tool label="K" title="Kursiv (Strg+I)" onClick={() => inline('italic')} pressed={active.italic} extra="italic" />
          <Tool label="U" title="Unterstrichen (Strg+U)" onClick={() => inline('underline')} pressed={active.underline} extra="underline underline-offset-2" />
          {sep('s1')}
          {MARK_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              title={`Markieren: ${MARK_NAMES[c]}`}
              aria-label={`Markieren: ${MARK_NAMES[c]}`}
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => highlight(c)}
              className="flex min-h-9 min-w-8 shrink-0 items-center justify-center rounded-md border border-slate-600 bg-slate-800 hover:bg-slate-700"
            >
              <span className="h-4 w-5 rounded-sm" style={{ backgroundColor: MARK_CSS[c] }} />
            </button>
          ))}
          <Tool label="⌫" title="Format entfernen (Markierung, Fett … und Liste)" onClick={clearFormat} />
          {sep('s2')}
          <Tool label="Ü1" title="Große Überschrift (# am Zeilenanfang)" onClick={() => block('h1')} pressed={active.kind === 'h1'} extra="font-bold" />
          <Tool label="Ü2" title="Kleine Überschrift (## am Zeilenanfang)" onClick={() => block('h2')} pressed={active.kind === 'h2'} extra="font-semibold" />
          <Tool label="•" title="Aufzählung (- und Leertaste am Zeilenanfang)" onClick={() => block('bullet')} pressed={active.kind === 'bullet'} />
          <Tool label="1." title="Nummerierte Liste (1. und Leertaste)" onClick={() => block('number')} pressed={active.kind === 'number'} />
          <Tool label="☐" title="Checkliste ([] und Leertaste); Kästchen antippen hakt ab" onClick={() => block('check')} pressed={active.kind === 'check'} />
          <Tool label="💡" title="Hinweis-Kasten (> und Leertaste)" onClick={() => block('quote')} pressed={active.kind === 'quote'} />
          <Tool label="―" title="Trennlinie einfügen" onClick={divider} />
        </div>
      )}
      <div className="relative min-h-0 flex-1">
        {text === '' && !readOnly && <span className="pointer-events-none absolute top-3 left-3 text-slate-500">{placeholder}</span>}
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-label="Text"
          aria-readonly={readOnly}
          contentEditable={!readOnly}
          suppressContentEditableWarning
          spellCheck
          onInput={onInput}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPaste={onPaste}
          onBlur={onBlur}
          className={`journal-page h-full min-h-56 overflow-y-auto rounded-md p-3 leading-relaxed text-slate-200 ${
            readOnly ? 'text-[1.05rem] leading-[1.75]' : 'border border-slate-600 bg-slate-800 text-base focus:border-emerald-500'
          }`}
        />
      </div>
    </div>
  )
}
