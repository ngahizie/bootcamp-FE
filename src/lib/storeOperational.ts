import type { Business, StoreOperationalStatus } from '@/api/types'
import { getTodayWIB, isValidTimeString, timeToMinutes } from '@/lib/time'

export const MOCK_DB_KEY = 'bootcamp_mock_db_v2'

export function addDaysToYmd(baseYmd: string, offsetDays: number): string {
  const [year, month, day] = baseYmd.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + offsetDays))
  const y = String(date.getUTCFullYear()).padStart(4, '0')
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getWeekdayFromYmd(ymd: string): number {
  const [year, month, day] = ymd.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export interface StoreAvailabilitySummary {
  status: StoreOperationalStatus
  isClosedToday: boolean
  isAcceptingBookingsToday: boolean
  badgeLabel: string
  detailLabel: string
  reopenDate: string | null
}

export function evaluateStoreAvailability(
  business: Pick<
    Business,
    'status_toko' | 'tutup_sampai_tanggal' | 'hari_libur_rutin' | 'tanggal_libur_khusus'
  >,
  todayYmd: string = getTodayWIB(),
): StoreAvailabilitySummary {
  const status: StoreOperationalStatus = business.status_toko ?? 'open'
  const reopenDate = business.tutup_sampai_tanggal ?? null
  const tomorrow = addDaysToYmd(todayYmd, 1)
  const dayAfterTomorrow = addDaysToYmd(todayYmd, 2)

  if (status === 'closing_after_queue') {
    return {
      status,
      isClosedToday: true,
      isAcceptingBookingsToday: false,
      badgeLabel: 'Tutup Pesanan',
      detailLabel: 'Tidak menerima pesanan baru • menyelesaikan antrean terakhir',
      reopenDate,
    }
  }

  if (status === 'closed') {
    if (reopenDate && reopenDate > todayYmd) {
      if (reopenDate === tomorrow) {
        return {
          status,
          isClosedToday: true,
          isAcceptingBookingsToday: false,
          badgeLabel: 'Tutup • Buka Besok',
          detailLabel: 'Toko sedang tutup dan dijadwalkan buka kembali besok',
          reopenDate,
        }
      }
      if (reopenDate === dayAfterTomorrow) {
        return {
          status,
          isClosedToday: true,
          isAcceptingBookingsToday: false,
          badgeLabel: 'Tutup • Buka Lusa',
          detailLabel: 'Toko sedang tutup dan dijadwalkan buka kembali lusa',
          reopenDate,
        }
      }
      return {
        status,
        isClosedToday: true,
        isAcceptingBookingsToday: false,
        badgeLabel: 'Tutup Sementara',
        detailLabel: `Toko tutup sementara hingga ${reopenDate}`,
        reopenDate,
      }
    }

    return {
      status,
      isClosedToday: true,
      isAcceptingBookingsToday: false,
      badgeLabel: 'Tutup',
      detailLabel: 'Toko sedang tutup dan tidak menerima pesanan',
      reopenDate: null,
    }
  }

  const weekday = getWeekdayFromYmd(todayYmd)
  if ((business.hari_libur_rutin ?? []).includes(weekday)) {
    return {
      status: 'closed',
      isClosedToday: true,
      isAcceptingBookingsToday: false,
      badgeLabel: 'Libur Rutin',
      detailLabel: 'Hari ini merupakan jadwal libur rutin usaha',
      reopenDate: null,
    }
  }

  if ((business.tanggal_libur_khusus ?? []).includes(todayYmd)) {
    return {
      status: 'closed',
      isClosedToday: true,
      isAcceptingBookingsToday: false,
      badgeLabel: 'Libur',
      detailLabel: 'Usaha sedang libur pada tanggal hari ini',
      reopenDate: null,
    }
  }

  return {
    status: 'open',
    isClosedToday: false,
    isAcceptingBookingsToday: true,
    badgeLabel: 'Buka',
    detailLabel: 'Toko buka dan menerima booking online & manual',
    reopenDate: null,
  }
}

export function readStoredBusinessesMap(): Record<string, Business> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(MOCK_DB_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as { businesses?: Business[] }
    if (!Array.isArray(parsed.businesses)) return {}
    const map: Record<string, Business> = {}
    for (const biz of parsed.businesses) {
      if (biz && typeof biz.slug === 'string') {
        map[biz.slug] = biz
      }
    }
    return map
  } catch {
    return {}
  }
}

export function parseBlockedTimeRange(entry: string): { start: number; end: number } | null {
  const trimmed = entry.trim()
  if (!trimmed) return null

  if (trimmed.includes('-')) {
    const [rawStart, rawEnd] = trimmed.split('-', 2)
    if (!rawStart || !rawEnd) return null
    const startTrim = rawStart.trim()
    const endTrim = rawEnd.trim()
    if (!isValidTimeString(startTrim) || !isValidTimeString(endTrim)) return null
    const start = timeToMinutes(startTrim)
    const end = timeToMinutes(endTrim)
    if (end <= start) return null
    return { start, end }
  }

  if (!isValidTimeString(trimmed)) return null
  const start = timeToMinutes(trimmed)
  return { start, end: start + 15 }
}

export function formatBlockedTimeRange(entry: string): string {
  const range = parseBlockedTimeRange(entry)
  if (!range) return entry
  const toHhMm = (totalMin: number) =>
    `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`
  return `${toHhMm(range.start)}–${toHhMm(range.end)}`
}
