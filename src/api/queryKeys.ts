import type { AdminBookingStatusFilter, PublicDirectoryParams } from './types'

export const queryKeys = {
  publicBusinesses: (params: PublicDirectoryParams = {}) =>
    ['public', 'businesses', params] as const,
  business: (slug: string) => ['business', slug] as const,
  slots: (slug: string, serviceId: string, date: string) =>
    ['slots', slug, serviceId, date] as const,
  ticket: (kodeBooking: string) => ['ticket', kodeBooking] as const,
  customerBookings: ['public', 'customers', 'bookings'] as const,
  authMe: ['auth', 'me'] as const,
  adminBookings: (date?: string, status?: AdminBookingStatusFilter) =>
    ['admin', 'bookings', { date: date ?? null, status: status ?? 'all' }] as const,
  adminServices: ['admin', 'services'] as const,
  adminBusiness: ['admin', 'business'] as const,
}
