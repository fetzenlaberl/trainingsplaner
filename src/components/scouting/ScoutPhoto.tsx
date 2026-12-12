import { useRef, useState } from 'react'
import { photoFromFile } from '../../scouting/scoutPhoto'

/** Portrait of the player: tap to choose a photo (camera or gallery), ✕ removes it. */
export function ScoutPhoto({ photo, name, onChange, size = 96 }: { photo: string | undefined; name: string; onChange: (photo: string | undefined) => void; size?: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState(false)
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label={photo ? `Foto von ${name || 'Spieler'} ändern` : `Foto für ${name || 'Spieler'} wählen`}
        className="overflow-hidden rounded-lg border border-slate-600 bg-slate-800 hover:border-emerald-500"
        style={{ width: size, height: (size * 4) / 3 }}
      >
        {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <PhotoPlaceholder />}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const url = await photoFromFile(f)
          setError(!url)
          if (url) onChange(url)
        }}
      />
      {photo && (
        <button type="button" className="text-xs text-slate-400 underline hover:text-red-300" onClick={() => onChange(undefined)}>
          Foto entfernen
        </button>
      )}
      {error && <span className="text-xs text-red-300">Bild nicht lesbar</span>}
    </div>
  )
}

/** Simple own silhouette with a camera hint. */
export function PhotoPlaceholder() {
  return (
    <svg viewBox="0 0 30 40" className="h-full w-full" aria-hidden="true">
      <circle cx="15" cy="14" r="6" fill="#475569" />
      <path d="M4 38 C4 27 9 23 15 23 C21 23 26 27 26 38 Z" fill="#475569" />
      <text x="15" y="36" textAnchor="middle" fontSize="5" fill="#cbd5e1">
        + Foto
      </text>
    </svg>
  )
}
