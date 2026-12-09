# Fußball-Trainingsplaner (Arbeitstitel)

Web-App, mit der Trainer Übungen auf einem Spielfeld zeichnen, als Szenenfolge animieren und als Bild oder Video exportieren.

## Sprache
- Benutzeroberfläche: Deutsch
- Code, Bezeichner und Commits: Englisch
- Antworten an mich: Deutsch, einfach erklärt (ich bin kein Profi-Entwickler)

## Technik
- React + TypeScript + Vite
- Zeichenfläche: Konva über react-konva
- Zustand: Zustand (Store), Undo/Redo über Verlaufsstapel
- Styling: Tailwind CSS
- Tests: Vitest für die Logik (Interpolation, Speichern/Laden)
- Installierbar und offline (PWA über vite-plugin-pwa): Service Worker merkt sich die App; der MP4-Umwandler wird erst bei Bedarf geladen und dann gecacht. Neue Versionen werden in der App angekündigt (kein automatisches Neuladen). Prüfen mit `npm run build` + `npm run preview` (im Dev-Modus ist der Service Worker aus).
- Kein Backend in Version 1: Speichern lokal (JSON-Datei + localStorage für die aktuelle Übung, IndexedDB für Bibliothek, Einheiten, Mannschaften, Tages-Intensitäten des Wochenplaners, Journal, eigene Designs, Hefte und Seitenvorlagen des Zeichenbretts, Wochenschwerpunkte der Saisonplanung, Anwesenheit beim Training)

## Wo steht was
- `docs/datenmodell.md` – alle Felder von Übung, Szene, Objekt, Linie, Zone, Einheit, Mannschaft, Spielbericht, Journal, Design; Liste aller Dateiformat-Versionen. **Vor Änderungen am Datenmodell lesen.**
- `docs/funktionen.md` – Bedienung und Funktionsumfang nach Phasen (Kopfzeile, Feld-Fenster, Seitenleiste, Werkzeuge, Auswahl-Leiste, Animation, Vorlagen, Export, Handy). **Vor Änderungen an der Oberfläche lesen.**
- Code-Aufteilung (Abschnitt in `docs/datenmodell.md`): Übungs-Store `src/store/drillStore.ts` mit `drillHelpers.ts` und Aktionen nach Themen (`sceneActions`, `elementActions`, `styleActions`, `propertyActions`, `pitchActions`, `selectionActions`, `historyActions`); Feld-Darstellung `src/field/pitchStyle.ts` mit `pitchColors.ts` und `pitchGrid.ts`; Auswahl-Leiste `src/components/SelectionBar.tsx` mit Teilen in `src/components/selectionBar/`. Die Einstiegsdateien bleiben Sammel-Export; Importe von außen laufen über sie.

## Datenmodell (kurz)
- `Drill` (Übung): Titel, Beschreibung mit festen Abschnitten (Organisation, Ablauf, Coaching-Punkte, Leichter, Schwerer), Bereich, Kategorie, Angaben (Spieler, Dauer, Feldgröße, Altersklasse), Feldtyp, Feld-Darstellung `pitch`, Kamera, Liste von `Scene`, importierte Bilder.
- `Scene`: Dauer, `Item`s, `Line`s, `Zone`s, optionale Bildunterschrift und eigene Kamera.
- `Item` (Spieler, Ball, Material, Figuren, Text …), `Line` (Pass, Laufweg, Dribbling, Schuss, Linie, Freihand; Ballhöhe bei Pass/Schuss), `Zone` (Feldmarkierung).
- Daneben: `TrainingSession` mit Blöcken, `Team`, `Match`, `JournalEntry`, `Design`, `Notebook` (Zeichenbrett).
- Grundregeln: Koordinaten immer in Metern relativ zum Feld, nie in Pixeln. Ein Item behält seine id über alle Szenen; die Animation interpoliert dazwischen. Größe, Farbe, Hervorheben und das Aussehen des eingezeichneten Felds gelten in allen Szenen; Position und Drehung pro Szene; mit „🔗 Mitziehen“ (Standard an, `src/store/followStore.ts`) wandert eine Verschiebung in die folgenden Szenen mit, solange das Objekt dort noch an der alten Stelle stand (Alt beim Ziehen = nur diese Szene; nur Objekte, nicht Linien/Zonen). Fixiert (`locked`) gilt in allen Szenen.
- Dateiformat Übung: Version 57 (`src/model/serialize.ts`), Sicherung: Version 26 (`src/library/library.ts`). Ältere Dateien müssen immer weiter ladbar bleiben.

