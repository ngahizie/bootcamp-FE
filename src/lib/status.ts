import type { BookingStatus } from '@/api/types'

export const BOOKING_STATUS_TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> =
  {
    menunggu: ['sedang_dilayani', 'batal'],
    sedang_dilayani: ['selesai', 'batal'],
    selesai: [],
    batal: [],
  }

export interface BookingStatusMeta {
  label: string
  badgeClass: string
  dotClass: string
}

export const BOOKING_STATUS_META: Readonly<Record<BookingStatus, BookingStatusMeta>> = {
  menunggu: {
    label: 'Menunggu',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  sedang_dilayani: {
    label: 'Sedang Dilayani',
    badgeClass:
      'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    dotClass: 'bg-blue-500',
  },
  selesai: {
    label: 'Selesai',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  batal: {
    label: 'Batal',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
  },
}

/**
 * Mengembalikan daftar status tujuan yang diizinkan dari status saat ini.
 */
export function getAllowedTransitions(from: BookingStatus): readonly BookingStatus[] {
  return BOOKING_STATUS_TRANSITIONS[from]
}

/**
 * Memeriksa apakah transisi status `from -> to` valid menurut state machine domain.
 */
export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return BOOKING_STATUS_TRANSITIONS[from].includes(to)
}

/**
 * Status aktif adalah status yang mengunci slot (`menunggu` atau `sedang_dilayani`).
 */
export function isActiveStatus(status: BookingStatus): boolean {
  return status === 'menunggu' || status === 'sedang_dilayani'
}

/**
 * Status akhir adalah status yang tidak dapat berpindah lagi (`selesai` atau `batal`).
 */
export function isTerminalStatus(status: BookingStatus): boolean {
  return status === 'selesai' || status === 'batal'
}

/**
 * Mengembalikan label Bahasa Indonesia untuk suatu status booking.
 */
export function getStatusLabel(status: BookingStatus): string {
  return BOOKING_STATUS_META[status].label
}

/**
 * Mengembalikan class Tailwind badge untuk suatu status booking.
 */
export function getStatusBadgeClass(status: BookingStatus): string {
  return BOOKING_STATUS_META[status].badgeClass
}
