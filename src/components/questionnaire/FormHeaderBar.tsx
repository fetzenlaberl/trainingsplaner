import type { FormHeader } from '../../questionnaire/questionnaire'

/** Head of the sheet: crest, title, club, team and season. */
export function FormHeaderBar({ header }: { header: FormHeader }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
      {header.crest ? <img src={header.crest} alt="Vereinswappen" className="h-16 w-16 object-contain" /> : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-800 text-2xl">⚽</div>}
      <div className="min-w-0">
        <h2 className="truncate text-lg font-bold text-white">{header.title}</h2>
        <p className="truncate text-sm font-semibold text-slate-200">{[header.club, header.team].filter(Boolean).join(' · ') || 'Verein und Mannschaft unter „Vorlage“ eintragen'}</p>
        <p className="text-sm font-semibold text-slate-300">Saison {header.season}{header.league ? ` · ${header.league}` : ''}</p>
      </div>
    </div>
  )
}
