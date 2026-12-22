# Online-Schocken einrichten (Online-Tisch)

Der Online-Tisch nutzt **dasselbe Supabase-Projekt** wie das Online-Tippspiel (Anleitung `docs/tippspiel-online.md`). Ist das Tippspiel schon online, fehlt nur ein Schritt:

1. Supabase öffnen → **SQL Editor → New query**.
2. Den ganzen Inhalt von [`supabase/schocken.sql`](../supabase/schocken.sql) einfügen und „Run“ drücken. Das legt die Tabellen `schock_tables`, `schock_members`, `schock_sessions` und die Funktionen `schock_*` an. Nochmal ausführen schadet nicht.

Mehr braucht es nicht: Die App kennt Adresse und Schlüssel schon über die Repository-Variablen `SUPABASE_URL`/`SUPABASE_KEY`. Ohne diese Variablen bleiben „🌐 Online-Tisch öffnen“ und „🔑 Mitspielen“ unsichtbar. Den Supabase-Wecker übernimmt schon der Veröffentlichungs-Ablauf (`tip_ping`, gleiches Projekt).

## Wie es funktioniert

- **Gastgeber** (das Gerät, auf dem der Abend läuft): Schocken → Spiel → „🎲 In der App würfeln“ → „🌐 Online-Tisch öffnen“. Es gibt einen Code mit 6 Zeichen, einen Link `…#schockrunde=CODE` und einen QR-Code. Der Abend bleibt auf diesem Gerät (Kasse, Strafen, Rückgängig); online stehen nur Namen, Scheiben, Mitte, Hälfte und die letzten Runden.
- **Mitspieler**: QR-Code scannen oder in der App „🔑 Mitspielen“ (Schocken-Kopfzeile) mit Code, eigenem Namen (genau wie eingetragen) und einer PIN mit 4 Ziffern. Gleicher Name + gleiche PIN klappt auch am zweiten Handy; 5 falsche PINs sperren den Namen 15 Minuten.
- **Würfeln**: Der Gastgeber startet die Runde. Wer dran ist, würfelt am eigenen Handy („Du bist dran!“, Vibration). **Der Server würfelt** (Zufallszahlen in der Datenbank) und prüft Reihenfolge, Wurfgrenze (immer 3 Würfe, Bauchstich 1; beim 2. und 3. Wurf dürfen auch beiseitegelegte Würfel wieder mitgewürfelt werden), Beiseitelegen und Sechser-Tauschen – niemand kann am eigenen Handy schummeln. Verdeckte Würfe der anderen sieht man als Becher, bis alle fertig sind; dann deckt der Server von selbst auf.
- **Buchen**: Beim Gastgeber steht danach der bekannte Satz („Ben bekommt 6 Scheiben aus der Mitte.“) und „Runde buchen“. Gebucht wird mit denselben Regeln wie bisher; die nächste Runde startet von selbst (der Verlierer beginnt).
- **Ohne Handy**: Für Spieler ohne eigenes Handy würfelt der Gastgeber (Würfel-Feld erscheint direkt). Bei Spielern mit Handy (📱) gibt es „Für … würfeln“, falls jemand nicht reagiert.
- **Bauchstich**: Wer die Runde beginnt, sagt ihn vor dem ersten Wurf am eigenen Handy an („🔪 Bauchstich ansagen“); für Spieler ohne Handy der Gastgeber. Das Gerät des Gastgebers übernimmt die Ansage von selbst. Ändert der Gastgeber den Bauchstich an seinem Gerät, bevor jemand gewürfelt hat, startet die Runde von selbst neu.
- **Kasse**: In der Tischübersicht sieht jeder „💶 Kasse“ – Strafen von heute (Sau/Getränke) und was offen ist, auch von früheren Abenden. Bezahlen trägt nur der Gastgeber ein.
- **Rückgängig und Mitwürfeln** beim Gastgeber ändern die Runde – dann zeigt der Tisch „Runde neu starten“.
- Alle Geräte fragen alle 2 Sekunden nach Neuem (im Hintergrund alle 15 Sekunden) und laden nur Änderungen. „Online-Tisch schließen“ löscht den Tisch am Server; Tische ohne Änderung seit 3 Tagen räumt der Server selbst weg.

**Nach einem Update** (z. B. Phase O3 mit dem Bauchstich am Handy): `supabase/schocken.sql` noch einmal ganz in den SQL Editor einfügen und „Run“ drücken. Bis dahin meldet die App beim Ansagen am Handy, dass das Server-Update fehlt.

**Einladung und Statistik** (Phase O4): Beim Gastgeber „💬 Einladung“ (Nachricht mit Link, Code und den Namen, auf Wunsch mit Zeit) und „💬 Erinnerung“ an alle, die noch nicht am Handy sind. Am Tisch zeigt „📊 Statistik des Abends“ verlorene Runden, Hälften, Partien, Schock aus, Würfe je Runde, den besten Wurf je Spieler und den Wurf des Abends. Dafür muss am Server nichts neu eingespielt werden.
