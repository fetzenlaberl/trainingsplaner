import { useState } from 'react'
import { speechSupported, useSpeech } from '../tagging/useSpeech'

/** "🎙 Diktieren": speech in de-AT is added to a text field (until tapped again). Hidden where the browser cannot listen. */
export function DictateButton({ onText }: { onText: (text: string) => void }) {
  const [error, setError] = useState('')
  const { listening, start, stop } = useSpeech(
    (texts) => onText(texts[0]),
    (text) => setError(text),
  )
  if (!speechSupported()) return null
  return (
    <span className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={listening}
        className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${listening ? 'animate-pulse bg-red-700 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
        onClick={() => {
          setError('')
          if (listening) stop()
          else start(true)
        }}
      >
        {listening ? '⏹ Diktat beenden' : '🎙 Diktieren'}
      </button>
      {listening && <span className="text-xs text-slate-400">Sprich einfach – jeder Satz kommt unten dazu.</span>}
      {error && <span className="text-xs text-red-300">{error}</span>}
    </span>
  )
}
