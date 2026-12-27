import type { BookingMode, CancelReason } from '@/api/types'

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
