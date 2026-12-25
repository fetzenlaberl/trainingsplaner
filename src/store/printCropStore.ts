import { deviceSwitch } from './deviceSwitch'

/** "🔍 Nur Ausschnitt drucken": PDFs and drill cards show only the part of the field with the drill. */
export const usePrintCropStore = deviceSwitch('trainingsplaner.printCrop')

/** "🎬 Alle Szenen zeigen": the PDFs of sessions (detailed), home programmes and series show every scene of a drill, not only the first. */
export const usePrintScenesStore = deviceSwitch('trainingsplaner.printScenes')
