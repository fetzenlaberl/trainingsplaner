// Grid, pressing marks and retreat lines of the flat pitch as flat shapes on the 3D turf. The layout
// comes from src/field/ (the same functions the flat pitch uses), nothing is worked out again here.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PITCH, type FieldType } from '../field/dimensions'
import { COLOR_GRID_OPACITY, fitGridLabel, fitGridToField, gridFills, gridLines, pitchGridLabels, type GridLabel } from '../field/pitchGrid'
import { hasMarks, MARK_LABEL_SIZE, MARKS_OPACITY, marksLayout, marksRange } from '../field/pitchMarks'
import { RETREAT_LINE_DISTANCE, type MarkStroke, type PitchStyle } from '../field/pitchStyle'
import { viewRotation } from '../field/orientation'
import { lineMaterial, PAINT_DEPTH, stripGeo } from './pitch'

type P2 = [number, number]
/** Width of the painted lines in meters */
const LINE = 0.12
/** Grid and pressing lines are a little wider than the white lines, so they can be told apart from far away */
const GRID_LINE = 0.18
const MARK_LINE = 0.3
/** Zone numbers in the corner of their cell: size and distance to the lines (as in the flat pitch) */
const CORNER_LABEL_SIZE = 2.2
const CORNER_LABEL_PADDING = 0.8

/** A straight line as one band or as dashes / dots of real length. */
function strokeGeo(a: P2, b: P2, width: number, stroke: MarkStroke): THREE.BufferGeometry[] {
  if (stroke === 'solid') return [stripGeo([a, b], width)]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [on, off] = stroke === 'dotted' ? [width, width * 1.6] : [1.6, 1.1]
  const n = Math.max(1, Math.round((length + off) / (on + off)))
  const step = (length + off) / n
  const at = (d: number): P2 => [a[0] + ((b[0] - a[0]) * d) / length, a[1] + ((b[1] - a[1]) * d) / length]
  return Array.from({ length: n }, (_, i) => stripGeo([at(i * step), at(Math.min(length, i * step + step - off))], width))
}

/** Flat polygon on the ground (x1, y1, x2, y2 …). */
function areaGeo(points: number[]): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  for (let i = 0; i < points.length; i += 2) {
    if (i === 0) shape.moveTo(points[0], -points[1])
    else shape.lineTo(points[i], -points[i + 1])
  }
  const g = new THREE.ShapeGeometry(shape)
  g.rotateX(-Math.PI / 2)
  const n = g.attributes.normal
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
  return g
}

/** Paint on the turf: the light of the scene and the mowing pattern stay visible through it. */
function areaMesh(points: number[], color: string, opacity: number, order: number) {
  const m = new THREE.Mesh(
    areaGeo(points),
    new THREE.MeshStandardMaterial({ color, transparent: true, opacity: Math.min(0.88, 0.22 + opacity * 0.76), depthWrite: false, roughness: 1, envMapIntensity: 0.4, side: THREE.DoubleSide, ...PAINT_DEPTH }),
  )
  m.position.y = 0.003 + order * 0.0005
  m.renderOrder = 0.1 + order * 0.01
  m.receiveShadow = true
  return m
}

function lineMesh(parts: THREE.BufferGeometry[], color: string, opacity: number) {
  const m = new THREE.Mesh(mergeGeometries(parts), lineMaterial(color, opacity))
  for (const p of parts) p.dispose()
  m.position.y = 0.007
  m.renderOrder = 0.9
  m.receiveShadow = true
  return m
}

/** Label lying on the turf; `turn` faces it to the camera (see figuresStage). */
function labelMesh(label: FieldMarkLabel, size: number) {
  const px = 128
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const font = `700 ${px * 0.667}px "Barlow Condensed","Arial Narrow",sans-serif`
  g.font = font
  const pad = label.badge ? px * 0.32 : px * 0.08
  c.width = Math.ceil(g.measureText(label.text).width + pad * 2)
  c.height = px
  g.font = font
  if (label.badge) {
    g.fillStyle = 'rgba(255,255,255,0.94)'
    g.beginPath()
    if (g.roundRect) g.roundRect(2, 8, c.width - 4, px - 16, 26)
    else g.rect(2, 8, c.width - 4, px - 16)
    g.fill()
  }
  g.fillStyle = label.badge ? '#111827' : '#ffffff'
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillText(label.text, c.width / 2, px * 0.53)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  // same letter height as in the flat view (there 0.8 of the size on a badge)
  const h = size * (label.badge ? 1.2 : 1.5)
  const w = (h * c.width) / px
  const geo = new THREE.PlaneGeometry(w, h)
  geo.rotateX(-Math.PI / 2)
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: label.badge ? 1 : 0.8, depthWrite: false, toneMapped: false, ...PAINT_DEPTH }))
  m.position.set(label.x, 0.012, label.y)
  m.renderOrder = 2.5
  // the badge fills 7/8 of the picture height
  m.userData = { mark: 1, w, h: label.badge ? h * 0.875 : h * 0.7, opacity: m.material.opacity, fixed: label.fixed }
  return m
}

