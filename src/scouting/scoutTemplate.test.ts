import { describe, expect, it } from 'vitest'
import { createScout } from './scout'
import { applyRow, changedFields, columnOfHeader, newFromRow, parseTemplateCsv, playersToTemplateCsv, templateCsv } from './scoutTemplate'
import { readFormSheets } from './scoutTemplatePdf'


describe('Vorlage Im Fokus (CSV)', () => {
  it('liest die eigene Vorlage ohne Beispielzeile', () => {
    const r = parseTemplateCsv(templateCsv(), [])
    expect(r.error).toBeDefined()
    expect(r.error).toContain('kein Spieler')
  })

  it('liest Spieler mit allen Feldern', () => {
    const csv = `Name;Geboren;Verein;Mannschaft;Liga;Größe (cm);Fuß;Körperbau;Positionen;Niveau;Potenzial;Status;Priorität;Stärken;Schwächen;Vertrag/Wechsel;Ansprechpartner;Link;Notizen\r\nMax Muster;14.03.2008;SV Nordtal;U17;Landesliga;178;Rechts;Athletisch;ZM, ZOM;4;5;Interessant;a;Pass | Übersicht;Kopfball;Vertrag bis 2027;Trainer Huber;https://example.org/x;Notiz\r\n`
    const r = parseTemplateCsv(csv, [])
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0].problems).toEqual([])
    expect(r.rows[0].patch).toMatchObject({ name: 'Max Muster', born: '2008-03-14', height: 178, foot: 'right', build: 'athletic', positions: ['ZM', 'ZOM'], level: 4, potential: 5, status: 'interesting', priority: 'A', strengths: ['Pass', 'Übersicht'], links: ['https://example.org/x'] })
  })

  it('meldet Fehler verständlich und nimmt den Rest trotzdem', () => {
    const r = parseTemplateCsv(`Name;Geboren;Größe (cm);Positionen;Niveau;Link\nAnna;gestern;300;XY;9;ftp://x\n`, [])
    expect(r.rows[0].patch.name).toBe('Anna')
    expect(r.rows[0].problems).toHaveLength(5)
    expect(r.rows[0].problems[0]).toContain('Geboren „gestern“')
    expect(r.rows[0].unusable).toBe(false)
  })

  it('ohne Name nicht übernehmbar, ohne Kopfzeile eine klare Meldung', () => {
    expect(parseTemplateCsv('Verein\nX\n', []).rows[0].unusable).toBe(true)
    expect(parseTemplateCsv('Name;Verein\n;SV\n', []).rows[0].unusable).toBe(true)
    expect(parseTemplateCsv('', []).error).toBeDefined()
  })

  it('erkennt Spalten mit Umlauten, Kommas und Kommentare', () => {
    expect(columnOfHeader('Größe (cm)')).toBe('height')
    expect(columnOfHeader('Priorität')).toBe('priority')
    expect(columnOfHeader('Quatsch')).toBeNull()
    const r = parseTemplateCsv('Name,Jahrgang,Foo\n"# kommentar",1,2\n"Müller, Tim",2009,x\n', [])
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0].patch).toMatchObject({ name: 'Müller, Tim', born: '2009' })
    expect(r.ignored).toEqual(['Foo'])
  })

  it('erkennt vorhandene und doppelte Spieler', () => {
    const known = { ...createScout('a', 1), name: 'Max Muster', born: '2008-03-14', club: 'SV Nordtal' }
    const r = parseTemplateCsv('Name;Geboren\nmax muster;2008\nTim;2009\nTim;2009\n', [known])
    expect(r.rows[0].known?.id).toBe('a')
    expect(r.rows[1].known).toBeNull()
    expect(r.rows[2].duplicate).toBe(true)
  })

  it('überschreibt nichts ohne Wahl und löscht nie Felder', () => {
    const known = { ...createScout('a', 1), name: 'Max', club: 'Alt', league: '', level: 3 }
    const patch = { club: 'Neu', league: 'Liga' }
    expect(changedFields(known, patch, 'skip')).toEqual([])
    expect(applyRow(known, patch, 'skip', 5)).toBe(known)
    const fill = applyRow(known, patch, 'fill', 5)
    expect(fill).toMatchObject({ club: 'Alt', league: 'Liga', level: 3, updatedAt: 5 })
    expect(applyRow(known, patch, 'overwrite', 5)).toMatchObject({ club: 'Neu', league: 'Liga', level: 3 })
  })

  it('Export lässt sich wieder einlesen', () => {
    const p = { ...newFromRow({ name: 'Max', born: '2008-03-14', positions: ['ZM'], strengths: ['a', 'b'], height: 180, foot: 'left', status: 'contact', level: 2 }, 'x', 1), club: 'SV' }
    const r = parseTemplateCsv(playersToTemplateCsv([p]), [])
    expect(r.rows[0].problems).toEqual([])
    expect(r.rows[0].known).toBeNull()
    expect(r.rows[0].patch).toMatchObject({ name: 'Max', born: '2008-03-14', positions: ['ZM'], strengths: ['a', 'b'], height: 180, foot: 'left', status: 'contact', level: 2, club: 'SV', priority: 'B' })
  })

  it('schützt vor Formeln beim Export', () => {
    const csv = playersToTemplateCsv([{ ...createScout('a', 1), name: '=1+1' }])
    expect(csv).toContain("'=1+1")
  })
})

