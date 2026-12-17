import { describe, expect, it } from 'vitest'
import {
  buildIcs,
  dayLabel,
  eventInputSchema,
  foldLine,
  occurrences,
  selectEvents,
  toUtcStamp,
  type CalendarEvent,
} from './events'

const ev = (o: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'e1',
  branchId: null,
  title: 'Doa Tengah Minggu',
  description: '',
  location: '',
  startsOn: '2026-12-16', // Rabu
  startTime: '19:00',
  endTime: null,
  repeat: 'weekly',
  repeatUntil: null,
  ...o,
})

describe('occurrences', () => {
  it('acara sekali: hanya bila dalam rentang (inklusif)', () => {
    const once = ev({ repeat: 'none', startsOn: '2026-12-24' })
    expect(occurrences([once], '2026-12-24', '2026-12-24')).toHaveLength(1)
    expect(occurrences([once], '2026-12-25', '2026-12-31')).toEqual([])
    expect(occurrences([once], '2026-12-01', '2026-12-23')).toEqual([])
  })
  it('mingguan: selaras hari, mulai dari tanggal awal, dan dihentikan batas ulang', () => {
    const w = ev()
    expect(occurrences([w], '2026-12-17', '2027-01-07').map((o) => o.date)).toEqual([
      '2026-12-23',
      '2026-12-30',
      '2027-01-06',
    ])
    expect(occurrences([w], '2026-12-01', '2026-12-20').map((o) => o.date)).toEqual(['2026-12-16'])
    expect(
      occurrences([ev({ repeatUntil: '2026-12-30' })], '2026-12-01', '2027-02-01').map(
        (o) => o.date,
      ),
    ).toEqual(['2026-12-16', '2026-12-23', '2026-12-30'])
    expect(occurrences([w], '2026-12-16', '2026-12-16')).toHaveLength(1)
  })
  it('terurut menurut tanggal lalu jam', () => {
    const a = ev({
      id: 'a',
      repeat: 'none',
      startsOn: '2026-12-20',
      startTime: '16:00',
      title: 'Sore',
    })
    const b = ev({
      id: 'b',
      repeat: 'none',
      startsOn: '2026-12-20',
      startTime: '07:00',
      title: 'Pagi',
    })
    const c = ev({ id: 'c', repeat: 'none', startsOn: '2026-12-18' })
    expect(occurrences([a, b, c], '2026-12-01', '2026-12-31').map((o) => o.event.id)).toEqual([
      'c',
      'b',
      'a',
    ])
  })
})

describe('eventInputSchema', () => {
  const base = {
    title: 'Natal',
    description: '',
    location: '',
    startsOn: '2026-12-24',
    startTime: '18:00',
    endTime: '',
    repeat: 'none',
    repeatUntil: '',
    scope: 'branch',
  }
  it('menerima dan menormalkan string kosong menjadi null', () => {
    const r = eventInputSchema.safeParse(base)
    expect(r.success && r.data).toMatchObject({ endTime: null, repeatUntil: null })
  })
  it('menolak tanggal fiktif, jam selesai sebelum mulai, batas ulang tanpa mingguan, judul kosong/terlalu panjang', () => {
    expect(eventInputSchema.safeParse({ ...base, startsOn: '2026-02-30' }).success).toBe(false)
    expect(eventInputSchema.safeParse({ ...base, endTime: '17:00' }).success).toBe(false)
    expect(eventInputSchema.safeParse({ ...base, repeatUntil: '2027-01-01' }).success).toBe(false)
    expect(
      eventInputSchema.safeParse({ ...base, repeat: 'weekly', repeatUntil: '2026-12-01' }).success,
    ).toBe(false)
    expect(
      eventInputSchema.safeParse({
        ...base,
        repeat: 'weekly',
        repeatUntil: '2027-01-01',
        endTime: '19:00',
      }).success,
    ).toBe(true)
    expect(eventInputSchema.safeParse({ ...base, title: ' ' }).success).toBe(false)
    expect(eventInputSchema.safeParse({ ...base, title: 'x'.repeat(101) }).success).toBe(false)
    expect(eventInputSchema.safeParse({ ...base, scope: 'dunia' }).success).toBe(false)
  })
})

describe('iCalendar', () => {
  it('WIB → UTC (selisih 7 jam, melintasi tengah malam)', () => {
    expect(toUtcStamp('2026-12-20', '09:30')).toBe('20261220T023000Z')
    expect(toUtcStamp('2026-12-20', '05:00')).toBe('20261219T220000Z')
  })
  it('foldLine melipat per 75 oktet tanpa memotong karakter multi-byte', () => {
    const line = 'SUMMARY:' + 'é'.repeat(80)
    const folded = foldLine(line)
    for (const part of folded.split('\r\n')) expect(Buffer.byteLength(part)).toBeLessThanOrEqual(75)
    expect(folded.replace(/\r\n /g, '')).toBe(line)
    expect(foldLine('pendek')).toBe('pendek')
  })
  it('buildIcs: VEVENT lengkap, escape, RRULE, DTEND bawaan 1 jam', () => {
    const ics = buildIcs(
      'Gereja, Contoh',
      [
        ev({
          title: 'Doa; bersama',
          description: 'baris1\nbaris2, ok',
          location: 'Aula',
          endTime: '20:30',
          repeatUntil: '2026-12-30',
        }),
        ev({ id: 'e2', repeat: 'none', startsOn: '2026-12-20', startTime: '23:30' }),
      ],
      new Date('2026-12-17T00:00:00Z'),
    )
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('X-WR-CALNAME:Gereja\\, Contoh')
    expect(ics).toContain('UID:e1@litlight')
    expect(ics).toContain('DTSTAMP:20261217T000000Z')
    expect(ics).toContain('DTSTART:20261216T120000Z')
    expect(ics).toContain('DTEND:20261216T133000Z')
    expect(ics).toContain('SUMMARY:Doa\; bersama')
    expect(ics).toContain('DESCRIPTION:baris1\\nbaris2\\, ok')
    expect(ics).toContain('LOCATION:Aula')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;UNTIL=20261230T165900Z')
    // 23.30 WIB + 1 jam = 00.30 WIB hari berikutnya = 17.30 UTC
    expect(ics).toContain('DTEND:20261220T173000Z')
    expect(ics).not.toMatch(/\r\n\r\n/)
  })
  it('mingguan tanpa batas → RRULE tanpa UNTIL; tanpa lokasi/deskripsi tidak ada barisnya', () => {
    const ics = buildIcs('G', [ev()], new Date('2026-12-17T00:00:00Z'))
    expect(ics).toContain('RRULE:FREQ=WEEKLY\r\n')
    expect(ics).not.toContain('LOCATION')
    expect(ics).not.toContain('DESCRIPTION')
  })
})

describe('dayLabel & selectEvents', () => {
  it('label hari', () => {
    expect(dayLabel('2026-12-23')).toBe('Rabu, 23 Desember 2026')
    expect(dayLabel('2027-01-03')).toBe('Minggu, 3 Januari 2027')
  })
  it('selectEvents', () => {
    const list = [ev({ id: 'a' }), ev({ id: 'b' })]
    expect(selectEvents(list, null)).toBe(list)
    expect(selectEvents(list, 'b')?.map((e) => e.id)).toEqual(['b'])
    expect(selectEvents(list, 'x')).toBeNull()
  })
})
