import { ROLES, initialsOf, toggleValue, type Answer, type FormData } from '../../questionnaire/questionnaire'
import { ownRowIndex } from '../../questionnaire/tableImport'
import * as T from '../../questionnaire/texts'
import { hasClubPart } from '../../questionnaire/club'
import { inputClass } from '../ui'
import { MountainGraphic } from './MountainGraphic'
import { FormHeaderBar } from './FormHeaderBar'
import { PitchPick } from './PitchPick'

const area = `${inputClass} w-full py-2`

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-700 bg-slate-900 p-3">
      <h3 className="mb-2 text-base font-bold uppercase tracking-wide text-white">{title}</h3>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  )
}

const Hint = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-slate-300">{children}</p>

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-slate-300">
      {text}
      {children}
    </label>
  )
}

/** The sheet for one player, in the order and wording of the original "Teamentwicklung" sheet. */
export function AnswerForm({ form, answer, onChange }: { form: FormData; answer: Answer; onChange: (a: Answer) => void }) {
  const { settings, header } = form
  const sec = settings.sections
  const set = (patch: Partial<Answer>) => onChange({ ...answer, ...patch })
  const at = <T,>(list: T[], i: number, v: T): T[] => list.map((x, j) => (j === i ? v : x))
  const mot = T.motivation(header)
  const own = ownRowIndex(settings.table, settings.ownTeam || header.club || header.team)
  const toggleBehind = (name: string) => set({ behind: answer.behind.includes(name) ? answer.behind.filter((x) => x !== name) : [...answer.behind, name] })

  return (
    <div className="flex flex-col gap-3">
      <FormHeaderBar header={header} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Label text="NAME:">
          <input className={inputClass} list="teamform-squad" value={answer.player} onChange={(e) => set({ player: e.target.value, initials: answer.initials === initialsOf(answer.player) ? initialsOf(e.target.value) : answer.initials })} placeholder="Vor- und Zuname" />
        </Label>
        <Label text="Datum:">
          <input className={inputClass} type="date" value={answer.date} onChange={(e) => set({ date: e.target.value })} />
        </Label>
      </div>
      <datalist id="teamform-squad">
        {settings.squad.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <Section title="1. Unsere Motivation:">
        <Hint>{mot.intro}</Hint>
        <Hint>{mot.question}</Hint>
        <p className="font-semibold text-white">Nenne 3 Gründe:</p>
        {answer.reasons.map((r, i) => (
          <input key={i} className={inputClass} aria-label={`Grund ${i + 1}`} value={r} placeholder={`${i + 1}.`} onChange={(e) => set({ reasons: at(answer.reasons, i, e.target.value) as Answer['reasons'] })} />
        ))}
      </Section>

      {sec.goals && (
        <Section title="2. Unsere Ziele">
          <Hint>{T.goalsIntro(header)}</Hint>
          <p className="font-semibold text-white">Beantworte die folgenden Fragen:</p>
          <p className="text-sm font-semibold text-slate-200">2.1 Welchen Tabellenplatz strebst du an ?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Label text="im Traum:">
              <input className={inputClass} inputMode="numeric" value={answer.dream} onChange={(e) => set({ dream: e.target.value })} />
            </Label>
            <Label text="mindestens:">
              <input className={inputClass} inputMode="numeric" value={answer.minimum} onChange={(e) => set({ minimum: e.target.value })} />
            </Label>
          </div>
          <p className="text-sm font-semibold text-slate-200">2.2 Welche Teams sind in der Abschlusstabelle auf jeden Fall hinter uns ?</p>
          {settings.table.length > 0 ? (
            <div className="grid gap-1 sm:grid-cols-2">
              {settings.table.map((r, i) => (
                <label key={r.rank} className={`flex min-h-10 items-center gap-2 rounded-md px-2 text-sm ${i === own ? 'bg-slate-700 text-slate-400' : answer.behind.includes(r.name) ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-200'}`}>
                  <input type="checkbox" disabled={i === own} checked={answer.behind.includes(r.name)} onChange={() => toggleBehind(r.name)} />
                  <span className="w-6 text-right text-xs opacity-70">{r.rank}.</span>
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  <span className="italic">{r.points}</span>
                </label>
              ))}
            </div>
          ) : (
            <Label text="Teams (eines pro Zeile)">
              <textarea className={area} rows={3} value={answer.behind.join('\n')} onChange={(e) => set({ behind: e.target.value.split('\n') })} />
            </Label>
          )}
          {own >= 0 && (
            <p className="text-sm italic text-slate-300">
              {settings.table[own].name} {settings.table[own].points} Punkte
            </p>
          )}
        </Section>
      )}

      {sec.values && (
        <Section title="3. Unsere Werte">
          <Hint>{T.VALUES_INTRO}</Hint>
          <ul className="list-none text-sm text-slate-300">
            {T.VALUES_QUESTIONS.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
          <p className="font-semibold text-white">{T.VALUES_TASK.replace('5 Attribute', `${settings.pickCount} Attribute`)} ({answer.values.length}/{settings.pickCount})</p>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {settings.values.map((v) => {
              const on = answer.values.includes(v)
              const full = !on && answer.values.length >= settings.pickCount
              return (
                <label key={v} className={`flex min-h-10 items-center gap-2 rounded-md px-2 text-sm uppercase ${on ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-200'} ${full ? 'opacity-50' : ''}`}>
                  <input type="checkbox" checked={on} disabled={full} onChange={() => set({ values: toggleValue(answer.values, v, settings.pickCount) })} />
                  {v}
                </label>
              )
            })}
          </div>
          {answer.values.map((v) => (
            <Label key={v} text={`${v}: Das bedeutet für mich …`}>
              <textarea className={area} rows={2} value={answer.valueNotes[v] ?? ''} onChange={(e) => set({ valueNotes: { ...answer.valueNotes, [v]: e.target.value } })} />
            </Label>
          ))}
        </Section>
      )}

      {sec.structure && (
        <Section title="4. Unsere Struktur">
          <Hint>{T.STRUCTURE_INTRO}</Hint>
          <ol className="list-decimal pl-5 text-sm text-slate-300">
            {T.STRUCTURE_ROLES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
          <Hint>{T.STRUCTURE_ASK}</Hint>
          <p className="font-semibold text-white">ICH SEHE MICH ALS …</p>
          <div className="grid gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label="Ich sehe mich als">
            {ROLES.map((r) => (
              <button key={r.key} type="button" role="radio" aria-checked={answer.role === r.key} onClick={() => set({ role: answer.role === r.key ? '' : r.key })} className={`min-h-12 rounded-md px-2 py-1 text-left text-sm ${answer.role === r.key ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}>
                <div className="font-semibold">{r.name}</div>
                <div className="text-xs opacity-80">{r.hint}</div>
              </button>
            ))}
          </div>
          <p className="mt-1 text-sm text-slate-200">
            4.1. Mit welchen <b>drei Spielern</b> würdest du in einem TRAININGSLAGER am liebsten das Zimmer teilen?
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {answer.roommates.map((n, i) => (
              <input key={i} className={inputClass} list="teamform-squad" aria-label={`Zimmer ${i + 1}`} value={n} placeholder={`Spieler ${i + 1}`} onChange={(e) => set({ roommates: at(answer.roommates, i, e.target.value) as Answer['roommates'] })} />
            ))}
          </div>
          <p className="mt-1 text-sm text-slate-200">
            4.2. Welche <b>zwei Spieler</b> sollten deiner Meinung nach auf dem Platz das Kommando übernehmen?
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {answer.commanders.map((n, i) => (
              <input key={i} className={inputClass} list="teamform-squad" aria-label={`Kommando ${i + 1}`} value={n} placeholder={`Spieler ${i + 1}`} onChange={(e) => set({ commanders: at(answer.commanders, i, e.target.value) as Answer['commanders'] })} />
            ))}
          </div>
          <p className="mt-1 text-sm text-slate-200">
            4.3. Welcher <b>Spieler</b> sollte deiner Meinung der Kapitän sein?
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Label text="Nr1">
              <input className={inputClass} list="teamform-squad" value={answer.captain} onChange={(e) => set({ captain: e.target.value })} />
            </Label>
            <Label text="Nr2">
              <input className={inputClass} list="teamform-squad" value={answer.captain2} onChange={(e) => set({ captain2: e.target.value })} />
            </Label>
          </div>
        </Section>
      )}

      {sec.personal && (
        <Section title="5. Deine Ziele">
          <Hint>{T.PERSONAL_INTRO}</Hint>
          {([
            ['aims', T.PERSONAL_QUESTIONS[0]],
            ['help', T.PERSONAL_QUESTIONS[1]],
            ['develop', T.PERSONAL_QUESTIONS[2]],
          ] as const).map(([key, q], i) => (
            <Label key={key} text={`${i + 1}. ${q}`}>
              <textarea className={area} rows={3} value={answer[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<Answer>)} />
            </Label>
          ))}
          <p className="text-sm font-semibold text-slate-200">Welcher Platz? Wie viele Punkte?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Label text="Platz">
              <input className={inputClass} inputMode="numeric" value={answer.guessPlace} onChange={(e) => set({ guessPlace: e.target.value })} />
            </Label>
            <Label text="Punkte">
              <input className={inputClass} inputMode="numeric" value={answer.guessPoints} onChange={(e) => set({ guessPoints: e.target.value })} />
            </Label>
          </div>
          {settings.table.length > 0 && (
            <div className="overflow-x-auto rounded-md bg-slate-800 p-2">
              <table className="w-full text-xs text-slate-200">
                <thead className="text-left text-slate-400">
                  <tr>
                    <th>#</th>
                    <th>Mannschaft</th>
                    <th>Sp</th>
                    <th>Tore</th>
                    <th>P</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.table.map((r, i) => (
                    <tr key={r.rank} className={i === own ? 'font-bold text-emerald-300' : ''}>
                      <td>{r.rank}.</td>
                      <td>{r.name}</td>
                      <td>{r.played ?? ''}</td>
                      <td>{r.goals}</td>
                      <td>{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}

      {sec.position && (
        <Section title="Deine Position">
          <Hint>{T.POSITION_INTRO}</Hint>
          <Label text="Initialen (Vor- und Zuname)">
            <input className={`${inputClass} w-24`} maxLength={4} value={answer.initials} onChange={(e) => set({ initials: e.target.value.toUpperCase() })} />
          </Label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <PitchPick title="eigener Ballbesitz" possession="own" initials={answer.initials} mark={answer.pitchOwn} onChange={(m) => set({ pitchOwn: m })} />
            <PitchPick title="Gegnerballbesitz" possession="opp" initials={answer.initials} mark={answer.pitchOpp} onChange={(m) => set({ pitchOpp: m })} />
          </div>
          <Label text="Begründe deine Antwort:">
            <textarea className={area} rows={3} value={answer.positionReason} onChange={(e) => set({ positionReason: e.target.value })} />
          </Label>
        </Section>
      )}

      {hasClubPart(form.club) && (
        <Section title={`Unser Verein${header.club ? `: ${header.club}` : ''}`}>
          <MountainGraphic mountain={form.club.mountain} tag={form.club.tag} motto={form.club.motto} />
          {form.club.principles.length > 0 && (
            <>
              <p className="font-semibold text-white">Unsere Prinzipien: Wie sicher sitzt jedes bei dir? (1 = unklar, 5 = sitzt)</p>
              <ul className="flex flex-col gap-1.5">
                {form.club.principles.map((p) => (
                  <li key={p.code} className="flex flex-wrap items-center gap-2 rounded-md bg-slate-800 p-2 text-sm text-slate-200">
                    <span className="w-9 font-bold text-emerald-300">{p.code}</span>
                    <span className="min-w-0 flex-1">{p.text}</span>
                    <span className="flex gap-1" role="radiogroup" aria-label={`${p.code} Einschätzung`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" role="radio" aria-checked={answer.principleRatings[p.code] === n} className={`h-9 w-9 rounded-md ${answer.principleRatings[p.code] === n ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200'}`} onClick={() => { const r = { ...answer.principleRatings }; if (r[p.code] === n) delete r[p.code]; else r[p.code] = n; set({ principleRatings: r }) }}>
                          {n}
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="font-semibold text-white">An welchen 3 Prinzipien willst du zuerst arbeiten? ({answer.principleFocus.length}/3)</p>
              <div className="flex flex-wrap gap-1.5">
                {form.club.principles.map((p) => {
                  const on = answer.principleFocus.includes(p.code)
                  return (
                    <button key={p.code} type="button" aria-pressed={on} disabled={!on && answer.principleFocus.length >= 3} className={`min-h-9 rounded-md px-3 text-sm disabled:opacity-40 ${on ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200'}`} onClick={() => set({ principleFocus: on ? answer.principleFocus.filter((x) => x !== p.code) : [...answer.principleFocus, p.code] })}>
                      {p.code}
                    </button>
                  )
                })}
              </div>
            </>
          )}
          {form.club.virtues.length > 0 && (
            <Label text="Welche unserer Tugenden ist für dich die wichtigste?">
              <select className={inputClass} value={answer.virtuePick} onChange={(e) => set({ virtuePick: e.target.value })}>
                <option value="">–</option>
                {form.club.virtues.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}{v.meaning ? ` – ${v.meaning}` : ''}
                  </option>
                ))}
              </select>
            </Label>
          )}
          <Label text="Was brauchst du vom Trainer und vom Verein, um das Ziel zu erreichen?">
            <textarea className={area} rows={3} value={answer.needFromCoach} onChange={(e) => set({ needFromCoach: e.target.value })} />
          </Label>
        </Section>
      )}

      {sec.selfview && (
        <Section title="5a. Dein Selbstbild">
          <Label text={`1. ${T.SELFVIEW_QUESTIONS[0]}`}>
            <textarea className={area} rows={3} value={answer.selfView} onChange={(e) => set({ selfView: e.target.value })} />
          </Label>
          <Label text={`2. ${T.SELFVIEW_QUESTIONS[1]}`}>
            <select className={`${inputClass} w-28`} value={answer.fitness} onChange={(e) => set({ fitness: e.target.value })}>
              <option value="">–</option>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i + 1} value={String(i + 1)}>
                  {i + 1}
                </option>
              ))}
            </select>
          </Label>
          <Label text={`3. ${T.SELFVIEW_QUESTIONS[2]}`}>
            <textarea className={area} rows={2} value={answer.improve} onChange={(e) => set({ improve: e.target.value })} />
          </Label>
          <Label text={`4. ${T.SELFVIEW_QUESTIONS[3]}`}>
            <textarea className={area} rows={2} value={answer.idea} onChange={(e) => set({ idea: e.target.value })} />
          </Label>
        </Section>
      )}
    </div>
  )
}