describe('Vorlage Im Fokus (PDF-Felder)', () => {
  it('liest je Blatt einen Spieler und überspringt leere Blätter', () => {
    const r = readFormSheets(
      [
        [{ name: 'name__0', value: 'Max' }, { name: 'club__0', value: 'SV' }, { name: 'other', value: 'x' }],
        [{ name: 'name__1', value: '' }, { name: 'club__1', value: '' }],
      ],
      [],
    )
    expect(r.rows).toHaveLength(1)
    expect(r.empty).toBe(1)
    expect(r.rows[0].patch).toMatchObject({ name: 'Max', club: 'SV' })
  })

  it('meldet ein fremdes PDF verständlich', () => {
    expect(readFormSheets([[{ name: 'foo', value: 'x' }]], []).error).toContain('Erfassungsblatt')
  })
})

describe('Import fremder CSV-Dateien', () => {
  it('erkennt Komma und Tab, Vorname/Nachname und fremde Spaltennamen', () => {
    const r = parseTemplateCsv('Vorname,Nachname,Club,Geburtstag,Hauptposition\nMax,Muster,SV Nord,14.03.2008,ZM\n', [])
    expect(r.rows[0].patch).toMatchObject({ name: 'Max Muster', club: 'SV Nord', born: '2008-03-14', positions: ['ZM'] })
    const t = parseTemplateCsv('Spieler\tJg\nAnna Test\t2009\n', [])
    expect(t.rows[0].patch).toMatchObject({ name: 'Anna Test', born: '2009' })
  })

  it('bietet unbekannte Spalten zur Zuordnung an und nimmt die Zuordnung', () => {
    const csv = 'Kicker;Heimatverein\nMax;SV Nord\n'
    const first = parseTemplateCsv(csv, [])
    expect(first.unmapped?.map((u) => u.header)).toEqual(['Kicker', 'Heimatverein'])
    expect(first.rows).toHaveLength(0)
    const second = parseTemplateCsv(csv, [], { 0: 'name', 1: 'club' })
    expect(second.rows[0].patch).toMatchObject({ name: 'Max', club: 'SV Nord' })
    expect(second.unmapped).toEqual([])
  })
})

describe('Vorlage Im Fokus: Stammdaten und Rolle', () => {
  it('liest Nationalität, Herkunft, höchste Liga, Verein seit, Rollen und Profil-Links', () => {
    const csv = 'Name;Nationalität;Herkunftsort;Höchste Liga;Beim Verein seit;Spielertyp;ÖFB-Profil;Transfermarkt-Profil;Video-/Highlight-Link\nKevin Seiter;Österreich;Eggenburg;Regionalliga;7/2021;Tiefenstürmer | Pressingstürmer;https://www.ofb.at/x;https://www.transfermarkt.at/y;https://youtu.be/z\n'
    const r = parseTemplateCsv(csv, [])
    expect(r.ignored).toEqual([])
    expect(r.rows[0].problems).toEqual([])
    expect(r.rows[0].patch).toMatchObject({ nationality: 'Österreich', origin: 'Eggenburg', highestLeague: 'Regionalliga', clubSince: '2021-07', roles: ['st-deep', 'st-press'], oefbLink: 'https://www.ofb.at/x', tmLink: 'https://www.transfermarkt.at/y', videoLink: 'https://youtu.be/z' })
  })

  it('meldet unbekannte Rolle, falsches Datum und Link verständlich', () => {
    const r = parseTemplateCsv('Name;Spielertyp;Beim Verein seit;ÖFB-Profil\nA;Zauberer;13.2021;ofb.at\n', [])
    expect(r.rows[0].problems).toHaveLength(3)
    expect(r.rows[0].patch).toEqual({ name: 'A' })
  })

  it('schreibt die neuen Felder in die eigene CSV und liest sie wieder', () => {
    const p = { ...createScout('a', 1), name: 'Dominik', nationality: 'Österreich', clubSince: '2020-01', roles: ['am-playmaker'], tmLink: 'https://tm.example/x' }
    const back = parseTemplateCsv(playersToTemplateCsv([p]), [])
    expect(back.rows[0].patch).toMatchObject({ nationality: 'Österreich', clubSince: '2020-01', roles: ['am-playmaker'], tmLink: 'https://tm.example/x' })
  })
})