## Funktionsumfang (Stand)
1.–7. Spielfeld, Objekte, Linien, Bearbeiten, Export PNG/PDF, Animation mit 3D-Ansicht, Videoexport WebM/MP4 – erledigt.
8. Erweiterungen: 8a Übungsbibliothek – erledigt; 8b Einheitenplaner – erledigt; 8c Abgleich über Google Drive (nur eigener App-Ordner, Kader/Spielberichte/Journal/Anwesenheit bleiben auf dem Gerät; `src/cloud/`, Anleitung `docs/google-drive-einrichtung.md`) – erledigt (Verbinden/Status über „⋯ → Google Drive“, Handy unter Bibliothek → „Sicherung“); F Zeichenbrett (Hefte mit Seiten, Stift mit Druck, Marker, Radierer, PNG/PDF; `src/board/`, `src/components/board/`) – erledigt; G Lasso, Formen geraderichten, Seite als Block in Einheiten – erledigt; H Text, Symbole, Übung als Seiten-Hintergrund – erledigt; I Taktiktafel (Vollbild, Aufstellung, Seite leeren, Feldfarben/Raster) – erledigt; J Ansicht wählen (Handy/Tablet-PC), Lasso Punkt für Punkt, Aussehen der Schritt-Nummern, Titelkarten frei gestaltbar mit Unterkarten – erledigt; L Zeichenbrett-Seiten: L1 mehrere Felder je Seite mit eigener Farbe/Linienfarbe und Taktikblatt „Notizen + Feld“ – erledigt, L2 PDF/Bild als Seite, L3 eigene Seitenvorlagen („Seite ▾ → Meine Vorlagen“) – erledigt. M Zeichenbrett ausbauen: M1 Pfeil-Werkzeug (Pass/Laufweg/Dribbling/Linie, gerade oder geglättet) – erledigt; M2 Spieler direkt verschieben (Symbole ziehen, Werkzeug „✋ Bewegen“) – erledigt; M3 Hefte verwalten (umbenennen, kopieren, neues Heft aus PDF, Seiten ziehen, Heft teilen) – erledigt. N Einheiten und Woche: N1 Phasen je Block, Material/Spieler aus den Übungen (`src/sessions/material.ts`), „Plan (1 Seite)“ – erledigt; N2 Saisonplanung (Reiter „Saison“, Wochenschwerpunkt `src/sessions/season.ts`, IndexedDB `weeks`) – erledigt; N3 schneller planen (Woche kopieren, Einheit wiederholen, Vorlagen von Einheiten `template: true`) – erledigt. O Spiel und Mannschaft: O1 Anwesenheit in der Einheit (nur auf dem Gerät, IndexedDB `attendance`) – erledigt; O2 Spielminuten im Spielbericht (`src/teams/matchStats.ts`) – erledigt; O3 Saison-Auswertung (Reiter „Auswertung“ bei der Mannschaft, `src/teams/seasonStats.ts`, PDF/CSV) – erledigt. P Bibliothek ausbauen: P1 Favoriten und Schlagwörter (`favorite`/`tags` am Bibliotheks-Eintrag) – erledigt. P2 besser finden (Volltextsuche, Material, Feldgröße, Sortieren, Nutzung in Einheiten; `src/library/libraryFind.ts`) – erledigt. P3 Bewertung 1–5 Sterne, „Erfahrungen“ und Filter „Lange nicht benutzt“ – erledigt. Q Handy am Platz: Q1 Reiter „Team“ auf dem Handy – erledigt. Q2 Live-Spiel mit Spieluhr (`src/teams/liveMatch.ts`, `LiveMatch.tsx`) – erledigt. Q3 Karte „Heute“ mit Abkürzung zur Anwesenheit – erledigt. R Übungen schneller bauen: R1 Anordnen (Ausrichten, Verteilen, Spiegeln, Reihe/Kreis/Raster; `src/items/arrange.ts`) – erledigt. R2 Gruppe setzen (Seitenleiste „Gruppe“, `src/items/groupShapes.ts`) – erledigt. R3 Muster wiederholen (Kopien mit Versatz, gegengleich an der Feldmitte; „⧉ Wiederholen“) – erledigt. S Animation schlauer: S1 Schritte nacheinander (`stepTiming`, `src/animation/stepTiming.ts`) – erledigt. S2 Szenen aus Schritten (`scenesFromSteps`) – erledigt. S3 Tempo nach Weglänge, Blickrichtung (`faceRun`), „⏱ passend“ – erledigt. T Übungsbeschreibung: T1 feste Abschnitte (`sections`, `src/model/drillSections.ts`) – erledigt. T2 Abschnitte in PDF, Handy („📋“) und Bibliothekskarte (`src/model/descriptionBlocks.ts`) – erledigt. T3 „Aus Beschreibung aufteilen“, Phase of Play füllt die Abschnitte – erledigt. U Druck & Teilen: U1 Übungskarte A5 / 2 auf A4 (`src/export/drillCard.ts`) – erledigt. U2 Übersicht drucken (Bibliothek, 4/6 pro Seite, `src/export/overview.ts`) – erledigt. U3 Einheit teilen und kompakt (2 Übungen pro Seite; `src/export/share.ts`) – erledigt. V Spieler-Entwicklung: V1 Spielerprofil (Stärken, Baustellen, Ziele; `src/teams/playerProfile.ts`, „📈“ im Kader) – erledigt.
- Aus dem Marktvergleich: Teilen per Link/QR, Schiedsrichter, Trikotfarben, Haltungen, Szenentexte, B1 3D-Kamera (auch je Szene), B3 Ballhöhe, B2 Phase-of-Play-Baukasten (Kern `src/model/phaseOfPlay.ts` mit Spielerzahl je Team und 0–2 Joker, Fenster `src/components/PhaseOfPlayDialog.tsx`, Datei → Neu aus Vorlage → „Phase of Play …“) – erledigt.
- Vorlagen: Trainingsfelder, Feldvarianten, Y-Pass, Gruppen in `src/model/extraTemplates/` (Raumaufteilung, Phase of Play, Halle/Kinder/Jugend, Laufübungen, Rondos, Spielformen, Pressing, Taktik, Perspektive mit 3D-Kamera, leere Spielfelder in Perspektive; Kameras mit Neigung, Abstand und Drehung aus Referenzbildern gemessen), Fango-Grafiken in `src/model/fangoTemplates/` (Standards, Grundordnung, Spielaufbau mit Passformen, Trainingsformen, Spiel- und Umschaltformen in `games.ts`; Szenenfolgen über `withScenes` in `helpers.ts`).

