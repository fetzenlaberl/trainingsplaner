import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { QrCode } from '../../share/QrCode'
import { createId } from '../../teams/match'
import { missingTippers, reminderMessage, scoreText } from '../../tipgame/tipFormat'
import { dayDeadline, kickoff, kickoffText, type TipDay, type TipGame } from '../../tipgame/tipGame'
import { applyResults, readResults, type ResultsRead } from '../../tipgame/resultsImport'
import { fileText } from '../../tipgame/scheduleImport'
import { applyReplies, readReplies, slipFromGame, slipMessage, slipUrl, type RepliesRead } from '../../tipgame/tipSlip'
import { MessageDialog } from '../MessageDialog'
import { onlineConfig } from '../../tipgame/onlineApi'
import { buttonClass, inputClass } from '../ui'

const PRIMARY = buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')

function appAddress(): string {
  return window.location.href.replace(/#.*$/, '')
}

/** "Sa 12.09. 15:30" for the first kick-off of the day */
function deadlineText(day: TipDay): string {
  const d = dayDeadline(day)
  const first = day.matches.find((m) => kickoff(m) === d)
  return first ? kickoffText(first) : ''
}

export function Shell({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={(e) => e.key === 'Escape' && onCloseRef.current()}
        className={`flex max-h-full w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none`}
      >
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-base font-semibold text-white">{title}</h2>
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Tip slip of a match day: link, QR code, message to the group and a reminder for those still missing. */
export function TipSendDialog({ game, day, onClose }: { game: TipGame; day: TipDay; onClose: () => void }) {
  const slip = slipFromGame(game, day)
  const url = slipUrl(slip, appAddress())
  const deadline = deadlineText(day)
  const missing = missingTippers(game, day)
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('✓ Link kopiert.')
    } catch {
      setStatus('Kopieren ging nicht.')
    }
  }

  return (
    <Shell title={`📤 Tippschein · ${day.name}`} onClose={onClose}>
      <p className="text-sm text-slate-400">
        Die Mitspieler öffnen den Link (oder scannen den QR-Code), tippen in der App und schicken ihre Tipps mit „Tipps senden“ zurück. Danach hier „📥 Tipps einlesen“. Im Link stehen nur Spiele, Termine und die Namen der Mitspieler – keine Tipps, keine Punkte.
      </p>
      {onlineConfig() && (
        <p className="rounded-lg border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-sm text-emerald-100">
          {game.online
            ? `Dieses Tippspiel ist online (Code ${game.online.code}): Wer über die Einladung beigetreten ist, tippt direkt in der App – dafür braucht es keinen Tippschein.`
            : 'Einfacher: Mit „🌐 Online“ oben bekommst du einen kurzen Link für die ganze Saison. Die Mitspieler melden sich selbst an, tippen direkt, und die Tipps kommen von selbst hierher.'}
        </p>
      )}
      {day.matches.length === 0 ? (
        <p className="text-sm text-amber-300">Dieser Spieltag hat noch keine Spiele.</p>
      ) : (
        <>
          <div className="self-center rounded-lg bg-white p-2">
            <QrCode text={url} size={240} label={`QR-Code Tippschein ${day.name}`} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={PRIMARY} onClick={() => setMessage({ title: 'Tippschein an die Gruppe', text: slipMessage(slip, url, deadline) })}>
              💬 Nachricht an die Gruppe
            </button>
            <button type="button" className={buttonClass} onClick={() => void copy()}>
              🔗 Link kopieren
            </button>
            <button type="button" className={buttonClass} onClick={() => setMessage({ title: 'Erinnerung', text: reminderMessage(game, day, deadline, url) })} title="Nachricht mit allen, die noch nicht (vollständig) getippt haben">
              ⏰ Erinnerung{missing.length ? ` (${missing.length} offen)` : ''}
            </button>
          </div>
          {status && (
            <p role="status" className="text-sm text-emerald-300">
              {status}
            </p>
          )}
          <p className="text-xs text-slate-500">
            {deadline ? `Tippschluss: ${deadline} (erster Anstoß). ` : 'Ohne Termin gibt es keinen Tippschluss. '}
            Noch nicht vollständig getippt: {missing.length ? missing.join(', ') : 'niemand'}.
          </p>
        </>
      )}
      {message && <MessageDialog title={message.title} initial={message.text} onClose={() => setMessage(null)} />}
    </Shell>
  )
}

/** Pasted messages → tips, with a preview to choose from. */
export function TipRepliesDialog({ game, day, onApply, onClose }: { game: TipGame; day: TipDay; onApply: (g: TipGame, summary: string) => void; onClose: () => void }) {
  const [text, setText] = useState('')
  const [read, setRead] = useState<RepliesRead | null>(null)
  const [chosen, setChosen] = useState<boolean[]>([])
  const [withLate, setWithLate] = useState(false)
  const team = (id: string) => game.teams.find((t) => t.id === id)
  const match = (id: string) => game.days.flatMap((d) => d.matches).find((m) => m.id === id)

  function readText() {
    const r = readReplies(text, game, day)
    setRead(r)
    setChosen(r.replies.map(() => true))
  }

  function apply() {
    if (!read) return
    const { game: next, stored, added } = applyReplies(
      game,
      read.replies.filter((_, i) => chosen[i]),
      withLate,
      Date.now(),
      createId,
    )
    onApply(next, `${stored} Tipp${stored === 1 ? '' : 's'} übernommen${added.length ? `, neu dabei: ${added.join(', ')}` : ''}.`)
  }

  const anyLate = read?.replies.some((r, i) => chosen[i] && (r.tips.some((t) => t.late) || (game.jokerOn && r.jokerLate)))
  return (
    <Shell title="📥 Tipps einlesen" onClose={onClose} wide>
      <p className="text-sm text-slate-400">
        Nachrichten aus der Gruppe hier einfügen (mehrere auf einmal, auch ein WhatsApp-Export). Erkannt werden die Codes aus „Tipps senden“ (jeder Spieltag dieses Tippspiels) und für „{day.name}“ auch Zeilen wie „Alpha - Beta 2:1“ mit dem Absender oder einer Zeile „Name: …“. Die neueste Nachricht je Mitspieler zählt.
      </p>
      <textarea
        className={`${inputClass} min-h-36 py-2 text-xs`}
        aria-label="Nachrichten"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setRead(null)
        }}
        placeholder={'[11.09.26, 20:01] Pia: 🎯 Meine Tipps …\nTIPP1.…'}
      />
      <div className="flex gap-2">
        <button type="button" className={buttonClass} disabled={!text.trim()} onClick={readText}>
          Lesen
        </button>
      </div>
      {read && (
        <div className="flex flex-col gap-2">
          {read.replies.length === 0 && <p className="text-sm text-amber-300">Keine Tipps erkannt.</p>}
          {read.otherGame > 0 && <p className="text-xs text-amber-300">{read.otherGame} Code(s) gehören zu einem anderen Tippspiel und werden nicht übernommen.</p>}
          {read.broken > 0 && <p className="text-xs text-amber-300">{read.broken} Code(s) waren unvollständig – bitte die ganze Nachricht kopieren.</p>}
          <ul className="flex flex-col divide-y divide-slate-800 rounded-lg border border-slate-700">
            {read.replies.map((r, i) => (
              <li key={i} className="flex flex-col gap-1 px-3 py-2 text-sm text-slate-200">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={chosen[i] ?? false} onChange={(e) => setChosen(chosen.map((c, k) => (k === i ? e.target.checked : c)))} />
                  <span className="font-semibold">{r.name}</span>
                  {!r.playerId && <span className="rounded bg-emerald-900/60 px-1.5 text-xs text-emerald-200">neu</span>}
                  <span className="text-xs text-slate-400">
                    {game.days.find((d) => d.id === r.dayId)?.name}
                    {r.at && ` · ${r.at.slice(8, 10)}.${r.at.slice(5, 7)}. ${r.at.slice(11)}`}
                    {!r.coded && ' · aus Text'}
                  </span>
                </label>
                <span className="flex flex-wrap gap-x-3 gap-y-0.5 pl-7 text-xs">
                  {r.tips.map((t) => {
                    const m = match(t.matchId)
                    return (
                      <span key={t.matchId} className={t.late ? 'text-amber-300' : 'text-slate-300'} title={t.late ? 'Nach dem Anstoß geschickt' : undefined}>
                        {team(m?.home ?? '')?.short}–{team(m?.away ?? '')?.short} {scoreText(t.score)}
                        {t.late && ' ⏰'}
                        {game.jokerOn && r.joker === t.matchId && <span title={r.jokerLate ? 'Joker nach dem Anstoß gesetzt' : 'Joker'}>{r.jokerLate ? ' 🃏⏰' : ' 🃏'}</span>}
                      </span>
                    )
                  })}
                </span>
              </li>
            ))}
          </ul>
          {anyLate && (
            <label className="flex items-center gap-2 text-sm text-amber-200">
              <input type="checkbox" className="h-5 w-5 accent-amber-500" checked={withLate} onChange={(e) => setWithLate(e.target.checked)} />
              Tipps nach dem Anstoß (⏰) trotzdem übernehmen
            </label>
          )}
          <div className="flex justify-end">
            <button type="button" className={PRIMARY} disabled={!chosen.some(Boolean)} onClick={apply}>
              Übernehmen
            </button>
          </div>
          <p className="text-xs text-slate-500">Vorhandene Tipps derselben Spiele werden ersetzt. Unbekannte Namen werden als neue Mitspieler angelegt.</p>
        </div>
      )}
    </Shell>
  )
}

