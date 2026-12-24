// Texts, text boxes, crests and pictures in the 3D figure view: standing ones face the camera,
// those on the grass lie flat. How they look comes from the flat drawing as a finished picture
// (`SignSource`, see src/export/signPicture.tsx); this file only places the pictures.

import * as THREE from 'three'
import { frameAt, totalDuration } from '../animation/interpolate'
import { viewRotation, type Orientation } from '../field/orientation'
import { textBoxTailTo, type TextBoxBody } from '../items/textBoxGeometry'
import type { Item, ItemType, Scene } from '../model/types'
import { isOnGrass, isStanding } from '../perspective/upright'
import { PAINT_DEPTH } from './pitch'

const SIGN_TYPES: readonly ItemType[] = ['text', 'textbox', 'crest', 'image']

/** Tail of a speech bubble whose tip was dragged to a spot of the field: drawn in 3D from the bubble to that spot. */
export interface SignTail {
  kind: 'speech' | 'thought' | 'pointer'
  body: TextBoxBody
  fontFactor: number
  /** null = only the outline */
  fill: string | null
  stroke: { color: string; width: number } | null
}

/** The drawn sign; place and size in meters at size 1, relative to the spot of the item (y down). */
export interface SignPicture {
  canvas: HTMLCanvasElement
  x: number
  y: number
  width: number
  height: number
  tail?: SignTail
}

/** Draws a sign unturned; `maxPixels` = longest side. null when there is nothing to see. */
export type SignSource = (item: Item, ownTail: boolean, maxPixels: number) => Promise<SignPicture | null>

export const isSign = (item: Pick<Item, 'type'>) => SIGN_TYPES.includes(item.type)

/** The tail leads to a spot of the field, so it changes with the camera and is not part of the picture. */
export const hasOwnTail = (item: Item) => item.type === 'textbox' && isStanding(item) && !!item.box?.tail && !!item.box.tailTip

const looks = new WeakMap<Item, string>()

/** Same text = same picture: everything that changes the drawing, without place, turn and opacity. */
export function signLook(item: Item): string {
  let look = looks.get(item)
  if (look === undefined) {
    const { type, color, label, box, mono, glowColor, textGlow, textOutline, textThin, textFamily, textItalic, textCaps, textSpacing, textAlign, textLineHeight, textBand, textBandAlpha } = item
    // bigger signs need a sharper picture: one step for every doubling
    const sharp = Math.max(0, Math.ceil(Math.log2(item.size || 1)))
    look = JSON.stringify([type, color, label, box, mono, glowColor, textGlow, textOutline, textThin, textFamily, textItalic, textCaps, textSpacing, textAlign, textLineHeight, textBand, textBandAlpha, hasOwnTail(item), sharp])
    looks.set(item, look)
  }
  return look
}

/** Angle between the sign and the ground plane's upright, in radians: 0 = vertical, π/2 = lying ("⟋ Neigen" goes from facing the camera to lying). */
export function signLean(cameraDown: number, tilt = 0): number {
  const facing = Math.max(0, Math.min(Math.PI / 2, cameraDown))
  return facing + ((Math.PI / 2 - facing) * Math.max(0, Math.min(90, tilt))) / 90
}

/** How far the lower edge of the turned picture lies below the spot of the item (meters at size 1). */
export function signFoot(p: Pick<SignPicture, 'x' | 'y' | 'width' | 'height'>, rotation: number): number {
  const a = (rotation * Math.PI) / 180
  return Math.max(...[p.x, p.x + p.width].flatMap((x) => [p.y, p.y + p.height].map((y) => x * Math.sin(a) + y * Math.cos(a))))
}

/** A flat strip from a to b, `width` wide as seen from the camera. */
function strip(out: number[], a: THREE.Vector3, b: THREE.Vector3, width: number, eye: THREE.Vector3) {
  const side = b.clone().sub(a).cross(eye.clone().sub(a)).normalize().multiplyScalar(width / 2)
  const p = [a.clone().add(side), a.clone().sub(side), b.clone().add(side), b.clone().sub(side)]
  for (const i of [0, 1, 2, 2, 1, 3]) out.push(p[i].x, p[i].y, p[i].z)
}