## Arbeitsregeln
- Immer nur die aktuell beauftragte Phase umsetzen, nichts vorwegnehmen.
- Vor größeren Änderungen kurz den Plan nennen und auf mein OK warten.
- Nach jeder Phase: `npm run build` und Tests ausführen, dann sagen, wie ich es im Browser prüfe.
- Nach jeder fertigen Phase einen Git-Commit erstellen.
- Bedienung muss mit Maus und Touch (Tablet) funktionieren.
- Handy (schmaler Bildschirm, oder per „Ansicht“ fest gewählt – `src/settings/layoutMode.ts`; ebenso kann man die volle Ansicht erzwingen): eigene, abgespeckte Ansicht (`src/phone/PhoneApp.tsx`) mit Bibliothek, Einheiten, Woche, Team (Kader, Spiele, Auswertung), Journal und Übungsansicht mit Abspielen; Zeichenwerkzeuge nur auf Tablet/PC. Zusatz-Bedienelemente sind dort mit `PhoneFold` klappbar (Bibliothek: „Filter“ mit Anzahl aktiver Filter, „Sicherung“ und „Darstellung“ Hell/Mittel/Dunkel; Journal: „Schlagwörter“); Einheiten ohne eigene Liste/Woche-Umschaltung (die Leiste unten hat beides). Speichern-Knopf (`SaveButton.tsx`: grün „Speichern“ bei Änderungen, sonst „✓ Gespeichert“, antippen speichert sofort) in der Übungsansicht (in die Bibliothek), bei Einheiten und im Journal; derselbe Knopf steht auch auf Tablet/PC bei Einheiten, Journal, Mannschaft (Kader) und beim Bearbeiten eines Spielberichts (alle speichern ohnehin automatisch; die Kopfzeile bleibt dort beim Scrollen stehen; nach einem Fehler schreibt Antippen noch einmal); „⚽“ (Feld) öffnet das Feld-Fenster als Blatt unten (60 % Höhe), das Feld darüber wird kleiner und bleibt ganz sichtbar; „📋“ zeigt dort ebenso Beschreibung, Ablauf, Coaching-Punkte und Variationen.
- Alle Grafiken (Spieler, Ball, Hütchen, Tore) selbst als SVG/Konva-Formen erzeugen. Keine Grafiken, Figuren oder Layouts fremder Produkte übernehmen.
- Vorlagen: Neue Zeichnung in die Datei ihrer Gruppe (`src/model/extraTemplates/<gruppe>.ts` bzw. `src/model/fangoTemplates/<gruppe>.ts`), gemeinsame Helfer in `helpers.ts` daneben, den Katalog-Eintrag in `extraTemplates.ts` bzw. `fangoTemplates.ts`. Diese beiden Dateien bleiben Katalog und Sammel-Export; Importe von außen laufen weiter über sie. Keine Gruppen-Datei über ca. 1.000 Zeilen wachsen lassen – dann nach Themen teilen.
- Ausführliche Beschreibungen gehören nach `docs/` (Datenmodell: `docs/datenmodell.md`, Funktionen: `docs/funktionen.md`); die CLAUDE.md bleibt eine kurze Übersicht. Bei jeder Änderung die passende Datei in `docs/` mitpflegen.

## Befehle
- `npm run dev` startet die App lokal
- `npm run build` prüft, ob alles kompiliert
- `npm test` führt die Tests aus

## Veröffentlichung
- GitHub Pages über `.github/workflows/deploy.yml`: jeder Push auf `main` testet, baut (mit `BASE_PATH=/<repo>/`) und veröffentlicht.
- Der Ordner `vorlagen/` (fremdes Referenzmaterial, Vereinsdateien) ist in `.gitignore` und darf nie ins Repository.