/** "📥 Ergebnisse einlesen": results of many matches from a web page, PDF, CSV or the group chat. */
export function TipResultsDialog({ game, day, onApply, onClose }: { game: TipGame; day: TipDay; onApply: (g: TipGame, summary: string) => void; onClose: () => void }) {
  const [text, setText] = useState('')
  const [read, setRead] = useState<ResultsRead | null>(null)
  const [chosen, setChosen] = useState<boolean[]>([])
  const [error, setError] = useState<string | null>(null)
  const team = (id: string) => game.teams.find((t) => t.id === id)
  const match = (id: string) => game.days.flatMap((d) => d.matches).find((m) => m.id === id)

  function readText(t: string) {
    const r = readResults(t, game, day)
    setRead(r)
    // results that would change nothing are not ticked
    setChosen(r.results.map((x) => !x.old || x.old.home !== x.result.home || x.old.away !== x.result.away))
  }

  async function readFile(file: File) {
    setError(null)
    try {
      const t = await fileText(file)
      setText(t)
      readText(t)
    } catch (err) {
      console.error(err)
      setError('Die Datei konnte nicht gelesen werden.')
    }
  }

  const count = chosen.filter(Boolean).length
  return (
    <Shell title="📥 Ergebnisse einlesen" onClose={onClose} wide>
      <p className="text-sm text-slate-400">
        Ergebnisse von einer Webseite, aus einer PDF/CSV oder aus dem Gruppen-Chat einfügen – eine Zeile je Spiel, z. B. „SV Alpha - FC Beta 2:1“ oder „SV Alpha 2:1 FC Beta“. Die Mannschaften werden über ihre Namen erkannt, Halbzeitstände in Klammern und Anstoßzeiten übersprungen. Spiele von „{day.name}“ zuerst, sonst der passende Spieltag.
      </p>
      <div className="flex flex-wrap gap-2">
        <label className={`${buttonClass} cursor-pointer`}>
          📄 Datei wählen (CSV/PDF)
          <input
            type="file"
            accept=".csv,.txt,.pdf,text/csv,text/plain,application/pdf"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void readFile(f)
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <textarea
        className={`${inputClass} min-h-36 py-2 text-xs`}
        aria-label="Ergebnisse"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setRead(null)
        }}
        placeholder={'SV Alpha - FC Beta 2:1\nUnion Gamma 0:0 SC Delta'}
      />
      {error && <p className="text-sm text-red-300">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className={buttonClass} disabled={!text.trim()} onClick={() => readText(text)}>
          Lesen
        </button>
      </div>
      {read && (
        <div className="flex flex-col gap-2">
          {read.results.length === 0 && <p className="text-sm text-amber-300">Keine Ergebnisse zu Spielen dieses Tippspiels erkannt.</p>}
          <ul className="flex flex-col divide-y divide-slate-800 rounded-lg border border-slate-700">
            {read.results.map((r, i) => {
              const m = match(r.matchId)
              const same = r.old && r.old.home === r.result.home && r.old.away === r.result.away
              return (
                <li key={r.matchId}>
                  <label className="flex min-h-10 items-center gap-2 px-3 py-1.5 text-sm text-slate-200">
                    <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={chosen[i] ?? false} onChange={(e) => setChosen(chosen.map((c, k) => (k === i ? e.target.checked : c)))} />
                    <span className="min-w-0 flex-1 truncate">
                      {team(m?.home ?? '')?.name} – {team(m?.away ?? '')?.name}
                    </span>
                    <span className="font-semibold tabular-nums">{scoreText(r.result)}</span>
                    <span className="w-28 text-right text-xs text-slate-400">
                      {r.dayId !== day.id && `${game.days.find((d) => d.id === r.dayId)?.name} · `}
                      {same ? 'schon so' : r.old ? `war ${scoreText(r.old)}` : 'neu'}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
          {read.unread.length > 0 && <p className="text-xs text-amber-300">Nicht zugeordnet ({read.unread.length}): {read.unread.slice(0, 5).join(' · ')}</p>}
          <div className="flex justify-end">
            <button
              type="button"
              className={PRIMARY}
              disabled={count === 0}
              onClick={() =>
                onApply(
                  applyResults(
                    game,
                    read.results.filter((_, i) => chosen[i]),
                    Date.now(),
                  ),
                  `${count} Ergebnis${count === 1 ? '' : 'se'} übernommen.`,
                )
              }
            >
              Übernehmen ({count})
            </button>
          </div>
        </div>
      )}
    </Shell>
  )
}
