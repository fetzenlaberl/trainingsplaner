import { useRef, useState } from 'react'
import { compressCanvas, compressPicture } from '../../tipgame/pictureCompress'
import { dayImageModel, drawDayImage } from '../../tipgame/dayImage'
import { cleanLinkUrl, MAX_NEWS, type TipGame } from '../../tipgame/tipGame'
import { newsParts, newsStamp } from '../../tipgame/tipNews'
import { buttonClass, inputClass } from '../ui'

const SEEN_KEY = 'trainingsplaner.tipNewsSeen'

function seenStamp(key: string): string | null {
  try {
    return (JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') as Record<string, string>)[key] ?? null
  } catch {
    return null
  }
}

function markSeen(key: string, stamp: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') as Record<string, string>
    localStorage.setItem(SEEN_KEY, JSON.stringify({ ...all, [key]: stamp }))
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

type Panel = 'news' | 'picture' | 'link'
export type InfoChange = Partial<Pick<TipGame, 'news' | 'picture' | 'link'>>

/**
 * Buttons "📣 News", "🖼 Bild" and "🔗 LINK" for the fellow players' tip view. The game master
 * (with `onChange`) fills them in; fellow players only read: News and Bild fold open, LINK opens
 * the address in a new tab. A dot says that there is something not seen yet.
 */
export function TipInfoBar({ game, onChange }: { game: Pick<TipGame, 'id' | 'news' | 'picture' | 'link' | 'days' | 'name'> & Partial<TipGame>; onChange?: (change: InfoChange) => void }) {
  const [open, setOpen] = useState<Panel | null>(null)
  const [zoom, setZoom] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, bump] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const editing = !!onChange
  const news = (game.news ?? '').trim()
  const picture = game.picture ?? ''
  const link = game.link
  const stamps: Record<'news' | 'picture', string | null> = {
    news: news ? newsStamp(news) : null,
    picture: picture ? newsStamp(`${picture.length}:${picture.slice(-300)}`) : null,
  }
  const unread = (p: 'news' | 'picture') => !editing && !!stamps[p] && stamps[p] !== seenStamp(`${game.id}:${p}`)
  if (!editing && !news && !picture && !link) return null

  function toggle(p: Panel) {
    setError(null)
    const next = open === p ? null : p
    setOpen(next)
    if (next && next !== 'link' && stamps[next]) {
      markSeen(`${game.id}:${next}`, stamps[next])
      bump((n) => n + 1)
    }
  }

  async function pickFile(file: File | undefined) {
    if (!file || !onChange) return
    setError(null)
    try {
      onChange({ picture: await compressPicture(file) })
    } catch {
      setError('Das Bild konnte nicht gelesen oder klein genug gemacht werden. Bitte ein anderes Bild nehmen.')
    }
  }

  function lastDayImage() {
    if (!onChange) return
    const day = [...game.days].reverse().find((d) => d.matches.some((m) => m.result)) ?? game.days.find((d) => d.matches.length > 0)
    if (!day) {
      setError('Es gibt noch keinen Spieltag mit Spielen.')
      return
    }
    try {
      const canvas = document.createElement('canvas')
      drawDayImage(canvas, dayImageModel(game as TipGame, day))
      onChange({ picture: compressCanvas(canvas) })
      setError(null)
    } catch {
      setError('Der Spieltag konnte nicht als Bild übernommen werden.')
    }
  }

  const chip = (p: Panel, label: string, dot: boolean, show: boolean) =>
    show && (
      <button key={p} type="button" className={buttonClass} aria-expanded={open === p} onClick={() => toggle(p)}>
        {label}
        {dot && <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-slate-950">neu</span>}
      </button>
    )

  const linkUrl = link ? link.url : ''
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {chip('news', '📣 News', unread('news'), editing || !!news)}
        {chip('picture', '🖼 Bild', unread('picture'), editing || !!picture)}
        {editing ? (
          chip('link', `🔗 ${link?.label || 'LINK'}`, false, true)
        ) : (
          link && (
            <a href={link.url} target="_blank" rel="noopener noreferrer" className={buttonClass}>
              🔗 {link.label || 'LINK'}
            </a>
          )
        )}
      </div>
      {open === 'news' && (
        <section aria-label="News" className="rounded-xl border border-sky-700/40 bg-sky-900/20 p-3">
          {editing ? (
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Ankündigung für die Mitspieler (z. B. Link zur WhatsApp-Gruppe, Neues im Tippspiel). Links werden anklickbar; die Mitspieler sehen es online, sobald das Tippspiel online ist.
              <textarea className={`${inputClass} min-h-28 py-2 text-sm`} maxLength={MAX_NEWS} value={game.news ?? ''} placeholder="z. B. WhatsApp-Gruppe: https://chat.whatsapp.com/…" onChange={(e) => onChange({ news: e.target.value })} />
              <span className="self-end">
                {(game.news ?? '').length} / {MAX_NEWS}
              </span>
            </label>
          ) : (
            <NewsText text={news} />
          )}
          {editing && news && (
            <div className="mt-2 border-t border-sky-700/30 pt-2">
              <p className="mb-1 text-xs text-slate-400">So sehen es die Mitspieler:</p>
              <NewsText text={news} />
            </div>
          )}
        </section>
      )}
      {open === 'picture' && (
        <section aria-label="Bild" className="flex flex-col gap-2 rounded-xl border border-sky-700/40 bg-sky-900/20 p-3">
          {picture ? (
            <button type="button" className="block" onClick={() => setZoom(true)} aria-label="Bild groß ansehen">
              <img src={picture} alt="Spieltagbild" className="mx-auto max-h-[70vh] w-full rounded-lg object-contain" />
            </button>
          ) : (
            <p className="text-sm text-slate-400">Noch kein Bild.</p>
          )}
          {editing && (
            <>
              <p className="text-xs text-slate-400">Bild für die Mitspieler (wird klein gerechnet, damit es online mitgeht). Sie sehen es nach „Bild“ antippen.</p>
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void pickFile(e.target.files?.[0]).then(() => (e.target.value = ''))} />
                <button type="button" className={buttonClass} onClick={() => fileRef.current?.click()}>
                  📁 Bild wählen
                </button>
                <button type="button" className={buttonClass} onClick={lastDayImage} title="Der letzte Spieltag mit Ergebnis als Bild (wie „🖼 Als Bild“)">
                  🖼 Letzten Spieltag übernehmen
                </button>
                {picture && (
                  <button type="button" className={buttonClass} onClick={() => onChange({ picture: undefined })}>
                    🗑 Bild entfernen
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      )}
      {open === 'link' && editing && (
        <section aria-label="Link" className="flex flex-col gap-2 rounded-xl border border-sky-700/40 bg-sky-900/20 p-3">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Web-Adresse (z. B. Link zur WhatsApp-Gruppe)
            <input
              className={`${inputClass} text-sm`}
              inputMode="url"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://chat.whatsapp.com/…"
              defaultValue={linkUrl}
              onChange={(e) => {
                const url = cleanLinkUrl(e.target.value)
                if (url) onChange({ link: { url, ...(link?.label ? { label: link.label } : {}) } })
                else if (!e.target.value.trim()) onChange({ link: undefined })
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Text auf dem Knopf (leer = „LINK“)
            <input
              className={`${inputClass} text-sm`}
              maxLength={30}
              placeholder="LINK"
              defaultValue={link?.label ?? ''}
              disabled={!link}
              onChange={(e) => link && onChange({ link: { url: link.url, ...(e.target.value.trim() ? { label: e.target.value.trim() } : {}) } })}
            />
          </label>
          <p className="text-xs text-slate-400">
            {link ? (
              <>
                Gespeichert. Die Mitspieler tippen „🔗 {link.label || 'LINK'}“ und kommen direkt dorthin.{' '}
                <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline">
                  Testen
                </a>
              </>
            ) : (
              'Noch kein gültiger Link (http/https). Ohne Link gibt es für die Mitspieler keinen Knopf.'
            )}
          </p>
        </section>
      )}
      {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>}
      {zoom && picture && (
        <div role="dialog" aria-label="Bild groß" className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2" onClick={() => setZoom(false)}>
          <img src={picture} alt="Spieltagbild" className="max-h-full max-w-full object-contain" />
          <button type="button" className="absolute top-3 right-3 min-h-11 min-w-11 rounded-full bg-slate-800 text-lg" aria-label="Schließen" onClick={() => setZoom(false)}>
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
