import { useState } from 'react'
import { createId } from '../../teams/match'
import { balance } from '../../schocken/bank'
import { DEFAULT_DICE_RULES } from '../../schocken/dice'
import { SchockenRestart } from './SchockenRestart'
import { createEvening } from '../../schocken/evening'
import { euro } from '../../schocken/rules'
import { unlockSound } from '../../hooks/beep'
import { useWakeLock } from '../../hooks/useWakeLock'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'
import { useLoseSignal, useSchockComfort } from './useSchockComfort'
import { SchockenCash } from './SchockenCash'
import { SchockenStats, SchockenRules } from './SchockenInfo'
import { SchockenRound } from './SchockenRound'
import { openSchockTable } from './useSchockTable'
import { onlineConfig } from '../../schocken/onlineApi'
import { Dice } from './SchockenParts'
import { useSchocken } from './useSchocken'
import { useCloudSync } from '../../cloud/cloudSync'

type Tab = 'game' | 'cash' | 'stats' | 'rules'
const TABS: { key: Tab; name: string }[] = [
  { key: 'game', name: 'Spiel' },
  { key: 'cash', name: 'Kasse' },
  { key: 'stats', name: 'Wertung' },
  { key: 'rules', name: 'Regeln' },
]

/** Schocken at the regulars' table: real dice, the app keeps discs, halves, final and the cash. */
export function SchockenView() {
  const { data, error, update, updateEvening } = useSchocken()
  const [tab, setTab] = useState<Tab>('game')
  const [names, setNames] = useState<string | null>(null)
  const [starter, setStarter] = useState(0)
  const [comfort, setComfort] = useSchockComfort()
  const synced = useCloudSync((s) => s.status !== 'off')
  const ev = data?.evening
  useLoseSignal(!!ev?.ended, ev ? `${ev.id}-${ev.game}-${ev.phase}-${ev.half}` : '', comfort.sound)

  if (!data) return <div className="p-4 text-slate-400">{error || 'Lädt …'}</div>
  const e = data.evening
  const lastNames = data.past[0]?.rows.map((r) => r.name).join('\n') ?? ''
  const nameText = names ?? lastNames
  const list = nameText.split('\n').map((n) => n.trim()).filter(Boolean)

  function start() {
    if (update((d) => ({ ...d, evening: createEvening(createId('sa'), list, starter, createId, Date.now(), d.penalties) }))) {
      setNames(null)
      setStarter(0)
      setTab('game')
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
            <div className="flex shrink-0 flex-col gap-2 border-b border-slate-700 bg-slate-900 px-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <Dice roll="111" size={16} />
          <b className="text-white">Schocken</b>
          <span className="text-xs text-slate-400">
            {e ? `${e.players.length} am Tisch · ` : ''}Sau {euro(balance(data, 'sau'))} · {synced ? 'abgeglichen über Google Drive' : 'nur auf diesem Gerät'}
          </span>
          <span className="ml-auto flex flex-wrap gap-1">
            <button type="button" className={toggleButtonClass(comfort.big)} aria-pressed={comfort.big} title="Große Schrift und Knöpfe im Spiel – das Handy kann in der Tischmitte liegen" onClick={() => setComfort({ big: !comfort.big })}>
              🔍 Groß
            </button>
            <button
              type="button"
              className={toggleButtonClass(comfort.sound)}
              aria-pressed={comfort.sound}
              title="Ton und Vibration, wenn jemand eine Hälfte oder das Finale verliert"
              onClick={() => {
                if (!comfort.sound) unlockSound()
                setComfort({ sound: !comfort.sound })
              }}
            >
              {comfort.sound ? '🔔' : '🔕'} Ton
            </button>
            <SchockenRestart data={data} onChange={update} />
            {onlineConfig() && (
              <button type="button" className={buttonClass} onClick={() => openSchockTable()}>
                🔑 Mitspielen
              </button>
            )}
          </span>
        </div>
        <nav className="flex gap-1" aria-label="Schocken">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-current={tab === t.key ? 'page' : undefined} onClick={() => setTab(t.key)} className={`border-b-2 px-3 py-2 text-sm font-semibold ${tab === t.key ? 'border-emerald-400 text-emerald-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
              {t.name}
            </button>
          ))}
        </nav>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          {error && (
            <p role="alert" className="rounded border border-red-700 bg-red-950/50 p-2 text-sm text-red-200">
              {error}
            </p>
          )}
          {e && (tab === 'game' || e.online) && <KeepAwake online={!!e.online} />}
          {/* an online table keeps running (booking, next round) while the host looks at another tab */}
          {(tab === 'game' || e?.online) &&
            (e ? (
              <div className={tab !== 'game' ? 'hidden' : comfort.big ? 'schock-big' : undefined}>
                <SchockenRound evening={e} earlier={data.entries} diceRules={data.diceRules ?? DEFAULT_DICE_RULES} onChange={updateEvening} />
              </div>
            ) : (
              <section className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
                <b className="text-lg text-white">Neuer Abend</b>
                <p className="text-sm text-slate-300">Gewürfelt wird mit echten Würfeln am Tisch oder reihum in der App – hier stehen Scheiben, Hälften, Finale und Kasse.</p>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Namen in Sitzreihenfolge (einer pro Zeile)
                  <textarea className={`${inputClass} py-1`} rows={6} placeholder={'Anna\nBen\nCem'} value={nameText} onChange={(ev) => setNames(ev.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Wer beginnt?
                  <select className={inputClass} value={Math.min(starter, Math.max(0, list.length - 1))} onChange={(ev) => setStarter(Number(ev.target.value))}>
                    {list.map((n, i) => (
                      <option key={`${n}-${i}`} value={i}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`} disabled={list.length < 2} onClick={start}>
                  Abend beginnen
                </button>
              </section>
            ))}
          {tab === 'cash' && <SchockenCash data={data} onChange={update} />}
          {tab === 'stats' && <SchockenStats data={data} onChange={update} />}
          {tab === 'rules' && <SchockenRules data={data} onChange={update} />}
        </div>
      </div>
    </div>
  )
}

/** Keeps the screen on during an evening; the host of an online table is told when the device refuses. */
function KeepAwake({ online }: { online: boolean }) {
  const awake = useWakeLock()
  if (!online || awake !== false) return null
  return (
    <p role="status" className="rounded border border-amber-700 bg-amber-950/50 p-2 text-sm text-amber-200">
      🔆 Dieses Gerät lässt den Bildschirm nicht von selbst an. Bitte die automatische Sperre für heute ausschalten (und den Energiesparmodus, falls er an ist) – geht der Bildschirm aus, wartet der Online-Tisch.
    </p>
  )
}
