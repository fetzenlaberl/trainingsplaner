import type { HelpSection } from './helpTypes'

/** Help texts per area. Only describe what the app really does; keep in step with docs/funktionen.md. */
export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'start',
    icon: '🚀',
    title: 'Erste Schritte',
    intro:
      'Der Trainingsplaner ist eine App im Browser (läuft auch auf Tablet und Handy). Oben stehen die Bereiche, in denen du arbeitest. Deine Daten bleiben auf deinem Gerät, solange du nicht selbst Google Drive oder einen Online-Dienst einschaltest.',
    topics: [
      {
        id: 'bereiche',
        title: 'Die Bereiche im Überblick',
        text: [
          'Editor: Übungen auf dem Spielfeld zeichnen und animieren. Bibliothek: gespeicherte Übungen finden, sortieren, bewerten. Zeichenbrett: Hefte mit Seiten zum Skizzieren. Journal: Notizen und Wissen. Mannschaft: Kader, Spielberichte, Auswertung. Im Fokus: fremde Spieler beobachten. Einheiten: Trainings und Wochen planen. Tippspiel: Tipprunde mit Mitspielern. Teambuilding: Schocken, Quiz, Darts und der Fragebogen.',
          'Auf dem Handy gibt es eine abgespeckte Ansicht mit einer Leiste unten (Bibliothek, Journal, Team, Fokus, Einheiten, Woche, Spiele). Zeichenwerkzeuge gibt es dort nur auf Tablet und PC.',
        ],
        keywords: 'tabs reiter navigation oben handy leiste',
      },
      {
        id: 'erste-uebung',
        title: 'Die erste Übung zeichnen und speichern',
        steps: [
          'Im Bereich „Editor“ links in der Seitenleiste Spieler, Bälle oder Hütchen aufs Feld ziehen.',
          'Über die Werkzeugleiste Pässe, Laufwege oder Dribblings einzeichnen.',
          'Über „Datei ▾ → Details …“ Titel, Beschreibung und Angaben (Spieler, Dauer, Altersklasse) eintragen.',
          'Auf „Speichern“ tippen (der Knopf ist grün, solange es ungespeicherte Änderungen gibt). Die Übung landet in der Bibliothek.',
        ],
        keywords: 'anfang start neu anlegen',
      },
      {
        id: 'suche',
        title: 'Suche über alles (Strg+K)',
        text: [
          'Der Knopf „🔍 Suchen“ in der Kopfzeile (Tastatur: Strg+K, am Mac Cmd+K) durchsucht Übungen (auch Beschreibung, Schlagwörter, Erfahrungen), Einheiten, Spieler, Spielberichte, Journal-Einträge und Übungsreihen. Mehrere Wörter grenzen die Suche ein; ein Treffer öffnet den passenden Bereich.',
        ],
      },
      {
        id: 'ansicht',
        title: 'Darstellung und Ansicht ändern',
        steps: [
          'Oben rechts auf „⋯“ tippen.',
          'Unter „Darstellung“ Hell, Mittel oder Dunkel wählen (wird je Gerät gemerkt; Feld, Zeichnungen und Exporte bleiben unverändert).',
          'Unter „Ansicht“ kannst du zwischen automatischer Wahl, Handy-Ansicht und voller Ansicht (Tablet/PC) umschalten.',
        ],
        keywords: 'hell dunkel theme handy tablet layout vollbild',
      },
      {
        id: 'tipp-kopfzeile',
        title: 'Das Menü „⋯“',
        text: [
          'Im Menü „⋯“ findest du je nach Gerät: Vollbild, „📺 Übung präsentieren“, „App installieren“, „Leisten einklappen“, „Jetzt abgleichen“ (wenn Google Drive verbunden ist), „Datensicherung …“, „Mit Google Drive verbinden …“ bzw. „Verbindung und Daten …“, Darstellung, Ansicht und „Was ist neu?“.',
        ],
      },
    ],
  },
  {
    id: 'editor',
    icon: '✏️',
    title: 'Editor: Übungen zeichnen und animieren',
    intro:
      'Der Editor ist das Herzstück: Du baust eine Übung aus Feld, Spielern, Material und Linien, teilst sie in Szenen und lässt sie abspielen.',
    topics: [
      {
        id: 'feld',
        title: 'Spielfeld wählen und gestalten („⚽ Feld“)',
        steps: [
          'Oben auf „⚽ Feld: …“ tippen, das Feld-Fenster öffnet sich rechts.',
          'Feldart wählen (Ganzfeld, Halbfeld, Strafraum, Futsal, Halle, leere Fläche und mehr) und Ausrichtung.',
          'Unter „Farbe und Belag“ Rasen, Mähmuster oder Hintergrundbild wählen; unter „Umgebung“ Laufbahn, Bande oder Fußballstadion.',
          'Weitere Abschnitte: Linien, Pressing und Räume, Raster (z. B. Zonenraster 9/15/30), Notizen.',
        ],
        keywords: 'rasen farbe stadion raster zonen pressing halbraum linien feldgröße',
      },
      {
        id: 'objekte',
        title: 'Spieler, Bälle und Material aufs Feld bringen',
        steps: [
          'In der Seitenleiste links die Gruppe öffnen (Spieler, Trainer, Ball und Tore, Hütchen und Material, Figuren, Marken, Text und Wappen, Zonen). Das Suchfeld oben hilft beim Finden.',
          'Das Objekt aufs Feld ziehen. Antippen wählt es aus; die Auswahl-Leiste unter der Werkzeugleiste zeigt dann Größe, Farbe, Drehen, Nummer/Text und unter „Mehr ▾“ den Rest.',
          'Löschen: Objekt auf den Papierkorb unten links ziehen oder Entf drücken.',
        ],
        keywords: 'drag drop hütchen tor ball trainer figur nummer farbe größe',
      },
      {
        id: 'linien',
        title: 'Pässe, Laufwege, Dribblings und Schüsse zeichnen',
        steps: [
          'In der Werkzeugleiste die Linienart wählen: Pass (durchgezogen), Laufweg (gestrichelt), Dribbling (Welle), Schuss (doppelt).',
          'Im Feld vom Start zum Ziel ziehen; Kurven sind möglich, „◠ Bogen“ in der Auswahl-Leiste macht daraus einen gleichmäßigen Kreisbogen.',
          'Über „● Stil ▾“ Farbe, Stärke, Pfeilspitzen und Schritt-Nummern einstellen.',
          'Mit dem Werkzeug „Fläche“ zeichnest du eigene Zonen: Ecken antippen, zum Schließen die erste Ecke antippen oder „✓ Fertig“.',
        ],
        keywords: 'pfeil laufweg freihand fläche zone schritt nummer ballhöhe',
      },
      {
        id: 'szenen',
        title: 'Szenen und Animation',
        text: [
          'Eine Übung besteht aus Szenen. Jedes Objekt behält sein Aussehen in allen Szenen, Position und Drehung gelten je Szene. Mit „🔗 Mitziehen“ (Standard an) wandert eine Verschiebung in die folgenden Szenen mit; Alt beim Ziehen verschiebt nur die aktuelle Szene.',
        ],
        steps: [
          'In der Zeitleiste unten auf „+ Szene“ tippen und die Objekte an ihre neuen Plätze ziehen.',
          'Mit dem Abspiel-Knopf (oder der Leertaste) läuft die Animation ab; Tempo und Dauer (⏱) stellst du in der Zeitleiste ein.',
          '„👻 Vorherige Szenen“ zeigt beim Bearbeiten die früheren Positionen blass an.',
          'Schritt-Nummern ①②③ an den Pfeilen lassen die Bewegungen einer Szene nacheinander ablaufen.',
        ],
        keywords: 'zeitleiste abspielen play tempo dauer ghost mitziehen',
      },
      {
        id: '3d',
        title: '3D-Ansicht, Kamera und 3D-Figuren',
        text: [
          'Mit „3D-Ansicht“ in der Zeitleiste kippst du das Feld: Neigung, Drehung und Abstand per Regler oder durch Ziehen. Unter „🎥 Kamera ▾“ gibt es Vorlagen (Tribüne, Hinter dem Tor, Seitenlinie tief) und eine eigene Kamera je Szene. „✨ Showcase“ stellt mit einem Tipp einen Schau-Stil mit Stadionrasen ein. Der Knopf „3D-Figuren“ zeigt die Übung mit bewegten Spielerfiguren.',
        ],
        keywords: 'perspektive kamera showcase figuren spotlight stadion',
      },
      {
        id: 'vorlagen',
        title: 'Vorlagen verwenden',
        steps: [
          'Im Menü „Datei ▾“ „Trainingsfelder …“, „Fango Grafiken …“ oder „Phase of Play …“ wählen.',
          'Eine Vorlage aussuchen; sie öffnet sich als neue Übung, die du frei weiter bearbeiten kannst.',
        ],
        text: ['Das Fenster „Phase of Play …“ baut eine Übung aus Feldteil, Teams, Jokern, Regeln und Zonen.'],
        keywords: 'trainingsfelder rondo spielform neu aus vorlage',
      },
      {
        id: 'export',
        title: 'Exportieren: Bild, PDF, Video, Übungskarte',
        steps: [
          'Im Editor das Exportmenü öffnen.',
          'Gewünschtes Format wählen: PNG, PDF, Übungskarte (A5 oder 2 auf A4), Szenenblatt, Video (WebM/MP4) oder 3D-Figuren als Bild/Video.',
          'Je nach Gerät wird die Datei heruntergeladen oder über „Teilen“ weitergegeben.',
        ],
        keywords: 'png pdf mp4 webm video drucken karte teilen',
      },
      {
        id: 'datei',
        title: 'Übung als Datei öffnen und speichern',
        text: [
          'Im Menü „Datei ▾“ stehen „Datei öffnen …“, „Als Datei speichern“ (JSON-Datei), „In Bibliothek speichern“, „🔗 Als Link teilen …“, „🎨 Design …“ (Aussehen von Feld und Spielern) und Importe wie „Bild oder PDF aufs Feld …“ und „Text als Textfeld …“. Ältere Dateien bleiben immer ladbar.',
        ],
      },
      {
        id: 'praesentieren',
        title: 'Übung präsentieren',
        text: ['Im Menü „⋯“ gibt es „📺 Übung präsentieren“. Mehr dazu im Abschnitt „Präsentationsmodus“.'],
      },
    ],
  },
  {
    id: 'library',
    icon: '📚',
    title: 'Bibliothek',
    intro: 'Hier liegen alle gespeicherten Übungen. Du findest sie über Suche und Filter und kannst sie bewerten und ordnen.',
    topics: [
      {
        id: 'finden',
        title: 'Übungen finden',
        steps: [
          'Im Suchfeld „Übungen durchsuchen“ ein Stichwort eintippen (es zählen auch Beschreibung und Schlagwörter).',
          'Über die Filter Kategorie, Altersklasse, Spieleranzahl, Material, Feldgröße, Bewertung und „Nutzung im Training“ eingrenzen (auf dem Handy unter „Filter“ aufklappbar).',
          'Mit „Sortieren“ die Reihenfolge ändern; der Filter „Lange nicht benutzt“ zeigt Vergessenes.',
        ],
      },
      {
        id: 'ordnen',
        title: 'Favoriten, Schlagwörter, Bewertung, Erfahrungen',
        text: [
          'Jede Übung kann ein Favorit sein, Schlagwörter tragen, 1–5 Sterne bekommen und Erfahrungen (Notizen mit Datum) sammeln.',
        ],
      },
      {
        id: 'reihen',
        title: 'Übungsreihen („📚 Reihen“)',
        text: [
          'Eine Reihe ist eine feste Folge von Übungen, vom Leichten zum Schweren. Im Reiter „📚 Reihen“ legst du sie an; in einer Einheit fügt „+ Reihe“ den nächsten Schritt ein. Reihen lassen sich als PDF und als Datei (.reihe.json) weitergeben.',
        ],
      },
      {
        id: 'uebersicht',
        title: 'Übersicht drucken',
        text: ['Die Bibliothek kann eine Übersicht mit 4 oder 6 Übungen pro Seite als PDF drucken.'],
      },
      {
        id: 'sicherung-bib',
        title: 'Sicherung in der Bibliothek (Handy)',
        text: ['Auf dem Handy steht in der Bibliothek der aufklappbare Bereich „Sicherung“. Mehr dazu in den FAQ unter „Datensicherung“.'],
      },
    ],
  },
  {
    id: 'board',
    icon: '🗒️',
    title: 'Zeichenbrett',
    intro: 'Hefte mit Seiten wie in einer Notiz-App, zum Skizzieren mit Stift oder Finger. Das Zeichenbrett gibt es nur auf Tablet und PC.',
    topics: [
      {
        id: 'heft',
        title: 'Heft anlegen und zeichnen',
        steps: [
          'Im Bereich „Zeichenbrett“ auf „+ Neues Heft“ tippen.',
          'Werkzeug wählen: Stift (druckempfindlich, z. B. Apple Pencil), Marker, Radierer, Lasso, Pfeile, Text und Symbole.',
          'Mit „+ Seite“ eine neue Seite anhängen und mit ‹ › blättern; „▤ Seiten“ zeigt die Seitenübersicht.',
          'Änderungen werden von selbst gespeichert („✓ Gespeichert“).',
        ],
        text: ['Hinweis: Mit „☝ Finger zeichnet“ legst du fest, ob der Finger zeichnet oder die Seite verschiebt. Zwei Finger zoomen immer.'],
      },
      {
        id: 'seite',
        title: 'Seite einrichten („Seite ▾“)',
        text: [
          'Unter „Seite ▾“ wählst du den Hintergrund (Spielfeld, Papier kariert/liniert/leer), Quer- oder Hochformat, duplizierst oder leerst die Seite, fügst sie in eine Einheit ein, speicherst eigene Vorlagen („Meine Vorlagen“) oder holst eine Seite aus einer Datei.',
        ],
      },
      {
        id: 'importieren',
        title: 'PDF, Bild, Word oder Excel als Seite',
        steps: [
          'Im Zeichenbrett „Seite ▾ → Seite aus PDF/Bild …“ (bzw. „Neues Heft aus Datei oder Link“) wählen.',
          'Datei auswählen; bei PDFs erscheinen Vorschaubilder der Seiten zum An- und Abwählen.',
          '„n Seiten einfügen“ übernimmt sie. Dann kannst du darauf schreiben und zeichnen.',
        ],
        text: ['Gelesen werden PDF, Bilder, Word (.docx), Excel (.xlsx), CSV, Text/Markdown und Link-Dateien. Alte Formate (.doc, .xls, .ppt) nicht – bitte als PDF speichern.'],
        keywords: 'docx xlsx pdf import link qr',
      },
      {
        id: 'hefte-verwalten',
        title: 'Hefte verwalten, exportieren, präsentieren',
        text: [
          'In der Heftübersicht kannst du umbenennen, kopieren, löschen und ein Heft teilen. Export: eine Seite als PNG, das ganze Heft als PDF. „📺 Präsentieren“ zeigt das Heft ab der offenen Seite groß.',
        ],
      },
    ],
  },
  {
    id: 'journal',
    icon: '📓',
    title: 'Journal',
    intro: 'Dein Notizbuch für Trainerwissen, Spielbeobachtungen und Ideen.',
    topics: [
      {
        id: 'eintrag',
        title: 'Einträge schreiben und finden',
        steps: [
          'Im Bereich „Journal“ einen neuen Eintrag anlegen.',
          'Text schreiben und formatieren (unterstrichen, Markierfarben, Hinweis-Kasten, Trennlinie); die Lesen-Ansicht zeigt ihn ohne Bearbeitungszeichen.',
          'Mit Schlagwörtern ordnen und über das Suchfeld oder „🔍 Suchen“ wiederfinden.',
        ],
        text: ['Es gibt auch eine Linkliste (Ressourcen) im Journal. Das Journal wird – wenn Google Drive verbunden ist – zwischen Geräten abgeglichen.'],
        keywords: 'notiz tagebuch format links ressourcen',
      },
    ],
  },
  {
    id: 'teams',
    icon: '👥',
    title: 'Mannschaft',
    intro: 'Kader, Spielberichte, Auswertung, Entwicklung und Belastung deiner Mannschaften.',
    topics: [
      {
        id: 'kader',
        title: 'Mannschaft und Kader anlegen',
        steps: [
          'Im Bereich „Mannschaft“ eine neue Mannschaft anlegen.',
          'Spieler im Kader eintragen (Name, Nummer, Position). Mit „↕ Ordnen“ sortierst du Mannschaften und teilst sie in Gruppen (z. B. Ligen).',
          'Pro Spieler gibt es ein Profil mit Stärken, Baustellen, Zielen, Einschätzungen (Technik, Taktik, Athletik, Einstellung) und Ausfallzeiten.',
        ],
        keywords: 'spieler profil ausfall verletzung kader',
      },
      {
        id: 'spielbericht',
        title: 'Spielbericht, Aufstellung und Live-Spiel',
        text: [
          'Im Reiter „Spiele“ legst du Spiele an, stellst auf, trägst Ergebnis, Minuten und Bewertungen ein. Das Live-Spiel hat eine Spieluhr und einen Wechselplan für faire Spielzeit. Nach dem Abpfiff kannst du schnell bewerten (Noten 0–5 und Man of the Match).',
        ],
        keywords: 'live spieluhr wechselplan note bewertung man of the match',
      },
      {
        id: 'tagging',
        title: 'Spiel-Livetagging (Analyse)',
        text: [
          'Im Live-Spiel (Reiter „Spiel | Analyse“) markierst du Aktionen per Tipp, mit Ort auf dem Feld („📍 Ort“) oder per Sprach- bzw. Textbefehl („🎙“). Danach zeigt der Spielbericht eine Auswertung (Wir/Gegner, Zeiträume, Spielertabelle, Heatmap, CSV, PDF). Die Touchline-Note ist eine berechnete Spielernote nur fürs Trainerteam. Spiele lassen sich auch nachträglich taggen, und Touchline-CSV-Dateien kannst du importieren.',
        ],
        keywords: 'touchline tags heatmap analyse csv sprache',
      },
      {
        id: 'auswertung',
        title: 'Auswertung, Entwicklung, Belastung, Heimprogramm',
        text: [
          'Auswertung: Saison-Zahlen, Notenübersicht, Spielzeit (PDF/CSV). Entwicklung: Entwicklungsbogen pro Spieler als PDF. Belastung: Anstrengung × Minuten je Woche im Vergleich zum 4-Wochen-Schnitt. Heim: Heimprogramm mit Einheiten, Teilnehmerliste und Noten; Teilen als Nachricht, PDF oder Datei.',
        ],
        keywords: 'saison note belastung heimprogramm entwicklungsbogen',
      },
      {
        id: 'nachricht',
        title: 'Nachrichten und Termine',
        text: [
          'Aus Einheit, Spiel oder Woche kannst du eine Nachricht an die Gruppe erzeugen (Kopieren/Teilen, auch „In WhatsApp öffnen“) und einen Kalendereintrag (.ics) exportieren.',
        ],
        keywords: 'whatsapp kalender ics',
      },
    ],
  },
  {
    id: 'scouting',
    icon: '🔭',
    title: 'Im Fokus',
    intro: 'Beobachte fremde Spieler: Steckbrief, Sichtungsberichte, Vergleich und Kaderplanung. Die Daten liegen nur auf deinem Gerät (und im Drive-Abgleich, wenn du ihn nutzt).',
    topics: [
      {
        id: 'spieler-fokus',
        title: 'Einen Spieler in den Fokus nehmen',
        steps: [
          'Im Bereich „Im Fokus“ einen neuen Spieler anlegen (Steckbrief, Positionen, Status, Priorität, Foto).',
          'Einschätzung (Technik, Taktik, Athletik, Persönlichkeit), Stärken, Schwächen und Charakter eintragen.',
          'Nach einer Sichtung einen Bericht anlegen („📝 Sichtung“); der Verlauf bleibt erhalten.',
        ],
        text: ['Aus der Spielanalyse kannst du Gegnerspieler mit „🔭“ direkt in den Fokus übernehmen.'],
        keywords: 'scouting sichtung gegnerspieler',
      },
      {
        id: 'fokus-mehr',
        title: 'Vergleich, Termine, Teilen',
        text: [
          'Du kannst Spieler vergleichen, die Eignung mit Gewichtung berechnen, Berichte als PDF/CSV ausgeben und einen Spieler in den Kader übernehmen. Im Reiter „Termine“ planst du Sichtungen (.ics). Videolinks mit Zeitstempel hängst du an eine Sichtung; „🎙 Diktieren“ schreibt Notizen per Sprache. Ein Spieler lässt sich als Datei (.fokus.json) teilen und beim Öffnen vorab ansehen.',
        ],
      },
    ],
  },
  {
    id: 'sessions',
    icon: '📅',
    title: 'Einheiten und Woche',
    intro: 'Hier planst du Trainings aus Übungen, die Woche und die Saison.',
    topics: [
      {
        id: 'einheit',
        title: 'Eine Einheit planen',
        steps: [
          'Im Bereich „Einheiten“ eine neue Einheit anlegen und Datum, Ort und Mannschaft eintragen.',
          'Übungen aus der Bibliothek als Blöcke einfügen; Phasen, Dauer und Notizen je Block einstellen.',
          'Ein Zeichenbrett-Heft oder eine Reihe kannst du ebenfalls als Block einfügen.',
          'Material und Spielerzahl werden aus den Übungen zusammengerechnet; „Plan (1 Seite)“ gibt die Einheit als Blatt aus.',
        ],
        keywords: 'training block phase material plan pdf',
      },
      {
        id: 'woche',
        title: 'Woche und Saison',
        text: [
          'In der Wochenansicht siehst du Einheiten und Spiele, kopierst eine Woche, wiederholst Einheiten und nutzt Vorlagen von Einheiten. Der Reiter „Saison“ hält den Wochenschwerpunkt fest. Die Tages-Intensitäten des Wochenplaners und „Gemessen“ zeigen die Belastung.',
        ],
      },
      {
        id: 'anwesenheit',
        title: 'Anwesenheit und Training live',
        text: [
          'In der Einheit trägst du die Anwesenheit ein (inklusive Anstrengung 1–10 und tatsächlicher Dauer). „Training abspielen“ zeigt den Ablauf im Vollbild mit Countdown; danach vergleichst du geplant und tatsächlich und bewertest die Übungen kurz.',
        ],
        keywords: 'anwesenheit anstrengung countdown live abspielen',
      },
      {
        id: 'inhalte',
        title: 'Reiter „Inhalte“',
        text: [
          'Zeigt die Minuten je Kategorie, Phase und Woche. Du kannst ein Soll je Mannschaft festlegen, siehst „zu wenig/zu viel“ und „Lange nicht trainiert“ und bekommst Übungsvorschläge für Lücken (CSV/PDF möglich).',
        ],
      },
      {
        id: 'teilen-einheit',
        title: 'Einheit teilen und drucken',
        text: ['Einheiten lassen sich als PDF (auch kompakt, 2 Übungen pro Seite) teilen, als Nachricht an die Gruppe senden und als Kalendereintrag exportieren. Das Heimprogramm einer Einheit (Ziel/Notizen) lässt sich aus einem Heimprogramm-PDF übernehmen.'],
      },
    ],
  },
  {
    id: 'tipgame',
    icon: '🎯',
    title: 'Tippspiel',
    intro: 'Eine Tipprunde für Freunde, Kollegen oder die Kabine. Der Spielleiter führt alles auf seinem Gerät.',
    topics: [
      {
        id: 'tipp-start',
        title: 'Tippspiel anlegen',
        steps: [
          'Im Bereich „Tippspiel“ ein neues Tippspiel anlegen und Mitspieler eintragen.',
          'Spiele hinzufügen: von Hand, aus Spielplan-Einfügen/CSV/PDF oder über „Spiele der Woche“ (Profiligen, Europapokal) bzw. NÖFV-Spiele aus eingefügten Spielplänen.',
          'Tipps eintragen oder von Mitspielern einlesen (Tippschein-Link/QR bzw. Code „TIPP1.“ aus Nachrichten, „📥 Tipps einlesen“).',
          'Ergebnisse eintragen oder einlesen; Rangliste, Tabelle und Statistik rechnen sich selbst (Punkte 3/1/1/0).',
        ],
        keywords: 'tipprunde rangliste punkte joker sondertipp spieltag tippschein',
      },
      {
        id: 'tipp-online',
        title: 'Online mittippen („🌐 Online“)',
        text: [
          'Mit „🌐 Online“ bekommst du einen Code und einen kurzen Link. Mitspieler treten mit Name und PIN bei und tippen am eigenen Handy; ab Anstoß sperrt der Server. Das braucht den Online-Speicher (Supabase), der einmal eingerichtet werden muss (Anleitung `docs/tippspiel-online.md` im Projekt). Ohne ihn ist „🌐 Online“ ausgeblendet; alles andere im Tippspiel geht trotzdem.',
        ],
        keywords: 'supabase einladung link code pin mitspieler',
      },
      {
        id: 'experte',
        title: 'Expertentipp',
        text: [
          'Ein Experte kann von Hand oder per „🧮 Ausrechnen“ mittippen und duelliert sich mit den Mitspielern. Online wird sein Tipp erst ab Anstoß sichtbar. Per Link („🌐 Online → 🎓 Expertentipp per Link“) trägt er seine Tipps ohne App und Anmeldung ein; der Link ist einmal nutzbar.',
        ],
      },
      {
        id: 'hall',
        title: 'Statistik, Hall of Fame und Export',
        text: [
          'Das Tippspiel zeigt Punktekurve, Direktvergleich und Tabellenverlauf. Eine Saison kannst du abschließen (Hall of Fame, ewige Tabelle). Spieltage lassen sich als Bild teilen; Rangliste als Nachricht, Auswertung als PDF/CSV. Rückgängig/Wiederholen (Strg+Z) gilt für alle Änderungen, solange die Seite offen ist.',
        ],
      },
    ],
  },
  {
    id: 'teambuilding',
    icon: '🍻',
    title: 'Teambuilding: Schocken, Quiz, Darts, Fragebogen',
    intro: 'Der Bereich „Teambuilding“ bündelt Spiele für Kabine und Stammtisch. Oben schaltest du zwischen Schocken, Quiz, Darts und Fragebogen um (auf dem Handy im Reiter „🎯 Spiele“).',
    topics: [
      {
        id: 'schocken',
        title: 'Schocken',
        text: [
          'Das Würfelspiel mit Scheiben, Hälften, Finale, Aufdeck-Reihenfolge, Bauchstich und Strafen. Die Kasse (Sau, Spielerkassa, Getränkekasse) bleibt dauerhaft, die Wertung gilt über alle Abende. Würfeln geht mit echten Würfeln oder in der App (reihum an einem Gerät oder online).',
          'Online-Tisch: Mitspieler treten per Link/QR mit Name und PIN bei und würfeln am eigenen Handy; der Server würfelt und prüft, der Gastgeber bucht. Dafür ist der Online-Speicher nötig (siehe `docs/schocken-online.md`).',
          'Am Tisch helfen „🔍 Groß“, „Bildschirm bleibt an“ und „🔔 Ton“. Nach dem Abend gibt es Ergebnis als Nachricht, Statistik, Rekorde, PDF/CSV und die Erinnerung an offene Beträge.',
        ],
        keywords: 'würfeln stammtisch kasse strafe halbe finale bauchstich online tisch',
      },
      {
        id: 'quiz',
        title: 'Fußballquiz und Kantinenquiz',
        text: [
          'Allein spielst du Single-Choice-Fragen mit Zeit und Bestwert. Das Kantinenquiz für Teams hat Runden, Joker, Schätzfrage, Vollbild und ein Lösungsblatt. Eigene Fragen legst du an oder lädst sie hoch (CSV/Text aus Excel, PDF, Fragen-Datei .quizfragen.json, mit Vorlage und Vorschau; Doppelte werden übersprungen).',
        ],
        keywords: 'fragen upload csv schätzfrage joker',
      },
      {
        id: 'darts',
        title: 'Darts-Scoreboard',
        text: [
          'x01 mit Double/Single/Master Out und Double In, Legs und Sätzen, Eingabe als Summe oder pro Dart, Checkout-Vorschlag, Schnitt, 180er und Finish; Revanche mit einem Tipp.',
        ],
      },
      {
        id: 'fragebogen',
        title: 'Fragebogen (Teamentwicklung)',
        text: ['Der Reiter „📝 Fragebogen“ im Teambuilding dient der Teamentwicklung. Einzelheiten stehen dort beim Öffnen.'],
      },
    ],
  },
  {
    id: 'presentation',
    icon: '📺',
    title: 'Präsentationsmodus',
    intro: 'Übungen, Einheiten, Zeichenbrett-Seiten und Aufstellungen groß auf Beamer, Fernseher oder Tablet zeigen.',
    topics: [
      {
        id: 'praesentieren-start',
        title: 'Präsentation starten',
        steps: [
          'Im Editor „⋯ → 📺 Übung präsentieren“ wählen – oder in Einheit, Zeichenbrett oder Spielbericht den Knopf „📺 Präsentieren“.',
          'Mit „⏩ Auto“ wechselt die Folie nach 10/20/30/60 Sekunden von selbst.',
        ],
        keywords: 'beamer tv vollbild folie auto aufstellung',
      },
      {
        id: 'zweitfenster',
        title: 'Zweitfenster und Handy als Fernbedienung',
        text: [
          'Ein Zweitfenster zeigt dem Publikum die Folie, du siehst am eigenen Bildschirm die Trainer-Ansicht. Das Handy kann als Fernbedienung dienen (QR-Code); das braucht den Online-Speicher (Supabase, siehe `docs/fernbedienung-online.md`).',
        ],
      },
    ],
  },
  {
    id: 'backup',
    icon: '💾',
    title: 'Sicherung und Abgleich',
    intro: 'Deine Daten liegen im Browser deines Geräts. Mach deshalb Sicherungen oder nutze den Abgleich über Google Drive.',
    topics: [
      {
        id: 'sicherung',
        title: 'Datensicherung als Datei',
        steps: [
          'Oben rechts auf „⋯ → Datensicherung …“ tippen (auf dem Handy: Bibliothek → „Sicherung“).',
          'Optional ein Passwort setzen: die Datei wird dann verschlüsselt. Ohne das Passwort lässt sie sich nicht öffnen!',
          'Speichern oder teilen. Die App merkt sich das Datum und erinnert dich später an eine neue Sicherung.',
          'Zurückholen: im selben Fenster die Sicherungsdatei einlesen (bei verschlüsselten Dateien das Passwort eingeben); danach die Seite neu laden.',
        ],
        keywords: 'backup verschlüsselt passwort wiederherstellen restore',
      },
      {
        id: 'drive',
        title: 'Abgleich über Google Drive',
        steps: [
          'Oben rechts auf „⋯ → Mit Google Drive verbinden …“ tippen und mit deinem Google-Konto anmelden.',
          'Danach gleicht die App im eigenen, versteckten App-Ordner ab; „⋯ → Jetzt abgleichen“ stößt es von Hand an.',
          'Auf dem zweiten Gerät dasselbe Konto verbinden.',
        ],
        text: [
          'Abgeglichen werden Übungen, Einheiten, Wochenplan, Designs, eigene Rasen, Hefte, Journal, Im Fokus, Quiz, Darts, Schocken, Tippspiel, Mannschaften, Spielberichte, Anwesenheit und Heimprogramme. Bei Änderungen auf zwei Geräten wird zusammengeführt. Die Einrichtung der Google-Client-ID ist einmalig (siehe `docs/google-drive-einrichtung.md`).',
          'Trennen oder Daten in Google Drive löschen: „⋯ → Verbindung und Daten …“.',
        ],
        keywords: 'google drive sync abgleichen geräte konflikt zusammenführen',
      },
      {
        id: 'speicherschutz',
        title: 'Speicherschutz',
        text: ['Die App bittet den Browser, die Daten nicht automatisch zu löschen, wenn der Speicher knapp wird. Eine Sicherungsdatei bleibt trotzdem sinnvoll.'],
      },
    ],
  },
]