/** A round spot (or ring) in the plane of u and v. */
function round(out: number[], c: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, r: number, inner = 0) {
  const at = (i: number, k: number) => {
    const a = (i / 28) * Math.PI * 2
    return c.clone().addScaledVector(u, Math.cos(a) * k).addScaledVector(v, Math.sin(a) * k)
  }
  for (let i = 0; i < 28; i++) for (const p of [at(i, inner), at(i, r), at(i + 1, r), at(i, inner), at(i + 1, r), at(i + 1, inner)]) out.push(p.x, p.y, p.z)
}

interface Sign {
  group: THREE.Group
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial | THREE.MeshStandardMaterial>
  /** The tail: one mesh per color, in world coordinates */
  tail: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]
  look: string
}

export function createSigns(scene: THREE.Scene, source: SignSource | undefined, maxPixels: number, changed: () => void) {
  /** Finished pictures; null = nothing to see or it failed */
  const pictures = new Map<string, { picture: SignPicture; texture: THREE.Texture } | null>()
  const pending = new Map<string, Promise<void>>()
  const signs = new Map<string, Sign>()
  let scenes: Scene[] = []
  let wanted = new Map<string, Item>()
  let disposed = false

  function removeSign(id: string, s: Sign) {
    scene.remove(s.group, ...s.tail)
    s.mesh.geometry.dispose()
    s.mesh.material.dispose()
    for (const t of s.tail) { t.geometry.dispose(); t.material.dispose() }
    signs.delete(id)
  }

  /** Frees pictures nobody needs any more (while new ones are drawn, the old ones stay visible). */
  function tidy() {
    if (pending.size > 0) return
    for (const [look, p] of pictures) if (!wanted.has(look)) { p?.texture.dispose(); pictures.delete(look) }
  }

  function request(look: string, item: Item) {
    if (!source || pictures.has(look) || pending.has(look)) return
    const job = source(item, hasOwnTail(item), maxPixels)
      .catch((error: unknown) => {
        console.error(error)
        return null
      })
      .then((picture) => {
        pending.delete(look)
        if (disposed) return
        if (picture) {
          const texture = new THREE.CanvasTexture(picture.canvas)
          texture.colorSpace = THREE.SRGBColorSpace
          texture.anisotropy = 8
          pictures.set(look, { picture, texture })
        } else pictures.set(look, null)
        changed()
      })
    pending.set(look, job)
  }

  function setScenes(next: Scene[]) {
    scenes = next
    wanted = new Map()
    const ids = new Set<string>()
    for (const s of scenes) for (const i of s.items) if (isSign(i)) {
      ids.add(i.id)
      wanted.set(signLook(i), i)
    }
    for (const [look, item] of wanted) request(look, item)
    for (const [id, s] of signs) if (!ids.has(id)) removeSign(id, s)
    tidy()
  }

  function build(id: string, item: Item, look: string, p: { picture: SignPicture; texture: THREE.Texture }): Sign {
    const { x, y, width, height, tail } = p.picture
    const geometry = new THREE.PlaneGeometry(width, height)
    geometry.translate(x + width / 2, -(y + height / 2), 0)
    const base = { map: p.texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }
    // painted on the grass: takes light and shadows like the other paint; everything else always reads well
    const painted = isOnGrass(item)
    const lies = !isStanding(item)
    const material = painted
      ? new THREE.MeshStandardMaterial({ ...base, ...PAINT_DEPTH, roughness: 1, envMapIntensity: 0.4 })
      : new THREE.MeshBasicMaterial({ ...base, ...(lies ? PAINT_DEPTH : {}), toneMapped: false, fog: false })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.receiveShadow = painted
    mesh.renderOrder = painted ? 0.05 : lies ? 2.7 : 5
    const group = new THREE.Group()
    group.add(mesh)
    const colors = !tail ? [] : tail.kind === 'pointer' ? ['#0f172a', tail.stroke?.color] : [tail.stroke?.color, tail.fill]
    const parts = colors.map((color, i) => {
      const m = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshBasicMaterial({ ...paint(color), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }),
      )
      m.userData.color = !!color
      // borders of a speech tail and the pointer start behind the box, its fill covers the border of the box
      m.userData.order = tail!.kind === 'pointer' ? 0.1 + i * 0.1 : tail!.kind === 'speech' && i === 0 ? 0.1 : 0.4 + i * 0.1
      m.userData.opacity = tail!.kind === 'pointer' && i === 0 ? 0.55 : m.material.opacity
      m.frustumCulled = false
      return m
    })
    scene.add(group, ...parts)
    const sign = { group, mesh, tail: parts, look }
    signs.set(id, sign)
    return sign
  }

  /** The tail from the bubble to its spot on the field, as seen from the camera. */
  function drawTail(sign: Sign, tail: SignTail, spot: THREE.Vector3, size: number, camera: THREE.PerspectiveCamera, opacity: number) {
    const { group } = sign
    const eye = camera.position
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion)
    const ray = spot.clone().sub(eye)
    const k = normal.dot(group.position.clone().sub(eye)) / normal.dot(ray)
    const shown = Number.isFinite(k) && k > 0
    if (!shown) {
      for (const m of sign.tail) m.visible = false
      return
    }
    // where the spot appears in the plane of the bubble: there the flat drawing gives the shape
    const tip = eye.clone().addScaledVector(ray, k).sub(group.position).applyQuaternion(group.quaternion.clone().invert()).divideScalar(size)
    const shape = textBoxTailTo(tail.body, { x: tip.x, y: -tip.y }, tail.fontFactor)
    const world = (x: number, y: number) => new THREE.Vector3(x * size, -y * size, 0).applyQuaternion(group.quaternion).add(group.position)
    const [ax, ay, , , bx, by] = shape.points
    const a = world(ax, ay), b = world(bx, by), middle = world((ax + bx) / 2, (ay + by) / 2)
    const f = tail.fontFactor * size
    const out: number[][] = [[], []]
    if (tail.kind === 'pointer') {
      const flatX = new THREE.Vector3(1, 0, 0), flatY = new THREE.Vector3(0, 0, 1)
      strip(out[0], middle, spot, 0.26 * f, eye)
      strip(out[1], middle, spot, 0.14 * f, eye)
      round(out[1], spot, flatX, flatY, 0.49 * f, 0.35 * f)
      round(out[1], spot, flatX, flatY, 0.16 * f)
    } else {
      const border = (tail.stroke?.width ?? 0) * size
      if (tail.kind === 'thought') {
        const u = new THREE.Vector3(1, 0, 0).applyQuaternion(group.quaternion), v = new THREE.Vector3(0, 1, 0).applyQuaternion(group.quaternion)
        const mx = (ax + bx) / 2, my = (ay + by) / 2
        const whole = Math.hypot(shape.tip.x - mx, shape.tip.y - my) || 1
        for (const q of shape.bubbles) {
          const c = middle.clone().lerp(spot, Math.min(1, Math.hypot(q.x - mx, q.y - my) / whole))
          round(out[0], c, u, v, q.r * size + border / 2, Math.max(0, q.r * size - border / 2))
          round(out[1], c, u, v, q.r * size - border / 2)
        }
      } else {
        if (border) { strip(out[0], a, spot, border, eye); strip(out[0], b, spot, border, eye) }
        out[1].push(...a.toArray(), ...spot.toArray(), ...b.toArray())
      }
    }
    sign.tail.forEach((m, i) => {
      const old = m.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
      if (old && old.array.length === out[i].length) {
        old.copyArray(out[i])
        old.needsUpdate = true
      } else {
        m.geometry.dispose()
        m.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out[i], 3))
      }
      m.material.opacity = m.userData.opacity * opacity
      m.visible = m.userData.color && opacity > 0.01 && out[i].length > 0
    })
  }

  /** Places every sign for this moment (ms) as seen from the camera. `ox`, `oy` = middle of the field. */
  function place(time: number, steps: boolean, orientation: Orientation | undefined, ox: number, oy: number, camera: THREE.PerspectiveCamera, show: boolean) {
    if (wanted.size === 0) return
    const frame = frameAt(scenes, Math.min(time, totalDuration(scenes)), { steps })
    const seen = new Set<string>()
    const standing: { sign: Sign; distance: number }[] = []
    if (show) for (const item of frame.items) {
      if (!isSign(item)) continue
      // the item of the scene itself, whose picture is known
      const here = (k: number) => scenes[k]?.items.find((i) => i.id === item.id)
      const from = here(frame.sceneIndex)
      const own = from && from.label === item.label ? from : (here(frame.sceneIndex + 1) ?? from)
      if (!own) continue
      const look = signLook(own)
      const ready = pictures.get(look)
      let sign = signs.get(item.id)
      if (ready && sign?.look !== look) {
        if (sign) removeSign(item.id, sign)
        sign = build(item.id, own, look, ready)
      }
      if (ready === null && sign) { removeSign(item.id, sign); continue }
      if (!sign) continue
      seen.add(item.id)
      const picture = pictures.get(sign.look)?.picture
      const { group, mesh } = sign
      const opacity = item.opacity * (item.alpha ?? 1)
      group.visible = opacity > 0.01
      group.scale.setScalar(item.size)
      mesh.material.opacity = opacity
      const turned = viewRotation(orientation ?? 'landscape')
      if (!isStanding(own)) {
        group.position.set(item.x - ox, isOnGrass(own) ? 0.002 : 0.014, item.y - oy)
        group.rotation.set(-Math.PI / 2, 0, (-(item.rotation - turned) * Math.PI) / 180)
        continue
      }
      // facing the camera; the lower edge touches the grass, seen from above it lies over its spot
      const down = Math.asin(Math.max(-1, Math.min(1, -camera.getWorldDirection(new THREE.Vector3()).y)))
      const lean = signLean(down, own.tilt)
      group.quaternion.copy(camera.quaternion)
      group.rotateX(-(lean - Math.max(0, down)))
      group.rotateZ((-item.rotation * Math.PI) / 180)
      const foot = picture ? signFoot(picture, item.rotation) : 0
      group.position.set(item.x - ox, foot * item.size * Math.cos(lean) + 0.03, item.y - oy)
      standing.push({ sign, distance: group.position.distanceTo(camera.position) })
      if (picture?.tail && own.box?.tailTip) {
        const a = ((item.rotation - turned) * Math.PI) / 180, tip = own.box.tailTip
        const x = item.x + (tip.x * Math.cos(a) - tip.y * Math.sin(a)) * item.size
        const y = item.y + (tip.x * Math.sin(a) + tip.y * Math.cos(a)) * item.size
        drawTail(sign, picture.tail, new THREE.Vector3(x - ox, 0.03, y - oy), item.size, camera, group.visible ? opacity : 0)
      }
    }
    // a nearer sign covers a farther one completely, with its tail
    standing.sort((p, q) => q.distance - p.distance).forEach(({ sign }, i) => {
      sign.mesh.renderOrder = 5 + i + 0.3
      for (const m of sign.tail) m.renderOrder = 5 + i + m.userData.order
    })
    for (const [id, s] of signs) if (!seen.has(id)) for (const o of [s.group, ...s.tail]) o.visible = false
    tidy()
  }

  return {
    setScenes,
    place,
    /** Resolves when every picture is drawn (before a picture or video is saved). */
    async ready() {
      while (pending.size > 0) await Promise.all(pending.values())
    },
    dispose() {
      disposed = true
      for (const [id, s] of signs) removeSign(id, s)
      for (const p of pictures.values()) p?.texture.dispose()
      pictures.clear()
    },
  }
}

/** Color and opacity of a CSS color such as rgba(15,23,42,0.35) (three.js ignores the alpha part). */
function paint(css: string | null | undefined): { color: THREE.Color; opacity: number } {
  const m = /^rgba?\(([^)]+)\)$/.exec(css ?? '')
  const parts = m?.[1].split(',').map(Number)
  return parts && parts.length >= 3
    ? { color: new THREE.Color().setRGB(parts[0] / 255, parts[1] / 255, parts[2] / 255, THREE.SRGBColorSpace), opacity: parts[3] ?? 1 }
    : { color: new THREE.Color(css || '#ffffff'), opacity: 1 }
}
