import { describe, expect, it } from 'vitest'

import { computeSlots, generateSlots, isOverlapping, type SlotBusinessConfig } from '@/lib/slot'

// Buka 09:00-20:00, istirahat 12:00-13:00, libur rutin Senin (1), libur khusus 2026-12-25.
const baseBusiness: SlotBusinessConfig = {
  jam_buka: '09:00',
  jam_tutup: '20:00',
  jam_istirahat_mulai: '12:00',
  jam_istirahat_selesai: '13:00',
  hari_libur_rutin: [1],
  tanggal_libur_khusus: ['2026-12-25'],
}

// Rabu 2026-12-23; now diset sehari sebelumnya 08:00 WIB agar buffer tidak mengganggu.
const futureDate = '2026-12-23'
const dayBeforeNow = new Date('2026-12-22T01:00:00Z') // 08:00 WIB

describe('slot utilities', () => {
  it('checks half-open overlap accurately', () => {
    expect(isOverlapping(540, 570, 570, 600)).toBe(false) // 09:00-09:30 & 09:30-10:00
    expect(isOverlapping(570, 600, 540, 570)).toBe(false)
    expect(isOverlapping(540, 585, 570, 600)).toBe(true) // 09:00-09:45 & 09:30-10:00
    expect(isOverlapping(540, 600, 555, 585)).toBe(true) // berisi penuh
  })

  it('generates 15-minute candidates and respects closing boundary for 45-minute service', () => {
    const slots = generateSlots(baseBusiness, 45, futureDate, [], dayBeforeNow)

    expect(slots[0]).toEqual({ jam_mulai: '09:00', jam_selesai: '09:45' })
    expect(slots[1]).toEqual({ jam_mulai: '09:15', jam_selesai: '10:00' })
    expect(slots.at(-1)).toEqual({ jam_mulai: '19:15', jam_selesai: '20:00' })
    expect(slots.some((s) => s.jam_mulai === '19:30')).toBe(false)
  })

  it('excludes slots overlapping break time while allowing exact boundaries', () => {
    const slots = generateSlots(baseBusiness, 45, futureDate, [], dayBeforeNow)
    const starts = new Set(slots.map((s) => s.jam_mulai))

    expect(starts.has('11:15')).toBe(true) // 11:15-12:00 tepat sebelum istirahat
    expect(starts.has('11:30')).toBe(false) // 11:30-12:15 memotong istirahat
    expect(starts.has('12:00')).toBe(false)
    expect(starts.has('12:45')).toBe(false)
    expect(starts.has('13:00')).toBe(true) // 13:00-13:45 tepat sesudah istirahat
  })

  it('supports business without break time', () => {
    const noBreak: SlotBusinessConfig = {
      ...baseBusiness,
      jam_istirahat_mulai: null,
      jam_istirahat_selesai: null,
    }
    const slots = generateSlots(noBreak, 30, futureDate, [], dayBeforeNow)
    expect(slots.some((s) => s.jam_mulai === '12:00')).toBe(true)
    expect(slots.some((s) => s.jam_mulai === '12:30')).toBe(true)
  })

  it('blocks slots overlapping menunggu/sedang_dilayani and ignores selesai/batal', () => {
    const slots = generateSlots(
      baseBusiness,
      45,
      futureDate,
      [
        { jam_mulai: '10:00', jam_selesai: '10:30', status: 'menunggu' },
        { jam_mulai: '14:00', jam_selesai: '14:30', status: 'sedang_dilayani' },
        { jam_mulai: '15:00', jam_selesai: '15:45', status: 'batal' },
        { jam_mulai: '16:00', jam_selesai: '16:45', status: 'selesai' },
        { jam_mulai: '17:00', jam_selesai: '17:30' }, // tanpa status dianggap aktif
      ],
      dayBeforeNow,
    )
    const starts = new Set(slots.map((s) => s.jam_mulai))

    expect(starts.has('09:15')).toBe(true) // 09:15-10:00 tepat menyentuh
    expect(starts.has('09:30')).toBe(false) // 09:30-10:15 bentrok
    expect(starts.has('10:00')).toBe(false)
    expect(starts.has('10:30')).toBe(true) // 10:30-11:15 bebas

    expect(starts.has('13:30')).toBe(false) // bentrok sedang_dilayani
    expect(starts.has('14:30')).toBe(true)

    expect(starts.has('15:00')).toBe(true) // batal tidak memblokir
    expect(starts.has('16:00')).toBe(true) // selesai tidak memblokir
    expect(starts.has('17:00')).toBe(false) // tanpa status memblokir
  })

  it('returns empty slots for weekly and special holidays, preferring special reason', () => {
    const weekly = computeSlots(baseBusiness, 30, '2026-12-21', [], dayBeforeNow) // Senin
    expect(weekly).toEqual({ is_holiday: true, holiday_reason: 'weekly', slots: [] })

    const special = computeSlots(baseBusiness, 30, '2026-12-25', [], dayBeforeNow)
    expect(special).toEqual({ is_holiday: true, holiday_reason: 'special', slots: [] })

    const bothBusiness: SlotBusinessConfig = {
      ...baseBusiness,
      tanggal_libur_khusus: ['2026-12-21'],
    }
    const both = computeSlots(bothBusiness, 30, '2026-12-21', [], dayBeforeNow)
    expect(both.holiday_reason).toBe('special')
  })

  it('returns empty slots for past dates in WIB', () => {
    const result = computeSlots(
      baseBusiness,
      30,
      '2026-12-21',
      [],
      new Date('2026-12-22T01:00:00Z'),
    )
    expect(result.is_holiday).toBe(true) // Senin

    const pastOpenDay = computeSlots(
      baseBusiness,
      30,
      '2026-12-22',
      [],
      new Date('2026-12-23T01:00:00Z'), // 23 Des 08:00 WIB
    )
    expect(pastOpenDay).toEqual({ is_holiday: false, holiday_reason: null, slots: [] })
  })

  it('filters past slots today in WIB including exact buffer and seconds', () => {
    // 2026-12-23 10:00:00 WIB -> buffer 15 menit => minimal 10:15
    const exactTenWib = new Date('2026-12-23T03:00:00Z')
    const slotsExact = generateSlots(baseBusiness, 30, futureDate, [], exactTenWib)
    expect(slotsExact[0]?.jam_mulai).toBe('10:15')

    // 2026-12-23 10:00:01 WIB -> minimal > 10:15:01 => 10:30
    const oneSecPastTenWib = new Date('2026-12-23T03:00:01Z')
    const slotsAfterSec = generateSlots(baseBusiness, 30, futureDate, [], oneSecPastTenWib)
    expect(slotsAfterSec[0]?.jam_mulai).toBe('10:30')

    // Buffer 0 menit pada 10:05 WIB -> 10:00 terbuang, 10:15 tetap tersedia
    const tenZeroFiveWib = new Date('2026-12-23T03:05:00Z')
    const slotsNoBuffer = generateSlots(baseBusiness, 30, futureDate, [], tenZeroFiveWib, {
      bufferMinutes: 0,
    })
    expect(slotsNoBuffer[0]?.jam_mulai).toBe('10:15')
  })

  it('throws on invalid inputs and inconsistent business config', () => {
    expect(() => generateSlots(baseBusiness, 30, '2026-02-30', [], dayBeforeNow)).toThrow()
    expect(() => generateSlots(baseBusiness, 0, futureDate, [], dayBeforeNow)).toThrow()
    expect(() =>
      generateSlots(baseBusiness, 30, futureDate, [], dayBeforeNow, { granularityMinutes: 0 }),
    ).toThrow()
    expect(() =>
      generateSlots(baseBusiness, 30, futureDate, [], dayBeforeNow, { bufferMinutes: -1 }),
    ).toThrow()
    expect(() =>
      generateSlots(
        { ...baseBusiness, jam_buka: '20:00', jam_tutup: '09:00' },
        30,
        futureDate,
        [],
        dayBeforeNow,
      ),
    ).toThrow()
    expect(() =>
      generateSlots(
        { ...baseBusiness, jam_istirahat_mulai: '12:00', jam_istirahat_selesai: null },
        30,
        futureDate,
        [],
        dayBeforeNow,
      ),
    ).toThrow()
    expect(() =>
      generateSlots(
        { ...baseBusiness, jam_istirahat_mulai: '13:00', jam_istirahat_selesai: '12:00' },
        30,
        futureDate,
        [],
        dayBeforeNow,
      ),
    ).toThrow()
  })
})
