import { useEffect, useState } from 'react'

// Small preview pictures (figure id → data URL) for the sidebar and the choice of the pose;
// loaded when they are first shown.

let thumbs: Record<string, string> | null = null
let loading: Promise<Record<string, string>> | null = null

async function load(): Promise<Record<string, string>> {
  const [trainer, players] = await Promise.all([import('../assets/realfigures/thumbs-trainer.json'), import('../assets/realfigures/thumbs-players.json')])
  return { ...trainer.default, ...players.default }
}

/** The preview pictures; empty while they are loading. */
export function useFigureThumbs(): Record<string, string> {
  const [shown, setShown] = useState(thumbs)
  useEffect(() => {
    if (thumbs) return
    let current = true
    loading ??= load()
    loading.then(
      (all) => {
        thumbs = all
        if (current) setShown(all)
      },
      () => {
        loading = null
      },
    )
    return () => {
      current = false
    }
  }, [])
  return shown ?? {}
}
