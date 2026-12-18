# Online-Tippspiel einrichten (Supabase)

Das Online-Tippspiel braucht einen kleinen, kostenlosen Online-Speicher bei [Supabase](https://supabase.com). Ohne ihn ist „🌐 Online“ in der App ausgeblendet; alles andere im Tippspiel geht weiter wie bisher.

## Einmalig einrichten

1. Auf supabase.com registrieren, „New project“, Region **Central EU (Frankfurt)**.
2. **Authentication → Sign In / Providers**: „Allow anonymous sign-ins“ darf an oder aus sein – die App braucht es nicht.
3. **SQL Editor → New query**: den ganzen Inhalt von [`supabase/tippspiel.sql`](../supabase/tippspiel.sql) einfügen und „Run“ drücken. Das legt die Tabellen und Funktionen an. Nochmal ausführen schadet nicht (z. B. nach einem Update dieser Datei).
4. **Project Settings → API Keys**: Project URL und den **Publishable key** (`sb_publishable_…`) kopieren.
5. GitHub → Repository → **Settings → Secrets and variables → Actions → Variables**: `SUPABASE_URL` und `SUPABASE_KEY` anlegen.
6. Die nächste Veröffentlichung (Push auf `main` oder „Run workflow“) baut die App mit diesen Werten. Danach steht im Tippspiel oben „🌐 Online“ und „🔑 Mittippen“.

Die URL und der Publishable key sind öffentlich gedacht. Niemand kann die Tabellen direkt lesen oder schreiben (Row Level Security ohne Regeln); die App ruft nur die Funktionen aus `tippspiel.sql` auf, und die prüfen den Spielleiter-Schlüssel bzw. die Anmeldung des Mitspielers.

## Expertentipp

Seit dem Expertentipp gibt es die Server-Funktionen `tip_member_data` und `tip_features`: Mitspieler bekommen die Tipps des Experten nur für Spiele, die angepfiffen sind oder ein Ergebnis haben. Wer das Online-Tippspiel schon vorher eingerichtet hat, führt `supabase/tippspiel.sql` **einmal neu** im SQL Editor aus. Bis dahin schickt die App die Expertentipps gar nicht mit (Hinweis im Fenster „🌐 Online“).

## Einladungslink

Der Link lautet `<App>/tipp/?v4#CODE`. Die Seite `public/tipp/index.html` hat eigene Vorschau-Angaben (Titel „🎯 Tippspiel“, kurzer Text, Vorschaubild `vorschau.jpg` 1200 × 630 mit dem runden Fetzenlaberl-Tippspiel-Logo mittig und Rand, damit WhatsApp es weder im breiten noch im quadratischen Ausschnitt abschneidet; `logo.png` bleibt das Symbol der Seite) und öffnet sofort die App. Den Link selbst zeigt WhatsApp immer als Text an – ersetzen lässt er sich nicht, nur kurz halten. WhatsApp merkt sich Vorschauen eine Weile; deshalb nach jeder Änderung an Titel, Text oder Bild `INVITE_PREVIEW_VERSION` in `src/tipgame/online.ts` erhöhen – das macht den Link zu einer neuen Adresse, für die WhatsApp die Vorschau frisch holt.

## Wach halten

Kostenlose Supabase-Projekte schlafen nach 7 Tagen ohne Zugriff ein. Der Veröffentlichungs-Ablauf (alle 3 Stunden) ruft deshalb `tip_ping` auf. Ist das Projekt doch einmal eingeschlafen, im Supabase-Dashboard „Restore project“ drücken.

## Was wo liegt

- Auf dem Server: das Tippspiel ohne Tipps (Name, Saison, Regeln, Mannschaften, Spieltage mit Terminen und Ergebnissen, Spitznamen der Mitspieler, Joker an/aus), die Mitspieler-Anmeldungen (Name, PIN nur als Hash) und die online abgegebenen Tipps und Joker.
- Beim Spielleiter: wie bisher alles im Gerät; dazu `online` mit dem geheimen Spielleiter-Schlüssel (auch in der Datensicherung und im Google-Drive-Abgleich – auf allen eigenen Geräten mit Drive-Abgleich ist man Spielleiter; wer die Sicherung hat, kann das Online-Tippspiel verwalten).
- Beim Mitspieler: nur die Anmeldung je Tipprunde im Browser (localStorage).

Online-Schocken (Online-Tisch) nutzt dasselbe Projekt: zusätzlich einmal [`supabase/schocken.sql`](../supabase/schocken.sql) im SQL Editor ausführen – siehe `docs/schocken-online.md`.
