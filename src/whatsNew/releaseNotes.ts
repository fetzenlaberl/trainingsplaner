// "Was ist neu?": short notes per release, newest first. Add a new block at the top for every
// published update (id = date, plus a letter for a second release on the same day).

export interface ReleaseNote {
  /** Sortable id, e.g. "2026-12-12b" */
  id: string
  title: string
  items: string[]
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    id: '2026-12-29a',
    title: 'Ganze Einheit als Link teilen',
    items: [
      '🔗 In der Einheit macht „🔗 Link“ aus dem ganzen Training einen kurzen Link mit QR-Code, zum Beispiel für den Co-Trainer in WhatsApp.',
      '👀 Wer ihn öffnet, sieht Ablauf und alle Übungen als Animation sofort im Browser, auch am Handy und ohne Anmeldung. „In meine App übernehmen“ legt Einheit und Übungen im eigenen Planer an.',
      '🔒 Notizen und Spielernamen gehen nur mit, wenn du den Haken setzt. Anwesenheit, Noten und Kader werden nie hochgeladen. Den Link kannst du jederzeit aktualisieren oder zurückziehen.',
    ],
  },
  {
    id: '2026-12-27b',
    title: 'Präsentieren mit Zweitfenster und Handy',
    items: [
      '🖥 Beim Präsentieren am Laptop öffnet „🖥 Zweitfenster“ ein eigenes Fenster für den Beamer. Dort steht nur die Folie.',
      '👀 Am Laptop siehst du gleichzeitig die nächste Folie, die Restzeit, deine Notizen und die Coaching-Punkte, dazu große Knöpfe zum Blättern.',
      '📱 „Fernbedienung“ zeigt einen QR-Code: Mit dem Handy scannen und dort weiterblättern, die Animation wiederholen oder das Bild schwarz schalten (braucht Internet).',
      '💡 Für das Zweitfenster muss Windows auf „Erweitern“ stehen (Windows-Taste + P).',
    ],
  },
  {
    id: '2026-12-27a',
    title: 'Präsentieren: Aufstellung, Zeichenbrett und automatisch weiter',
    items: [
      '👕 Im Spielbericht zeigt „📺 Präsentieren“ die Aufstellung groß in der Kabine: Grundordnung wählen, Plätze bei Bedarf tauschen, dazu Gegner, Anstoß, Treffpunkt und Ersatzbank.',
      '📺 Im Zeichenbrett zeigt „📺 Präsentieren“ das ganze Heft groß auf Beamer, Fernseher oder Tablet, ab der offenen Seite. In Einheiten erscheinen Zeichenbrett-Seiten jetzt auch als Bild.',
      '⏩ „Auto“ blättert von selbst weiter (10 bis 60 Sekunden je Folie). Animationen laufen vorher zu Ende; mit „🔁 Von vorn“ beginnt es nach der letzten Folie neu.',
      '🔧 „Zurück“ beim Präsentieren kann im Editor dahinter nichts mehr löschen.',
      '⚠ Bitte die App auf allen deinen Geräten aktualisieren: Neue Datensicherungen lassen sich mit älteren Versionen nicht einlesen.',
    ],
  },
  {
    id: '2026-12-26k',
    title: 'Halbzeitbilanz als PDF',
    items: [
      '📄 Mannschaft → „Auswertung“ → „Vergleichen“ → „PDF“: Mannschaft, meiste Spielzeit, beste Trainingsbeteiligung, größte Veränderungen und alle Spieler auf ein bis zwei Seiten. Nur fürs Trainerteam gedacht.',
      '🔧 Geplante Spiele zählen nicht mehr als 0:0. Spielberichte, Auswertung, Spielerprofil und Entwicklungsbogen rechnen nur noch mit gespielten Spielen; in der Liste steht bei den anderen „geplant“.',
    ],
  },
  {
    id: '2026-12-26j',
    title: 'Zwei Zeiträume vergleichen',
    items: [
      '⚖ Mannschaft → „Auswertung“ → „Vergleichen“ stellt zwei Zeiträume nebeneinander: Herbst und Frühjahr, die zwei Teile des Herbstes oder frei gewählt.',
      '▲▼ Du siehst, was sich bei Punkten, Toren und Trainingsbeteiligung verändert hat, und je Spieler bei Training, Spielzeit und Noten. Ein Tipp auf den Spaltenkopf sortiert nach der größten Veränderung.',
    ],
  },
  {
    id: '2026-12-26i',
    title: 'Design-Fenster aufgeräumt',
    items: ['🎨 Im Fenster „Design“ überlappen sich die Spalten nicht mehr: „Spielfeld“ und „Teams und Material“ sowie „Spieler“ und „Trikots“ stehen wieder sauber nebeneinander.'],
  },
  {
    id: '2026-12-26h',
    title: 'Meine Rasen',
    items: [
      '💾 Im „Raseneditor“ speicherst du deinen Rasen jetzt mit Namen, z. B. „Heimplatz“. Er steht dann oben unter „Meine Rasen“ mit Vorschaubild.',
      '👆 Ein Tipp übernimmt ihn in jede Übung, samt Logo oder Foto und Licht. Du kannst ihn ändern, umbenennen und löschen; fertige Übungen behalten ihr Aussehen.',
      '☁ Deine Rasen sind in der Datensicherung und im Google-Drive-Abgleich dabei.',
      '⚠ Bitte die App auf allen deinen Geräten aktualisieren: Neue Datensicherungen lassen sich mit älteren Versionen nicht einlesen.',
    ],
  },
  {
    id: '2026-12-26g',
    title: 'Logo und Foto im Rasen',
    items: [
      '🖼 Im „Raseneditor“ gibt es jetzt den Abschnitt „Bild“: Lade ein Logo oder eine Schrift und mähe sie in den Rasen ein oder male sie auf.',
      '✋ „Auf dem Feld verschieben“: Zieh das Bild mit Maus oder Finger an die richtige Stelle. Größe, Stärke und Drehung stellst du daneben ein.',
      '🌿 „Rasenfoto“: Ein Foto von echtem Rasen gibt dem Feld seine Struktur, auf Wunsch auch seine Farben.',
      '⚠ In „3D-Figuren“, in Designs und beim Teilen per Link ist das Bild nicht dabei. Ältere Versionen der App zeigen den Rasen ohne Bild.',
    ],
  },
  {
    id: '2026-12-26f',
    title: 'Raseneditor',
    items: [
      '🌱 Feld → „Farbe und Belag“ → „Raseneditor …“: Stell deinen eigenen Rasen ein – Farben, Bahnbreite, Winkel, weiche Übergänge, Flecken und Abnutzung. Das Feld daneben zeigt alles sofort.',
      '✏️ „Selbst malen“: Kästchen auf dem Feld antippen oder darüberziehen, mit Maus, Finger oder Stift.',
      '❄ Fertige Vorlagen: Winterreif, Dorfplatz und Kunstrasen.',
      '⚠ Bitte die App auf allen deinen Geräten aktualisieren: Ältere Versionen zeigen statt deines Rasens den ähnlichsten fertigen.',
    ],
  },
  {
    id: '2026-12-26e',
    title: 'Neue Mähmuster',
    items: [
      '🌱 Feld → „Farbe und Belag“: Den Rasen gibt es jetzt auch „Diagonal“, mit „Rauten“, „Kreisen“, „Karo + Kreis“ und als „Strafraum“ (Streifen mit feinem Karo vor den Toren) – für jede Farbe.',
      '▦ Das Karo kannst du „Fein“ oder „Groß“ wählen.',
      '🏃 Auch „3D-Figuren“ zeigt die neuen Muster.',
      '⚠ Bitte die App auf allen deinen Geräten aktualisieren: Ältere Versionen zeigen statt der neuen Muster normale Streifen oder Karo.',
    ],
  },
  {
    id: '2026-12-26d',
    title: 'Schönerer Rasen',
    items: [
      '🌱 Der Stadion-Rasen sieht echter aus: weiche Übergänge, Halme in Mährichtung und Bahnen, die genau an Strafraum und Mittellinie enden. Deine Übungen mit Stadion-Rasen bekommen das von selbst.',
      '▦ Das Karo hat jetzt weiche Übergänge und beginnt genau an den Linien.',
      '↔ Feld → „Farbe und Belag“: „Senkrecht“, „Waagrecht“, „Karo“ oder „Ohne“ wählst du jetzt direkt über den Farben – für jede Farbe.',
    ],
  },
  {
    id: '2026-12-26c',
    title: 'Gespräche: Überblick und Gesprächsblatt',
    items: [
      '💬 Mannschaft → „Entwicklung“ zeigt bei jedem Spieler das letzte und das nächste geplante Gespräch. Sortiere nach „Am längsten kein Gespräch“, dann übersiehst du niemanden.',
      '📄 „Gesprächsblatt“ druckt die Vereinbarungen mit Platz für Unterschriften. „Besprochen“ kommt nur mit, wenn du den Haken setzt.',
    ],
  },
  {
    id: '2026-12-26b',
    title: 'Spielergespräche',
    items: [
      '💬 Im Spielerprofil gibt es den Abschnitt „Gespräche“: mit Datum, wer dabei ist, was besprochen und was vereinbart wurde – getippt oder diktiert.',
      '📋 „Vorbereitung“ zeigt, was du ansprechen kannst: letzte Vereinbarungen, offene Ziele, Stärken, Baustellen und die Beobachtungen seit dem letzten Gespräch.',
      '🎯 Eine Vereinbarung wird mit einem Tipp zum Ziel im Profil.',
      '⚠ Bitte die App auf allen deinen Geräten aktualisieren: Ältere Versionen kennen die Gespräche nicht und können neue Sicherungen nicht öffnen.',
    ],
  },
  {
    id: '2026-12-26',
    title: 'TPEX-Fragebogen: drucken, sichern, übernehmen',
    items: [
      '🖨 Leeren Bogen und Zielvereinbarungen je Spieler als PDF drucken.',
      '📚 Saison abschließen und mit der nächsten vergleichen. „🔐 Verschlüsselte Sicherung“ sichert die Antworten mit Passwort in eine eigene Datei – ohne Passwort lässt sie sich nicht öffnen.',
      '👤 Ziele und Selbstbild lassen sich ins Spielerprofil übernehmen; das Soziogramm fürs Trainerteam zeigt, wer wen gewählt hat.',
    ],
  },
  {
    id: '2026-12-25t',
    title: 'Beobachtungen wiederfinden',
    items: [
      '📝 Mannschaft → „Entwicklung“ zeigt bei jedem Spieler die letzte Beobachtung. Sortiere nach „Am längsten nichts notiert“, dann übersiehst du niemanden.',
      '📋 „Alle Beobachtungen“ listet die ganze Mannschaft auf, filterbar nach Spieler und Zeitraum. Antippen öffnet das Profil.',
      '🔍 Die Suche findet jetzt auch Wörter aus den Beobachtungen.',
    ],
  },
  {
    id: '2026-12-25s',
    title: 'TPEX – Fragebogen zur Teamentwicklung',
    items: [
      '📝 Unter „Teambuilding“ (Handy: „Spiele“ → „📝 TPEX“) füllen die Spieler nacheinander am selben Gerät einen Fragebogen zu Zielen, Werten und Rollen aus. Dazu gibt es eine Auswertung und ein Manifest als PDF.',
      '🔒 Die Antworten bleiben nur auf diesem Gerät: kein Abgleich, nicht in der Datensicherung.',
    ],
  },
  {
    id: '2026-12-25r',
    title: 'Training starten am iPad',
    items: ['⤢ „Training starten“ füllt am iPad wieder den ganzen Bildschirm. Der Knopf „Groß“ beim Übungsbild heißt jetzt „Vollbild“.'],
  },
  {
    id: '2026-12-25q',
    title: 'Notizen im Live-Spiel',
    items: [
      '📝 „Notiz“ gibt es jetzt auch im Live-Spiel: tippen oder diktieren, mit Spielminute und auf Wunsch zu einem Spieler. In der Halbzeit siehst du alle auf einen Blick.',
      '✓ Nach dem Abpfiff übernimmst du sie: allgemeine Notizen in den Spielbericht, Notizen zu Spielern in ihr Profil unter „Beobachtungen“.',
    ],
  },
  {
    id: '2026-12-25p',
    title: 'Notizen zu einzelnen Spielern',
    items: [
      '👤 Bei „📝 Notiz“ im Training wählst du mit „Zu Spieler“ aus, um wen es geht. Nach „⏹ Beenden“ kommt die Notiz in sein Profil, nicht ins Journal.',
      '📈 Im Spielerprofil gibt es dafür den Abschnitt „Beobachtungen“ mit Datum. In den Entwicklungsbogen kommen sie nur, wenn du den Haken setzt.',
      '⚠ Bitte die App auf allen deinen Geräten aktualisieren: Ältere Versionen kennen die Beobachtungen nicht und können neue Sicherungen nicht öffnen.',
    ],
  },
  {
    id: '2026-12-25o',
    title: 'Notizen während des Trainings',
    items: [
      '📝 Bei „Training starten“ hältst du mit „Notiz“ schnell fest, was dir auffällt: tippen oder „🎙 Diktieren“. Uhrzeit und Block merkt sich die App, die Uhr läuft weiter.',
      '📓 Nach „⏹ Beenden“ werden die Notizen zu einem Eintrag im Journal, wenn der Haken gesetzt ist.',
    ],
  },
  {
    id: '2026-12-25n',
    title: 'Teams herzeigen und verschicken',
    items: [
      '👥 „Teams“ gibt es jetzt auch bei „Training starten“: die Einteilung in großer Schrift zum Herzeigen, die Uhr läuft oben weiter. Mit „✎ Ändern“ mischst oder verschiebst du.',
      '💬 „Nachricht“ macht aus den Teams einen fertigen Text zum Kopieren, Teilen oder für WhatsApp.',
    ],
  },
  {
    id: '2026-12-25m',
    title: 'Bibliothek nach Thema, Kurzlink',
    items: [
      '🏷 In der Bibliothek filterst du jetzt nach Thema und Spielidee. Beides stellst du an der Karte unter „Thema & Schlagwörter“ ein, die App schlägt etwas vor.',
      '🔗 „Übung teilen“ kann einen Kurzlink mit Ablaufdatum erstellen, den du jederzeit zurückziehen kannst. Er erscheint, sobald er online eingerichtet ist.',
    ],
  },
  {
    id: '2026-12-25l',
    title: 'Teams einteilen beim Training',
    items: [
      '👥 In der Anwesenheit einer Einheit teilt „Teams“ alle, die da sind, in 2, 3 oder 4 Teams ein: ausgeglichen nach Positionen und letzten Noten oder per Zufall.',
      '🔀 „Neu mischen“ gibt eine andere Einteilung. Tippst du einen Spieler an, kannst du ihn verschieben oder aussetzen lassen. Noten sind dort nicht zu sehen.',
    ],
  },
  {
    id: '2026-12-25k',
    title: 'Form der Spieler im Kader',
    items: [
      '📈 Im Kader und im Spielerprofil steht jetzt die „Form“: der Schnitt der letzten 5 Noten aus Spielen und Trainings. Ein Pfeil zeigt, wenn ein Spieler deutlich besser ↗ oder schwächer ↘ ist als davor.',
    ],
  },
  {
    id: '2026-12-25j',
    title: 'Übungsreihe mit allen Szenen',
    items: [
      '🎬 „Alle Szenen zeigen“ gibt es jetzt auch beim PDF der Übungsreihe: Jeder Schritt mit mehreren Szenen zeigt den ganzen Ablauf in Bildern.',
    ],
  },
  {
    id: '2026-12-25i',
    title: 'Heimprogramm mit allen Szenen',
    items: [
      '🎬 Neben „PDF für Spieler“ gibt es jetzt „Alle Szenen zeigen“: Übungen mit mehreren Szenen bekommen alle Bilder mit Nummer und Bildunterschrift, damit die Spieler zu Hause den ganzen Ablauf sehen.',
    ],
  },
  {
    id: '2026-12-25h',
    title: 'Ganzer Text der Übung am Platz',
    items: [
      '📋 Bei „Training starten“ klappst du unter den Coaching-Punkten jetzt auch Beschreibung, Organisation, Ablauf, „Leichter“ und „Schwerer“ auf, sofern sie ausgefüllt sind.',
    ],
  },
  {
    id: '2026-12-25g',
    title: 'Übung am Platz Szene für Szene zeigen',
    items: [
      '▶ Bei „Training starten“ gehst du mit ◀ und ▶ unter dem Übungsbild Szene für Szene durch den Ablauf, mit Bildunterschrift.',
      '🔍 „Groß“ zeigt nur das Übungsbild, zum Herzeigen vor der Mannschaft. Die Uhr läuft weiter.',
    ],
  },
  {
    id: '2026-12-25f',
    title: 'Reihe und Heimprogramm als PDF teilen',
    items: [
      '↗ Beim PDF von Übungsreihen und beim „PDF für Spieler“ des Heimprogramms gibt es jetzt „Teilen“: direkt an WhatsApp, Mail und andere Apps, ohne Umweg über den Download.',
    ],
  },
  {
    id: '2026-12-25e',
    title: 'Übungskarte und PDF vom Handy teilen',
    items: [
      '📱 Am Handy öffnet „🔗“ in der Übung jetzt auch den Bereich „Als Datei“: Übungskarte A5, PDF, Ablauf in Bildern oder Bild direkt an WhatsApp, Mail und andere Apps geben, auf Wunsch nur mit dem Ausschnitt.',
    ],
  },
  {
    id: '2026-12-25d',
    title: 'Alle Szenen im PDF der Einheit',
    items: [
      '🎬 Bei Einheiten gibt es unter „📄 PDF“ den Schalter „Alle Szenen zeigen“: Übungen mit mehreren Szenen werden bei „Ausführlich“ als Ablauf in Bildern gedruckt, mit Nummer und Bildunterschrift.',
    ],
  },
  {
    id: '2026-12-25c',
    title: 'Ablauf in Bildern drucken',
    items: [
      '🎬 Im Menü „Datei“ gibt es unter „Exportieren“ jetzt „Ablauf in Bildern (PDF)“: alle Szenen einer Übung mit Nummer und Bildunterschrift auf A4, bis zu 6 Bilder pro Seite, danach Beschreibung und Coaching-Punkte. Auch nur mit dem Ausschnitt.',
    ],
  },
  {
    id: '2026-12-25b',
    title: 'Ausschnitt auch für Einheit, Reihe und Heimprogramm',
    items: [
      '🖨 „🔍 Nur Ausschnitt drucken“ gibt es jetzt auch beim PDF von Einheiten, Übungsreihen und Heimprogrammen. Kleine Übungen werden größer gedruckt, Übungen über das ganze Feld bleiben ganz.',
    ],
  },
  {
    id: '2026-12-25',
    title: 'Nur den Ausschnitt drucken',
    items: [
      '🖨 Im Menü „Datei“ gibt es unter „Exportieren“ den Schalter „🔍 Nur Ausschnitt drucken“: PDF und Übungskarten zeigen dann nur den Teil des Felds mit deiner Übung, dafür größer. Das Gerät merkt sich die Einstellung.',
    ],
  },
  {
    id: '2026-12-24w',
    title: 'Bild und Video nur vom Ausschnitt',
    items: [
      '🔍 Im Menü „Datei“ gibt es unter „Exportieren“ jetzt „Bild nur Ausschnitt“ und „Video nur Ausschnitt“: Sie zeigen nur den Teil des Felds mit deiner Übung, dafür größer. Gut für Übungen, die auf dem Ganzfeld nur eine Ecke brauchen.',
    ],
  },
  {
    id: '2026-12-24v',
    title: '3D-Figuren: Kamera „Nah“',
    items: [
      '🎥 Mit „Nah“ zeigt die Kamera in „3D-Figuren“ nur den Bereich, in dem sich etwas bewegt. So sind die Spieler auch auf dem Ganzfeld gut zu sehen, auch in Bild und Video.',
    ],
  },
  {
    id: '2026-12-24u',
    title: 'Drei Vorlagen aufgeräumt',
    items: [
      '⚽ Im „Konter nach Ballgewinn“, in der „Einwurf-Variante“ und in der Spielform 7 gegen 7 mit Aufrücken laufen sich die Spieler beim Abspielen nicht mehr gegenseitig um.',
    ],
  },
  {
    id: '2026-12-24t',
    title: 'Hinweis auch für einzelne Pfeile',
    items: [
      '💡 Haben mehrere Pfeile dieselbe Schritt-Nummer und nur einer davon bewegt nichts, meldet die Zeitleiste jetzt auch diesen. Antippen zeigt ihn im Feld.',
      '⚽ In acht Vorlagen läuft jetzt auch der Schluss mit ab, z. B. der Schuss beim Freistoß „Zwei“, die Flanken der Systemübungen und der Abschluss beim Konter.',
    ],
  },
  {
    id: '2026-12-24s',
    title: 'Pfeile finden, die nichts bewegen',
    items: [
      '💡 Steht in der Zeitleiste „2 Pfeile bewegen nichts“ oder „Schritt 3: kein Ball …“, tippe auf den Hinweis: Die gemeinten Pfeile werden im Feld ausgewählt.',
    ],
  },
  {
    id: '2026-12-24r',
    title: 'Nummern mit einem Tipp',
    items: [
      '① Schließen Pfeile ohne Nummern aneinander an, vergibt „① Nummern vergeben“ in der Zeitleiste die Schritt-Nummern für dich. Einzelne Nummern kannst du danach ändern.',
      '▶ „Szenen aus Schritten“ geht jetzt auch ohne Nummern, wenn die Pfeile aneinander anschließen.',
    ],
  },
  {
    id: '2026-12-24q',
    title: 'Pass-Ketten ohne Nummern',
    items: [
      '▶ Auch ohne Schritt-Nummern läuft jetzt nacheinander, was aneinander anschließt: Pass, Weiterspielen, Dribbling, Abschluss. Alles andere startet weiterhin gleichzeitig.',
      '💡 Bewegt ein Pfeil nichts, steht das in der Zeitleiste. Meist fehlt am Anfang der Linie der Spieler oder der Ball.',
    ],
  },
  {
    id: '2026-12-24p',
    title: 'Laufwege für Trainer und Schiedsrichter',
    items: [
      '🏃 Laufwege und Dribblings bewegen jetzt auch Trainer, Schiedsrichter, Assistenten und Spielerfiguren. Steht ein runder Spieler am Pfeil, läuft weiterhin er.',
      '⚽ Das „Fußballspezifische Konditionstraining“ in den Vorlagen spielt jetzt ab: erst der Lauf, dann zurück.',
    ],
  },
  {
    id: '2026-12-24o',
    title: 'Auch Pfeile ohne Nummern abspielen',
    items: [
      '▶ Hat eine Übung nur eine Szene und Pfeile ohne Nummern, laufen beim Abspielen alle gleichzeitig. Für eine Reihenfolge gibst du ihnen Schritt-Nummern ①②③.',
      '🏃 Die Laufübungen in den Vorlagen (Pendelläufe, Box-to-Box, W-Sprints, Runden, Intervallläufe) haben jetzt Schritte und spielen vollständig ab.',
    ],
  },
  {
    id: '2026-12-24n',
    title: 'Vorlagen spielen vollständig ab',
    items: [
      '⚽ In zwölf Vorlagen fehlten Bälle oder Schritt-Nummern, zum Beispiel bei den Y-Passformen, der Hexagon-Passform und dem 6-fach-Abschluss. Jetzt läuft dort jeder nummerierte Pfeil. Gespeicherte Übungen bleiben, wie sie sind.',
    ],
  },
  {
    id: '2026-12-24m',
    title: 'Übungen mit ①②③ sofort abspielen',
    items: [
      '▶ Eine Übung mit nur einer Szene und nummerierten Pfeilen lässt sich jetzt direkt abspielen, auch am Handy, in 3D und als Video. Die Zeichnung bleibt dabei unverändert.',
      '💡 Bewegt sich in einem Schritt nichts, wird er übersprungen, und die Zeitleiste zeigt, was am Anfang der Linie fehlt.',
    ],
  },
  {
    id: '2026-12-24l',
    title: 'Kamera der Übung in „3D-Figuren“',
    items: [
      '🎥 Neue Kamera „Wie Übung“: „3D-Figuren“ übernimmt Neigung, Drehung und Abstand der normalen 3D-Ansicht und startet gleich damit.',
      '🎬 Haben Szenen eigene Kameras, gleitet der Blick beim Abspielen mit, auch in „Bild“ und „Video“. Selbst gemerkte Kameras („Regie“) haben Vorrang.',
    ],
  },
  {
    id: '2026-12-24k',
    title: '„3D-Figuren“ laufen ab wie in 2D',
    items: [
      '①② „Schritte nacheinander“ gilt jetzt auch in „3D-Figuren“: Nummerierte Pässe und Laufwege kommen der Reihe nach.',
      '↪ Spieler laufen und dribbeln dort entlang der gezeichneten Linie, auch in Bögen und um Ecken. Gebogene Pässe und Schüsse fliegen im Bogen.',
    ],
  },
  {
    id: '2026-12-24j',
    title: 'Texte und Wappen in „3D-Figuren“',
    items: [
      '💬 Texte, Textfelder, Sprechblasen, Coaching-Etiketten, Wappen und Bilder sind jetzt auch in „3D-Figuren“ zu sehen – im Bild und im Video ebenso.',
      '🧭 Aufrechte Texte schauen immer zur Kamera, Texte „auf dem Rasen“ liegen flach. Gezogene Zeiger zeigen weiter auf ihre Stelle am Feld.',
      '👁 Ausschalten geht unter „Feld ▾ → Texte“ (Handy: ⚙).',
    ],
  },
  {
    id: '2026-12-24i',
    title: 'Zonen direkt in „3D-Figuren“ wählen',
    items: [
      '🟦 „Zonen wählen“ in „3D-Figuren“ (Tablet/PC) öffnet das Feld-Fenster gleich bei Pressing, Trainer-Zonen und Raster. Die Auswahl liegt sofort auf dem 3D-Rasen.',
      '🏷 Namen auf dem 3D-Rasen rücken auseinander, wenn sie sich überdecken. Selbst verschobene Namen bleiben, wo sie sind.',
      '👁 Bei sehr flachem Blick (Kamera „Tief“) blenden sich die Namen aus, die Flächen bleiben.',
    ],
  },
  {
    id: '2026-12-24h',
    title: 'Stadionrasen und Zonen in „3D-Figuren“',
    items: [
      '🏟 Unter „Feld ▾“ (Handy: ⚙) wählst du Naturrasen oder Stadionrasen und das Muster: Streifen quer, längs, großes Karo oder ohne.',
      '🟦 Raster, Pressing-Zonen, Trichter, Halbräume und 22-m-Linien liegen jetzt auch auf dem 3D-Rasen, mit Namen. Beides lässt sich ausschalten.',
      '📷 Bild und Video übernehmen diese Einstellungen.',
    ],
  },
  {
    id: '2026-12-24g',
    title: '„Hell“ ist gut lesbar',
    items: [
      '☀ In der Darstellung „Hell“ ist gelbe, grüne, rote und blaue Schrift jetzt dunkel genug – auch draußen in der Sonne.',
      '🟩 Hinweise und markierte Zeilen haben dort einen hellen statt trüben Hintergrund.',
    ],
  },
  {
    id: '2026-12-24f',
    title: 'Wichtige Knöpfe in Farbe',
    items: [
      '🟢 Knöpfe wie „Würfeln“, „Quiz starten“ oder „+ Neuer Eintrag“ sind jetzt wirklich grün – bisher waren viele davon grau.',
      '🌗 In „Hell“, „Mittel“ und „Dunkel“ ist die Schrift auf farbigen Knöpfen gut lesbar.',
    ],
  },
  {
    id: '2026-12-24e',
    title: 'Online-Schocken: der Tisch bleibt nicht hängen',
    items: [
      '📵 Am Online-Tisch siehst du, wessen Handy gerade nicht verbunden ist – auch, wenn das Gerät des Gastgebers fehlt.',
      '⏰ Wer länger nicht reagiert, wird erinnert. Danach kann der Gastgeber mit einem Tipp für ihn würfeln oder aufdecken.',
      '🔆 Kann das Gerät des Gastgebers den Bildschirm nicht von selbst anlassen, steht das jetzt da.',
      '🌐 Dafür muss der Gastgeber die Datei supabase/schocken.sql in Supabase noch einmal ausführen.',
    ],
  },
  {
    id: '2026-12-24d',
    title: 'Stadionrasen-Felder, Schocken läuft von selbst',
    items: [
      '🏟 Neue Vorlagen „Stadionrasen“: jeder Stadion-Rasen als leeres ganzes Feld und als Halbfeld.',
      '🎲 Schocken: Den 1. und 2. Wurf sehen alle, nur der letzte Wurf bleibt unter dem Becher, bis jeder der Reihe nach selbst aufdeckt.',
      '▶ Nach dem letzten Aufdecken steht das Ergebnis 6 Sekunden da, dann geht es von selbst weiter. „✋ Stop“ hält das Spiel jederzeit an.',
      '🌐 Für den Online-Tisch muss der Gastgeber einmal die Datei supabase/schocken.sql in Supabase neu ausführen.',
    ],
  },
  {
    id: '2026-12-24c',
    title: 'Alte Übungen umstellen, Torwart reagiert',
    items: [
      '🏃 „Bewegung umstellen“ in der Bibliothek: „Echtes Tempo“ und „Haltung automatisch“ in vielen Übungen auf einmal einschalten, mit Rückgängig.',
      '🧤 Der realistische Torwart auf „Bereit“ reagiert mit „Haltung automatisch“ auf Schüsse: Hechtsprung, flacher oder hoher Ball, danach Ball sicher und Abwurf.',
    ],
  },
  {
    id: '2026-12-24b',
    title: 'Realistische Spieler bewegen sich passend',
    items: ['🤸 „Haltung automatisch“ in der Zeitleiste: Realistische Spieler laufen, sprinten, dribbeln, passen und schießen beim Abspielen von selbst. In vorhandenen Übungen einmal einschalten.'],
  },
  {
    id: '2026-12-24a',
    title: 'Vorlagen im richtigen Tempo',
    items: ['🛠 Fertige Vorlagen mit mehreren Szenen laufen jetzt sofort im echten Tempo (vorher bis zur ersten Änderung zu schnell).'],
  },
  {
    id: '2026-12-23g',
    title: 'Realistische Bewegung',
    items: [
      '🏃 „Echtes Tempo“ in der Zeitleiste: Alle laufen glaubwürdig schnell, wer den kürzeren Weg hat, ist früher da. Je Szene Traben, Laufen oder Sprint. In vorhandenen Übungen einmal einschalten.',
      '👁 Spieler schauen in „3D-Figuren“ jetzt so, wie du sie gezeichnet hast. Mit „Blick“ drehst du sie zum Ball oder zu einem Tor – auch viele auf einmal.',
      '⚽ Der Ball liegt bei den realistischen Figuren und in „3D-Figuren“ am Fuß, auch beim Dribbeln und Passen.',
      '⏱ Feste Dauer je Szene jetzt auch mit eigenen Werten, z. B. 2,7 Sekunden.',
    ],
  },
  {
    id: '2026-12-23f',
    title: 'Realistische Figuren aus dem Kader',
    items: [
      '👥 Im Kader gibt es das Aussehen „Realistische Figur“: Die ganze Aufstellung steht mit Nummer und Name auf dem Feld, im Tor die Torwart-Figur.',
      '🏃 Vorhandene Übungen umwandeln: Spieler auswählen und „Realistisch“ antippen – mit „Normaler Spieler“ geht es wieder zurück.',
    ],
  },
  {
    id: '2026-12-23e',
    title: 'Realistische Figuren für Übungen',
    items: [
      '🧑‍🏫 Neue Gruppe „Trainer (realistisch)“ in der Seitenleiste: 27 Figuren – Trainer, Masseur, Co-Trainer und Trainerin.',
      '🏃 Dazu „Spieler (realistisch)“ und „Torwart (realistisch)“ mit 60 Figuren; Trikot, Hose und Stutzen frei färben, Ball im Bild an oder aus.',
      '🔄 Haltung mit Vorschaubildern wählen, in acht Richtungen drehen, Farbe ändern, Schatten ein- oder ausschalten.',
    ],
  },
  {
    id: '2026-12-23d',
    title: 'Neue Umgebung Fußballstadion mit Tribüne, neue Positions-Icons mit allen Kürzeln',
    items: [
      '🏟️ Im Feld-Fenster unter „Umgebung“: „Fußballstadion“ mit Unter- und Oberrang, Treppen, Dach und Flutlicht – in der 3D-Ansicht steigen die Ränge an.',
      '🎨 Farben „Klassisch“, „Flutlicht-Nacht“, „Schwarz-Gold“, „Weiß-Grün“ oder jede Farbe selbst wählen.',
      '🔘 Neue Spieler-Form „Positions-Icon“ mit Kürzel wie ZM10, F9 oder RB – auch beim Aufstellen aus dem Kader („Spieler: Positions-Icon“).',
      '📋 Alle Positions-Kürzel (deutsch und englisch, z. B. Sechser, Achter, Zehner, Falsche Neun) und eine nach Tor/Abwehr/Mittelfeld/Angriff gruppierte Auswahl im Kader.',
    ],
  },
  {
    id: '2026-12-23c',
    title: '3D-Figuren: Aktionen, Torwart und Regie-Kamera',
    items: [
      '⚽ Unter „Mehr ▾“ bei Spielern: Aktion in der Szene (Kopfball, Ball fordern, Grätsche, Hechtsprung, Jubel), Torwart ja/nein und Aussehen der Figur.',
      '📌 In der 3D-Ansicht die Kamera je Szene merken – mit „Regie“ gleitet sie beim Abspielen und im Video von Szene zu Szene.',
      '🧍 Haltungen wie Kopfball oder Torwart hechtet werden in 3D von selbst gezeigt.',
    ],
  },
  {
    id: '2026-12-23b',
    title: '3D-Figuren am Handy, als Bild und Video',
    items: [
      '📱 3D-Figuren jetzt auch am Handy: in der Übung unten auf „🧍“ tippen.',
      '🎬 Die Übung mit 3D-Figuren als Video (MP4, Full HD) speichern – „🎬 Video“ in der Ansicht oder im Exportmenü.',
      '📷 Die aktuelle Stelle als Bild (PNG) speichern; Szenentexte stehen unten im Bild und im Video.',
    ],
  },
  {
    id: '2026-12-23',
    title: '3D-Figuren',
    items: [
      '🧍 Neu in der Zeitleiste: „3D-Figuren“ – die Übung als echte 3D-Szene mit Spielerfiguren, die laufen, passen und schießen.',
      '🎥 Kamera von der Seite, von hinten, tief, von oben oder mit dem Ball; drehen und zoomen mit Maus oder zwei Fingern.',
      '💡 Licht (Tag, Abendsonne, Flutlicht), Größe der Figuren und Trikotnummern – merkt sich jedes Gerät.',
    ],
  },
  {
    id: '2026-12-22c',
    title: 'Standards und Torentstehung im Livetagging',
    items: [
      '⚽ Tore mit Torecke und Ort der Vorlage taggen.',
      '🚩 Ecken, Freistöße, Elfmeter und Einwürfe mit Variante taggen.',
      '📊 Auswertung der Standards: Varianten, Erfolgsquote und Torecken.',
      '📚 Neuer Reiter „Standards“ mit fertigen Vorlagen als Bibliothek – ein getaggter Standard lässt sich mit einem Spielzug daraus verknüpfen.',
    ],
  },
  {
    id: '2026-12-22b',
    title: 'Tippspiel: Expertenlink',
    items: ['🔗 Den Expertenlink gibt es nur noch, solange noch ein Spiel offen ist – sonst kommt ein klarer Hinweis.'],
  },
  {
    id: '2026-12-22',
    title: 'Schocken: Spieler ändern',
    items: ['🎲 Zwischen zwei Partien Spieler hinzufügen, entfernen oder tauschen – ohne den Abend neu zu starten.'],
  },
  {
    id: '2026-12-21',
    title: 'Tippspiel: keine verlorenen Tipps mehr',
    items: [
      '🔄 Wurde das Tippspiel auf zwei Geräten geändert, werden beide Stände zusammengeführt statt überschrieben.',
      '📱 Tipps von Mitspielern gehen nicht mehr verloren, wenn dem Gerät das Spiel oder der Spieltag noch fehlt (Handy gegen PC).',
    ],
  },
  {
    id: '2026-12-20k',
    title: 'Tippspiel: Rangliste für Mitspieler',
    items: [
      '🕐 Man sieht, wann die Ergebnisse zuletzt geholt wurden.',
      '🏅 Spieltag-Rangliste neben der Gesamtwertung.',
      '🎓 Der Experten-Bonus und wer den Experten schlägt, steht in der Rangliste.',
    ],
  },
  {
    id: '2026-12-20j',
    title: 'Im Fokus: Transfer und Leistung',
    items: [
      '🧾 Stammdaten, Spielertyp und Profil-Links je Spieler.',
      '🧩 Größerer Fähigkeitskatalog, auch mit Defensivverhalten.',
      '📌 Mehrere Referenzen je Spieler.',
      '📈 Leistungsstatistik mit Formvergleich.',
      '🎯 Trainer-Fit und gewichtete Transfernote.',
      '💶 Transferdaten, Status und Rangliste der Kandidaten.',
    ],
  },
  {
    id: '2026-12-20i',
    title: 'Im Fokus: Vorlage und CSV-Import',
    items: ['📥 Vorlage als CSV oder PDF und eigener Importknopf mit Vorschau – tolerante Spalten, Zuordnung per Auswahl.'],
  },
  {
    id: '2026-12-20h',
    title: 'Stadion und Arena in 3D',
    items: [
      '🏟 Stadion mit Tribüne, hoher Bande und ovaler roter Sandbahn – auch nur Bahn oder nur Banden, in Vereinsfarben.',
      '🧱 Arena-Felder mit Fetzenlaberl.com-Banden, runder Bandenring, Bandentext frei änderbar.',
      'Die Werte beim Neigen der 3D-Ansicht überlagern sich nicht mehr.',
    ],
  },
  {
    id: '2026-12-20g',
    title: 'Neue Felder und Utensilien',
    items: [
      '🟩 Groß karierter Rasen, stehendes Hütchen, Umriss-Dummy und schräge Tore.',
      '🗺 Sechs neue 3D-Felder.',
    ],
  },
  {
    id: '2026-12-20f',
    title: 'Navigation',
    items: [
      'Neue Reihenfolge der Reiter, Schocken, Quiz und Darts unter „Teambuilding“.',
      '➕ Knopf „Neu“ oben: eine neue Übung von jedem Reiter aus.',
    ],
  },
  {
    id: '2026-12-19i',
    title: 'Tippspiel: Startbildschirm und Lesezeichen',
    items: [
      '🔖 Das Lesezeichen führt direkt ins Tippspiel.',
      '📲 Verknüpfung am Startbildschirm öffnet direkt die Tipprunde, mit Fetzenlaberl-Bild als Symbol.',
      '🏷 Favoriten heißen „Fetzenlaberl Tippspiel“; fehlende Ergebnisse eines offenen Spieltags werden laufend nachgefragt.',
    ],
  },
  {
    id: '2026-12-19h',
    title: 'Pressing, Trichter und Zonen',
    items: [
      '🧮 Raster mit 9, 15 oder 30 Zonen, Auswahl in Gruppen.',
      '📏 Pressing-Linien und -Zonen, defensiver Trichter mit einstellbarer Tiefe bis zur gegnerischen Torlinie, Breite, Farbe und Vorlagen (z. B. Mittellinie bis 5-m-Raum).',
      '🧭 Halbräume, ballnah/ballfern und Funktionszonen mit einstellbarer Deckkraft.',
      '⭕ Trainer-Zonen als verschiebbare Kreise (Klopp, Flick, Nagelsmann, Bielsa, Glasner, De Zerbi) – eigene lassen sich unter Namen speichern.',
      'Zonen: eigener Text, Schilder überlappen nicht, Linien und Flächen verschiebbar, Linienstärke einstellbar.',
    ],
  },
  {
    id: '2026-12-18k',
    title: 'Schocken über Google Drive',
    items: ['🎲 Schocken-Abende und Kasse gleichen sich jetzt über Google Drive zwischen deinen Geräten ab – der zuletzt geänderte Stand gewinnt.'],
  },
  {
    id: '2026-12-18j',
    title: 'Quiz-Fragen hochladen, Experten-Tabelle',
    items: [
      '📂 Eigene Quizfragen aus einer Datei laden – CSV aus Excel, PDF oder gespeicherte Fragen, mit Vorschau und Vorlage zum Ausfüllen.',
      '🔢 Eigene Schätzfragen für den Gleichstand im Kantinenquiz.',
      '🎓 Experten-Tabelle über alle Tippspiele in der Hall of Fame: Punkte, Schnitt und Duelle gegen die Runde.',
    ],
  },
  {
    id: '2026-12-18i',
    title: 'Spieler im Fokus: Videos, Erinnerung, Diktat',
    items: [
      '▶ Videolinks je Sichtung mit Zeit – ein Tipp springt direkt zur Szene (YouTube, Vimeo, Cloud).',
      '⏰ „Lange nicht gesichtet“ oben in der Liste – wählbar ab 4 bis 26 Wochen.',
      '🎙 Notizen zur Sichtung einfach diktieren.',
    ],
  },
  {
    id: '2026-12-18h',
    title: 'Tippspiel: Spieltag als Bild',
    items: [
      '🖼 Beim Spieltag und in der Rangliste: der Spieltag als Bild – mit Ergebnissen, Spieltagssieger und Gesamtwertung.',
      'Offener Spieltag: die Spiele mit Anstoß als Einladung zum Tippen. Direkt in die WhatsApp-Gruppe teilen oder als PNG speichern.',
    ],
  },
  {
    id: '2026-12-18g',
    title: 'Schocken am Tisch bequemer',
    items: [
      '🔍 „Groß“: große Schrift und Knöpfe – das Handy kann in der Tischmitte liegen bleiben.',
      'Der Bildschirm bleibt während des Spiels an.',
      '🔔 Ton und Vibration, wenn jemand eine Hälfte oder das Finale verliert – auch am Handy der Mitspieler am Online-Tisch.',
    ],
  },
  {
    id: '2026-12-18f',
    title: 'Online-Schocken: Einladung und Statistik',
    items: [
      '💬 Einladung für die Gruppe mit Link, Code und den Namen – und eine Erinnerung an alle, die noch nicht am Handy sind.',
      '📊 Statistik des Abends: verlorene Runden, Hälften, Partien, Würfe je Runde, bester Wurf und der Wurf des Abends.',
    ],
  },
  {
    id: '2026-12-18e',
    title: 'Online-Schocken: Bauchstich und Kasse',
    items: [
      '🔪 Am Online-Tisch sagt der Starter den Bauchstich am eigenen Handy an – das Gerät des Gastgebers übernimmt ihn von selbst.',
      '💶 Jeder sieht am Handy die Kasse: Strafen von heute und was noch offen ist, auch von früheren Abenden.',
      'Gastgeber: supabase/schocken.sql einmal neu in Supabase ausführen.',
    ],
  },
  {
    id: '2026-12-18d',
    title: 'Tippspiel: ewige Tabelle',
    items: [
      '📜 Hall of Fame → „Ewige Tabelle“: alle Mitspieler über alle Saisons – Punkte, Titel, Podestplätze, Ø je Spiel und beste Platzierung.',
      'Frühere Saisons, die du von Hand eingetragen hast, zählen mit. Sortieren, einzelne Tippspiele abwählen, als Nachricht oder CSV.',
    ],
  },
  {
    id: '2026-12-18c',
    title: 'Datensicherung mit Quiz, Darts und Schocken',
    items: [
      '💾 Die Sicherungsdatei enthält jetzt auch Quiz (eigene Fragen, Bestwerte) und Darts-Spiele.',
      '🎲 Behoben: Schocken (Abende und Kasse) kam bisher nicht in die Sicherung – jetzt schon. Am besten gleich eine neue Sicherung machen.',
    ],
  },
  {
    id: '2026-12-18b',
    title: 'Tippspiel: neues Einladungsbild',
    items: ['💬 Die WhatsApp-Vorschau der Tippspiel-Einladung zeigt jetzt das runde Fetzenlaberl-Tippspiel-Logo. Am besten den Einladungslink neu kopieren, dann holt WhatsApp das neue Bild.'],
  },
  {
    id: '2026-12-18',
    title: 'Schocken: teilen, Rekorde, alte Daten',
    items: [
      '💬 Ergebnis des Abends als Nachricht an die Runde, 💬 Erinnerung an offene Beträge in der Kasse.',
      '📄 PDF und 📊 CSV mit Wertung und Kassenbuch.',
      '🏅 Rekorde über alle Abende – und 📥 die Daten der bisherigen Schocken-App einlesen.',
    ],
  },
  {
    id: '2026-12-17j',
    title: 'Tippspiel: Fetzenlaberl-Logos und Abzeichen',
    items: [
      '🛡 Einstellungen → „Wappen oder Ball“: jetzt auch sechs Fetzenlaberl-Logos – in der Vereinsfarbe jeder Mannschaft oder in einer Farbe für alle. Dazu neue Bälle: Fetzenlaberl-Stoffball, Winterball, Schwarz mit Vereinsfarbe und Goldener Ball.',
      '🏷 Jeder Wettbewerb hat ein eigenes Abzeichen mit Kürzel (PL, CL, EL …), auch für eure NÖFV-Ligen.',
      '💬 Die WhatsApp-Vorschau der Einladung zeigt das Logo jetzt ganz, ohne abgeschnittenen Rand.',
    ],
  },
  {
    id: '2026-12-17i',
    title: 'Schocken: Online-Tisch',
    items: [
      '🌐 Beim Würfeln in der App gibt es jetzt „Online-Tisch öffnen“: Code oder QR-Code zeigen, und jeder würfelt am eigenen Handy.',
      '🔑 Mitspieler tippen auf „Mitspielen“, geben Code, ihren Namen und eine PIN ein – das Handy vibriert, wenn sie dran sind. Gewürfelt wird am Server, schummeln geht nicht.',
      'Der Gastgeber bucht die Runde wie gewohnt und würfelt für alle ohne Handy mit.',
    ],
  },
  {
    id: '2026-12-17h',
    title: 'Schocken: in der App würfeln',
    items: [
      '🎲 Unter Schocken → Spiel → „Runde eintragen“ gibt es jetzt „🎲 In der App würfeln“: Das Handy geht reihum, jeder würfelt am Bildschirm, legt Würfel per Antippen beiseite und drückt „Fertig“.',
      'Wer beginnt, legt die Anzahl der Würfe vor, Sechser lassen sich tauschen, gewürfelt wird verdeckt. Nach „Aufdecken“ bucht „Runde buchen“ Scheiben und Strafen wie gewohnt.',
      'Die Würfelregeln stellst du unter „Regeln“ ein. Mit echten Würfeln geht es weiter über „✍ Eintragen“.',
    ],
  },
  {
    id: '2026-12-17g',
    title: 'Tippspiel: Tabellenplätze und Ligen aus aller Welt',
    items: [
      '📊 Bei den Profi-Spielen steht vor jeder Mannschaft ihr aktueller Tabellenplatz – im Auswahlfenster, beim Tippen und bei den Mitspielern online. „📊 Tabelle“ zeigt die ganze Tabelle des Wettbewerbs.',
      '🌎 „Weitere Ligen“ im Fenster „Profi-Spiele der Woche“: Türkei, Argentinien, MLS, Brasilien, Mexiko, Saudi-Arabien, Niederlande, Portugal, 2. Bundesliga, Copa Libertadores, Testspiele und mehr.',
      '🔍 Mannschaft suchen (z. B. „Boca“ oder „Inter Miami“) findet ein Spiel in allen Ligen auf einmal.',
    ],
  },
  {
    id: '2026-12-17e',
    title: 'Einheiten löschen und Plan neu importieren',
    items: [
      '🗑 „Einheiten löschen …“ in der Liste und im Wochenplan: Zeitraum, Art und Mannschaft wählen, abhaken, löschen – mit „↶ Löschen rückgängig“.',
      '📥 Ein geänderter Plan lässt sich einfach noch einmal importieren: Vorhandene Termine werden aktualisiert (neue Uhrzeit, neuer Titel), statt doppelt angelegt zu werden. Geplante Blöcke bleiben erhalten.',
      'Termine, die im neuen Plan fehlen, zeigt die Vorschau unter „Nicht mehr im Plan“ – zum Entfernen angehakt, wenn sie noch leer sind.',
    ],
  },
  {
    id: '2026-12-17d',
    title: 'Tippspiel: schneller tippen, Bälle statt Wappen',
    items: [
      '⌨ Nach der ersten Ziffer springt der Cursor gleich ins zweite Feld, nach der zweiten zum nächsten Spiel. Zweistellig? Feld noch einmal antippen und die zweite Ziffer dazutippen.',
      '⚽ Einstellungen → „Wappen oder Ball“: statt der Wappen Bälle aus allen Epochen – vom Schnürball um 1900 bis zum modernen Ball in Vereinsfarbe, oder alle gemischt. Gilt auch bei den Mitspielern online.',
      '🔢 Je Tipprunde jetzt wahlweise bis 10, 12 oder 15 Spiele aus „Spiele der Woche“.',
    ],
  },
  {
    id: '2026-12-17c',
    title: 'Touchline-Note: berechnete Spielernote',
    items: [
      '📊 Im Live-Spiel unter „Analyse“ zeigt jede Kachel eine farbige Note: Start 6,5, Tore, Vorlagen, Großchancen, Ballgewinne, Rettungstaten und Paraden bringen Plus, Fehler, Ballverluste und Karten Minus – gewichtet nach der Position im Kader.',
      '🏷 Neue Aktionen zum Taggen: Großchance (herausgespielt/vergeben), Rettungstat, Parade und Fehler (vor Gegentor/Elfmeter). Im Spielbericht steht unter „Analyse“ die Notentabelle; ein Tipp auf den Spieler zeigt, woraus die Note besteht.',
    ],
  },
  {
    id: '2026-12-17b',
    title: 'Fußballquiz und Darts',
    items: [
      '🧠 Neuer Bereich „Quiz“: über 110 Fußballfragen mit vier Antworten – allein auf Zeit oder als Kantinenquiz für Teams mit Runden, Joker und Schätzfrage. Eigene Fragen (z. B. über den Verein) kannst du einfügen.',
      '🏹 Neuer Bereich „Darts“: Scoreboard für 301, 501 & Co. mit Double Out, Legs und Sätzen, Finish-Vorschlägen und Schnitt, 180ern und höchstem Finish. Am Handy unter „🎯 Spiele“.',
    ],
  },
  {
    id: '2026-12-17a',
    title: 'Online-Tippspiel: Rangliste für alle',
    items: ['🏆 Wer online mittippt, sieht jetzt neben „✏️ Tippen“ die Rangliste: Platz, Punkte, Volltreffer, Tendenzen und die Punkte vom letzten Spieltag – die eigene Zeile ist hervorgehoben. Fremde Tipps bleiben verborgen.'],
  },
  {
    id: '2026-12-17',
    title: 'Tippspiel: Ergebnisse schneller da',
    items: ['🔄 „Ergebnisse holen“ fragt jetzt direkt im Internet nach, wenn die gespeicherten Spieldaten älter sind als das Spielende, und zeigt den Datenstand an.'],
  },
  {
    id: '2026-12-14i',
    title: 'Tippspiel: Alle gegen den Experten',
    items: [
      '🎓 In den Einstellungen den Expertentipp einschalten: Seine Tipps trägst du bei jedem Spieltag ein oder lässt sie mit „🧮 Ausrechnen“ berechnen.',
      'Jeder Spieltag zeigt, wer den Experten geschlagen hat, die Rangliste zählt mit – auf Wunsch mit Bonuspunkten. Online sehen die Mitspieler seinen Tipp erst ab Anstoß.',
    ],
  },
  {
    id: '2026-12-14h',
    title: 'Tippspiel: Farben je Liga',
    items: ['🎨 In den Einstellungen des Tippspiels bekommt jeder Wettbewerb eine eigene Farbe – z. B. Bundesliga rot, Champions League gelb. Die Spiele zeigen sie als Streifen und Etikett, auch bei den Mitspielern online.'],
  },
  {
    id: '2026-12-14g',
    title: 'Spielerfiguren, zweifarbige Spieler und neue 3D-Felder',
    items: [
      '🧍 Neue Spielerfiguren im Dummy-Look mit Nummer oder Buchstabe auf der Brust (Seitenleiste, Gruppe Figuren und Dummys). In 3D stehen sie aufrecht und die Nummer ist lesbar.',
      '◐ Runde Spieler können zweifarbig sein, z. B. halb rot und halb gelb: Spieler auswählen und „◐ Zweifarbig“ antippen.',
      '⚽ Neue Feldart „Halbfeld (andere Seite)“ und fünf neue 3D-Feldvorlagen im Stadion-Look (Trainingsfelder → Spielfelder in Perspektive).',
    ],
  },
  {
    id: '2026-12-14f',
    title: 'Tippspiel-Einladung mit Logo',
    items: ['🖼 Neue Einladungen zeigen in WhatsApp das Fetzenlaberl-Logo. Der Link hat dafür ein kleines „?v2“ bekommen, damit WhatsApp nicht das alte Bild zeigt.'],
  },
  {
    id: '2026-12-14e',
    title: 'Tippspiel: Schließen für Mitspieler',
    items: ['✕ Wer über die Einladung tippt, hat oben „Schließen“: speichert die Tipps und endet mit „Fertig“ statt im Trainingsplaner.'],
  },
  {
    id: '2026-12-14d',
    title: 'Schönere Tippspiel-Einladung',
    items: ['⚽ Der Einladungslink zeigt in WhatsApp jetzt „🎯 Tippspiel“ mit einem Fußball statt der Trainingsplaner-Beschreibung, und die Einladung ist kürzer.'],
  },
  {
    id: '2026-12-14c',
    title: 'Tippspiele auf allen Geräten',
    items: [
      '☁️ Tippspiele und gespeicherte Ligen laufen jetzt mit dem Google-Drive-Abgleich mit. So bist du auf all deinen Geräten Spielleiter, auch beim Online-Tippspiel.',
    ],
  },
  {
    id: '2026-12-14b',
    title: 'Tippspiel online: Mitspieler tippen selbst',
    items: [
      '🌐 Tippspiel → „🌐 Online“ → „Online stellen“: ein kurzer Link mit Code für die ganze Saison, als Einladung an die Gruppe.',
      '🔑 Mitspieler öffnen den Link, geben Namen und eine eigene 4-stellige PIN ein und tippen direkt in der App – bis zum Anstoß, dann ist das Spiel gesperrt.',
      '🔄 Neue Mitspieler und ihre Tipps kommen beim Spielleiter von selbst an, ohne Tippschein und ohne Einlesen.',
    ],
  },
  {
    id: '2026-12-14',
    title: 'Showcase-Stil mit einem Tipp',
    items: [
      '✨ Neu in der Zeitleiste: „✨ Showcase“. Ein Tipp macht aus der Übung eine Präsentation: Stadion-Rasen, Spieler als Scheiben, Texte auf dem Rasen und 3D-Ansicht von der Tribüne.',
      '◉ Hervorgehobene Spieler bekommen ein Spotlight, Coaching-Etiketten tippen sich in der Animation ein.',
      '↶ Gefällt es nicht, nimmt „Rückgängig“ Rasen und Objekte wieder zurück.',
    ],
  },
  {
    id: '2026-12-13o',
    title: 'Texte eintippen in der Animation',
    items: [
      '⌨ Text oder Textfeld auswählen → „Mehr“ → „⌨ Eintippen“: in der Animation erscheint der Text Buchstabe für Buchstabe.',
      '🎬 Das passiert, wenn der Text in einer Szene neu dazukommt, wenn er sich zur nächsten Szene ändert, und in der ersten Szene gleich zu Beginn. Auch im Video.',
      '🏷 Ideal mit dem Coaching-Etikett: erst die Überschrift, dann die Unterzeile.',
    ],
  },
  {
    id: '2026-12-13n',
    title: 'Schönere Bälle',
    items: [
      '⚽ Bälle haben jetzt ein echtes Fußball-Muster mit Fünf- und Sechsecken, Schattierung und Glanzlicht.',
      '🔍 Sie bleiben in jeder Zoomstufe, in 3D, im Bild und im Video scharf. Das gilt auch für den gelben, orangen und pinken Ball und den Trainingsball.',
    ],
  },
  {
    id: '2026-12-13m',
    title: 'Coaching-Etikett',
    items: [
      '🏷 Neu in der Seitenleiste: „Coaching-Etikett“. Erste Zeile wird zur fetten Überschrift, darunter eine kleinere Zeile, links ein Farbbalken.',
      '📍 Die Spitze des Zeigers lässt sich auf einen Spieler ziehen; sie endet in einem kleinen Ring.',
      '🎥 Das Etikett liegt in 3D auf dem Rasen; mit „▱ Auf dem Rasen“ lässt es sich auch aufrecht stellen.',
    ],
  },
  {
    id: '2026-12-13l',
    title: 'Spotlight für Spieler und Bereiche',
    items: [
      '◉ Spieler auswählen → „Mehr“ → „◉ Spotlight“: ein dunkler, weicher Kreis auf dem Rasen lenkt den Blick auf ihn.',
      '🎯 Kreis-Zonen werden mit „◉ Spotlight“ zum weichen Lichtkreis mit großer Beschriftung, z. B. „Pressing-Falle“.',
      '🎥 Beides liegt auf dem Rasen und geht in 3D, im Bild und im Video mit.',
    ],
  },
  {
    id: '2026-12-13k',
    title: 'Spieler als Scheibe auf dem Rasen',
    items: [
      '▱ Spieler, Trainer, Schiedsrichter und Marken lassen sich flach auf den Rasen legen: Spieler auswählen und „▯ Aufrecht“ antippen.',
      '🎥 In der 3D-Ansicht liegen Scheibe, Nummer und Name dann perspektivisch im Rasen, mit hellem Rand in Teamfarbe.',
      '👥 Geht auch für mehrere ausgewählte Spieler auf einmal.',
    ],
  },
  {
    id: '2026-12-13j',
    title: 'Schatten in der 3D-Ansicht',
    items: [
      '🌑 Spieler, Bälle, Hütchen, Marker und Tore werfen in 3D einen weichen Schatten auf den Rasen.',
      '⚽ Ein hoher Ball lässt einen kleineren, helleren Schatten am Boden.',
      '🌫 Beim Stadion-Rasen wirken Spieler weiter hinten dezent blasser, wie im Stadion-Dunst.',
    ],
  },
  {
    id: '2026-12-13i',
    title: 'Umgebung ums Feld: Laufbahn und Bande',
    items: [
      '🏟 Neu im Feld-Fenster unter „Umgebung“: Laufbahn oder Bande rund ums Feld.',
      '✍ Auf die Bande kommen dein Text (z. B. der Vereinsname) und dein Wappen.',
      '🎥 Alles liegt flach auf dem Boden und geht in der 3D-Ansicht, im Bild und im Video mit.',
    ],
  },
  {
    id: '2026-12-13h',
    title: 'Stadion-Rasen in mehr Varianten',
    items: [
      '🟩 Neue Grüntöne: Stadion-Rasen hell, dunkel, smaragd und oliv.',
      '↕ Stadion-Rasen mit Längsstreifen, als Karo und ohne Streifen.',
      '💡 Jeder Grünton lässt sich unter „Mähmuster“ auch mit jedem anderen Muster kombinieren.',
    ],
  },
  {
    id: '2026-12-13g',
    title: 'Neues Feld-Design: Stadion-Rasen',
    items: [
      '🏟 „Stadion-Rasen“ unter ⚽ Feld → Farbe: echter Rasen mit Halmen, weichen hellen und dunklen Flecken, Mähstreifen und Flutlicht.',
      '🎥 In der 3D-Ansicht mit Tiefe: nach hinten leicht dunstig und weicher, die Bildecken etwas dunkler wie bei einer Kamera. Auch im Bild, PDF und Video. „Stadion (Flutlicht)“ bekommt die Tiefe ebenfalls.',
    ],
  },
  {
    id: '2026-12-13f',
    title: 'Schrift und Wappen liegen auf dem Rasen',
    items: [
      '▱ Neue Texte, Wappen und Bilder liegen jetzt auf dem Rasen und gehen in der 3D-Ansicht mit der Perspektive mit.',
      '▯ Ein Tipp auf „Auf dem Rasen“ in der Leiste stellt sie aufrecht, ein Tipp auf „Aufrecht“ legt sie wieder hin – auch für ältere Texte und Wappen.',
      '📏 Maßangaben neuer Felder (z. B. „40 m“) liegen ebenfalls auf dem Rasen.',
    ],
  },
  {
    id: '2026-12-13e',
    title: '3D-Ansicht in neuer Schärfe',
    items: [
      '🎥 Die 3D-Ansicht wird jetzt von der Grafikkarte gezeichnet: Linien, Rasen-Schriftzüge und Markierungen bleiben bis zum hinteren Tor scharf und laufen genau mit der Perspektive.',
      '🔍 Vorne wird das Feld in höherer Auflösung gezeichnet, nichts wirkt mehr verwaschen. Gilt auch für Bild, PDF und Video.',
    ],
  },
  {
    id: '2026-12-13d',
    title: 'Tippspiel: Löschen und Rückgängig',
    items: [
      '↶ Oben im Tippspiel „Rückgängig“ und „Wiederholen“ (auch Strg+Z): nimmt jede Änderung zurück – auch gelöschte Spiele, Spieltage, Importe und ganze Tippspiele.',
      '🗑 Jedes Spiel hat in der Liste jetzt seinen eigenen Löschen-Knopf.',
    ],
  },
  {
    id: '2026-12-13c',
    title: 'Tippspiel: NÖFV-Spiele der Woche',
    items: [
      '⚽ „NÖFV-Spiele der Woche“ bei den Spieltagen: Spielplan einer Liga einmal einfügen (Text oder PDF von oefb.at), dann jede Woche nach Tag und Liga 3–10 Spiele anhaken.',
      '🔄 Ergebnisse: den Spielplan mit Ergebnissen neu einfügen – die App trägt sie in die Tipprunde ein.',
    ],
  },
  {
    id: '2026-12-13b',
    title: 'Profi-Spiele der Woche: nach Tagen',
    items: ['📅 Im Fenster „🌍 Profi-Spiele der Woche“ (früher „Spiele der Woche“) zeigt ein Tipp auf einen Tag, z. B. „Sa 19.12.“, nur dessen Spiele.'],
  },
  {
    id: '2026-12-13',
    title: 'Tippspiel: Spiele der Woche',
    items: [
      '🌍 „Spiele der Woche“ bei den Spieltagen: alle Spiele von Dienstag bis Dienstag aus Topligen, Champions League, Europa League, Conference League, Nations League und EM-Quali.',
      '☑️ Bis zu 10 Spiele anhaken – sie kommen als neuer Spieltag (oder in einen vorhandenen) ins Tippspiel, Mannschaften werden angelegt.',
      '🔄 Die Ergebnisse holt die App danach von selbst.',
    ],
  },
  {
    id: '2026-12-12r',
    title: 'Neu: Schocken',
    items: [
      '🎲 Schocken für den Stammtisch: mit echten Würfeln spielen, die App führt Scheiben, Hälften und Finale.',
      '💶 Strafen und Kasse (Sau, Spielerkassa, Getränkekasse) bleiben über alle Abende erhalten.',
      '🏆 Wertung des Abends und über alle Abende. Auf dem Handy unter „🎯 Spiele“.',
    ],
  },
  {
    id: '2026-12-12q',
    title: 'Gegnerbeobachtung → Spieler im Fokus',
    items: ['🔭 In der Spielanalyse einen beobachteten Gegnerspieler mit einem Tipp in „Im Fokus“ übernehmen – mit Sichtungsbericht und seinen Zahlen aus dem Spiel.'],
  },
  {
    id: '2026-12-12p',
    title: 'Spieler im Fokus: Termine, Foto und Teilen',
    items: [
      '📅 Sichtungen planen – alle Termine im neuen Reiter „Termine“, auch als Kalender-Datei. Danach mit einem Tipp zum Bericht.',
      '📷 Foto je Spieler (bleibt auf dem Gerät).',
      '📤 Spieler als Datei an einen Trainerkollegen geben und 📥 mit Vorschau öffnen – Vertrauliches nur, wenn du es ankreuzt.',
    ],
  },
  {
    id: '2026-12-12o',
    title: 'Tippspiel: Ergebnisse einlesen, Joker und Sondertipps',
    items: [
      '📥 Ergebnisse einlesen: Ergebnisliste aus Webseite, PDF, CSV oder Gruppen-Chat einfügen – alle Spiele auf einmal.',
      '🃏 Joker: je Spieltag zählt ein Spiel doppelt – auch im Tippschein-Link für die Mitspieler.',
      'Neuer Reiter „Sondertipps“: Meister, Absteiger, Torschützenkönig … mit eigenen Punkten in der Rangliste.',
    ],
  },
  {
    id: '2026-12-12n',
    title: 'Tippspiel: Ligen, Import und internationale Spiele',
    items: [
      '🏆 Liga-Tippspiel: beim Anlegen eine Liga wählen – ihre Mannschaften kommen gleich mit. Oder frei mit nationalen und internationalen Spielen.',
      '📄 Mannschaften und Ligen aus CSV, PDF oder einer kopierten Tabelle importieren und als Liga für weitere Tippspiele speichern.',
      '⬇ Spieltag-Vorlage (CSV) für Excel und Import von Spieltagen aus CSV/PDF – in den Einstellungen und direkt bei den Spieltagen.',
      'Wettbewerb je Spiel (z. B. Champions League, Länderspiel, Pokal) und Tabelle je Wettbewerb.',
    ],
  },
  {
    id: '2026-12-12m',
    title: 'Spieler im Fokus: vergleichen und entscheiden',
    items: [
      '⚖ Eignung je Position: gewichteter Schnitt der Merkmale – die Gewichte kannst du selbst einstellen.',
      'Vergleich von 2–3 Spielern nebeneinander und Kaderplanung: je Position dein Kader und die Kandidaten.',
      '📄 Scouting-Bericht als PDF, Liste als CSV, und zugesagte Spieler mit einem Knopf in den Kader übernehmen.',
    ],
  },
  {
    id: '2026-12-12l',
    title: 'Spieler im Fokus: Sichtungsberichte',
    items: [
      '📝 Sichtung: nach jedem Spiel Datum, Spiel, Minuten, Position, Note und Eindruck festhalten – am Platz auch gleich für einen neuen Spieler.',
      'Beim Spieler: wie oft und wann zuletzt gesehen, Ø Note und der Verlauf als Linie.',
    ],
  },
  {
    id: '2026-12-12k',
    title: 'Neu: Spieler im Fokus',
    items: [
      '🔭 Neuer Bereich „Im Fokus“: interessante Spieler anderer Vereine sammeln – mit Alter, Größe, Verein, Positionen, starkem Fuß und Körperbau.',
      'Einschätzung in Technik, Taktik, Athletik und Persönlichkeit (1–5), Niveau und Potenzial, Stärken, Schwächen und Charakter.',
      'Status von „Beobachten“ bis „Zugesagt“ und Priorität A/B/C. Alles bleibt nur auf diesem Gerät.',
    ],
  },
  {
    id: '2026-12-12j',
    title: 'Mannschaften ordnen',
    items: [
      '↕ Ordnen: Mannschaften selbst sortieren und in Gruppen teilen, z. B. „Liga ABC“ und „Liga XYZ“ – die Liste zeigt Überschriften je Gruppe.',
    ],
  },
  {
    id: '2026-12-12i',
    title: 'Tippspiel: Statistik und Hall of Fame',
    items: [
      '📈 Statistik: Punktekurve und Platzverlauf, Direktvergleich zweier Mitspieler, häufigste Tipps, beste Spieltage, Überraschungen und Tabellenverlauf.',
      '🏆 Hall of Fame: Saison abschließen – die drei Besten bekommen ihre Medaille; frühere Saisons lassen sich von Hand eintragen.',
      '🎁 Preise über der Rangliste, dazu Rangliste und alle Tipps als PDF und CSV.',
    ],
  },
  {
    id: '2026-12-12h',
    title: 'Tippspiel: Tippschein fürs Handy',
    items: [
      '📤 Tippschein: pro Spieltag ein Link oder QR-Code für die Gruppe – die Mitspieler tippen in der App und schicken ihre Tipps mit einem Knopf zurück.',
      '📥 Tipps einlesen: Nachrichten aus der Gruppe einfügen – die App erkennt die Tipps (auch einfache Zeilen wie „Alpha - Beta 2:1“), neue Namen und Tipps nach dem Anstoß.',
      '⏰ Erinnerung an alle, die noch nicht getippt haben, und 💬 Rangliste als Nachricht.',
    ],
  },
  {
    id: '2026-12-12g',
    title: 'Neu: Tippspiel',
    items: [
      '🎯 Neuer Bereich „Tippspiel“ (auf dem Handy unten „Tipp“): ein eigenes Tippspiel für jede Liga, ein Turnier oder die eigenen Spiele.',
      'Mannschaften, Spieltage und Mitspieler anlegen – oder den ganzen Spielplan als Text einfügen. Du trägst Tipps und Ergebnisse ein, die App rechnet Punkte, Rangliste und Tabelle.',
      'Punkte wie im klassischen Tippspiel: richtige Tendenz 3, dazu je 1 für richtige Heim- und Gasttore (einstellbar). Alles bleibt auf deinem Gerät.',
    ],
  },
  {
    id: '2026-12-12f',
    title: 'Notenübersicht der Saison',
    items: [
      '🎨 Notenübersicht in der „Auswertung“ der Mannschaft: alle Noten auf einen Blick – Spieler × Spiele (oder Trainings, oder beides), farbig wie die Noten, mit 🏆.',
      'Rechts Schnitt und Form (letzte 3 Noten) mit Pfeil ↑/↓; sortieren nach Nummer, Schnitt oder Form. Spaltenkopf antippen öffnet das Spiel bzw. die Einheit.',
      'Als PDF (A4 quer, farbig) oder CSV für Excel.',
    ],
  },
  {
    id: '2026-12-12e',
    title: 'Heimprogramm-Noten 0–5',
    items: [
      'Die Leistungsnote im Heimprogramm geht jetzt wie bei Spiel und Training von 0 bis 5, mit denselben Farben (0 = nicht gemacht, zählt in keinem Schnitt).',
      'Bisherige Noten 1–10 wurden umgerechnet (8 → 4, 3 → 2) – auch in älteren Heimprogramm-Dateien.',
      '⚡ Schnell bewerten jetzt auch in der Teilnehmerliste des Heimprogramms. Beim Einlesen von Ergebnissen gelten Noten über 5 als alte Noten und werden umgerechnet.',
    ],
  },
  {
    id: '2026-12-12d',
    title: 'Schnell bewerten am Platz',
    items: [
      '⚡ Schnell bewerten: große farbige Knöpfe 0–5 und 🏆 je Spieler – im Spielbericht und in der Anwesenheit oben bei „⭐ Bewertung“.',
      'Nach dem Abpfiff im Live-Spiel: „⭐ Jetzt bewerten“. Bankspieler ohne Einsatz stehen schon auf „0 – nicht eingesetzt“, die Spielminuten stehen daneben.',
      'Man of the Match steht im Spielbericht-PDF und auf Wunsch in der Nachricht an die Gruppe (Häkchen; die Noten nie).',
    ],
  },
  {
    id: '2026-12-12c',
    title: 'Bewertung 0–5 und Man of the Match',
    items: [
      'Leistungsnoten in Spielberichten und Trainings gehen jetzt von 0 bis 5: 5 sehr gut (blau), 4 gut (grün), 3 Durchschnitt (gelb), 2 schwach (orange), 1 Totalversager (rot), 0 nicht eingesetzt (grau).',
      'Bisherige Noten 1–10 wurden umgerechnet (halbiert, aufgerundet: 8 → 4, 3 → 2).',
      '🏆 Man of the Match: neben der Note antippen – einer je Spiel oder Training; zu sehen im Spielbericht, in der Auswertung und im Spielerprofil.',
    ],
  },
  {
    id: '2026-12-12b',
    title: 'Suche, Datensicherung und Aufräumen',
    items: [
      '🔍 Suche über alles: Übungen, Einheiten, Spieler, Spielberichte, Journal und Reihen in einem Feld (Kopfzeile, Strg+K, am Handy unten „Suche“).',
      '💾 Datensicherung: alles in einer Datei, auf Wunsch mit Passwort verschlüsselt; Erinnerung nach 7 Tagen, Speicher vor dem Aufräumen des Browsers geschützt.',
      'Anwesenheit: Anstrengung und Leistungsnote stehen in einer Zeile je Spieler.',
      'Spielerprofil: „Eigenschaften im Schnitt“ aus den Bewertungen; die Einschätzung von Hand ist eingeklappt.',
      'Vorlagen: Suchfeld und „Zuletzt benutzt“ ganz oben.',
      'Auswahl-Leiste schlanker: „👕 Trikot“ für Hemd, Hose und Stutzen; „Neigen“ nur in der 3D-Ansicht.',
    ],
  },
  {
    id: '2026-12-12a',
    title: 'Leistung, Heimprogramm und 3D',
    items: [
      'Leistungsnoten 1–10 (oder gewichtete Eigenschaften) je Spiel und Training, in Auswertung, Profil und Entwicklungsbogen.',
      'Spielanalyse nachtragen ohne Spieluhr.',
      'Heimprogramm mit Einheiten und Noten; Plan und Ergebnisse aus CSV, PDF oder Gruppen-Chat einlesen.',
      'Übungsreihen, Wechselplan mit fairer Spielzeit, Ausfälle im Kader.',
      'Journal schreibt direkt formatiert, ohne sichtbare Zeichen.',
      'In 3D lassen sich Texte, Namen, Nummern und Objekte nach hinten neigen oder hinlegen.',
    ],
  },
]

export const LATEST_NOTE_ID = RELEASE_NOTES[0].id

/**
 * Notes newer than the last one seen. Without a mark: nothing on a real first start, only the
 * newest note for someone who used the app before the window existed (`usedBefore`).
 */
export function unseenNotes(lastSeen: string | null, notes: ReleaseNote[] = RELEASE_NOTES, usedBefore = false): ReleaseNote[] {
  if (lastSeen === null) return usedBefore ? notes.slice(0, 1) : []
  return notes.filter((n) => n.id > lastSeen)
}
