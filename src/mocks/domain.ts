import type { BookingStatus, Business, HolidayReason, Slot } from '@/api/types'
import { parseBlockedTimeRange } from '@/lib/storeOperational'

/**
 * Helper domain lokal untuk MSW mock sebelum utilitas FE-03 (`src/lib/{time,slot,phone,status}.ts`)
 * tersedia di branch main. Setelah FE-03 di-merge, file ini bisa diganti menjadi import dari `@/lib/*`.
 */

export const WIB_TIMEZONE = 'Asia/Jakarta'
export const SLOT_GRANULARITY_MINUTES = 15
export const BOOKING_BUFFER_MINUTES = 15
export const MAX_ACTIVE_BOOKINGS_PER_WA_PER_DATE = 3
export const BOOKING_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const BOOKING_CODE_LENGTH = 6

const WA_REGEX = /^628[0-9]{8,12}$/
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
const ALLOWED_GMAPS_HOSTS = new Set([
  'maps.google.com',
  'www.google.com',
  'google.com',
  'maps.app.goo.gl',
  'goo.gl',
])

export interface WibDateTime {
  date: string
  minutes: number
  weekday: number
}

export interface SlotCandidateBooking {
  tanggal: string
  jam_mulai: string
  jam_selesai: string
  status: BookingStatus
}

export interface GeneratedSlotsResult {
  is_holiday: boolean
  holiday_reason: HolidayReason
  slots: Slot[]
}

export function getNowWib(now: Date = new Date()): WibDateTime {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })

  const parts = formatter.formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00'

  const year = get('year')
  const month = get('month')
  const day = get('day')
  const hour = Number.parseInt(get('hour'), 10)
  const minute = Number.parseInt(get('minute'), 10)
  const date = `${year}-${month}-${day}`

  return {
    date,
    minutes: hour * 60 + minute,
    weekday: getWeekday(date),
  }
}

