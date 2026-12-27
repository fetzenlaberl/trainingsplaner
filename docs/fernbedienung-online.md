# Handy als Fernbedienung einrichten (Supabase)

Beim Präsentieren am Laptop, Tablet oder Fernseher blättert das Handy weiter. Ohne die Einrichtung unten geht alles andere wie gewohnt; der Knopf „📱 Fernbedienung“ meldet dann nur, dass keine Verbindung möglich ist.

## Einmalig einrichten

Das Supabase-Projekt vom Online-Tippspiel wird mitbenutzt (siehe [`tippspiel-online.md`](tippspiel-online.md)), es fehlt nur die SQL-Datei:

1. GitHub → Datei [`supabase/fernbedienung.sql`](../supabase/fernbedienung.sql) öffnen → „Raw“ → alles markieren und kopieren.
2. Supabase → **SQL Editor → New query** → einfügen → **Run**. Nochmal ausführen schadet nicht.

## Bedienung

1. „📺 Präsentieren“ → „📱 Fernbedienung“: Es erscheint ein QR-Code.
2. Mit der Handy-Kamera scannen und den Link öffnen. Sobald das Handy verbunden ist, verschwindet der QR-Code von selbst und der Knopf zeigt „Handy verbunden“.
3. Am Handy: „Weiter“, „Zurück“, „Nochmal“ (Animation) und „Schwarz“, dazu die Foliennummer. Der Bildschirm bleibt an, soweit das Handy es erlaubt.

Beide Geräte brauchen Internet, aber nicht dasselbe WLAN. „Trennen“ oder das Ende der Präsentation macht den Link sofort ungültig. Wer den QR-Code sieht, kann mitsteuern – am besten vor dem Zeigen scannen.

## Wie es gebaut ist

- Server: Tabelle `remote_sessions` (RLS ein, keine Policy, kein Direktzugriff), Funktionen `remote_open`, `remote_poll`, `remote_state`, `remote_send`, `remote_end` mit `security definer`. Gespeichert werden nur Foliennummer, Anzahl, „schwarz“ und „ist Übung“ sowie die letzten 30 Befehle, dazu Hashes der beiden Geheimnisse; keine Titel, Namen oder Übungen. Befehle, die älter als 10 Sekunden sind, verfallen. Vergessene Sitzungen löscht der Server nach 12 Stunden (beim nächsten Öffnen).
- App: `src/presentation/remote.ts` (Link, Befehle), `src/components/useRemoteHost.ts` (fragt alle 0,6 s nach Befehlen), `RemotePanel.tsx` (QR-Code), `RemoteGate.tsx` (Handy-Seite, öffnet bei `#fernbedienung=TOKEN`, Stand alle 1,5 s).
- Getestet lokal mit Postgres (PGlite) und zwei Browsern, nicht gegen das echte Supabase-Projekt.
