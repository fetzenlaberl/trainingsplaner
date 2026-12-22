// Geometries and textures loaded once and used by every 3D view at the same time (the visible one
// and the invisible one of a picture or video export). A view must not free them when it closes;
// the last view to close does (see figuresStage). A WeakSet, because clones must not count.
export const sharedGpu = new WeakSet<object>()

/** Number of open 3D views. */
let views = 0

export function viewOpened() {
  views++
}

/** Call when a view closes; true when it was the last one (then the shared parts are freed). */
export function viewClosed(): boolean {
  views = Math.max(0, views - 1)
  return views === 0
}
