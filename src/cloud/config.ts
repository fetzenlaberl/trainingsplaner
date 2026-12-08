// Google project of this app (see docs/google-drive-einrichtung.md). The Client-ID is public by
// design: it only names the app; access needs the user's own sign-in. No client secret here.
export const GOOGLE_CLIENT_ID = '865468582148-sedlkhsck9211elijgmh39mihda5a3t5.apps.googleusercontent.com'

/** Only the app's own hidden folder in Google Drive; the app cannot see any other file. */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
