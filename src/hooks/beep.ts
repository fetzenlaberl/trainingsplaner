// A short signal at the end of a block: two tones made in the browser (no sound file) and a
// vibration where the device has one. Silent if the browser does not allow sound.

let audio: AudioContext | null = null

/** Call from a tap first (browsers allow sound only after the user touched the page). */
export function unlockSound(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    audio ??= new Ctx()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch {
    audio = null
  }
}

export function blockEndSignal(): void {
  navigator.vibrate?.([300, 150, 300])
  if (!audio) return
  try {
    const start = audio.currentTime
    for (const [i, freq] of [880, 1320].entries()) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.frequency.value = freq
      const t = start + i * 0.28
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
      osc.connect(gain).connect(audio.destination)
      osc.start(t)
      osc.stop(t + 0.26)
    }
  } catch {
    // no sound – the vibration and the red clock remain
  }
}
