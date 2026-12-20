import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { shareOrDownload } from '../../export/share'
import { fileNameFromTitle } from '../../model/serialize'
import { createId } from '../../teams/match'
import type { ScoutPlayer } from '../../scouting/scout'
import { DEFAULT_FILE_OPTIONS, FOCUS_FILE_EXTENSION, incomingPlayers, scoutsToFile, takeIncoming, type FocusFileOptions, type Incoming } from '../../scouting/scoutFile'
import { buttonClass } from '../ui'

export const PRIMARY = buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')

export function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={(e) => e.stopPropagation()} className="flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none">
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-lg font-semibold text-white">{title}</h2>
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** "📤 Teilen": chosen players as a ".fokus.json" file (share sheet on phone/tablet, else download). */
export function ScoutShareDialog({ players, initial, onClose }: { players: ScoutPlayer[]; initial: string[]; onClose: () => void }) {
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(initial))
  const [options, setOptions] = useState<FocusFileOptions>(DEFAULT_FILE_OPTIONS)
  const [busy, setBusy] = useState(false)
  const list = players.filter((p) => chosen.has(p.id))
  const opt = (key: keyof FocusFileOptions, label: string) => (
    <label className="flex min-h-9 items-center gap-2 text-sm text-slate-200">
      <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={options[key]} onChange={(e) => setOptions({ ...options, [key]: e.target.checked })} />
      {label}
    </label>
  )
  return (
    <Shell title="📤 Spieler teilen" onClose={onClose}>
      <p className="text-sm text-slate-400">Für einen Trainerkollegen mit dem Trainingsplaner: Er öffnet die Datei unter „Im Fokus → 📥 Öffnen“ und sieht vorher, was neu ist.</p>
      <ul className="flex max-h-60 flex-col overflow-y-auto rounded-lg border border-slate-700">
        {players.map((p) => (
          <li key={p.id}>
            <label className="flex min-h-10 items-center gap-2 px-3 text-sm text-slate-200">
              <input
                type="checkbox"
                className="h-5 w-5 accent-emerald-500"
                checked={chosen.has(p.id)}
                onChange={(e) => {
                  const next = new Set(chosen)
                  if (e.target.checked) next.add(p.id)
                  else next.delete(p.id)
                  setChosen(next)
                }}
              />
              <span className="min-w-0 flex-1 truncate">
                {p.name || 'Ohne Namen'}
                {p.club && <span className="text-slate-400"> · {p.club}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" className="underline" onClick={() => setChosen(new Set(players.map((p) => p.id)))}>
          alle
        </button>
        <button type="button" className="underline" onClick={() => setChosen(new Set())}>
          keinen
        </button>
      </div>
      {opt('reports', 'mit Sichtungsberichten')}
      {opt('photo', 'mit Foto')}
      {opt('private', 'mit Ansprechpartner, Vertrag, Transferdaten, Referenzen und geplanten Sichtungen (vertraulich)')}
      <button
        type="button"
        className={PRIMARY}
        disabled={!list.length || busy}
        onClick={async () => {
          setBusy(true)
          const name = list.length === 1 ? `Fokus ${list[0].name || 'Spieler'}` : `Fokus ${list.length} Spieler`
          const file = new File([scoutsToFile(list, options)], `${fileNameFromTitle(name)}${FOCUS_FILE_EXTENSION}`, { type: 'application/json' })
          try {
            await shareOrDownload(file, name)
            onClose()
          } catch (err) {
            console.error(err)
            setBusy(false)
          }
        }}
      >
        📤 Datei teilen ({list.length})
      </button>
    </Shell>
  )
}

const KIND_TEXT: Record<Incoming['kind'], string> = { new: 'neu', newer: 'neuer als bei dir', older: 'bei dir schon gleich oder neuer' }

/** Preview of an opened ".fokus.json": tick which players to take. */
export function ScoutImportDialog({ players, incoming, onApply, onClose }: { players: ScoutPlayer[]; incoming: ScoutPlayer[]; onApply: (list: ScoutPlayer[], summary: string) => void; onClose: () => void }) {
  const [items] = useState(() => incomingPlayers(players, incoming))
  const [chosen, setChosen] = useState<boolean[]>(() => items.map((i) => i.kind !== 'older'))
  const count = chosen.filter(Boolean).length
  return (
    <Shell title="📥 Spieler übernehmen" onClose={onClose}>
      <p className="text-sm text-slate-400">Bekannte Spieler (gleicher Name, Jahrgang und Verein) werden ergänzt: Steckbrief und Einschätzung aus der Datei, Berichte und Termine von beiden.</p>
      <ul className="flex flex-col divide-y divide-slate-800 rounded-lg border border-slate-700">
        {items.map((it, i) => (
          <li key={i}>
            <label className="flex min-h-11 items-center gap-2 px-3 py-1 text-sm text-slate-200">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={chosen[i]} onChange={(e) => setChosen(chosen.map((c, k) => (k === i ? e.target.checked : c)))} />
              {it.player.photo && <img src={it.player.photo} alt="" className="h-10 w-8 rounded object-cover" />}
              <span className="min-w-0 flex-1 truncate">
                {it.player.name}
                {it.player.club && <span className="text-slate-400"> · {it.player.club}</span>}
                <span className="block text-xs text-slate-400">
                  {(it.player.reports?.length ?? 0) > 0 && `${it.player.reports!.length} Berichte · `}
                  {it.player.positions.join('/')}
                </span>
              </span>
              <span className={`rounded px-1.5 text-xs ${it.kind === 'new' ? 'bg-emerald-900/60 text-emerald-200' : it.kind === 'newer' ? 'bg-sky-900/60 text-sky-200' : 'bg-slate-800 text-slate-400'}`}>{KIND_TEXT[it.kind]}</span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={PRIMARY}
        disabled={!count}
        onClick={() => {
          const now = Date.now()
          const out: ScoutPlayer[] = []
          items.forEach((it, i) => {
            if (chosen[i]) out.push(takeIncoming([...players, ...out], it, now, createId))
          })
          const added = items.filter((it, i) => chosen[i] && !it.known).length
          onApply(out, `${added} neu, ${out.length - added} ergänzt.`)
        }}
      >
        Übernehmen ({count})
      </button>
    </Shell>
  )
}
