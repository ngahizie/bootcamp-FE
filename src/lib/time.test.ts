import { describe, expect, it } from 'vitest'

import {
  TIMEZONE_WIB,
  getNowMinutesWIB,
  getNowSecondsWIB,
  getNowTimeWIB,
  getTodayWIB,
  getWeekdayFromDateString,
  isValidDateString,
  isValidTimeString,
  minutesToTime,
  timeToMinutes,
} from '@/lib/time'

describe('time utilities (Asia/Jakarta)', () => {
  it('exposes Asia/Jakarta as default WIB timezone', () => {
    expect(TIMEZONE_WIB).toBe('Asia/Jakarta')
  })

  it('converts UTC timestamp across midnight boundary to WIB date and time', () => {
    // 2026-12-23T18:30:45Z === 2026-12-24 01:30:45 WIB
    const utcNight = new Date('2026-12-23T18:30:45Z')
    expect(getTodayWIB(utcNight)).toBe('2026-12-24')
    expect(getNowTimeWIB(utcNight)).toBe('01:30')
    expect(getNowMinutesWIB(utcNight)).toBe(90)
    expect(getNowSecondsWIB(utcNight)).toBe(90 * 60 + 45)
  })

  it('handles exact midnight WIB (17:00 UTC) without returning hour 24', () => {
    const midnightWib = new Date('2026-12-23T17:00:00Z')
    expect(getTodayWIB(midnightWib)).toBe('2026-12-24')
    expect(getNowTimeWIB(midnightWib)).toBe('00:00')
    expect(getNowMinutesWIB(midnightWib)).toBe(0)
    expect(getNowSecondsWIB(midnightWib)).toBe(0)
  })

  it('validates date strings strictly', () => {
    expect(isValidDateString('2026-12-23')).toBe(true)
    expect(isValidDateString('2024-02-29')).toBe(true) // kabisat
    expect(isValidDateString('2026-02-29')).toBe(false)
    expect(isValidDateString('2026-13-01')).toBe(false)
    expect(isValidDateString('23-12-2026')).toBe(false)
    expect(isValidDateString('2026-12-32')).toBe(false)
    expect(isValidDateString('')).toBe(false)
  })

  it('validates time strings strictly', () => {
    expect(isValidTimeString('00:00')).toBe(true)
    expect(isValidTimeString('09:30')).toBe(true)
    expect(isValidTimeString('23:59')).toBe(true)
    expect(isValidTimeString('24:00')).toBe(false)
    expect(isValidTimeString('12:60')).toBe(false)
    expect(isValidTimeString('9:30')).toBe(false)
    expect(isValidTimeString('ab:cd')).toBe(false)
  })

  it('converts HH:MM to minutes and back', () => {
    expect(timeToMinutes('00:00')).toBe(0)
    expect(timeToMinutes('09:15')).toBe(555)
    expect(timeToMinutes('23:59')).toBe(1439)

    expect(minutesToTime(0)).toBe('00:00')
    expect(minutesToTime(555)).toBe('09:15')
    expect(minutesToTime(1439)).toBe('23:59')
  })

  it('throws on invalid time or minutes conversion', () => {
    expect(() => timeToMinutes('25:00')).toThrow()
    expect(() => timeToMinutes('9:00')).toThrow()
    expect(() => minutesToTime(-1)).toThrow()
    expect(() => minutesToTime(1440)).toThrow()
    expect(() => minutesToTime(10.5)).toThrow()
  })

  it('returns correct weekday (0=Minggu..6=Sabtu) from YYYY-MM-DD', () => {
    expect(getWeekdayFromDateString('2026-12-20')).toBe(0) // Minggu
    expect(getWeekdayFromDateString('2026-12-21')).toBe(1) // Senin
    expect(getWeekdayFromDateString('2026-12-23')).toBe(3) // Rabu
    expect(getWeekdayFromDateString('2026-12-26')).toBe(6) // Sabtu
    expect(() => getWeekdayFromDateString('2026-02-30')).toThrow()
  })
})
