import { emptyData, formFromData, type FormData } from './questionnaire'

// Only in localStorage on this device. Not mirrored to Google Drive and not part of the backup:
// the answers name other children (captain, room mates).
const KEY = 'trainingsplaner-teamform'

export function loadForm(): FormData {
  try {
    return formFromData(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return emptyData()
  }
}

export function saveForm(d: FormData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}
