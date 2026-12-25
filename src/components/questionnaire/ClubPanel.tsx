import { useState, type ChangeEvent } from 'react'
import { clubFromFile, clubToFile, type ClubPart, type Mountain } from '../../questionnaire/club'
import { downloadBlob } from '../../export/download'
import { buttonClass, inputClass } from '../ui'
import { MountainGraphic } from './MountainGraphic'

const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)
const field = 'flex flex-col gap-1 text-sm text-slate-300'
const box = 'flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3'

/** The part of the sheet that is special to one club: goal mountain, virtues, principles, planning, coach profile. */
export function ClubPanel({ club, onChange }: { club: ClubPart; onChange: (c: ClubPart) => void }) {
  const [info, setInfo] = useState('')
  const [virtueText, setVirtueText] = useState(club.virtues.map((v) => `${v.name} – ${v.meaning}`).join('\n'))
  const [principleText, setPrincipleText] = useState(club.principles.map((p) => `${p.code} ${p.text}`).join('\n'))
  const [planText, setPlanText] = useState(club.plan.map((p) => [p.phase, p.period, p.focus].join(' | ')).join('\n'))
  const [stationText, setStationText] = useState(club.coach.stations.join('\n'))
  const set = (patch: Partial<ClubPart>) => onChange({ ...club, ...patch })
  const mount = (patch: Partial<Mountain>) => set({ mountain: { ...club.mountain, ...patch } })
  const coach = (patch: Partial<ClubPart['coach']>) => set({ coach: { ...club.coach, ...patch } })
  const num = (t: string) => (t.trim() === '' ? null : Math.max(1, Math.min(99, Number.parseInt(t, 10) || 1)))

  function sync(c: ClubPart) {
    setVirtueText(c.virtues.map((v) => `${v.name} – ${v.meaning}`).join('\n'))
    setPrincipleText(c.principles.map((p) => `${p.code} ${p.text}`).join('\n'))
    setPlanText(c.plan.map((p) => [p.phase, p.period, p.focus].join(' | ')).join('\n'))
    setStationText(c.coach.stations.join('\n'))
  }

  async function openFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const c = clubFromFile(await file.text())
    if (!c) return setInfo('Das ist keine Vereinsteil-Datei (.vereinsteil.json).')
    onChange(c)
    sync(c)
    setInfo('Vereinsteil geladen.')
  }

  function principlesFrom(text: string): ClubPart['principles'] {
    return lines(text).map((l, i) => {
      const m = l.match(/^(P\d{1,2})\s+(.*)$/i)
      return m ? { code: m[1].toUpperCase(), text: m[2] } : { code: `P${i + 1}`, text: l }
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <section className={box}>
        <h3 className="font-semibold text-white">Vereinsteil laden / sichern</h3>
        <p className="text-xs text-slate-400">Der Vereinsteil (Zielberg, Tugenden, Prinzipien, Planung, Trainerprofil) steckt nicht in der App. Du kannst ihn als Datei sichern und auf anderen Geräten oder im nächsten Jahr wieder laden.</p>
        <div className="flex flex-wrap gap-2">
          <label className={`${buttonClass} cursor-pointer`}>
            📂 Vereinsteil öffnen
            <input type="file" accept=".json,application/json" className="sr-only" onChange={openFile} />
          </label>
          <button type="button" className={buttonClass} onClick={() => downloadBlob(new Blob([clubToFile(club)], { type: 'application/json' }), 'verein.vereinsteil.json')}>
            💾 Vereinsteil sichern
          </button>
        </div>
        {info && <p role="status" className="text-sm text-slate-300">{info}</p>}
      </section>

      <section className={box}>
        <h3 className="font-semibold text-white">Zielberg</h3>
        <MountainGraphic mountain={club.mountain} tag={club.tag} motto={club.motto} />
        <div className="grid gap-2 sm:grid-cols-3">
          <label className={field}>
            Leitspruch
            <input className={inputClass} value={club.motto} onChange={(e) => set({ motto: e.target.value })} placeholder="z. B. Verfügbarkeit. Aufwand. Kameradschaft." />
          </label>
          <label className={field}>
            Hashtag
            <input className={inputClass} value={club.tag} onChange={(e) => set({ tag: e.target.value })} placeholder="#unabsteigbar" />
          </label>
          <label className={field}>
            Vorbereitung
            <input className={inputClass} value={club.prep} onChange={(e) => set({ prep: e.target.value })} placeholder="z. B. 8 Wochen" />
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ['start', 'startLabel', 'Ausgangsplatz'],
              ['min', 'minLabel', 'Minimalziel (Platz)'],
              ['max', 'maxLabel', 'Maximalziel (Platz)'],
            ] as const
          ).map(([k, lk, name]) => (
            <div key={k} className="flex flex-col gap-1">
              <label className={field}>
                {name}
                <input className={inputClass} inputMode="numeric" value={club.mountain[k] ?? ''} onChange={(e) => mount({ [k]: num(e.target.value) })} />
              </label>
              <input className={inputClass} aria-label={`Beschriftung ${name}`} value={club.mountain[lk]} onChange={(e) => mount({ [lk]: e.target.value })} />
            </div>
          ))}
        </div>
        <label className={field}>
          Fahne ganz oben
          <input className={inputClass} value={club.mountain.summit} onChange={(e) => mount({ summit: e.target.value })} placeholder="z. B. Platz 1 – nicht erreichbar" />
        </label>
      </section>

      <section className={box}>
        <h3 className="font-semibold text-white">Prinzipien (eines pro Zeile, „P1 Text“)</h3>
        <textarea className={`${inputClass} py-2`} rows={6} value={principleText} onChange={(e) => (setPrincipleText(e.target.value), set({ principles: principlesFrom(e.target.value) }))} />
        <h3 className="font-semibold text-white">Tugenden (eine pro Zeile, „Name – Bedeutung“)</h3>
        <textarea
          className={`${inputClass} py-2`}
          rows={4}
          value={virtueText}
          onChange={(e) => (setVirtueText(e.target.value), set({ virtues: lines(e.target.value).map((l) => { const [n, ...m] = l.split(/\s+[–-]\s+/); return { name: n.trim(), meaning: m.join(' – ').trim() } }) }))}
        />
      </section>

      <section className={box}>
        <h3 className="font-semibold text-white">Planung (eine Phase pro Zeile: „Phase | Zeitraum | Schwerpunkt“)</h3>
        <textarea
          className={`${inputClass} py-2`}
          rows={4}
          value={planText}
          onChange={(e) => (setPlanText(e.target.value), set({ plan: lines(e.target.value).map((l) => { const [phase = '', period = '', ...f] = l.split('|').map((x) => x.trim()); return { phase, period, focus: f.join(' | ') } }) }))}
        />
      </section>

      <section className={box}>
        <h3 className="font-semibold text-white">Trainerprofil</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={field}>
            Name
            <input className={inputClass} value={club.coach.name} onChange={(e) => coach({ name: e.target.value })} />
          </label>
          <label className={field}>
            Funktion
            <input className={inputClass} value={club.coach.role} onChange={(e) => coach({ role: e.target.value })} />
          </label>
          <label className={`${field} sm:col-span-2`}>
            Ausbildung / Lizenzen
            <input className={inputClass} value={club.coach.licences} onChange={(e) => coach({ licences: e.target.value })} />
          </label>
        </div>
        <label className={field}>
          Stationen (eine pro Zeile)
          <textarea className={`${inputClass} py-2`} rows={3} value={stationText} onChange={(e) => (setStationText(e.target.value), coach({ stations: lines(e.target.value) }))} />
        </label>
        <label className={field}>
          Spielphilosophie
          <textarea className={`${inputClass} py-2`} rows={4} value={club.coach.philosophy} onChange={(e) => coach({ philosophy: e.target.value })} />
        </label>
        <label className={field}>
          Das erwarte ich von jedem Spieler
          <textarea className={`${inputClass} py-2`} rows={3} value={club.coach.expect} onChange={(e) => coach({ expect: e.target.value })} />
        </label>
      </section>
    </div>
  )
}
