import { useState } from 'react'
import { restartEvening, type SchockData } from '../../schocken/bank'
import { createId } from '../../teams/match'
import { buttonClass, inputClass } from '../ui'

const redButton = `${buttonClass} bg-red-700 hover:bg-red-600`

/** Red restart button: same players or a new list of players, always asks first. */
export function SchockenRestart({ data, onChange }: { data: SchockData; onChange: (change: (d: SchockData) => SchockData) => boolean }) {
  const e = data.evening
  const [step, setStep] = useState<'closed' | 'choose' | 'same' | 'new'>('closed')
  const [text, setText] = useState('')
  if (!e) return null
  const current = e.players.filter((p) => !p.away).map((p) => p.name)
  const list = text.split('\n').map((n) => n.trim()).filter(Boolean)
  const go = (names: string[]) => {
    if (onChange((d) => restartEvening(d, names, createId, Date.now()))) setStep('closed')
  }
  if (step === 'closed') {
    return (
      <button type="button" className={redButton} title="Spiel neu starten" onClick={() => setStep('choose')}>
        🔄 Neustart
      </button>
    )
  }
  return (
    <div role="dialog" aria-label="Neustart" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
      <div className="flex w-full max-w-md flex-col gap-3 rounded-lg border border-red-700 bg-slate-900 p-4">
        <b className="text-lg text-white">Spiel neu starten?</b>
        {step === 'choose' && (
          <>
            <p className="text-sm text-slate-300">Der laufende Abend wird beendet: Kasse und Gesamtwertung bleiben erhalten, danach beginnt ein neuer Abend bei null (Scheiben, Hälften, Partien).</p>
            {e.online && <p className="text-sm text-amber-200">Erst den Online-Tisch schließen, dann geht der Neustart.</p>}
            <button type="button" className={redButton} disabled={!!e.online} onClick={() => setStep('same')}>
              Mit den eingetragenen Spielern
            </button>
            <button
              type="button"
              className={redButton}
              disabled={!!e.online}
              onClick={() => {
                setText('')
                setStep('new')
              }}
            >
              Spieler komplett neu eintragen
            </button>
            <button type="button" className={buttonClass} onClick={() => setStep('closed')}>
              Abbrechen
            </button>
          </>
        )}
        {step === 'same' && (
          <>
            <p className="text-sm text-amber-200">Wirklich neu starten mit {current.join(', ')}?</p>
            <button type="button" className={redButton} onClick={() => go(current)}>
              Ja, neu starten
            </button>
            <button type="button" className={buttonClass} onClick={() => setStep('choose')}>
              Zurück
            </button>
          </>
        )}
        {step === 'new' && (
          <>
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              Namen in Sitzreihenfolge (einer pro Zeile)
              <textarea className={`${inputClass} py-1`} rows={6} placeholder={'Anna\nBen\nCem'} value={text} onChange={(ev) => setText(ev.target.value)} />
            </label>
            <p className="text-sm text-amber-200">Wirklich neu starten? Der jetzige Abend wird beendet.</p>
            <button type="button" className={redButton} disabled={list.length < 2} onClick={() => go(list)}>
              Ja, neu starten
            </button>
            <button type="button" className={buttonClass} onClick={() => setStep('choose')}>
              Zurück
            </button>
          </>
        )}
      </div>
    </div>
  )
}
