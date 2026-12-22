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

## Expertentipp per Link

Der Experte kann seine Tipps auch selbst eintragen, ohne App und ohne Anmeldung. Dafür einmal die Datei [`supabase/expertenlink.sql`](../supabase/expertenlink.sql) im SQL Editor ausführen (zusätzlich zu `tippspiel.sql`, nochmal ausführen schadet nicht):

1. GitHub → Datei `supabase/expertenlink.sql` öffnen → „Raw“ → alles markieren und kopieren.
2. Supabase → SQL Editor → New query → einfügen → „Run“.

In der App: Tippspiel → „🌐 Online“ → „🎓 Expertentipp per Link“. Man wählt „alle Spiele, die noch nicht begonnen haben“ oder einen Spieltag und die Gültigkeit (1–14 Tage), bekommt einen Link `<App>/experte/?v3#TOKEN` und eine fertige WhatsApp-Nachricht. Der Experte öffnet den Link am Handy, gibt Namen und Tipps ein und schickt ab. Der Link gilt nur für dieses Tippspiel, nur einmal und nur für Spiele vor dem Anstoß; danach (oder nach Ablauf) meldet der Server „schon abgeschickt“ bzw. „abgelaufen“. Links lassen sich in der Liste zurückziehen. Auf dem Server überlagert der Link-Tipp (mit dem Namen des Experten) die veröffentlichten Expertentipps, bis die App ihn geholt hat – die Mitspieler sehen ihn also ab Anstoß auch bei geschlossener App (`tip_member_data` in `expertenlink.sql`; nach einem erneuten Einspielen von `tippspiel.sql` die Datei `expertenlink.sql` noch einmal ausführen). Die App holt den Tipp beim nächsten Abgleich und macht ihn zum Expertentipp der Runde (schaltet den Experten bei Bedarf ein und übernimmt den Namen, solange er noch „Experte“ heißt); die Mitspieler sehen ihn wie bisher erst nach dem Anstoß.

Auf dem Server liegen dafür nur der Hash des Tokens, Ablauf, Name und die gesendeten Tipps (Tabellen `tip_expert_links`, `tip_expert_tips`, wie alle anderen ohne direkten Zugriff). Die Vorschau des Links (Titel „🎓 Expertentipp“, rundes Logo „Fussballexperte“, rund mit Rand wie bei der Einladung) steht in `public/experte/index.html`; bei Änderungen `EXPERT_PREVIEW_VERSION` in `src/tipgame/expertLink.ts` erhöhen.

## Einladungslink

Der Link lautet `<App>/tipp/?v4#CODE`. Die Seite `public/tipp/index.html` hat eigene Vorschau-Angaben (Titel „🎯 Tippspiel“, kurzer Text, Vorschaubild `vorschau.jpg` 1200 × 630 mit dem runden Fetzenlaberl-Tippspiel-Logo mittig und Rand, damit WhatsApp es weder im breiten noch im quadratischen Ausschnitt abschneidet; `logo.png` bleibt das Symbol der Seite) und öffnet sofort die App. Den Link selbst zeigt WhatsApp immer als Text an – ersetzen lässt er sich nicht, nur kurz halten. WhatsApp merkt sich Vorschauen eine Weile; deshalb nach jeder Änderung an Titel, Text oder Bild `INVITE_PREVIEW_VERSION` in `src/tipgame/online.ts` erhöhen – das macht den Link zu einer neuen Adresse, für die WhatsApp die Vorschau frisch holt.

## Wach halten

Kostenlose Supabase-Projekte schlafen nach 7 Tagen ohne Zugriff ein. Der Veröffentlichungs-Ablauf (alle 3 Stunden) ruft deshalb `tip_ping` auf. Ist das Projekt doch einmal eingeschlafen, im Supabase-Dashboard „Restore project“ drücken.

## Was wo liegt

- Auf dem Server: das Tippspiel ohne Tipps (Name, Saison, Regeln, Mannschaften, Spieltage mit Terminen und Ergebnissen, Spitznamen der Mitspieler, Joker an/aus), die Mitspieler-Anmeldungen (Name, PIN nur als Hash) und die online abgegebenen Tipps und Joker.
- Beim Spielleiter: wie bisher alles im Gerät; dazu `online` mit dem geheimen Spielleiter-Schlüssel (auch in der Datensicherung und im Google-Drive-Abgleich – auf allen eigenen Geräten mit Drive-Abgleich ist man Spielleiter; wer die Sicherung hat, kann das Online-Tippspiel verwalten).
- Beim Mitspieler: nur die Anmeldung je Tipprunde im Browser (localStorage).

Online-Schocken (Online-Tisch) nutzt dasselbe Projekt: zusätzlich einmal [`supabase/schocken.sql`](../supabase/schocken.sql) im SQL Editor ausführen – siehe `docs/schocken-online.md`.

## Verknüpfung auf dem Startbildschirm
Solange das Tippfenster offen ist, tauscht `src/hooks/useTipManifest.ts` das Manifest gegen eines mit Name „Fetzenlaberl Tippspiel“ und Startadresse `…/#tipprunde=CODE` (eigene `id`, damit es neben der App bestehen kann). Chrome-Menü „Zum Startbildschirm hinzufügen“ soll so direkt ins Tippspiel führen. Nicht auf einem Handy getestet; liest Chrome das Manifest nur beim Laden der Seite, bleibt es beim Namen „Trainingsplaner“ (Ausweg: Link `…/tipp/?v4#CODE` als Lesezeichen/Verknüpfung, oder ein statisches Manifest in `public/tipp/`).
Das Symbol der Verknüpfung ist das Bild der WhatsApp-Vorschau (`public/tipp/vorschau.jpg`, zugeschnitten auf den Kreis: `public/tipp/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, weißer Grund).

## Eigene Seite zum Installieren und „Neu holen“
- `public/tipp/app/` (`index.html`, `manifest.webmanifest`) ist die installierbare Einstiegsseite `…/tipp/app/?c=CODE`: fester Name „Fetzenlaberl Tippspiel“, `apple-touch-icon` (`public/tipp/apple-touch-icon.png`), Manifest mit Logo; im Browser zeigt sie die Schritte (iPhone/iPad: Teilen → Zum Home-Bildschirm; Android: App installieren, mit eigenem Manifest samt Code), als installierte App leitet sie sofort in die Tipprunde `#tipprunde=CODE` weiter. Der Code steht in der Adresse (`?c=`), weil die installierte App auf dem iPhone einen eigenen Speicher hat und sonst die Anmeldung fehlt.
- Im Tippfenster: „📲 Als App“ öffnet diese Seite, „⟳ Neu holen“ (`src/pwa/refreshApp.ts`) speichert offene Tipps, sucht eine neue App-Version, aktiviert sie und lädt neu (holt dabei auch `spiele/woche.json`).
