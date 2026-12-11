import { useEffect, useRef, useState } from 'react'
import { speechSupported, useSpeech } from './useSpeech'

/**
 * Command line for tagging: type ("10 Pass plus", Enter) or speak (🎙). Opens listening at once
 * where the browser can recognise speech; the text field also works offline.
 */
export function VoiceBar({
  continuous,
  onCommand,
  onError,
  onClose,
}: {
  continuous: boolean
  onCommand: (texts: string[], at: number) => void
  onError: (text: string) => void
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const [heard, setHeard] = useState('')
  const supported = speechSupported()
  const input = useRef<HTMLInputElement>(null)
  const speech = useSpeech(
    (texts, at) => {
      setHeard(texts[0])
      onCommand(texts, at)
    },
    onError,
  )
  const { start } = speech

  useEffect(() => {
    if (supported) start(continuous)
    else input.current?.focus()
  }, [supported, continuous, start])

  function submit() {
    const value = text.trim()
    if (!value) return
    onCommand([value], Date.now())
    setText('')
  }

  return (
    <div className="shrink-0 border-y border-slate-800 bg-slate-900/80 px-3 py-1.5" role="group" aria-label="Befehle">
      <div className="flex items-center gap-2">
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit()
          }}
          enterKeyHint="send"
          autoComplete="off"
          placeholder="z. B. 10 Pass plus"
          aria-label="Befehl eingeben"
          className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-800 px-3 text-base text-white placeholder:text-slate-500"
        />
        <button type="button" onClick={submit} className="min-h-10 rounded-lg bg-slate-700 px-3 text-sm font-semibold">
          OK
        </button>
        {supported && (
          <button
            type="button"
            aria-pressed={speech.listening}
            onClick={() => (speech.listening ? speech.stop() : speech.start(continuous))}
            className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${speech.listening ? 'animate-pulse bg-red-600' : 'bg-slate-700'}`}
          >
            {speech.listening ? '● Hört zu' : '🎙'}
          </button>
        )}
        <button type="button" aria-label="Befehle schließen" onClick={onClose} className="min-h-10 rounded-lg bg-slate-800 px-3 text-sm">
          ✕
        </button>
      </div>
      <p className="mt-1 truncate text-xs text-slate-400">
        {heard
          ? `Gehört: „${heard}“`
          : supported
            ? `${continuous ? 'Hört dauernd zu' : 'Ein Befehl pro Antippen'} · Spracherkennung braucht meist Internet, das Textfeld nicht.`
            : 'Spracherkennung gibt es in diesem Browser nicht – Befehle eintippen geht auch offline.'}
      </p>
    </div>
  )
}
