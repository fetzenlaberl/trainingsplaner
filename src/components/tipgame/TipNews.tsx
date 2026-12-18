import { useState } from 'react'
import { MAX_NEWS } from '../../tipgame/tipGame'
import { newsParts, newsStamp } from '../../tipgame/tipNews'
import { buttonClass, inputClass } from '../ui'

const SEEN_KEY = 'trainingsplaner.tipNewsSeen'

function seenStamp(gameId: string): string | null {
  try {
    return (JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') as Record<string, string>)[gameId] ?? null
  } catch {
    return null
  }
}

function markSeen(gameId: string, stamp: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') as Record<string, string>
    localStorage.setItem(SEEN_KEY, JSON.stringify({ ...all, [gameId]: stamp }))
  } catch {
    // storage full or blocked – the "neu" dot just stays
  }
}

/** The news text with clickable links. */
function NewsText({ text }: { text: string }) {
  return (
    <p className="text-sm whitespace-pre-line break-words text-slate-100">
      {newsParts(text).map((p, i) =>
        p.href ? (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline">
            {p.text}
          </a>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </p>
  )
}

/**
 * "📣 News" button that folds a text open and shut. Fellow players only read; the game master
 * (with `onChange`) writes into the field. A dot says that there is news not seen yet.
 */
export function TipNews({ gameId, news, onChange }: { gameId: string; news: string; onChange?: (text: string) => void }) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(() => seenStamp(gameId))
  const text = news.trim()
  const editing = !!onChange
  const stamp = text ? newsStamp(text) : null
  const unread = !editing && !!stamp && stamp !== seen
  if (!editing && !text) return null

  function toggle() {
    const next = !open
    setOpen(next)
    if (next && stamp) {
      markSeen(gameId, stamp)
      setSeen(stamp)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" className={`${buttonClass} self-start`} aria-expanded={open} onClick={toggle}>
        📣 News{unread && <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-slate-950">neu</span>} {open ? '▴' : '▾'}
      </button>
      {open && (
        <section aria-label="News" className="rounded-xl border border-sky-700/40 bg-sky-900/20 p-3">
          {editing ? (
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Ankündigung für die Mitspieler (z. B. Link zur WhatsApp-Gruppe, Neues im Tippspiel). Links werden anklickbar; die Mitspieler sehen es online, sobald das Tippspiel online ist.
              <textarea
                className={`${inputClass} min-h-28 py-2 text-sm`}
                maxLength={MAX_NEWS}
                value={news}
                placeholder="z. B. WhatsApp-Gruppe: https://chat.whatsapp.com/…"
                onChange={(e) => onChange(e.target.value)}
              />
              <span className="self-end">
                {news.length} / {MAX_NEWS}
              </span>
            </label>
          ) : (
            <NewsText text={text} />
          )}
          {editing && text && (
            <div className="mt-2 border-t border-sky-700/30 pt-2">
              <p className="mb-1 text-xs text-slate-400">So sehen es die Mitspieler:</p>
              <NewsText text={text} />
            </div>
          )}
        </section>
      )}
    </div>
  )
}
