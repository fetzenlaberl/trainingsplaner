import { focusCounts, principleAverages } from '../../questionnaire/club'
import { averageFitness, behindCounts, medianOf, captainCounts, commanderCounts, missingPlayers, reasonList, roleCounts, valueCounts, type Count, type FormData } from '../../questionnaire/questionnaire'

function countsOf(names: string[]): Count[] {
  const m = new Map<string, number>()
  for (const n of names.map((x) => x.trim()).filter(Boolean)) m.set(n, (m.get(n) ?? 0) + 1)
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
}

function Bars({ title, rows, max }: { title: string; rows: Count[]; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.count))
  return (
    <section className="rounded-lg border border-slate-700 bg-slate-900 p-3">
      <h3 className="mb-2 font-semibold text-white">{title}</h3>
      {rows.length === 0 && <p className="text-sm text-slate-400">Noch keine Antworten.</p>}
      <ul className="flex flex-col gap-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2 text-sm text-slate-200">
            <span className="w-44 shrink-0 truncate">{r.name}</span>
            <span className="h-3 rounded bg-emerald-600" style={{ width: `${(r.count / top) * 100}%`, minWidth: r.count ? 4 : 0 }} />
            <span className="text-slate-400">{r.count}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Overview over all players: values, roles, captain and command votes, reasons without names. */
export function QuestionnaireResults({ form }: { form: FormData }) {
  const { answers, settings } = form
  const missing = missingPlayers(settings.squad, answers)
  const reasons = reasonList(answers)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-300">
        {answers.length} Antwort{answers.length === 1 ? '' : 'en'}
        {settings.squad.length > 0 && ` von ${settings.squad.length} im Kader`}
        {missing.length > 0 && <span className="text-slate-400"> · fehlt noch: {missing.join(', ')}</span>}
      </p>
      <section className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-200">
        <h3 className="mb-1 font-semibold text-white">Ziele und Selbstbild</h3>
        <p>Platz im Traum (Mitte): {medianOf(answers.map((a) => a.dream)) ?? '–'} · mindestens (Mitte): {medianOf(answers.map((a) => a.minimum)) ?? '–'}</p>
        <p>Tipp Endplatz (Mitte): {medianOf(answers.map((a) => a.guessPlace)) ?? '–'} · Punkte (Mitte): {medianOf(answers.map((a) => a.guessPoints)) ?? '–'}</p>
        <p>Fitness nach eigener Sicht (Ø 1–10): {averageFitness(answers) ?? '–'}</p>
      </section>
      <Bars title="Wichtigste Werte" rows={valueCounts(answers, settings.values)} />
      {form.club.principles.length > 0 && (
        <>
          <Bars title="Prinzipien: Wer will zuerst daran arbeiten?" rows={focusCounts(answers, form.club.principles).map((f) => ({ name: `${f.code} ${f.text}`, count: f.count }))} />
          <section className="rounded-lg border border-slate-700 bg-slate-900 p-3">
            <h3 className="mb-2 font-semibold text-white">Prinzipien: Selbsteinschätzung (Ø 1–5, schwächste zuerst = Trainingsschwerpunkte)</h3>
            <ul className="flex flex-col gap-1 text-sm text-slate-200">
              {principleAverages(answers, form.club.principles).map((r) => (
                <li key={r.code}>
                  <b className="text-emerald-300">{r.code}</b> {r.text}: {r.average ?? '–'} <span className="text-slate-400">({r.votes})</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <Bars title="Rollen" rows={roleCounts(answers).map((r) => ({ name: r.name, count: r.count }))} />
      {form.club.virtues.length > 0 && <Bars title="Wichtigste Tugend" rows={countsOf(answers.map((a) => a.virtuePick))} />}
      <Bars title="Sicher hinter uns (laut Spielern)" rows={behindCounts(answers)} />
      <Bars title="Wer soll Kapitän sein?" rows={captainCounts(answers)} />
      <Bars title="Wer übernimmt das Kommando?" rows={commanderCounts(answers)} />
      <section className="rounded-lg border border-slate-700 bg-slate-900 p-3">
        <h3 className="mb-2 font-semibold text-white">Gründe fürs Team (ohne Namen)</h3>
        {reasons.length === 0 ? <p className="text-sm text-slate-400">Noch keine Antworten.</p> : <ul className="list-disc pl-5 text-sm text-slate-200">{reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>}
      </section>
      <p className="text-xs text-slate-500">Zimmerwünsche stehen nur im einzelnen Bogen unter „Antworten“.</p>
    </div>
  )
}
