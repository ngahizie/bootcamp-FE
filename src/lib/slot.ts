import type { BookingStatus, Business, HolidayReason, Slot } from '@/api/types'
import { isActiveStatus } from '@/lib/status'
import {
  getNowSecondsWIB,
  getTodayWIB,
  getWeekdayFromDateString,
  isValidDateString,
  minutesToTime,
  timeToMinutes,
} from '@/lib/time'

export const SLOT_GRANULARITY_MINUTES = 15
export const DEFAULT_BOOKING_BUFFER_MINUTES = 15

export type SlotBusinessConfig = Pick<
  Business,
  | 'jam_buka'
  | 'jam_tutup'
  | 'jam_istirahat_mulai'
  | 'jam_istirahat_selesai'
  | 'hari_libur_rutin'
  | 'tanggal_libur_khusus'
>

export interface BookingInterval {
  jam_mulai: string
  jam_selesai: string
  status?: BookingStatus
}

export interface SlotGenerationOptions {
  granularityMinutes?: number
  bufferMinutes?: number
}

export interface ComputeSlotsResult {
  is_holiday: boolean
  holiday_reason: HolidayReason
  slots: Slot[]
}

/**
 * Rumus irisan rentang half-open `[startA, endA)` dan `[startB, endB)`.
 * Rentang yang bersinggungan tepat di ujung (mis. 09:30–10:00 dan 10:00–10:30) tidak beririsan.
 */
export function isOverlapping(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && endA > startB
}

function getHolidayReason(business: SlotBusinessConfig, date: string): HolidayReason {
  if (business.tanggal_libur_khusus.includes(date)) {
    return 'special'
  }
  const weekday = getWeekdayFromDateString(date)
  if (business.hari_libur_rutin.includes(weekday)) {
    return 'weekly'
  }
  return null
}

function overlapsBreak(start: number, end: number, breakRange: [number, number] | null): boolean {
  if (!breakRange) return false
  return isOverlapping(start, end, breakRange[0], breakRange[1])
}

function overlapsActiveBooking(
  start: number,
  end: number,
  bookings: readonly BookingInterval[],
): boolean {
  return bookings.some((booking) => {
    if (booking.status && !isActiveStatus(booking.status)) {
      return false
    }
    const bookingStart = timeToMinutes(booking.jam_mulai)
    const bookingEnd = timeToMinutes(booking.jam_selesai)
    return isOverlapping(start, end, bookingStart, bookingEnd)
  })
}

/**
 * Menghitung status libur dan daftar slot kosong untuk suatu usaha pada tanggal tertentu.
 * Selaras dengan `bootcamp-BE/internal/service/slot_engine.go`.
 */
export function computeSlots(
  business: SlotBusinessConfig,
  durasiMenit: number,
  tanggal: string,
  bookingsAktif: readonly BookingInterval[] = [],
  now: Date = new Date(),
  options: SlotGenerationOptions = {},
): ComputeSlotsResult {
  if (!isValidDateString(tanggal)) {
    throw new Error(`Format tanggal tidak valid: "${tanggal}". Gunakan YYYY-MM-DD.`)
  }
  if (!Number.isInteger(durasiMenit) || durasiMenit <= 0) {
    throw new Error(`Durasi layanan harus bilangan bulat positif: ${durasiMenit}`)
  }

  const granularity = options.granularityMinutes ?? SLOT_GRANULARITY_MINUTES
  const bufferMinutes = options.bufferMinutes ?? DEFAULT_BOOKING_BUFFER_MINUTES

  if (!Number.isInteger(granularity) || granularity <= 0) {
    throw new Error(`Granularitas slot harus bilangan bulat positif: ${granularity}`)
  }
  if (!Number.isInteger(bufferMinutes) || bufferMinutes < 0) {
    throw new Error(`Buffer booking tidak boleh negatif: ${bufferMinutes}`)
  }

  const openMinutes = timeToMinutes(business.jam_buka)
  const closeMinutes = timeToMinutes(business.jam_tutup)
  if (openMinutes >= closeMinutes) {
    throw new Error(
      `jam_buka (${business.jam_buka}) harus sebelum jam_tutup (${business.jam_tutup}).`,
    )
  }

  const hasBreakStart = business.jam_istirahat_mulai !== null
  const hasBreakEnd = business.jam_istirahat_selesai !== null
  if (hasBreakStart !== hasBreakEnd) {
    throw new Error('Jam istirahat mulai dan selesai harus keduanya terisi atau keduanya kosong.')
  }

  let breakRange: [number, number] | null = null
  if (business.jam_istirahat_mulai !== null && business.jam_istirahat_selesai !== null) {
    const breakStart = timeToMinutes(business.jam_istirahat_mulai)
    const breakEnd = timeToMinutes(business.jam_istirahat_selesai)
    if (breakStart >= breakEnd) {
      throw new Error(
        `Jam istirahat tidak valid: ${business.jam_istirahat_mulai}-${business.jam_istirahat_selesai}.`,
      )
    }
    breakRange = [breakStart, breakEnd]
  }

  const holidayReason = getHolidayReason(business, tanggal)
  if (holidayReason !== null) {
    return {
      is_holiday: true,
      holiday_reason: holidayReason,
      slots: [],
    }
  }

  const todayWIB = getTodayWIB(now)
  if (tanggal < todayWIB) {
    return {
      is_holiday: false,
      holiday_reason: null,
      slots: [],
    }
  }

  const isToday = tanggal === todayWIB
  const thresholdSeconds = isToday ? getNowSecondsWIB(now) + bufferMinutes * 60 : 0

  const slots: Slot[] = []
  for (let start = openMinutes; start + durasiMenit <= closeMinutes; start += granularity) {
    const end = start + durasiMenit
    if (overlapsBreak(start, end, breakRange)) continue
    if (overlapsActiveBooking(start, end, bookingsAktif)) continue
    if (isToday && start * 60 < thresholdSeconds) continue

    slots.push({
      jam_mulai: minutesToTime(start),
      jam_selesai: minutesToTime(end),
    })
  }

  return {
    is_holiday: false,
    holiday_reason: null,
    slots,
  }
}

/**
 * Menghasilkan daftar slot kosong (`Slot[]`) untuk layanan dengan durasi tertentu pada tanggal WIB.
 */
export function generateSlots(
  business: SlotBusinessConfig,
  durasiMenit: number,
  tanggal: string,
  bookingsAktif: readonly BookingInterval[] = [],
  now: Date = new Date(),
  options: SlotGenerationOptions = {},
): Slot[] {
  return computeSlots(business, durasiMenit, tanggal, bookingsAktif, now, options).slots
}
