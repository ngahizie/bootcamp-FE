import { describe, expect, it } from 'vitest'
import {
  AUTO_EXPIRE_REASON_TEXT,
  formatCheckInDeadline,
  formatCountdownMMSS,
  getCancelReasonLabel,
  getRemainingSecondsUntil,
  isTableCapacityBusiness,
} from './bookingMode'

describe('bookingMode helpers', () => {
  it('detects table_capacity businesses by booking_mode or restaurant-cafe category', () => {
    expect(isTableCapacityBusiness(undefined)).toBe(false)
    expect(isTableCapacityBusiness({ category: 'barber-salon', booking_mode: 'time_slot' })).toBe(
      false,
    )
    expect(isTableCapacityBusiness({ category: 'restaurant-cafe' })).toBe(true)
    expect(isTableCapacityBusiness({ category: 'umkm', booking_mode: 'table_capacity' })).toBe(true)
  })

  it('returns Indonesian cancel reason labels including auto_expired_15m', () => {
    expect(getCancelReasonLabel('auto_expired_15m')).toBe(AUTO_EXPIRE_REASON_TEXT)
    expect(getCancelReasonLabel('owner_cancel')).toBe('Dibatalkan oleh pemilik usaha')
    expect(getCancelReasonLabel('store_closed')).toBe('Dibatalkan karena toko tutup')
    expect(getCancelReasonLabel(null)).toBeNull()
  })

  it('computes remaining seconds and formats mm:ss countdown', () => {
    const now = Date.parse('2026-12-27T10:00:00.000Z')
    expect(getRemainingSecondsUntil('2026-12-27T10:05:00.000Z', now)).toBe(300)
    expect(getRemainingSecondsUntil('2026-12-27T09:59:50.000Z', now)).toBe(0)
    expect(getRemainingSecondsUntil(null, now)).toBe(0)
    expect(formatCountdownMMSS(300)).toBe('05:00')
    expect(formatCountdownMMSS(65)).toBe('01:05')
    expect(formatCountdownMMSS(0)).toBe('00:00')
  })

  it('formats check-in deadline as WIB clock time instead of mm:ss', () => {
    const now = new Date('2026-12-29T10:00:00.000Z')
    expect(formatCheckInDeadline('2026-12-29T11:15:00.000Z', now)).toBe('18:15 WIB')
    expect(formatCheckInDeadline('2026-12-30T03:15:00.000Z', now)).toBe('Besok 10:15 WIB')
    expect(formatCheckInDeadline('2026-12-31T03:15:00.000Z', now)).toBe('31 Des 10:15 WIB')
  })
})
