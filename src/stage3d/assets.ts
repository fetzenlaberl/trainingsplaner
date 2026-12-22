// Files of the 3D figure view. They are loaded only when the view opens (this module is part of
// the lazily loaded 3D chunk); Vite gives them hashed URLs below BASE_PATH. The service worker
// keeps them after the first use (vite.config.ts, runtimeCaching "figures-3d").

import modelUrl from './assets/figures.bin?url'
import skinUrl from './assets/skin.jpg?url'
import clothUrl from './assets/cloth.jpg?url'
import grassUrl from './assets/grass.jpg?url'
import grassnUrl from './assets/grassn.jpg?url'
import tree0Url from './assets/tree0.webp?url'
import tree1Url from './assets/tree1.webp?url'

export const ASSET_URLS = {
  skin: skinUrl,
  cloth: clothUrl,
  grass: grassUrl,
  grassn: grassnUrl,
  tree0: tree0Url,
  tree1: tree1Url,
}

/** Bytes of the figure model (bodies and motions), still packed. */
export async function fetchModel(): Promise<Uint8Array> {
  const response = await fetch(modelUrl)
  if (!response.ok) throw new Error(`Modelldaten nicht geladen (${response.status})`)
  return new Uint8Array(await response.arrayBuffer())
}
