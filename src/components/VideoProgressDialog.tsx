import { useRef } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { VideoProgress } from '../video/exportVideo'
import { buttonClass } from './ui'

/**
 * Progress of a video export with "Abbrechen". `frames`: the video is drawn frame by frame
 * (3D figures) instead of being recorded in real time.
 */
export function VideoProgressDialog({ progress, onCancel, frames = false }: { progress: VideoProgress; onCancel: () => void; frames?: boolean }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const percent = progress.phase === 'preparing' ? null : Math.round(progress.progress * 100)
  const text = {
    recording: frames ? 'Video wird erstellt …' : 'Video wird aufgenommen …',
    preparing: 'MP4-Umwandlung wird vorbereitet …',
    converting: 'Video wird in MP4 umgewandelt …',
  }[progress.phase]
  const hint = {
    recording: frames
      ? 'Das Video entsteht Bild für Bild. Bitte lass dieses Fenster im Vordergrund.'
      : 'Die Aufnahme läuft in Echtzeit. Bitte lass dieses Fenster im Vordergrund.',
    preparing: 'Beim ersten Mal wird der Umwandler geladen (ca. 30 MB).',
    converting: 'Das kann etwas dauern.',
  }[progress.phase]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-progress-title"
        className="outline-none w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
      >
        <h2 id="video-progress-title" className="text-base font-semibold text-white">
          {text}
        </h2>
        <p className="mt-1 text-sm text-slate-400">{hint}</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-700">
          <div
            className={`h-full bg-emerald-500 transition-[width] ${percent === null ? 'w-1/3 animate-pulse' : ''}`}
            style={percent === null ? undefined : { width: `${percent}%` }}
          />
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-slate-400 tabular-nums">{percent === null ? '' : `${percent} %`}</span>
          <button type="button" className={buttonClass} onClick={onCancel}>
            Abbrechen
          </button>
        </div>
      </div>
    </div>
  )
}
