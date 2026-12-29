# Kurzlink zum Teilen (Supabase)

Eine Übung lässt sich schon immer als langer Link teilen (die ganze Übung steckt im Link, nichts wird hochgeladen). Der **Kurzlink** ist die Online-Variante: kurz, mit Ablaufdatum und jederzeit zurückziehbar. Plan und Hintergrund: `recherche/teilen-per-link-supabase-plan-2026-12-25.md` (Projektdateien). Seit 29.12.2026 geht das auch mit einer ganzen Trainingseinheit. Ohne die Einrichtung unten ist der Bereich „Kurzlink (online)“ in der App ausgeblendet; der lange Link geht wie bisher.

## Einmalig einrichten

Das Supabase-Projekt vom Online-Tippspiel (Region Frankfurt) wird mitbenutzt, `SUPABASE_URL` und `SUPABASE_KEY` sind schon gesetzt (siehe [`tippspiel-online.md`](tippspiel-online.md)). Es fehlt nur die SQL-Datei:

1. GitHub → Datei [`supabase/teilen.sql`](../supabase/teilen.sql) öffnen → „Raw“ → alles markieren und kopieren.
2. Supabase → **SQL Editor → New query** → einfügen → **Run**. Nochmal ausführen schadet nicht (z. B. nach einem Update der Datei).
   **Für Einheiten per Link** muss die Datei vom 29.12.2026 oder neuer eingespielt sein (vorher meldet die App „Der Server nimmt noch keine Einheiten an“). Bestehende Links bleiben gültig.
3. Fertig, die App braucht nichts Neues. Nach der nächsten Veröffentlichung steht in „Übung teilen“ der Kasten „Kurzlink (online)“.

## Bedienung

„Übung teilen“ (Datei-Leiste, Handy „🔗“) → „Kurzlink (online)“: Gültigkeit wählen (30 Tage, 3 Monate, 6 Monate, 1 Jahr, Standard 3 Monate) → „Kurzlink erstellen“. Es gibt QR-Code, Teilen-Menü bzw. Kopieren. Hochgeladen wird dieselbe bereinigte Übung wie beim langen Link: ohne importierte Bilder, Wappen und Hintergrundbild, Spielernamen nur auf Wunsch (Haken oben im Fenster).

- **Aktualisieren:** Gibt es schon einen Kurzlink mit demselben Übungstitel, bietet das Fenster „Bestehenden Link aktualisieren“ an: gleiche Adresse, neuer Inhalt, Ablauf neu gerechnet.
- **Meine Kurzlinks:** Liste mit Titel, Ablauf und „n× geöffnet“; „Zurückziehen“ löscht die Übung sofort online.
- Wer den Link öffnet, bekommt wie beim langen Link „Übung übernehmen?“ (Öffnen oder in die Bibliothek speichern). Ist der Link abgelaufen oder zurückgezogen, steht dort eine verständliche Meldung.
- Die Liste „Meine Kurzlinks“ (mit den geheimen Schlüsseln zum Aktualisieren/Zurückziehen) liegt nur auf diesem Gerät (localStorage `trainingsplaner.onlineShares`), noch nicht im Drive-Abgleich und nicht in der Datensicherung. Ein Link auf einem anderen Gerät lässt sich dort nicht zurückziehen; er läuft aber von selbst ab.

## Einheit per Link

Einheiten → „🔗 Link“ → Gültigkeit → „Kurzlink erstellen“.

- **Mit dabei:** Titel, Datum, Beginn, Ort, Art, Ziel, alle Blöcke mit Dauer und Phase, jede Übung einmal (mit Beschreibung und Animation).
- **Nur mit Haken:** Notizen (Einheit und Blöcke), Spielernamen auf dem Feld.
- **Nie:** Mannschaft, Anwesenheit, Noten, Kader, importierte Bilder und Wappen. Zeichenbrett-Seiten erscheinen nur mit ihrem Titel.
- **Öffnen:** Vollbild mit Ablauf, je Block „▸ Übung“ mit Animation und Beschreibung (`SharedSessionView.tsx`). Der Link bleibt dabei in der Adresse, neu laden zeigt die Einheit wieder. „In meine App übernehmen“ legt eine neue Einheit an; Übungen mit gleichem Inhalt werden aus der eigenen Bibliothek genommen. Zweimal übernehmen ergibt zwei Einheiten.
- **Aktualisieren** erkennt den eigenen Link an der Einheit (`sourceId`), nicht am Titel.

## Wie es gebaut ist

- Server: Tabelle `share_links` (RLS ein, keine Policy, kein Direktzugriff), Funktionen `share_publish`, `share_read`, `share_info`, `share_update`, `share_revoke`, `share_features` mit `security definer`. In der Datenbank liegen nur SHA-256-Hashes von Lese-Token und Verwaltungs-Schlüssel; beide sind 24 zufällige Bytes. Größe je Übung höchstens 300 KB, insgesamt höchstens 5.000 Links, abgelaufene Zeilen werden beim nächsten Veröffentlichen gelöscht, ein Aufruf zählt `views` (keine IP, keine Geräte-Kennung).
- Adresse: `<App>/s/?v1#TOKEN`. Die Seite `public/s/index.html` hat die Vorschau für WhatsApp (App-Symbol, allgemeiner Titel, nicht der Inhalt) und leitet auf `#teilen=TOKEN` weiter; der Token steht nach `#` und geht nie an den Webserver. Bei geänderter Vorschau `SHARE_PREVIEW_VERSION` in `src/share/onlineShare.ts` erhöhen.
- Einheiten (`kind = 'session'`, `src/share/sessionShare.ts`): `{ format: 'trainingsplaner-einheit', version: 1, packed }`, `packed` = Plan, Blöcke und Übungen mit fflate gepackt (base64url), damit eine ganze Einheit in die 300 KB passt. Eigene Vorschau-Seite `public/s/einheit/` (Adresse `<App>/s/einheit/?v1#TOKEN`).
- App: `src/share/onlineShare.ts` (Aufrufe, Link, Liste), `src/share/OnlineShareSection.tsx` (Kasten im Teilen-Fenster), `src/share/SharedDrillGate.tsx` (öffnet `#teilen=…` wie `#uebung=…`).
- Noch nicht gebaut (aus dem Plan): Teamseite zum Lesen, Zu-/Absage.
- Aus dieser Umgebung ist supabase.co nicht erreichbar; die SQL-Datei wurde lokal mit Postgres 16 getestet (Veröffentlichen, Lesen, Aktualisieren, Zurückziehen, falsche Schlüssel, Direktzugriff verweigert).
