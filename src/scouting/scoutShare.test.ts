import { describe, expect, it } from 'vitest'
import { calendarFile } from '../export/calendar'
import { createScout, scoutFromData, type ScoutPlayer } from './scout'
import { FocusFileError, incomingPlayers, parseScoutFile, scoutsToFile, takeIncoming } from './scoutFile'
import { coverCrop } from './scoutPhoto'
import { appointmentEvents, appointments, splitAppointments, visitToReport } from './scoutVisits'

const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
const player = (id: string, name: string, extra: Partial<ScoutPlayer> = {}): ScoutPlayer => ({ ...createScout(id, 1), name, ...extra })

describe('planned observations', () => {
  const a = player('a', 'Anton', { club: 'SV Nord', positions: ['ST'], visits: [{ id: 'v1', date: '2027-03-06', time: '15:00', match: 'Nord – Süd', place: 'Nordplatz', notes: 'Kopfball' }] })
  const b = player('b', 'Berta', { visits: [{ id: 'v2', date: '2027-03-06', time: '15:00', match: 'nord –  süd', place: '', notes: '' }, { id: 'v3', date: '2027-02-01', time: '', match: 'Hallencup', place: '', notes: '' }] })

  it('groups the same match into one appointment and splits upcoming/past', () => {
    const list = appointments([b, a])
    expect(list.map((x) => [x.date, x.match, x.place, x.players.map((p) => p.player.name)])).toEqual([
      ['2027-02-01', 'Hallencup', '', ['Berta']],
      ['2027-03-06', 'nord –  süd', 'Nordplatz', ['Anton', 'Berta']],
    ])
    const { upcoming, past } = splitAppointments(list, '2027-03-01')
    expect([upcoming.length, past.length]).toEqual([1, 1])
    const ics = calendarFile(appointmentEvents(upcoming), new Date(0))
    expect(ics).toContain('DTSTART:20270306T150000')
    expect(ics).toContain('LOCATION:Nordplatz')
  })

  it('turns a visit into a report and drops broken visits when loading', () => {
    const r = visitToReport(a, 'v1', 'r1', 9)!
    expect(r.player.visits).toBeUndefined()
    expect(r.report).toMatchObject({ id: 'r1', date: '2027-03-06', match: 'Nord – Süd', position: 'ST' })
    const back = scoutFromData({ ...b, visits: [...b.visits!, { id: 'x', date: 'morgen' }], photo: 'javascript:alert(1)' })!
    expect(back.visits!.map((v) => v.id)).toEqual(['v2', 'v3'])
    expect(back.photo).toBeUndefined()
    expect(scoutFromData({ ...a, photo: PHOTO })!.photo).toBe(PHOTO)
  })
})

describe('file for a fellow coach', () => {
  it('leaves out private parts unless asked and reads the file back', () => {
    const p = player('a', 'Anton', { contact: 'Vater 0664…', availability: 'Vertrag bis 2028', photo: PHOTO, reports: [{ id: 'r', date: '2027-01-01', match: 'X', minutes: 90, position: null, mark: 4, areas: {}, notes: '', observer: '' }], visits: [{ id: 'v', date: '2027-03-06', time: '', match: '', place: '', notes: '' }] })
    const plain = parseScoutFile(scoutsToFile([p], { reports: false, photo: false, private: false }))[0]
    expect([plain.contact, plain.availability, plain.photo, plain.reports, plain.visits]).toEqual(['', '', undefined, undefined, undefined])
    const full = parseScoutFile(scoutsToFile([p], { reports: true, photo: true, private: true }))[0]
    expect(full).toEqual(p)
    expect(() => parseScoutFile('{"format":"x"}')).toThrow(FocusFileError)
    expect(() => parseScoutFile(JSON.stringify({ format: 'trainingsplaner-fokus', version: 9, players: [] }))).toThrow(/neueren Version/)
  })

  it('finds known players and merges reports of both', () => {
    const mine = player('m1', 'Anton Muster', { born: '2008-03-14', club: 'SV Nord', contact: 'mein Kontakt', updatedAt: 5, reports: [{ id: 'r1', date: '2027-01-01', match: 'A', minutes: null, position: null, mark: 3, areas: {}, notes: '', observer: '' }] })
    const other = player('x9', 'Anton  Muster', { born: '2008', club: 'sv nord', level: 4, updatedAt: 10, reports: [{ id: 'r2', date: '2027-02-01', match: 'B', minutes: null, position: null, mark: 4, areas: {}, notes: '', observer: 'Co' }] })
    const fresh = player('m1', 'Neuer Name')
    const items = incomingPlayers([mine], [other, fresh])
    expect(items.map((i) => [i.kind, i.known?.id ?? null])).toEqual([
      ['newer', 'm1'],
      ['older', 'm1'],
    ])
    const merged = takeIncoming([mine], items[0], 20, () => 'new')
    expect([merged.id, merged.level, merged.contact, merged.reports!.map((r) => r.id), merged.createdAt]).toEqual(['m1', 4, 'mein Kontakt', ['r1', 'r2'], mine.createdAt])
    const unknown = incomingPlayers([mine], [player('zz', 'Ganz Neu')])[0]
    expect(unknown.kind).toBe('new')
    expect(takeIncoming([mine], unknown, 20, () => 'sc-new')).toMatchObject({ id: 'zz', createdAt: 20 })
  })
})

it('crops a photo to fill the frame around the middle', () => {
  expect(coverCrop(1000, 1000, 240, 320)).toEqual({ sx: 125, sy: 0, sw: 750, sh: 1000 })
  expect(coverCrop(300, 800, 240, 320)).toEqual({ sx: 0, sy: 200, sw: 300, sh: 400 })
})