export function formatIsoWib(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const parts = formatter.formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00'

  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}+07:00`
}

export function isValidDateString(value: string): boolean {
  const match = DATE_REGEX.exec(value)
  if (!match) {
    return false
  }
  const year = Number.parseInt(match[1], 10)
  const month = Number.parseInt(match[2], 10)
  const day = Number.parseInt(match[3], 10)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

export function getWeekday(dateStr: string): number {
  const match = DATE_REGEX.exec(dateStr)
  if (!match) {
    return -1
  }
  const year = Number.parseInt(match[1], 10)
  const month = Number.parseInt(match[2], 10)
  const day = Number.parseInt(match[3], 10)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export function addDays(dateStr: string, days: number): string {
  const match = DATE_REGEX.exec(dateStr)
  if (!match) {
    return dateStr
  }
  const year = Number.parseInt(match[1], 10)
  const month = Number.parseInt(match[2], 10)
  const day = Number.parseInt(match[3], 10)
  const target = new Date(Date.UTC(year, month - 1, day + days))
  const y = String(target.getUTCFullYear()).padStart(4, '0')
  const m = String(target.getUTCMonth() + 1).padStart(2, '0')
  const d = String(target.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function timeToMinutes(hhmm: string): number | null {
  const match = TIME_REGEX.exec(hhmm)
  if (!match) {
    return null
  }
  const hours = Number.parseInt(match[1], 10)
  const minutes = Number.parseInt(match[2], 10)
  return hours * 60 + minutes
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function rangesOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && endA > startB
}

export function isActiveBookingStatus(status: BookingStatus): boolean {
  return status === 'menunggu' || status === 'sedang_dilayani'
}

export function getHolidayStatus(
  business: Pick<
    Business,
    'hari_libur_rutin' | 'tanggal_libur_khusus' | 'status_toko' | 'tutup_sampai_tanggal'
  >,
  tanggal: string,
  now: Date = new Date(),
): { is_holiday: boolean; holiday_reason: HolidayReason } {
  const todayWib = getNowWib(now).date
  const storeStatus = business.status_toko ?? 'open'
  const reopenDate = business.tutup_sampai_tanggal ?? null

  if (storeStatus === 'closing_after_queue' && tanggal === todayWib) {
    return { is_holiday: true, holiday_reason: 'special' }
  }
  if (storeStatus === 'closed') {
    if (reopenDate && tanggal < reopenDate) {
      return { is_holiday: true, holiday_reason: 'special' }
    }
    if (!reopenDate && tanggal === todayWib) {
      return { is_holiday: true, holiday_reason: 'special' }
    }
  }

  const weekday = getWeekday(tanggal)
  if (business.hari_libur_rutin.includes(weekday)) {
    return { is_holiday: true, holiday_reason: 'weekly' }
  }
  if (business.tanggal_libur_khusus.includes(tanggal)) {
    return { is_holiday: true, holiday_reason: 'special' }
  }
  return { is_holiday: false, holiday_reason: null }
}

export function generateSlots(
  business: Pick<
    Business,
    | 'jam_buka'
    | 'jam_tutup'
    | 'jam_istirahat_mulai'
    | 'jam_istirahat_selesai'
    | 'hari_libur_rutin'
    | 'tanggal_libur_khusus'
    | 'jam_slot_terblokir'
    | 'status_toko'
    | 'tutup_sampai_tanggal'
  >,
  durasiMenit: number,
  tanggal: string,
  bookings: SlotCandidateBooking[],
  now: Date = new Date(),
  granularityMinutes: number = SLOT_GRANULARITY_MINUTES,
  bufferMinutes: number = BOOKING_BUFFER_MINUTES,
): GeneratedSlotsResult {
  const holiday = getHolidayStatus(business, tanggal, now)
  if (holiday.is_holiday) {
    return { ...holiday, slots: [] }
  }

  const nowWib = getNowWib(now)
  if (tanggal < nowWib.date) {
    return { is_holiday: false, holiday_reason: null, slots: [] }
  }

  const openMin = timeToMinutes(business.jam_buka)
  const closeMin = timeToMinutes(business.jam_tutup)
  if (openMin === null || closeMin === null || closeMin <= openMin || durasiMenit <= 0) {
    return { is_holiday: false, holiday_reason: null, slots: [] }
  }

  const breakStart = business.jam_istirahat_mulai
    ? timeToMinutes(business.jam_istirahat_mulai)
    : null
  const breakEnd = business.jam_istirahat_selesai
    ? timeToMinutes(business.jam_istirahat_selesai)
    : null
  const hasBreak = breakStart !== null && breakEnd !== null && breakEnd > breakStart

  const activeRanges = bookings
    .filter((booking) => booking.tanggal === tanggal && isActiveBookingStatus(booking.status))
    .map((booking) => ({
      start: timeToMinutes(booking.jam_mulai),
      end: timeToMinutes(booking.jam_selesai),
    }))
    .filter(
      (range): range is { start: number; end: number } =>
        range.start !== null && range.end !== null,
    )

  const ceilToGranularity = (minutes: number): number =>
    Math.ceil(minutes / granularityMinutes) * granularityMinutes

  const blockedIntervals: Array<{ start: number; end: number }> = []
  if (hasBreak) {
    blockedIntervals.push({ start: breakStart, end: breakEnd })
  }
  for (const entry of business.jam_slot_terblokir ?? []) {
    const parsed = parseBlockedTimeRange(entry)
    if (parsed) {
      blockedIntervals.push(parsed)
    }
  }
  for (const range of activeRanges) {
    blockedIntervals.push(range)
  }

  const slots: Slot[] = []
  let cursor = openMin
  if (tanggal === nowWib.date) {
    cursor = Math.max(cursor, ceilToGranularity(nowWib.minutes + bufferMinutes))
  }

  while (cursor + durasiMenit <= closeMin) {
    const end = cursor + durasiMenit
    const overlapping = blockedIntervals.filter((range) =>
      rangesOverlap(cursor, end, range.start, range.end),
    )

    if (overlapping.length > 0) {
      const maxBlockedEnd = Math.max(...overlapping.map((range) => range.end))
      const jumped = ceilToGranularity(maxBlockedEnd)
      cursor = jumped > cursor ? jumped : cursor + granularityMinutes
      continue
    }

    slots.push({
      jam_mulai: minutesToTime(cursor),
      jam_selesai: minutesToTime(end),
    })
    cursor += granularityMinutes
  }

  return {
    is_holiday: false,
    holiday_reason: null,
    slots,
  }
}

export function normalizeWa(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '')
  if (!cleaned) {
    return null
  }

  let normalized = cleaned
  if (normalized.startsWith('+')) {
    normalized = normalized.slice(1)
  }
  if (normalized.startsWith('08')) {
    normalized = `62${normalized.slice(1)}`
  }

  if (!WA_REGEX.test(normalized)) {
    return null
  }

  return normalized
}

export function maskWa(normalized: string | null): string {
  if (!normalized) {
    return ''
  }
  const local = normalized.startsWith('62') ? `0${normalized.slice(2)}` : normalized
  if (local.length <= 8) {
    return `${local.slice(0, 2)}****${local.slice(-2)}`
  }
  const prefix = local.slice(0, 4)
  const suffix = local.slice(-4)
  return `${prefix}-****-${suffix}`
}

export function generateBookingCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = new Uint8Array(BOOKING_CODE_LENGTH)
    crypto.getRandomValues(bytes)
    let suffix = ''
    for (const byte of bytes) {
      suffix += BOOKING_CODE_ALPHABET[byte % BOOKING_CODE_ALPHABET.length]
    }
    const candidate = `INV-${suffix}`
    if (!existingCodes.has(candidate)) {
      return candidate
    }
  }
  throw new Error('Gagal membuat kode booking unik')
}

const VALID_TRANSITIONS: Record<BookingStatus, ReadonlyArray<BookingStatus>> = {
  menunggu: ['sedang_dilayani', 'batal'],
  sedang_dilayani: ['selesai', 'batal'],
  selesai: [],
  batal: [],
}

export function isValidStatusTransition(from: BookingStatus, to: BookingStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to)
}

export function isValidGmapsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:') {
      return false
    }
    return ALLOWED_GMAPS_HOSTS.has(parsed.hostname.toLowerCase())
  } catch {
    return false
  }
}

export function generateId(): string {
  return crypto.randomUUID()
}