/** `fixed`: stays in place when labels are kept apart (moved by hand, or it names its grid cell). */
export type FieldMarkLabel = GridLabel & { size: number; fixed: boolean }

/** Names and numbers of the switched on marks and grid: middle of the text in field coordinates. */
export function fieldMarkLabels(fieldType: FieldType, pitch: PitchStyle, size: { length: number; width: number }): FieldMarkLabel[] {
  const marks = pitch.marks && hasMarks(pitch.marks) && marksRange(fieldType) ? marksLayout(pitch.marks, fieldType).labels : []
  const fit = fitGridToField(pitch.grid, size)
  // zones of an upright pitch are counted in the upright view, so the 3D view counts the same way
  const upright = -viewRotation(pitch.orientation)
  const grid = pitchGridLabels(pitch, upright, size).map((raw) => {
    const l = fitGridLabel(raw, fit, raw.cell ? CORNER_LABEL_SIZE : MARK_LABEL_SIZE)
    const h = l.size ?? (l.cell ? CORNER_LABEL_SIZE : MARK_LABEL_SIZE)
    if (!l.cell) return { ...l, size: h, fixed: true }
    const inset = CORNER_LABEL_PADDING * Math.sqrt(h / CORNER_LABEL_SIZE) + h / 2
    return { ...l, x: upright ? l.cell.x2 - inset : l.cell.x1 + inset, y: l.cell.y1 + inset, size: h, fixed: true }
  })
  const moved = (id?: string) => {
    const t = id ? pitch.marks?.tweaks?.[id] : undefined
    return !!(t?.dx || t?.dy)
  }
  return [...marks.map((l) => ({ ...l, size: l.size ?? MARK_LABEL_SIZE, fixed: moved(l.id) })), ...grid]
}

/** Everything the drill has switched on, in field coordinates (x along the length, z across). */
export function fieldMarks(fieldType: FieldType, pitch: PitchStyle, size: { length: number; width: number }, labels: boolean): THREE.Group {
  const G = new THREE.Group()
  const fit = fitGridToField(pitch.grid, size)
  const p = (x: number, y: number): P2 => { const q = fit.point(x, y); return [q.x, q.y] }
  let order = 0
  for (const f of gridFills(pitch.grid)) G.add(areaMesh([...p(f.x1, f.y1), ...p(f.x2, f.y1), ...p(f.x2, f.y2), ...p(f.x1, f.y2)], f.color, COLOR_GRID_OPACITY, order))
  const lines = gridLines(pitch.grid, pitch.customGrid, size)
  if (lines.length > 0) {
    const stroke: MarkStroke = pitch.grid === 'custom' ? 'solid' : 'dashed'
    G.add(lineMesh(lines.flatMap(([x1, y1, x2, y2]) => strokeGeo(p(x1, y1), p(x2, y2), GRID_LINE, stroke)), '#f4f7f2', 0.75))
  }
  const big = size.length === PITCH.length && fieldType !== 'empty'
  if (pitch.retreatLines && big) G.add(lineMesh([RETREAT_LINE_DISTANCE, PITCH.length - RETREAT_LINE_DISTANCE].flatMap((x) => strokeGeo([x, 0], [x, PITCH.width], LINE, 'dashed')), '#fbfdf8', 0.95))
  const marks = pitch.marks && hasMarks(pitch.marks) && marksRange(fieldType) ? marksLayout(pitch.marks, fieldType) : null
  if (marks) {
    for (const a of marks.areas) {
      G.add(areaMesh(a.points, a.color, a.opacity ?? MARKS_OPACITY, ++order))
      if (a.weight) {
        const q = a.points
        const n = q.length / 2
        const parts = Array.from({ length: n }, (_, i) => { const j = (i + 1) % n; return strokeGeo([q[i * 2], q[i * 2 + 1]], [q[j * 2], q[j * 2 + 1]], MARK_LINE * a.weight!, a.stroke ?? 'solid') }).flat()
        G.add(lineMesh(parts, a.color, 0.95))
      }
    }
    for (const l of marks.lines) if ((l.weight ?? 1) > 0) G.add(lineMesh(strokeGeo([l.points[0], l.points[1]], [l.points[2], l.points[3]], MARK_LINE * (l.weight ?? 1), l.stroke ?? 'dashed'), l.color, 0.97))
  }
  if (labels) for (const l of fieldMarkLabels(fieldType, pitch, size)) G.add(labelMesh(l, l.size))
  return G
}
