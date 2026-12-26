# Google Drive für den Abgleich einrichten (Phase 8c, Schritt K1)

Einmalig, ca. 15 Minuten. Danach kann die App Übungen, Einheiten, Wochenplan, Designs, eigene Rasen und
Zeichenbrett-Hefte über einen **versteckten App-Ordner in deinem Google Drive** zwischen deinen
Geräten abgleichen. Die App sieht nur diesen eigenen Ordner, keine anderen Dateien in deinem Drive.
Mannschaften (Kader mit Spielerprofil, Einschätzungen und Ausfällen), Spielberichte (auch Analyse-Tags), Anwesenheit und Heimprogramme werden mit abgeglichen. Journal, „Im Fokus“ (auch Fotos der Spieler), Schocken, Quiz und Darts werden mit abgeglichen; wurde dasselbe auf zwei Geräten geändert, wird zusammengeführt statt überschrieben.

Am Ende hast du eine **Client-ID** (endet auf `.apps.googleusercontent.com`). Sie ist nicht geheim
und steht später im Code der Webseite. Ein „Clientschlüssel“ (Client Secret) wird **nicht** gebraucht –
bitte nicht weitergeben.

Google ändert die Bezeichnungen in der Konsole ab und zu; in Klammern stehen ältere Namen.

## 1. Projekt anlegen
1. <https://console.cloud.google.com> öffnen und mit deinem Google-Konto anmelden
   (dasselbe Konto, dessen Drive später benutzt wird).
2. Oben links auf die Projektauswahl → **Neues Projekt** → Name z. B. `Trainingsplaner` → **Erstellen**.
3. Sicherstellen, dass oben das neue Projekt ausgewählt ist.

## 2. Google-Drive-Schnittstelle einschalten
1. Menü ☰ → **APIs & Dienste** → **Bibliothek**.
2. Nach **Google Drive API** suchen → öffnen → **Aktivieren**.

## 3. Anmeldebildschirm einrichten
1. Menü ☰ → **Google Auth Platform** (früher: APIs & Dienste → **OAuth-Zustimmungsbildschirm**) → **Jetzt starten**.
2. App-Name: `Trainingsplaner`, Support-E-Mail: deine Adresse → **Weiter**.
3. Zielgruppe: **Extern** → **Weiter**.
4. Kontakt-E-Mail: deine Adresse → **Weiter** → den Richtlinien zustimmen → **Erstellen**.
5. Links **Zielgruppe** (Audience): Veröffentlichungsstatus bleibt **Test**. Unter **Testnutzer** →
   **Nutzer hinzufügen** → deine eigene Google-Adresse eintragen → **Speichern**.
6. Links **Datenzugriff** (Data Access, früher „Bereiche“) → **Bereiche hinzufügen oder entfernen** →
   in der Liste oder unten per Hand den Bereich
   `https://www.googleapis.com/auth/drive.appdata` auswählen
   („Eigene Konfigurationsdaten in Google Drive ansehen, erstellen und löschen“) → **Aktualisieren** → **Speichern**.

## 4. Client-ID erstellen
1. Links **Clients** (früher: APIs & Dienste → **Anmeldedaten** → **Anmeldedaten erstellen** → **OAuth-Client-ID**) → **Client erstellen**.
2. Anwendungstyp: **Webanwendung**, Name z. B. `Trainingsplaner Web`.
3. Unter **Autorisierte JavaScript-Quellen** drei Einträge hinzufügen (jeweils ohne Pfad und ohne `/` am Ende):
   - die Adresse deiner GitHub-Pages-Seite, nur der Anfang: `https://<dein-github-name>.github.io`
   - `http://localhost:5173` (für `npm run dev`)
   - `http://localhost:4173` (für `npm run preview`)
4. **Autorisierte Weiterleitungs-URIs**: leer lassen.
5. **Erstellen** → im Fenster die **Client-ID** kopieren.

## 5. Client-ID weitergeben
Die Client-ID an Claude geben (im Chat). Sie kommt in `src/cloud/config.ts`.

## Gut zu wissen
- Im Modus **Test** zeigt Google beim Verbinden den Hinweis „Google hat diese App nicht überprüft“.
  Für dich allein ist das in Ordnung: **Weiter** wählen. Eine Überprüfung durch Google ist nur nötig,
  wenn fremde Nutzer die App mit Drive verbinden sollen.
- Kosten entstehen für diese Nutzung nicht; das Projekt braucht keine Zahlungsdaten.
- Die Daten belegen deinen normalen Drive-Speicherplatz. Unter drive.google.com →
  ⚙ Einstellungen → **Apps verwalten** siehst du „Trainingsplaner“ und kannst die versteckten
  Daten dort auch löschen; in der App geht das über „⋯ → Google Drive → Verbindung und Daten … → Daten in Google Drive löschen“.
- Zugriff wieder entziehen: in der App „Verbindung trennen“ (zieht den Zugriff mit zurück) oder <https://myaccount.google.com/permissions> → Trainingsplaner → Zugriff entfernen.
