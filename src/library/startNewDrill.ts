import { currentDrill, useDrillStore } from '../store/drillStore'
import { usePlaybackStore } from '../store/playbackStore'
import { useViewStore } from '../store/viewStore'
import { serializeDrill } from '../model/serialize'
import { isEditorDirty, unlinkEditor } from './libraryActions'

const DISCARD_QUESTION =
  'Die Übung im Editor hat Änderungen, die nicht in der Bibliothek gespeichert sind. Trotzdem fortfahren?'

/** "+ Neu" in the top bar: asks if the open drill has unsaved changes, then opens an empty drill in the editor. */
export function startNewDrill(): void {
  if (isEditorDirty() && !window.confirm(DISCARD_QUESTION)) return
  usePlaybackStore.getState().stop()
  useDrillStore.getState().newDrill()
  unlinkEditor(serializeDrill(currentDrill(useDrillStore.getState())))
  useViewStore.getState().setView('editor')
}
