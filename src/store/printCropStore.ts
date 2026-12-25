import { deviceSwitch } from './deviceSwitch'

/** "🔍 Nur Ausschnitt drucken": PDFs and drill cards show only the part of the field with the drill. */
export const usePrintCropStore = deviceSwitch('trainingsplaner.printCrop')

/** "🎬 Alle Szenen zeigen": the detailed PDF of a session and the one of a home programme show every scene of a drill, not only the first. */
export const usePrintScenesStore = deviceSwitch('trainingsplaner.printScenes')
