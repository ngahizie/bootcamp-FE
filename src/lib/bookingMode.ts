import type { BookingMode, CancelReason } from '@/api/types'
import { addDaysToYmd, getNowTimeWIB, getTodayWIB, TIMEZONE_WIB } from '@/lib/time'

export const AUTO_EXPIRE_MS = 15 * 60_000

export const AUTO_EXPIRE_REASON_TEXT =
  'Otomatis dibatalkan karena tidak hadir / belum dikonfirmasi dalam 15 menit'

export function isTableCapacityBusiness(business?: {
  category?: string | null
  booking_mode?: BookingMode
}): boolean {
  if (!business) {
    return false
  }
  return business.booking_mode === 'table_capacity' || business.category === 'restaurant-cafe'
}

export function getCancelReasonLabel(reason?: CancelReason | null): string | null {
  switch (reason) {
    case 'auto_expired_15m':
      return AUTO_EXPIRE_REASON_TEXT
    case 'store_closed':
      return 'Dibatalkan karena toko tutup'
    case 'owner_cancel':
      return 'Dibatalkan oleh pemilik usaha'
    case 'customer_cancel':
      return 'Dibatalkan oleh pelanggan'
    default:
      return null
  }
}

export function getRemainingSecondsUntil(
  expiresAt?: string | null,
  nowMs: number = Date.now(),
): number {
  if (!expiresAt) {
    return 0
  }
  const targetMs = Date.parse(expiresAt)
  if (!Number.isFinite(targetMs)) {
    return 0
  }
  return Math.max(0, Math.ceil((targetMs - nowMs) / 1000))
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

const checkInDeadlineDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: TIMEZONE_WIB,
})

/**
 * Menampilkan batas check-in sebagai jam WIB, bukan hitungan menit:detik.
 * Contoh: `"18:15 WIB"`, `"Besok 10:15 WIB"`, `"30 Des 10:15 WIB"`.
 */
export function formatCheckInDeadline(expiresAt: string, now: Date = new Date()): string {
  const expires = new Date(expiresAt)
  if (Number.isNaN(expires.getTime())) {
    return ''
  }

  const deadlineDate = getTodayWIB(expires)
  const deadlineTime = getNowTimeWIB(expires)
  const today = getTodayWIB(now)

  if (deadlineDate === today) {
    return `${deadlineTime} WIB`
  }
  if (deadlineDate === addDaysToYmd(today, 1)) {
    return `Besok ${deadlineTime} WIB`
  }
  return `${checkInDeadlineDateFormatter.format(expires)} ${deadlineTime} WIB`
}
