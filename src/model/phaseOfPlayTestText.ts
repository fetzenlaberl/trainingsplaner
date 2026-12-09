import { blocksToText, descriptionBlocks } from './descriptionBlocks'
import type { Drill } from './types'

/** Description and all sections of a drill as one text (for tests that look for a sentence anywhere). */
export function fullText(drill: Pick<Drill, 'description' | 'sections'>): string {
  return blocksToText(descriptionBlocks(drill.description, drill.sections))
}
