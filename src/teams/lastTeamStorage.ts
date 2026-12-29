const KEY = 'trainingsplaner.lastAttendanceTeam'

/** Id of the squad chosen last for an attendance list (this device only), or null. */
export function lastTeamId(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function rememberTeamId(teamId: string): void {
  try {
    localStorage.setItem(KEY, teamId)
  } catch {
    // Not remembered; still used now.
  }
}
