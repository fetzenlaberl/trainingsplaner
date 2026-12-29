import type { FaqItem } from './helpTypes'

/** Frequently asked questions. Only state what the app really does. */
export const HELP_FAQ: FaqItem[] = [
  {
    id: 'wo-daten',
    question: 'Wo liegen meine Daten?',
    answer: [
      'Auf deinem Gerät, im Speicher des Browsers (Bibliothek, Einheiten, Mannschaften, Journal, Hefte und mehr). Es gibt keinen eigenen Server dafür. Nur wenn du Google Drive verbindest oder Online-Funktionen (Tippspiel, Online-Schocken, Fernbedienung) einrichtest, geht etwas ins Netz.',
    ],
    keywords: 'speicher browser privat cloud server',
  },
  {
    id: 'sicherung',
    question: 'Wie sichere ich meine Daten?',
    answer: [
      '„⋯ → Datensicherung …“ (Handy: Bibliothek → „Sicherung“). Dort erzeugst du eine Datei mit allem, auch Kader und Spielberichte, optional mit Passwort verschlüsselt. Bewahre sie außerhalb des Geräts auf, z. B. in der Cloud deiner Wahl.',
      'Zusätzlich kannst du den Abgleich über Google Drive nutzen. Er ersetzt keine Sicherungsdatei, ist aber ein zweiter Speicherort.',
    ],
    keywords: 'backup datei passwort verschlüsseln',
  },
  {
    id: 'passwort-vergessen',
    question: 'Ich habe das Passwort meiner Sicherung vergessen. Was nun?',
    answer: ['Ohne das Passwort lässt sich eine verschlüsselte Sicherungsdatei nicht öffnen. Notiere dir das Passwort deshalb gleich beim Sichern an einem sicheren Ort.'],
  },
  {
    id: 'wiederherstellen',
    question: 'Wie hole ich eine Sicherung zurück (z. B. auf einem neuen Gerät)?',
    answer: [
      'Öffne „⋯ → Datensicherung …“, lies die Sicherungsdatei ein (bei Verschlüsselung mit Passwort) und lade die Seite danach neu. Alternativ verbindest du auf dem neuen Gerät dasselbe Google-Konto und gleichst ab.',
    ],
    keywords: 'restore neues gerät umziehen',
  },
  {
    id: 'neu-holen',
    question: 'Die App zeigt „Neue Version verfügbar“. Was soll ich tun?',
    answer: [
      'Tippe unten auf „Neu laden“. Die neue Version wird dann übernommen. Mit „Später“ arbeitest du erst einmal weiter; die App lädt nie von selbst neu, damit nichts verloren geht. Speichere vorher ungespeicherte Änderungen.',
    ],
    keywords: 'update aktualisieren neu laden version aktualisierung',
  },
  {
    id: 'aenderung-fehlt',
    question: 'Eine Neuerung ist nicht zu sehen, obwohl ich „Neu laden“ getippt habe.',
    answer: [
      'Schließe die App bzw. alle Browser-Tabs mit dem Trainingsplaner und öffne sie neu. Läuft die App noch in einem anderen Fenster in einer älteren Version, weist dich ein Hinweis darauf hin. Erst wenn dieses Fenster zu ist, erscheinen die gespeicherten Daten wieder.',
    ],
  },
  {
    id: 'offline',
    question: 'Geht die App ohne Internet?',
    answer: [
      'Ja. Nach dem ersten Laden merkt sich der Browser die App („Die App funktioniert jetzt auch ohne Internet“). Mit „⋯ → App installieren“ (wo angeboten) bekommst du ein eigenes App-Symbol. Nicht ohne Internet gehen Google-Drive-Abgleich, Online-Tippspiel, Online-Schocken, Fernbedienung und die Spiele der Woche im Tippspiel.',
      'Der MP4-Umwandler für Videos wird erst bei Bedarf geladen; hast du ihn einmal benutzt, ist er danach auch offline da.',
    ],
    keywords: 'offline internet installieren pwa',
  },
  {
    id: 'geraete',
    question: 'Wie gleiche ich mehrere Geräte ab (PC, Tablet, Handy)?',
    answer: [
      'Verbinde auf jedem Gerät dasselbe Google-Konto über „⋯ → Mit Google Drive verbinden …“. Mit „⋯ → Jetzt abgleichen“ gleichst du von Hand ab. Ändern sich dieselben Daten auf zwei Geräten, werden sie zusammengeführt, statt zu überschreiben (bei Schocken gewinnt der neuere Stand).',
      'Der Abgleich nutzt einen versteckten App-Ordner in deinem Drive; die App sieht keine anderen Dateien. Ohne Google Drive kannst du Sicherungsdateien oder einzelne Übungsdateien von Gerät zu Gerät schicken.',
    ],
    keywords: 'sync drive google konto zusammenführen',
  },
  {
    id: 'drive-einrichten',
    question: 'Der Drive-Abgleich lässt sich nicht verbinden.',
    answer: [
      'Der Abgleich braucht eine einmalige Einrichtung in der Google-Konsole (Client-ID); die Schritte stehen in `docs/google-drive-einrichtung.md` im Projekt. Im Testmodus zeigt Google den Hinweis „Google hat diese App nicht überprüft“; für dich allein geht es mit „Weiter“. Deine Google-Adresse muss als Testnutzer eingetragen sein.',
    ],
  },
  {
    id: 'verbindung-trennen',
    question: 'Wie trenne ich Google Drive oder lösche die Daten dort?',
    answer: ['„⋯ → Verbindung und Daten …“: Verbindung trennen oder Daten in Google Drive löschen. Die Daten auf dem Gerät bleiben dabei bestehen.'],
  },
  {
    id: 'handy',
    question: 'Warum fehlen auf dem Handy Zeichenwerkzeuge und das Zeichenbrett?',
    answer: [
      'Die Handy-Ansicht ist bewusst schlank: Bibliothek, Einheiten, Woche, Team, Journal, Spiele und Fokus, dazu Abspielen von Übungen. Gezeichnet wird auf Tablet oder PC. Unter „⋯ → Ansicht“ kannst du die volle Ansicht erzwingen, wenn dein Bildschirm es hergibt.',
    ],
    keywords: 'smartphone ansicht layout',
  },
  {
    id: 'ungespeichert',
    question: 'Wann wird gespeichert?',
    answer: [
      'Einheiten, Journal, Mannschaften, Spielberichte und das Zeichenbrett speichern automatisch. Eine Übung im Editor speicherst du mit „Speichern“ in die Bibliothek (grün bei ungespeicherten Änderungen, sonst „✓ Gespeichert“); die aktuelle Übung merkt sich der Browser zusätzlich als Zwischenstand.',
    ],
  },
  {
    id: 'rueckgaengig',
    question: 'Wie mache ich etwas rückgängig?',
    answer: ['Mit ↶/↷ in der Kopfzeile oder Strg+Z / Strg+Y (am Mac Cmd). Im Zeichenbrett und im Tippspiel gelten eigene Rückgängig-Knöpfe.'],
  },
  {
    id: 'video',
    question: 'Der Videoexport klappt nicht oder dauert lange.',
    answer: [
      'Video gibt es als WebM und MP4. Der MP4-Umwandler wird beim ersten Mal nachgeladen und braucht dafür Internet; das Rendern kostet Rechenleistung, bei langen Übungen also etwas Geduld. Der Browser sollte dabei im Vordergrund bleiben. Alternativ exportierst du Bild oder PDF.',
    ],
    keywords: 'mp4 webm export render',
  },
  {
    id: 'tippspiel-online',
    question: 'Im Tippspiel fehlt „🌐 Online“.',
    answer: ['Die Online-Funktionen werden erst sichtbar, wenn der Online-Speicher (Supabase) eingerichtet und die App damit veröffentlicht wurde. Die Schritte stehen in `docs/tippspiel-online.md`. Alle anderen Tippspiel-Funktionen gehen auch ohne.'],
  },
  {
    id: 'spiele-woche',
    question: 'Warum zeigen die „Spiele der Woche“ nichts oder Altes?',
    answer: ['Die Profi-Spiele werden vom Veröffentlichungs-Ablauf der App alle 3 Stunden aktualisiert und kommen von dort in die App. Prüfe deine Internetverbindung und hole die App bei Bedarf mit „Neu laden“ frisch. NÖFV-Spiele kommen dagegen aus Spielplänen, die du selbst je Liga einfügst.'],
  },
  {
    id: 'weitergeben',
    question: 'Wie gebe ich eine Übung oder Einheit an jemand anderen?',
    answer: [
      'Übung: Exportieren als PNG/PDF/Übungskarte/Video, als Datei („Datei ▾ → Als Datei speichern“) oder per „🔗 Als Link teilen …“. Einheit: per „🔗 Link“ (mit allen Übungen), als PDF, Nachricht an die Gruppe oder Kalendereintrag. Zeichenbrett-Hefte lassen sich als PDF ausgeben oder als Heft teilen.',
    ],
    keywords: 'teilen link pdf datei weitergeben',
  },
  {
    id: 'finger-zeichenbrett',
    question: 'Im Zeichenbrett verschiebt meine Hand die Seite.',
    answer: ['Schalte „🤚 Handfläche sperren“ in der Leiste des Zeichenbretts ein (auch im Vollbild). Dann arbeiten nur Stift und Maus, Finger verschieben und zoomen nichts. Der Schalter wird je Gerät gemerkt.'],
    keywords: 'palm hand finger stift zoom',
  },
  {
    id: 'plan-doppelt',
    question: 'Entstehen beim Plan-Import doppelte Einheiten?',
    answer: ['Nein. Ein Termin, der schon im Wochenplan steht (gleiches Datum und Titel, sonst gleiches Datum und Art), wird aktualisiert statt neu angelegt. Die Vorschau zeigt vorher, was passiert, und „↶ Import rückgängig“ nimmt alles zurück.'],
    keywords: 'import csv pdf doppelt',
  },
  {
    id: 'kasse-null',
    question: 'Wie setze ich die Schocken-Kasse auf 0?',
    answer: ['Im Schocken-Reiter „Kasse“ auf „🗄 Kassen archivieren und auf 0“. Die alten Stände bleiben im Archiv („Archiv ansehen“), die Buchungen und offenen Strafen bleiben unverändert.'],
    keywords: 'kasse archiv sau spielerkassa getränkekasse',
  },
  {
    id: 'fragebogen-daten',
    question: 'Wo liegen die Antworten des TPEX-Fragebogens?',
    answer: ['Nur auf dem Gerät, auf dem sie eingegeben wurden. Sie gehen weder in den Google-Drive-Abgleich noch in die normale Datensicherung. Sichern kannst du sie über „🔐 Verschlüsselte Sicherung“ im Fragebogen (Passwort nötig).'],
    keywords: 'tpex datenschutz privat sicherung',
  },
  {
    id: 'feedback',
    question: 'Ich habe einen Fehler gefunden oder wünsche mir etwas.',
    answer: ['Sag es einfach der Person, von der du die App bekommen hast. Hilfreich ist: in welchem Bereich, was du getippt hast und was passiert ist.'],
  },
]
