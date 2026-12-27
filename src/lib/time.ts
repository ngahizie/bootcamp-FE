export const TIMEZONE_WIB = 'Asia/Jakarta'

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_PATTERN = /^(\d{2}):(\d{2})$/

const wibDatePartsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE_WIB,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const wibTimePartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE_WIB,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function getPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((part) => part.type === type)?.value ?? ''
}

function getWibClockParts(now: Date = new Date()): {
  hour: number
  minute: number
  second: number
} {
  const parts = wibTimePartsFormatter.formatToParts(now)
  // Sebagian implementasi ICU mengembalikan "24" untuk tengah malam; normalisasi ke 0.
  const rawHour = Number(getPart(parts, 'hour'))
  return {
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(getPart(parts, 'minute')),
    second: Number(getPart(parts, 'second')),
  }
}

/**
 * Mengembalikan tanggal hari ini dalam zona waktu Asia/Jakarta (format `YYYY-MM-DD`).
 */
export function getTodayWIB(now: Date = new Date()): string {
  const parts = wibDatePartsFormatter.formatToParts(now)
  const year = getPart(parts, 'year')
  const month = getPart(parts, 'month')
  const day = getPart(parts, 'day')
  return `${year}-${month}-${day}`
}

/**
 * Mengembalikan jam saat ini dalam zona waktu Asia/Jakarta (format `HH:MM`).
 */
export function getNowTimeWIB(now: Date = new Date()): string {
  const { hour, minute } = getWibClockParts(now)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/**
 * Mengembalikan jumlah menit sejak 00:00 pada zona waktu Asia/Jakarta.
 */
export function getNowMinutesWIB(now: Date = new Date()): number {
  const { hour, minute } = getWibClockParts(now)
  return hour * 60 + minute
}

/**
 * Mengembalikan jumlah detik sejak 00:00 pada zona waktu Asia/Jakarta.
 */
export function getNowSecondsWIB(now: Date = new Date()): number {
  const { hour, minute, second } = getWibClockParts(now)
  return hour * 3600 + minute * 60 + second
}

/**
 * Memvalidasi format tanggal `YYYY-MM-DD` dan memastikan tanggal kalender nyata.
 */
export function isValidDateString(value: string): boolean {
  const match = DATE_PATTERN.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const parsed = new Date(Date.UTC(year, month - 1, day))

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

/**
 * Memvalidasi format jam 24-jam ketat `HH:MM` (00:00 sampai 23:59).
 */
export function isValidTimeString(value: string): boolean {
  const match = TIME_PATTERN.exec(value)
  if (!match) return false

  const hour = Number(match[1])
  const minute = Number(match[2])
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59
}

/**
 * Mengubah string `HH:MM` menjadi jumlah menit sejak 00:00.
 */
export function timeToMinutes(value: string): number {
  if (!isValidTimeString(value)) {
    throw new Error(`Format jam tidak valid: "${value}". Gunakan HH:MM 24-jam.`)
  }
  const [hourStr, minuteStr] = value.split(':')
  return Number(hourStr) * 60 + Number(minuteStr)
}

/**
 * Mengubah jumlah menit sejak 00:00 (0..1439) menjadi string `HH:MM`.
 */
export function minutesToTime(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) {
    throw new Error(`Nilai menit tidak valid: ${minutes}. Harus bilangan bulat 0 sampai 1439.`)
  }
  const hour = Math.floor(minutes / 60)
  const minute = minutes % 60
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/**
 * Mengembalikan hari dalam minggu (0 = Minggu .. 6 = Sabtu) untuk tanggal `YYYY-MM-DD`.
 * Menggunakan UTC agar tidak bergeser oleh timezone lokal browser.
 */
export function getWeekdayFromDateString(date: string): number {
  if (!isValidDateString(date)) {
    throw new Error(`Format tanggal tidak valid: "${date}". Gunakan YYYY-MM-DD.`)
  }
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/**
 * Menggeser tanggal `YYYY-MM-DD` sebanyak `offsetDays` hari menggunakan UTC.
 */
export function addDaysToYmd(date: string, offsetDays: number): string {
  if (!isValidDateString(date)) {
    return getTodayWIB()
  }
  const [year, month, day] = date.split('-').map(Number)
  const next = new Date(Date.UTC(year, month - 1, day + offsetDays))
  const y = String(next.getUTCFullYear()).padStart(4, '0')
  const m = String(next.getUTCMonth() + 1).padStart(2, '0')
  const d = String(next.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
