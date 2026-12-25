import { ROLES, toggleValue, type Answer, type FormData } from '../../questionnaire/questionnaire'
import { inputClass } from '../ui'
import { FormHeaderBar } from './FormHeaderBar'

const area = `${inputClass} w-full py-2`

function Section({ nr, title, children }: { nr: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-700 bg-slate-900 p-3">
      <h3 className="mb-2 text-base font-semibold text-white">
        {nr}. {title}
      </h3>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  )
}

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-slate-300">
      {text}
      {children}
    </label>
  )
}

/** The sheet for one player: head data on top, then the numbered questions. */
export function AnswerForm({ form, answer, onChange }: { form: FormData; answer: Answer; onChange: (a: Answer) => void }) {
  const { settings } = form
  const sec = settings.sections
  const set = (patch: Partial<Answer>) => onChange({ ...answer, ...patch })
  const at = <T,>(list: T[], i: number, v: T): T[] => list.map((x, j) => (j === i ? v : x))
  let nr = 0

  return (
    <div className="flex flex-col gap-3">
      <FormHeaderBar header={form.header} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Label text="Name">
          <input className={inputClass} list="teamform-squad" value={answer.player} onChange={(e) => set({ player: e.target.value })} placeholder="Dein Name" />
        </Label>
        <Label text="Datum">
          <input className={inputClass} type="date" value={answer.date} onChange={(e) => set({ date: e.target.value })} />
        </Label>
      </div>
      <datalist id="teamform-squad">
        {settings.squad.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <Section nr={++nr} title="Motivation">
        <p className="text-sm text-slate-400">Nenne 3 Gründe, warum du dich für das Team engagierst.</p>
        {answer.reasons.map((r, i) => (
          <input key={i} className={inputClass} aria-label={`Grund ${i + 1}`} value={r} placeholder={`Grund ${i + 1}`} onChange={(e) => set({ reasons: at(answer.reasons, i, e.target.value) as Answer['reasons'] })} />
        ))}
      </Section>

      {sec.goals && (
        <Section nr={++nr} title="Ziele">
          <div className="grid gap-2 sm:grid-cols-2">
            <Label text="Angestrebter Tabellenplatz – im Traum">
              <input className={inputClass} inputMode="numeric" value={answer.dream} onChange={(e) => set({ dream: e.target.value })} placeholder="z. B. 1" />
            </Label>
            <Label text="Angestrebter Tabellenplatz – mindestens">
              <input className={inputClass} inputMode="numeric" value={answer.minimum} onChange={(e) => set({ minimum: e.target.value })} placeholder="z. B. 5" />
            </Label>
          </div>
          <Label text="Welche Teams sind am Ende sicher hinter uns? (eines pro Zeile)">
            <textarea className={area} rows={3} value={answer.behind} onChange={(e) => set({ behind: e.target.value })} />
          </Label>
        </Section>
      )}

      {sec.values && (
        <Section nr={++nr} title="Werte">
          <p className="text-sm text-slate-400">
            Kreuze {settings.pickCount} Eigenschaften an, die dir für das Team am wichtigsten sind ({answer.values.length}/{settings.pickCount}), und schreibe dazu, was sie bedeuten.
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {settings.values.map((v) => {
              const on = answer.values.includes(v)
              const full = !on && answer.values.length >= settings.pickCount
              return (
                <label key={v} className={`flex min-h-10 items-center gap-2 rounded-md px-2 text-sm ${on ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-200'} ${full ? 'opacity-50' : ''}`}>
                  <input type="checkbox" checked={on} disabled={full} onChange={() => set({ values: toggleValue(answer.values, v, settings.pickCount) })} />
                  {v}
                </label>
              )
            })}
          </div>
          {answer.values.map((v) => (
            <Label key={v} text={`${v} – das bedeutet für mich …`}>
              <textarea className={area} rows={2} value={answer.valueNotes[v] ?? ''} onChange={(e) => set({ valueNotes: { ...answer.valueNotes, [v]: e.target.value } })} />
            </Label>
          ))}
        </Section>
      )}

      {sec.structure && (
        <Section nr={++nr} title="Struktur">
          <p className="text-sm text-slate-400">Welche Rolle hast du in der Mannschaft?</p>
          <div className="grid gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label="Rolle">
            {ROLES.map((r) => (
              <button key={r.key} type="button" role="radio" aria-checked={answer.role === r.key} onClick={() => set({ role: answer.role === r.key ? '' : r.key })} className={`min-h-12 rounded-md px-2 py-1 text-left text-sm ${answer.role === r.key ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}>
                <div className="font-semibold">{r.name}</div>
                <div className="text-xs opacity-80">{r.hint}</div>
              </button>
            ))}
          </div>
          <p className="mt-1 text-sm text-slate-400">Mit welchen 3 Spielern würdest du im Trainingslager das Zimmer teilen?</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {answer.roommates.map((n, i) => (
              <input key={i} className={inputClass} list="teamform-squad" aria-label={`Zimmer ${i + 1}`} value={n} placeholder={`Spieler ${i + 1}`} onChange={(e) => set({ roommates: at(answer.roommates, i, e.target.value) as Answer['roommates'] })} />
            ))}
          </div>
          <p className="mt-1 text-sm text-slate-400">Welche 2 Spieler sollen auf dem Platz das Kommando übernehmen?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {answer.commanders.map((n, i) => (
              <input key={i} className={inputClass} list="teamform-squad" aria-label={`Kommando ${i + 1}`} value={n} placeholder={`Spieler ${i + 1}`} onChange={(e) => set({ commanders: at(answer.commanders, i, e.target.value) as Answer['commanders'] })} />
            ))}
          </div>
          <Label text="Wer soll Kapitän sein?">
            <input className={inputClass} list="teamform-squad" value={answer.captain} onChange={(e) => set({ captain: e.target.value })} />
          </Label>
        </Section>
      )}

      {sec.personal && (
        <Section nr={++nr} title="Deine Ziele">
          <div className="grid gap-2 sm:grid-cols-3">
            <Label text="Tore">
              <input className={inputClass} inputMode="numeric" value={answer.personal.goals} onChange={(e) => set({ personal: { ...answer.personal, goals: e.target.value } })} />
            </Label>
            <Label text="Einsätze">
              <input className={inputClass} inputMode="numeric" value={answer.personal.appearances} onChange={(e) => set({ personal: { ...answer.personal, appearances: e.target.value } })} />
            </Label>
            <Label text="Vorlagen">
              <input className={inputClass} inputMode="numeric" value={answer.personal.assists} onChange={(e) => set({ personal: { ...answer.personal, assists: e.target.value } })} />
            </Label>
          </div>
          <Label text="Wie kannst du der Mannschaft helfen?">
            <textarea className={area} rows={3} value={answer.help} onChange={(e) => set({ help: e.target.value })} />
          </Label>
        </Section>
      )}
    </div>
  )
}
