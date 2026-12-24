import { useRef, useState, type ReactNode } from 'react'
import { sceneStartTime, totalDuration } from '../animation/interpolate'
import { playScenes } from '../animation/playScenes'
import { drawSign } from '../export/signPicture'
import { useDrillStore } from '../store/drillStore'
import { usePlaybackStore } from '../store/playbackStore'
import { liveFiguresView, useFigures3dStore } from '../store/figures3dStore'
import type { VideoProgress } from '../video/exportVideo'
import type { FigureExportInput } from '../stage3d/exportFigures'
import { VideoProgressDialog } from './VideoProgressDialog'

// Picture and video of the 3D figure view ("3D-Figuren"), used by the export menu and by the
// buttons in the view itself (also on the phone). The export code and three.js load on use.

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

function exportInput(): FigureExportInput {
  const d = useDrillStore.getState()
  const f = useFigures3dStore.getState()
  return {
    drill: { title: d.title, fieldType: d.fieldType, pitch: d.pitch, scenes: playScenes(d.scenes, d.stepTiming), camera: d.camera, stepTiming: d.stepTiming },
    settings: f.settings,
    camera: f.camera,
    pose: liveFiguresView()?.pose() ?? null,
    speed: usePlaybackStore.getState().speed,
    drawSign: (item, ownTail, maxPixels) => drawSign(item, d.images, ownTail, maxPixels),
  }
}

async function showError(err: unknown) {
  console.error(err)
  const { FiguresExportError } = await import('../stage3d/exportFigures')
  window.alert(
    err instanceof FiguresExportError
      ? `Export fehlgeschlagen: ${err.message}`
      : '3D-Export fehlgeschlagen (zu wenig Grafikspeicher oder WebGL 2 fehlt). Bitte versuche es noch einmal.',
  )
}

export function useFiguresExport(): {
  canVideo: boolean
  busy: boolean
  exportPicture: () => Promise<void>
  exportVideo: () => Promise<void>
  dialog: ReactNode
} {
  const canVideo = useDrillStore((s) => totalDuration(playScenes(s.scenes, s.stepTiming)) > 0)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<VideoProgress | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  async function exportPicture() {
    if (busy) return
    setBusy(true)
    try {
      const d = useDrillStore.getState()
      const time = usePlaybackStore.getState().time ?? sceneStartTime(d.scenes, d.sceneIndex)
      const { exportFiguresPicture } = await import('../stage3d/exportFigures')
      await exportFiguresPicture(exportInput(), time, liveFiguresView()?.aspect() ?? 16 / 9)
    } catch (err) {
      await showError(err)
    } finally {
      setBusy(false)
    }
  }

  async function exportVideo() {
    if (busy || !canVideo) return
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    setProgress({ phase: 'recording', progress: 0 })
    try {
      const { exportFiguresVideo } = await import('../stage3d/exportFigures')
      // after "Abbrechen" the dialog closes at once; the last frame still finishes in the background
      await exportFiguresVideo(exportInput(), (p) => !controller.signal.aborted && setProgress(p), controller.signal)
    } catch (err) {
      if (!isAbort(err)) await showError(err)
    } finally {
      abortRef.current = null
      setProgress(null)
      setBusy(false)
    }
  }

  const dialog = progress ? <VideoProgressDialog
      frames
      progress={progress}
      onCancel={() => {
        abortRef.current?.abort()
        setProgress(null)
      }}
    /> : null
  return { canVideo, busy, exportPicture, exportVideo, dialog }
}
