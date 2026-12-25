import type { jsPDF as JsPDF } from 'jspdf'
import { ghostsFor } from '../animation/ghosts'
import { getViewport } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import { descriptionBlocks, type DescriptionBlock } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { fileNameFromTitle } from '../model/serialize'
import type { Drill } from '../model/types'
import { currentFootnote, stampFootnote } from '../settings/footnote'
import { useDrillStore } from '../store/drillStore'
import { useGhostStore } from '../store/ghostStore'
import { usePrintCropStore } from '../store/printCropStore'
import { cropZoom } from './cropArea'
import { downloadBlob } from './download'
import { allScenesCrop, type SceneSource } from './drillCrop'
import { descriptionHeight, drawBlocks } from './exportDrill'
import { renderScenePerspective, renderSceneToCanvas } from './renderDrill'
import type { Box } from './drillCard'
import { SCENE_SHEET, sceneSheetLayout } from './sceneSheet'

/** Smaller pictures keep the file small; enough for half a page width. */
const PICTURE_SCALE = 14

type SheetDrill = SceneSource & Pick<Drill, 'images'>

interface SheetOptions {
  title: string
  blocks: DescriptionBlock[]
  /** Word before "1 von 2" when the drill needs several pages */
  pageWord: string
  /** Faded earlier scenes */
  ghosts?: boolean
  /** Drawn onto a finished picture, e.g. the footnote */
  stamp?: (canvas: HTMLCanvasElement) => void
}

export interface ScenePicture {
  data: string
  /** Width / height */
  ratio: number
  caption: string
}

/** All scenes of a drill as pictures; with "Nur Ausschnitt drucken" all of them show the same part. */
export async function scenePictures(drill: SheetDrill, { ghosts, stamp }: Pick<SheetOptions, 'ghosts' | 'stamp'> = {}): Promise<ScenePicture[]> {
  const { scenes, fieldType, pitch, camera, images } = drill
  // The same part for all scenes, so the runs can be compared.
  const area = usePrintCropStore.getState().on ? allScenesCrop(drill) : 'full'
  const crop = typeof area === 'string' ? undefined : area
  const scale = crop ? PICTURE_SCALE * cropZoom(viewRect(getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation), crop) : PICTURE_SCALE

  const pictures: ScenePicture[] = []
  for (const [i, scene] of scenes.entries()) {
    const view = scene.camera ?? camera
    const canvas = view?.on
      ? await renderScenePerspective(fieldType, pitch, scene, view.tilt, '#ffffff', PICTURE_SCALE, images, view.turn, view.distance ?? null)
      : await renderSceneToCanvas(fieldType, pitch, scene, scale, images, false, ghosts ? ghostsFor(scenes, i) : undefined, crop)
    stamp?.(canvas)
    pictures.push({ data: canvas.toDataURL('image/jpeg', 0.88), ratio: canvas.width / canvas.height, caption: (scene.caption ?? '').trim() })
  }
  return pictures
}

/** One picture, centred in its box, with number and caption (at most two lines) below. */
export function drawScenePicture(doc: JsPDF, box: Box, { data, ratio, caption }: ScenePicture, number: number): void {
  const height = Math.min(box.height, box.width / ratio)
  const width = height * ratio
  doc.addImage(data, 'JPEG', box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height)
  const label = `${number}.`
  doc.setTextColor(0)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text(caption ? label : `Szene ${number}`, box.x, box.y + box.height + 4.2)
  if (!caption) return
  const indent = doc.getTextWidth(label) + 1.5
  doc.setFont('helvetica', 'normal')
  const lines = doc.splitTextToSize(caption, box.width - indent - 3) as string[]
  const shown = lines.length > 2 ? [lines[0], `${lines[1]} …`] : lines
  shown.forEach((line, k) => doc.text(line, box.x + indent, box.y + box.height + 4.2 + k * 4.2))
}

/** Draws all scenes with number and caption, then the description, starting on the current (empty) A4 portrait page. */
export async function drawSceneSheet(doc: JsPDF, drill: SheetDrill, { title, blocks, pageWord, ghosts, stamp }: SheetOptions): Promise<void> {
  const pictures = await scenePictures(drill, { ghosts, stamp })

  const inner = SCENE_SHEET.width - 2 * SCENE_SHEET.margin
  // Flat and 3D scenes differ in shape: the boxes suit the highest one, wider ones are centred in them.
  const ratio = Math.min(...pictures.map((p) => p.ratio))
  const layout = sceneSheetLayout(pictures.length, ratio, blocks.length > 0 ? descriptionHeight(doc, blocks)(inner) : 0)
  const pageCount = layout.pages.length + (layout.text?.newPage ? 1 : 0)

  const header = (page: number) => {
    if (page > 1) doc.addPage('a4', 'portrait')
    doc.setTextColor(0)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.text(doc.splitTextToSize(title, inner - 25)[0] ?? '', SCENE_SHEET.margin, SCENE_SHEET.margin + 5)
    if (pageCount === 1) return
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(110)
    doc.text(`${pageWord} ${page} von ${pageCount}`, SCENE_SHEET.width - SCENE_SHEET.margin, SCENE_SHEET.margin + 5, { align: 'right' })
    doc.setTextColor(0)
  }

  for (const [pageIndex, page] of layout.pages.entries()) {
    header(pageIndex + 1)
    for (const [i, box] of page.pictures.entries()) {
      const number = page.first + i + 1
      drawScenePicture(doc, box, pictures[number - 1], number)
    }
  }
  if (layout.text) {
    if (layout.text.newPage) header(pageCount)
    drawBlocks(doc, layout.text, blocks)
  }
}

/** "Ablauf in Bildern": every scene of the open drill as a numbered picture with its caption, then the description. */
export async function sceneSheetPdf(): Promise<{ blob: Blob; fileName: string }> {
  // One state for all pictures, also if something changes meanwhile.
  const state = useDrillStore.getState()
  const { title, pitch } = state
  const footnote = currentFootnote(state)
  const notes = pitch.showNotes ? (pitch.notes ?? '').trim() : ''
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  doc.setProperties({ title })
  await drawSceneSheet(doc, state, {
    title,
    blocks: [...descriptionBlocks(state.description, state.sections, drillInfoLine(state.info)), ...(notes ? [{ heading: 'Notizen', text: notes }] : [])],
    pageWord: 'Seite',
    ghosts: useGhostStore.getState().on,
    stamp: (canvas) => {
      const ctx = canvas.getContext('2d')
      if (ctx && footnote) stampFootnote(ctx, canvas.width, canvas.height, footnote, pitch.color === 'white', 0)
    },
  })
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)} Ablauf.pdf` }
}

export async function exportSceneSheet(): Promise<void> {
  const { blob, fileName } = await sceneSheetPdf()
  downloadBlob(blob, fileName)
}
