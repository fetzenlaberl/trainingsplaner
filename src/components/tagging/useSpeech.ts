import { useCallback, useEffect, useRef, useState } from 'react'

// The Web Speech API is not in the TypeScript DOM types of every browser; only what is used here.
interface RecognitionAlternative {
  transcript: string
}
interface RecognitionEvent {
  resultIndex: number
  results: ArrayLike<ArrayLike<RecognitionAlternative> & { isFinal: boolean }>
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  onspeechstart: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionClass = new () => Recognition

function recognitionClass(): RecognitionClass | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const speechSupported = () => recognitionClass() !== null

const ERRORS: Record<string, string> = {
  'not-allowed': 'Mikrofon nicht erlaubt (in den Browser-Einstellungen freigeben).',
  'service-not-allowed': 'Spracherkennung ist in diesem Browser gesperrt.',
  network: 'Spracherkennung braucht Internet – das Textfeld geht auch offline.',
  'audio-capture': 'Kein Mikrofon gefunden.',
  'language-not-supported': 'Deutsch (Österreich) wird hier nicht erkannt.',
}

/**
 * Speech recognition in de-AT. `onHeard` gets the alternatives of each finished sentence and the
 * time the speaking began. With `continuous` it keeps listening until `stop`.
 */
export function useSpeech(onHeard: (texts: string[], at: number) => void, onError: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const rec = useRef<Recognition | null>(null)
  const wanted = useRef<'once' | 'continuous' | null>(null)
  const startedAt = useRef(0)
  const callbacks = useRef({ onHeard, onError })
  useEffect(() => {
    callbacks.current = { onHeard, onError }
  })

  const stop = useCallback(() => {
    wanted.current = null
    rec.current?.abort()
    rec.current = null
    setListening(false)
  }, [])

  const start = useCallback((continuous: boolean) => {
    const Class = recognitionClass()
    if (!Class) return
    rec.current?.abort()
    const r = new Class()
    r.lang = 'de-AT'
    r.continuous = continuous
    r.interimResults = false
    r.maxAlternatives = 3
    startedAt.current = Date.now()
    r.onspeechstart = () => {
      startedAt.current = Date.now()
    }
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i]
        if (!result.isFinal) continue
        const texts = Array.from({ length: result.length }, (_, k) => result[k].transcript.trim()).filter(Boolean)
        if (texts.length) callbacks.current.onHeard(texts, startedAt.current)
        startedAt.current = Date.now()
      }
    }
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      wanted.current = null
      callbacks.current.onError(ERRORS[e.error] ?? `Spracherkennung: ${e.error}`)
    }
    r.onend = () => {
      // Browsers end continuous listening after a pause; start again while it is wanted.
      if (wanted.current === 'continuous' && rec.current === r) {
        try {
          r.start()
          return
        } catch {
          /* falls through to stopped */
        }
      }
      if (rec.current === r) {
        rec.current = null
        wanted.current = null
        setListening(false)
      }
    }
    wanted.current = continuous ? 'continuous' : 'once'
    rec.current = r
    try {
      r.start()
      setListening(true)
    } catch {
      rec.current = null
      wanted.current = null
      callbacks.current.onError('Spracherkennung konnte nicht starten.')
    }
  }, [])

  useEffect(() => stop, [stop])
  return { listening, start, stop }
}
