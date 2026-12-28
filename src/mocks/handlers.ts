import { delay, http, HttpResponse } from 'msw'
import type {
  AdminBooking,
  AdminService,
  BackendErrorCode,
  BookingStatus,
  Business,
  CustomerBookingItem,
  DailySummary,
  PublicDirectoryBusiness,
  Service,
  StoreOperationalStatus,
  StoreStatusAction,
} from '@/api/types'
import { parseBlockedTimeRange } from '@/lib/storeOperational'
import { AUTO_EXPIRE_MS, isTableCapacityBusiness } from '@/lib/bookingMode'
import { UMKM_DIRECTORY, calculateDistanceKm } from '@/data/umkmDirectory'
import {
  getAuthenticatedContext,
  getDb,
  saveDb,
  SESSION_TTL_SECONDS,
  type MockBooking,
  type MockDatabase,
  type MockService,
} from './db'
import {
  addDays,
  BOOKING_BUFFER_MINUTES,
  formatIsoWib,
  generateBookingCode,
  generateId,
  generateSlots,
  getHolidayStatus,
  getNowWib,
  isActiveBookingStatus,
  isValidDateString,
  isValidGmapsUrl,
  isValidStatusTransition,
  maskWa,
  MAX_ACTIVE_BOOKINGS_PER_WA_PER_DATE,
  minutesToTime,
  normalizeWa,
  rangesOverlap,
  timeToMinutes,
  WIB_TIMEZONE,
} from './domain'

const MIN_MOCK_DELAY_MS = 200
const MAX_MOCK_DELAY_MS = 500

let mockDelayEnabled = true

export function setMockDelayEnabled(enabled: boolean): void {
  mockDelayEnabled = enabled
}

async function maybeDelay(): Promise<void> {
  if (!mockDelayEnabled) {
    return
  }
  const ms =
    MIN_MOCK_DELAY_MS + Math.floor(Math.random() * (MAX_MOCK_DELAY_MS - MIN_MOCK_DELAY_MS + 1))
  await delay(ms)
}

function ok<T>(data: T, status = 200, headers?: HeadersInit) {
  return HttpResponse.json({ success: true, data }, { status, headers })
}

function fail(
  status: number,
  code: BackendErrorCode,
  message: string,
  details?: Record<string, unknown>,
  headers?: HeadersInit,
) {
  return HttpResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status, headers },
  )
}

function countActiveTableBookings(db: MockDatabase, serviceId: string, tanggal: string): number {
  return db.bookings.filter(
    (item) =>
      item.service_id === serviceId &&
      item.tanggal === tanggal &&
      isActiveBookingStatus(item.status),
  ).length
}

function computeBookingExpiresAt(tanggal: string, jamMulai: string, nowMs: number): string {
  const arrivalMs = Date.parse(`${tanggal}T${jamMulai}:00+07:00`)
  const baseMs = Number.isFinite(arrivalMs) ? Math.max(nowMs, arrivalMs) : nowMs
  return new Date(baseMs + AUTO_EXPIRE_MS).toISOString()
}

function expireOverdueBookings(db: MockDatabase, now: Date = new Date()): boolean {
  const nowMs = now.getTime()
  const nowIso = formatIsoWib(now)
  let changed = false

  for (const booking of db.bookings) {
    if (booking.status === 'menunggu' && booking.expires_at) {
      const expiresMs = Date.parse(booking.expires_at)
      if (Number.isFinite(expiresMs) && expiresMs <= nowMs) {
        booking.status = 'batal'
        booking.cancel_reason = 'auto_expired_15m'
        booking.updated_at = nowIso
        changed = true
      }
    }
  }

  if (changed) {
    saveDb(db)
  }
  return changed
}

function toPublicService(service: MockService, availableTables?: number): Service {
  return {
    id: service.id,
    nama_layanan: service.nama_layanan,
    harga: service.harga,
    durasi_menit: service.durasi_menit,
    ...(service.total_tables !== undefined ? { total_tables: service.total_tables } : {}),
    ...(service.max_guests !== undefined ? { max_guests: service.max_guests } : {}),
    ...(availableTables !== undefined ? { available_tables: availableTables } : {}),
  }
}

function toAdminService(service: MockService, availableTables?: number): AdminService {
  return {
    id: service.id,
    nama_layanan: service.nama_layanan,
    harga: service.harga,
    durasi_menit: service.durasi_menit,
    is_active: service.is_active,
    ...(service.total_tables !== undefined ? { total_tables: service.total_tables } : {}),
    ...(service.max_guests !== undefined ? { max_guests: service.max_guests } : {}),
    ...(availableTables !== undefined ? { available_tables: availableTables } : {}),
    created_at: service.created_at,
    updated_at: service.updated_at,
  }
}

function toAdminBooking(booking: MockBooking, db: MockDatabase): AdminBooking {
  const service = db.services.find((item) => item.id === booking.service_id)
  return {
    id: booking.id,
    kode_booking: booking.kode_booking,
    tanggal: booking.tanggal,
    jam_mulai: booking.jam_mulai,
    jam_selesai: booking.jam_selesai,
    nama_pelanggan: booking.nama_pelanggan,
    no_wa: booking.no_wa,
    catatan: booking.catatan,
    status: booking.status,
    sumber: booking.sumber,
    booking_mode: booking.booking_mode ?? 'time_slot',
    jumlah_tamu: booking.jumlah_tamu ?? null,
    expires_at: booking.expires_at ?? null,
    cancel_reason: booking.cancel_reason ?? null,
    service: service
      ? toPublicService(service)
      : {
          id: booking.service_id,
          nama_layanan: 'Layanan',
          harga: 0,
          durasi_menit: 30,
        },
    created_at: booking.created_at,
    updated_at: booking.updated_at,
  }
}

function sortBookings(a: MockBooking, b: MockBooking): number {
  if (a.jam_mulai !== b.jam_mulai) {
    return a.jam_mulai.localeCompare(b.jam_mulai)
  }
  if (a.created_at !== b.created_at) {
    return a.created_at.localeCompare(b.created_at)
  }
  return a.id.localeCompare(b.id)
}

function hasUnknownKeys(obj: Record<string, unknown>, allowedKeys: ReadonlySet<string>): string[] {
  return Object.keys(obj).filter((key) => !allowedKeys.has(key))
}

async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> {
  try {
    const raw = (await request.json()) as unknown
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return {
        ok: false,
        response: fail(400, 'VALIDATION_ERROR', 'Body JSON harus berupa objek'),
      }
    }
    return { ok: true, data: raw as Record<string, unknown> }
  } catch {
    return {
      ok: false,
      response: fail(400, 'VALIDATION_ERROR', 'Format JSON tidak valid'),
    }
  }
}

function validateAndComputeBookingSlot(
  db: MockDatabase,
  business: Business,
  params: {
    serviceId: string
    tanggal: string
    jamMulai: string
    namaPelanggan: string
    noWa: string | null
    catatan: string | null
    now?: Date
  },
):
  | {
      ok: true
      service: MockService
      jamSelesai: string
    }
  | {
      ok: false
      response: Response
    } {
  const service = db.services.find(
    (item) => item.id === params.serviceId && item.business_id === business.id,
  )
  if (!service || !service.is_active) {
    return {
      ok: false,
      response: fail(400, 'SERVICE_INACTIVE', 'Layanan tidak tersedia, silakan pilih ulang'),
    }
  }

  const trimmedName = params.namaPelanggan.trim()
  if (trimmedName.length < 2 || trimmedName.length > 120) {
    return {
      ok: false,
      response: fail(400, 'VALIDATION_ERROR', 'Mohon isi nama dan nomor WhatsApp yang valid', {
        field: 'nama_pelanggan',
      }),
    }
  }

  if (params.catatan && params.catatan.length > 250) {
    return {
      ok: false,
      response: fail(400, 'VALIDATION_ERROR', 'Catatan maksimal 250 karakter', {
        field: 'catatan',
      }),
    }
  }

  if (!isValidDateString(params.tanggal)) {
    return {
      ok: false,
      response: fail(400, 'VALIDATION_ERROR', 'Format tanggal tidak valid (gunakan YYYY-MM-DD)', {
        field: 'tanggal',
      }),
    }
  }

  const startMin = timeToMinutes(params.jamMulai)
  if (startMin === null) {
    return {
      ok: false,
      response: fail(400, 'VALIDATION_ERROR', 'Format jam tidak valid (gunakan HH:MM)', {
        field: 'jam_mulai',
      }),
    }
  }

  const now = params.now ?? new Date()
  const nowWib = getNowWib(now)
  const holiday = getHolidayStatus(business, params.tanggal)
  if (holiday.is_holiday) {
    return {
      ok: false,
      response: fail(400, 'OUTSIDE_OPERATIONAL_HOURS', 'Jadwal di luar jam operasional usaha'),
    }
  }

  if (params.tanggal < nowWib.date) {
    return {
      ok: false,
      response: fail(400, 'OUTSIDE_OPERATIONAL_HOURS', 'Jadwal di luar jam operasional usaha'),
    }
  }

  if (params.tanggal === nowWib.date && startMin < nowWib.minutes + BOOKING_BUFFER_MINUTES) {
    return {
      ok: false,
      response: fail(400, 'OUTSIDE_OPERATIONAL_HOURS', 'Jadwal di luar jam operasional usaha'),
    }
  }

  const openMin = timeToMinutes(business.jam_buka)
  const closeMin = timeToMinutes(business.jam_tutup)
  const endMin = startMin + service.durasi_menit
  if (openMin === null || closeMin === null || startMin < openMin || endMin > closeMin) {
    return {
      ok: false,
      response: fail(400, 'OUTSIDE_OPERATIONAL_HOURS', 'Jadwal di luar jam operasional usaha'),
    }
  }

  const breakStart = business.jam_istirahat_mulai
    ? timeToMinutes(business.jam_istirahat_mulai)
    : null
  const breakEnd = business.jam_istirahat_selesai
    ? timeToMinutes(business.jam_istirahat_selesai)
    : null
  if (
    breakStart !== null &&
    breakEnd !== null &&
    rangesOverlap(startMin, endMin, breakStart, breakEnd)
  ) {
    return {
      ok: false,
      response: fail(400, 'OUTSIDE_OPERATIONAL_HOURS', 'Jadwal di luar jam operasional usaha'),
    }
  }

  const blockedOverlaps = (business.jam_slot_terblokir ?? [])
    .map((slotStr) => parseBlockedTimeRange(slotStr))
    .filter((range): range is { start: number; end: number } => range !== null)
    .some((range) => rangesOverlap(startMin, endMin, range.start, range.end))

  if (blockedOverlaps) {
    return {
      ok: false,
      response: fail(
        400,
        'OUTSIDE_OPERATIONAL_HOURS',
        'Jam yang dipilih sedang ditutup oleh pemilik',
      ),
    }
  }

  const businessDayBookings = db.bookings.filter(
    (item) =>
      item.business_id === business.id &&
      item.tanggal === params.tanggal &&
      isActiveBookingStatus(item.status),
  )

  if (isTableCapacityBusiness(business)) {
    const totalTables = service.total_tables ?? 1
    const activeTableCount = countActiveTableBookings(db, service.id, params.tanggal)
    if (activeTableCount >= totalTables) {
      return {
        ok: false,
        response: fail(409, 'TABLES_FULL', 'Maaf, seluruh meja untuk layanan ini sudah penuh.'),
      }
    }
  } else {
    const hasOverlap = businessDayBookings.some((item) => {
      const existingStart = timeToMinutes(item.jam_mulai)
      const existingEnd = timeToMinutes(item.jam_selesai)
      if (existingStart === null || existingEnd === null) {
        return false
      }
      return rangesOverlap(startMin, endMin, existingStart, existingEnd)
    })
    if (hasOverlap) {
      return {
        ok: false,
        response: fail(
          409,
          'SLOT_ALREADY_BOOKED',
          'Maaf, slot jam ini baru saja terisi. Silakan pilih jam lain',
        ),
      }
    }
  }

  if (params.noWa) {
    const activeCountForWa = businessDayBookings.filter((item) => item.no_wa === params.noWa).length
    if (activeCountForWa >= MAX_ACTIVE_BOOKINGS_PER_WA_PER_DATE) {
      return {
        ok: false,
        response: fail(
          429,
          'RATE_LIMITED',
          'Batas maksimal 3 booking aktif per nomor WhatsApp pada tanggal ini tercapai',
          undefined,
          { 'Retry-After': '60' },
        ),
      }
    }
  }

  return {
    ok: true,
    service,
    jamSelesai: minutesToTime(endMin),
  }
}

const CREATE_BOOKING_KEYS = new Set([
  'business_slug',
  'service_id',
  'tanggal',
  'jam_mulai',
  'nama_pelanggan',
  'no_wa',
  'catatan',
  'jumlah_tamu',
])

const WALK_IN_KEYS = new Set([
  'service_id',
  'tanggal',
  'jam_mulai',
  'nama_pelanggan',
  'no_wa',
  'catatan',
  'jumlah_tamu',
])

const UPDATE_BUSINESS_KEYS = new Set([
  'nama_usaha',
  'deskripsi',
  'alamat',
  'link_gmaps',
  'no_wa',
  'jam_buka',
  'jam_tutup',
  'jam_istirahat_mulai',
  'jam_istirahat_selesai',
  'hari_libur_rutin',
  'tanggal_libur_khusus',
  'enable_staff_selection',
  'foto_utama',
  'galeri_foto',
  'jam_slot_terblokir',
  'status_toko',
  'tutup_sampai_tanggal',
])

const VALID_STATUS_FILTER = new Set(['all', 'menunggu', 'sedang_dilayani', 'selesai', 'batal'])
const ALLOWED_STATUS_MUTATIONS = new Set<BookingStatus>(['sedang_dilayani', 'selesai', 'batal'])

export const handlers = [
  // 2.1 Health Check
  http.get('*/healthz', async () => {
    await maybeDelay()
    return HttpResponse.json({
      status: 'ok',
      database: 'up',
      timezone: WIB_TIMEZONE,
    })
  }),

  // Direktori UMKM Publik (Search, Kategori, Jarak & Rating)
  http.get('*/api/v1/public/businesses', async ({ request }) => {
    await maybeDelay()
    const url = new URL(request.url)
    const rawQ = url.searchParams.get('q') ?? ''
    const q = rawQ.trim()
    const category = (url.searchParams.get('category') ?? '').trim().toLowerCase()
    const sort = (url.searchParams.get('sort') ?? 'rating').trim().toLowerCase()
    const rawLat = url.searchParams.get('lat')
    const rawLng = url.searchParams.get('lng')

    if (q.length > 100) {
      return fail(400, 'VALIDATION_ERROR', 'Kata kunci pencarian maksimal 100 karakter', {
        q: 'Maksimal 100 karakter',
      })
    }

    if (sort !== 'rating' && sort !== 'nearest') {
      return fail(400, 'VALIDATION_ERROR', 'Parameter sort harus rating atau nearest', {
        sort: 'Nilai sort tidak valid',
      })
    }

    const hasLat = rawLat !== null && rawLat !== ''
    const hasLng = rawLng !== null && rawLng !== ''
    if (hasLat !== hasLng) {
      return fail(400, 'VALIDATION_ERROR', 'Parameter lat dan lng harus dikirim berpasangan')
    }

    let userCoords: { lat: number; lng: number } | null = null
    if (hasLat && hasLng) {
      const lat = Number(rawLat)
      const lng = Number(rawLng)
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        return fail(400, 'VALIDATION_ERROR', 'Nilai lat tidak valid (-90 sampai 90)', {
          lat: 'Harus antara -90 dan 90',
        })
      }
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        return fail(400, 'VALIDATION_ERROR', 'Nilai lng tidak valid (-180 sampai 180)', {
          lng: 'Harus antara -180 dan 180',
        })
      }
      userCoords = { lat, lng }
    }

    if (sort === 'nearest' && !userCoords) {
      return fail(400, 'VALIDATION_ERROR', 'Parameter lat dan lng wajib diisi jika sort=nearest')
    }

    const db = getDb()
    const metaBySlug = new Map(UMKM_DIRECTORY.map((item) => [item.slug, item]))

    const mapped: PublicDirectoryBusiness[] = db.businesses.map((biz) => {
      const meta = metaBySlug.get(biz.slug)
      const bizLat = meta?.coords.lat ?? null
      const bizLng = meta?.coords.lng ?? null
      const distanceKm =
        userCoords && bizLat !== null && bizLng !== null
          ? Math.round(calculateDistanceKm(userCoords, { lat: bizLat, lng: bizLng }) * 100) / 100
          : null

      return {
        id: biz.id,
        slug: biz.slug,
        nama_usaha: biz.nama_usaha,
        deskripsi: biz.deskripsi,
        alamat: biz.alamat,
        area: meta?.area ?? null,
        category: meta?.category ?? biz.category ?? null,
        rating: meta?.rating ?? 4.8,
        starting_price: meta?.startingPrice ?? null,
        image_url: biz.foto_utama ?? meta?.imageUrl ?? null,
        lat: bizLat,
        lng: bizLng,
        distance_km: distanceKm,
        status_toko: biz.status_toko ?? 'open',
        tutup_sampai_tanggal: biz.tutup_sampai_tanggal ?? null,
        hari_libur_rutin: biz.hari_libur_rutin,
        tanggal_libur_khusus: biz.tanggal_libur_khusus,
      }
    })

    const qLower = q.toLowerCase()
    const filtered = mapped.filter((item) => {
      if (category && (item.category ?? '').toLowerCase() !== category) {
        return false
      }
      if (qLower.length > 0) {
        const haystack = [item.nama_usaha, item.deskripsi, item.alamat, item.area ?? '']
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(qLower)) {
          return false
        }
      }
      return true
    })

    filtered.sort((a, b) => {
      if (sort === 'nearest') {
        const distA = a.distance_km ?? Number.POSITIVE_INFINITY
        const distB = b.distance_km ?? Number.POSITIVE_INFINITY
        if (distA !== distB) {
          return distA - distB
        }
      }
      if (b.rating !== a.rating) {
        return b.rating - a.rating
      }
      const nameCmp = a.nama_usaha.localeCompare(b.nama_usaha, 'id')
      if (nameCmp !== 0) {
        return nameCmp
      }
      return a.id.localeCompare(b.id)
    })

    return ok({
      businesses: filtered,
      total: filtered.length,
    })
  }),

  // 2.2 Profil Usaha & Layanan Aktif
  http.get('*/api/v1/businesses/:slug', async ({ params }) => {
    await maybeDelay()
    const slug = String(params.slug ?? '')
    const db = getDb()
    expireOverdueBookings(db)
    const business = db.businesses.find((item) => item.slug === slug)
    if (!business) {
      return fail(404, 'NOT_FOUND', 'Usaha tidak ditemukan')
    }

    const today = getNowWib().date
    const tableMode = isTableCapacityBusiness(business)
    const services = db.services
      .filter((item) => item.business_id === business.id && item.is_active)
      .map((service) => {
        if (!tableMode) {
          return toPublicService(service)
        }
        const totalTables = service.total_tables ?? 1
        const activeCount = countActiveTableBookings(db, service.id, today)
        return toPublicService(service, Math.max(0, totalTables - activeCount))
      })

    return ok({ business, services })
  }),

  // 2.3 Daftar Slot Kosong
  http.get('*/api/v1/businesses/:slug/slots', async ({ params, request }) => {
    await maybeDelay()
    const slug = String(params.slug ?? '')
    const url = new URL(request.url)
    const serviceId = url.searchParams.get('service_id') ?? ''
    const date = url.searchParams.get('date') ?? ''

    if (!serviceId || !date || !isValidDateString(date)) {
      return fail(400, 'VALIDATION_ERROR', 'Parameter service_id dan date (YYYY-MM-DD) wajib valid')
    }

    const db = getDb()
    expireOverdueBookings(db)
    const business = db.businesses.find((item) => item.slug === slug)
    if (!business) {
      return fail(404, 'NOT_FOUND', 'Usaha tidak ditemukan')
    }

    const service = db.services.find(
      (item) => item.id === serviceId && item.business_id === business.id,
    )
    if (!service) {
      return fail(404, 'NOT_FOUND', 'Layanan tidak ditemukan')
    }
    if (!service.is_active) {
      return fail(400, 'SERVICE_INACTIVE', 'Layanan tidak tersedia, silakan pilih ulang')
    }

    const tableMode = isTableCapacityBusiness(business)
    if (tableMode) {
      const totalTables = service.total_tables ?? 1
      const activeCount = countActiveTableBookings(db, service.id, date)
      const availableTables = Math.max(0, totalTables - activeCount)
      const generated = generateSlots(business, 15, date, [])

      return ok({
        date,
        is_holiday: generated.is_holiday,
        holiday_reason: generated.holiday_reason,
        service_id: service.id,
        durasi_menit: service.durasi_menit,
        booking_mode: 'table_capacity',
        total_tables: totalTables,
        available_tables: availableTables,
        max_guests: service.max_guests ?? null,
        slots: availableTables > 0 ? generated.slots : [],
      })
    }

    const businessBookings = db.bookings.filter((item) => item.business_id === business.id)
    const generated = generateSlots(business, service.durasi_menit, date, businessBookings)

    return ok({
      date,
      is_holiday: generated.is_holiday,
      holiday_reason: generated.holiday_reason,
      service_id: service.id,
      durasi_menit: service.durasi_menit,
      booking_mode: 'time_slot',
      slots: generated.slots,
    })
  }),

  // 2.4 Buat Booking Online
  http.post('*/api/v1/bookings', async ({ request }) => {
    await maybeDelay()
    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const unknownKeys = hasUnknownKeys(parsed.data, CREATE_BOOKING_KEYS)
    if (unknownKeys.length > 0) {
      return fail(400, 'VALIDATION_ERROR', `Field tidak dikenal: ${unknownKeys.join(', ')}`)
    }

    const businessSlug =
      typeof parsed.data.business_slug === 'string' ? parsed.data.business_slug.trim() : ''
    const serviceId =
      typeof parsed.data.service_id === 'string' ? parsed.data.service_id.trim() : ''
    const tanggal = typeof parsed.data.tanggal === 'string' ? parsed.data.tanggal.trim() : ''
    const jamMulai = typeof parsed.data.jam_mulai === 'string' ? parsed.data.jam_mulai.trim() : ''
    const namaPelanggan =
      typeof parsed.data.nama_pelanggan === 'string' ? parsed.data.nama_pelanggan : ''
    const rawWa = typeof parsed.data.no_wa === 'string' ? parsed.data.no_wa : ''
    const rawCatatan = typeof parsed.data.catatan === 'string' ? parsed.data.catatan.trim() : ''
    const catatan = rawCatatan.length > 0 ? rawCatatan : null
    const rawJumlahTamu = parsed.data.jumlah_tamu

    const db = getDb()
    expireOverdueBookings(db)
    const business = db.businesses.find((item) => item.slug === businessSlug)
    if (!business) {
      return fail(404, 'NOT_FOUND', 'Usaha tidak ditemukan')
    }

    const tableMode = isTableCapacityBusiness(business)
    let jumlahTamu: number | null = null
    if (rawJumlahTamu !== undefined && rawJumlahTamu !== null) {
      if (
        typeof rawJumlahTamu !== 'number' ||
        !Number.isInteger(rawJumlahTamu) ||
        rawJumlahTamu < 1 ||
        rawJumlahTamu > 50
      ) {
        return fail(400, 'VALIDATION_ERROR', 'Jumlah tamu harus antara 1–50 orang', {
          jumlah_tamu: 'Harus antara 1–50 orang',
        })
      }
      jumlahTamu = rawJumlahTamu
    } else if (tableMode) {
      jumlahTamu = 1
    }

    const normalizedWa = normalizeWa(rawWa)
    if (!normalizedWa) {
      return fail(400, 'VALIDATION_ERROR', 'Mohon isi nama dan nomor WhatsApp yang valid', {
        field: 'no_wa',
      })
    }

    const validation = validateAndComputeBookingSlot(db, business, {
      serviceId,
      tanggal,
      jamMulai,
      namaPelanggan,
      noWa: normalizedWa,
      catatan,
    })
    if (!validation.ok) {
      return validation.response
    }

    if (
      tableMode &&
      jumlahTamu !== null &&
      validation.service.max_guests &&
      jumlahTamu > validation.service.max_guests
    ) {
      return fail(
        400,
        'VALIDATION_ERROR',
        `Jumlah tamu melebihi kapasitas meja (maksimal ${validation.service.max_guests} orang)`,
        { jumlah_tamu: `Maksimal ${validation.service.max_guests} orang` },
      )
    }

    const nowMs = Date.now()
    const nowIso = formatIsoWib(new Date(nowMs))
    const expiresAt = computeBookingExpiresAt(tanggal, jamMulai, nowMs)
    const existingCodes = new Set(db.bookings.map((item) => item.kode_booking))
    const newBooking: MockBooking = {
      id: generateId(),
      business_id: business.id,
      service_id: validation.service.id,
      kode_booking: generateBookingCode(existingCodes),
      nama_pelanggan: namaPelanggan.trim(),
      no_wa: normalizedWa,
      catatan,
      tanggal,
      jam_mulai: jamMulai,
      jam_selesai: validation.jamSelesai,
      status: 'menunggu',
      sumber: 'online',
      booking_mode: tableMode ? 'table_capacity' : 'time_slot',
      jumlah_tamu: jumlahTamu,
      expires_at: expiresAt,
      cancel_reason: null,
      customer_id: readMockCustomerSession()?.id ?? null,
      created_at: nowIso,
      updated_at: nowIso,
    }

    db.bookings.push(newBooking)
    saveDb(db)

    return ok(
      {
        kode_booking: newBooking.kode_booking,
        status: newBooking.status,
        sumber: newBooking.sumber,
        booking_mode: newBooking.booking_mode,
        jumlah_tamu: newBooking.jumlah_tamu ?? null,
        expires_at: newBooking.expires_at ?? null,
        cancel_reason: newBooking.cancel_reason ?? null,
        tanggal: newBooking.tanggal,
        jam_mulai: newBooking.jam_mulai,
        jam_selesai: newBooking.jam_selesai,
        nama_pelanggan: newBooking.nama_pelanggan,
        no_wa_masked: maskWa(newBooking.no_wa),
        service: toPublicService(validation.service),
        nama_usaha: business.nama_usaha,
      },
      201,
    )
  }),

  // 2.5 Tiket & Status Antrean Publik
  http.get('*/api/v1/bookings/:kodeBooking', async ({ params }) => {
    await maybeDelay()
    const rawKode = decodeURIComponent(String(params.kodeBooking ?? '')).trim()
    const normalizedKode = rawKode.replace(/^#/, '').toUpperCase()
    const db = getDb()
    expireOverdueBookings(db)

    const booking = db.bookings.find((item) => item.kode_booking.toUpperCase() === normalizedKode)
    if (!booking) {
      return fail(404, 'NOT_FOUND', 'Tiket tidak ditemukan')
    }

    const service = db.services.find((item) => item.id === booking.service_id)
    const business = db.businesses.find((item) => item.id === booking.business_id)
    if (!service || !business) {
      return fail(404, 'NOT_FOUND', 'Tiket tidak ditemukan')
    }

    let estimasiAntreanKe: number | null = null
    if (isActiveBookingStatus(booking.status)) {
      const activeDayBookings = db.bookings
        .filter(
          (item) =>
            item.business_id === booking.business_id &&
            item.tanggal === booking.tanggal &&
            isActiveBookingStatus(item.status),
        )
        .sort(sortBookings)

      const idx = activeDayBookings.findIndex((item) => item.id === booking.id)
      estimasiAntreanKe = idx >= 0 ? idx + 1 : null
    }

    return ok({
      kode_booking: booking.kode_booking,
      status: booking.status,
      sumber: booking.sumber,
      booking_mode:
        booking.booking_mode ??
        (isTableCapacityBusiness(business) ? 'table_capacity' : 'time_slot'),
      jumlah_tamu: booking.jumlah_tamu ?? null,
      expires_at: booking.expires_at ?? null,
      cancel_reason: booking.cancel_reason ?? null,
      tanggal: booking.tanggal,
      jam_mulai: booking.jam_mulai,
      jam_selesai: booking.jam_selesai,
      estimasi_antrean_ke: estimasiAntreanKe,
      nama_pelanggan: booking.nama_pelanggan,
      no_wa_masked: maskWa(booking.no_wa),
      catatan: booking.catatan,
      service: toPublicService(service),
      business: {
        slug: business.slug,
        nama_usaha: business.nama_usaha,
        alamat: business.alamat,
        link_gmaps: business.link_gmaps,
      },
    })
  }),

  // 3.1 Login Admin
  http.post('*/api/v1/auth/login', async ({ request }) => {
    await maybeDelay()
    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const email =
      typeof parsed.data.email === 'string' ? parsed.data.email.trim().toLowerCase() : ''
    const password = typeof parsed.data.password === 'string' ? parsed.data.password : ''

    if (!email || !password) {
      return fail(400, 'VALIDATION_ERROR', 'Email dan password wajib diisi')
    }

    const db = getDb()
    const user = db.users.find(
      (item) => item.email.toLowerCase() === email && item.password === password,
    )
    if (!user) {
      return fail(401, 'UNAUTHORIZED', 'Email atau password salah')
    }

    const business = db.businesses.find((item) => item.id === user.business_id)
    if (!business) {
      return fail(401, 'UNAUTHORIZED', 'Email atau password salah')
    }

    db.session = {
      user_id: user.id,
      business_id: business.id,
      expires_at: new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString(),
    }
    saveDb(db)

    return ok(
      {
        user: {
          id: user.id,
          email: user.email,
          business_id: business.id,
          nama_usaha: business.nama_usaha,
        },
        expires_in: SESSION_TTL_SECONDS,
      },
      200,
    )
  }),

  // 3.2 Cek Sesi
  http.get('*/api/v1/auth/me', async () => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    return ok({
      user: {
        id: auth.user.id,
        email: auth.user.email,
        business_id: auth.business.id,
        nama_usaha: auth.business.nama_usaha,
      },
      business: {
        id: auth.business.id,
        slug: auth.business.slug,
        nama_usaha: auth.business.nama_usaha,
        jam_buka: auth.business.jam_buka,
        jam_tutup: auth.business.jam_tutup,
        timezone: auth.business.timezone,
      },
    })
  }),

  // 3.3 Logout
  http.post('*/api/v1/auth/logout', async () => {
    await maybeDelay()
    const db = getDb()
    db.session = null
    saveDb(db)
    return ok({ message: 'Berhasil keluar' })
  }),

  // 4.1 Daftar Antrean Harian Admin
  http.get('*/api/v1/admin/bookings', async ({ request }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const url = new URL(request.url)
    const dateParam = url.searchParams.get('date') || getNowWib().date
    const statusParam = url.searchParams.get('status') || 'all'

    if (!isValidDateString(dateParam)) {
      return fail(400, 'VALIDATION_ERROR', 'Format tanggal tidak valid (gunakan YYYY-MM-DD)')
    }
    if (!VALID_STATUS_FILTER.has(statusParam)) {
      return fail(400, 'VALIDATION_ERROR', 'Filter status tidak valid')
    }

    const db = getDb()
    expireOverdueBookings(db)
    const dayBookings = db.bookings
      .filter((item) => item.business_id === auth.business.id && item.tanggal === dateParam)
      .sort(sortBookings)

    const summary: DailySummary = {
      total: dayBookings.length,
      menunggu: dayBookings.filter((item) => item.status === 'menunggu').length,
      sedang_dilayani: dayBookings.filter((item) => item.status === 'sedang_dilayani').length,
      selesai: dayBookings.filter((item) => item.status === 'selesai').length,
      batal: dayBookings.filter((item) => item.status === 'batal').length,
    }

    const filteredBookings =
      statusParam === 'all'
        ? dayBookings
        : dayBookings.filter((item) => item.status === statusParam)

    return ok({
      date: dateParam,
      summary,
      bookings: filteredBookings.map((item) => toAdminBooking(item, db)),
    })
  }),

  // 4.2 Input Walk-in
  http.post('*/api/v1/admin/bookings/walk-in', async ({ request }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const unknownKeys = hasUnknownKeys(parsed.data, WALK_IN_KEYS)
    if (unknownKeys.length > 0) {
      return fail(400, 'VALIDATION_ERROR', `Field tidak dikenal: ${unknownKeys.join(', ')}`)
    }

    const serviceId =
      typeof parsed.data.service_id === 'string' ? parsed.data.service_id.trim() : ''
    const tanggal = typeof parsed.data.tanggal === 'string' ? parsed.data.tanggal.trim() : ''
    const jamMulai = typeof parsed.data.jam_mulai === 'string' ? parsed.data.jam_mulai.trim() : ''
    const namaPelanggan =
      typeof parsed.data.nama_pelanggan === 'string' ? parsed.data.nama_pelanggan : ''
    const rawWa = typeof parsed.data.no_wa === 'string' ? parsed.data.no_wa.trim() : ''
    const rawCatatan = typeof parsed.data.catatan === 'string' ? parsed.data.catatan.trim() : ''
    const catatan = rawCatatan.length > 0 ? rawCatatan : null

    let normalizedWa: string | null = null
    if (rawWa.length > 0) {
      normalizedWa = normalizeWa(rawWa)
      if (!normalizedWa) {
        return fail(400, 'VALIDATION_ERROR', 'Mohon isi nama dan nomor WhatsApp yang valid', {
          field: 'no_wa',
        })
      }
    }

    const db = getDb()
    expireOverdueBookings(db)
    const rawJumlahTamu = parsed.data.jumlah_tamu
    const tableMode = isTableCapacityBusiness(auth.business)
    let jumlahTamu: number | null = null
    if (rawJumlahTamu !== undefined && rawJumlahTamu !== null) {
      if (
        typeof rawJumlahTamu !== 'number' ||
        !Number.isInteger(rawJumlahTamu) ||
        rawJumlahTamu < 1 ||
        rawJumlahTamu > 50
      ) {
        return fail(400, 'VALIDATION_ERROR', 'Jumlah tamu harus antara 1–50 orang', {
          jumlah_tamu: 'Harus antara 1–50 orang',
        })
      }
      jumlahTamu = rawJumlahTamu
    } else if (tableMode) {
      jumlahTamu = 1
    }

    const validation = validateAndComputeBookingSlot(db, auth.business, {
      serviceId,
      tanggal,
      jamMulai,
      namaPelanggan,
      noWa: normalizedWa,
      catatan,
    })
    if (!validation.ok) {
      return validation.response
    }

    if (
      tableMode &&
      jumlahTamu !== null &&
      validation.service.max_guests &&
      jumlahTamu > validation.service.max_guests
    ) {
      return fail(
        400,
        'VALIDATION_ERROR',
        `Jumlah tamu melebihi kapasitas meja (maksimal ${validation.service.max_guests} orang)`,
        { jumlah_tamu: `Maksimal ${validation.service.max_guests} orang` },
      )
    }

    const nowMs = Date.now()
    const nowIso = formatIsoWib(new Date(nowMs))
    const expiresAt = computeBookingExpiresAt(tanggal, jamMulai, nowMs)
    const existingCodes = new Set(db.bookings.map((item) => item.kode_booking))
    const newBooking: MockBooking = {
      id: generateId(),
      business_id: auth.business.id,
      service_id: validation.service.id,
      kode_booking: generateBookingCode(existingCodes),
      nama_pelanggan: namaPelanggan.trim(),
      no_wa: normalizedWa,
      catatan,
      tanggal,
      jam_mulai: jamMulai,
      jam_selesai: validation.jamSelesai,
      status: 'menunggu',
      sumber: 'walk_in',
      booking_mode: tableMode ? 'table_capacity' : 'time_slot',
      jumlah_tamu: jumlahTamu,
      expires_at: expiresAt,
      cancel_reason: null,
      created_at: nowIso,
      updated_at: nowIso,
    }

    db.bookings.push(newBooking)
    saveDb(db)

    return ok(toAdminBooking(newBooking, db), 201)
  }),

  // 4.3 Ubah Status Booking
  http.patch('*/api/v1/admin/bookings/:id/status', async ({ params, request }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const nextStatus = parsed.data.status
    if (
      typeof nextStatus !== 'string' ||
      !ALLOWED_STATUS_MUTATIONS.has(nextStatus as BookingStatus)
    ) {
      return fail(
        400,
        'VALIDATION_ERROR',
        'Status harus salah satu dari: sedang_dilayani, selesai, batal',
      )
    }

    const db = getDb()
    const bookingId = decodeURIComponent(String(params.id ?? ''))
    const booking = db.bookings.find(
      (item) => item.id === bookingId && item.business_id === auth.business.id,
    )
    if (!booking) {
      return fail(404, 'NOT_FOUND', 'Booking tidak ditemukan')
    }

    const targetStatus = nextStatus as BookingStatus
    if (!isValidStatusTransition(booking.status, targetStatus)) {
      return fail(
        400,
        'INVALID_STATUS_TRANSITION',
        `Tidak dapat mengubah status dari ${booking.status} ke ${targetStatus}`,
      )
    }

    booking.status = targetStatus
    if (targetStatus === 'sedang_dilayani' || targetStatus === 'selesai') {
      booking.expires_at = null
      booking.cancel_reason = null
    } else if (targetStatus === 'batal') {
      booking.cancel_reason = 'owner_cancel'
    }
    booking.updated_at = formatIsoWib()
    saveDb(db)

    return ok(toAdminBooking(booking, db))
  }),

  // 4.4 Manajemen Layanan
  http.get('*/api/v1/admin/services', async () => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const db = getDb()
    expireOverdueBookings(db)
    const today = getNowWib().date
    const tableMode = isTableCapacityBusiness(auth.business)
    const services = db.services
      .filter((item) => item.business_id === auth.business.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
      .map((service) => {
        if (!tableMode) {
          return toAdminService(service)
        }
        const totalTables = service.total_tables ?? 1
        const activeCount = countActiveTableBookings(db, service.id, today)
        return toAdminService(service, Math.max(0, totalTables - activeCount))
      })

    return ok({ services })
  }),

  http.post('*/api/v1/admin/services', async ({ request }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const nama = typeof parsed.data.nama_layanan === 'string' ? parsed.data.nama_layanan.trim() : ''
    const harga = parsed.data.harga
    const durasi = parsed.data.durasi_menit
    const isActive = parsed.data.is_active === undefined ? true : parsed.data.is_active
    const rawTotalTables = parsed.data.total_tables
    const rawMaxGuests = parsed.data.max_guests

    if (nama.length < 1 || nama.length > 120) {
      return fail(400, 'VALIDATION_ERROR', 'Nama layanan wajib 1–120 karakter')
    }
    if (typeof harga !== 'number' || !Number.isInteger(harga) || harga < 0 || harga > 100_000_000) {
      return fail(400, 'VALIDATION_ERROR', 'Harga harus bilangan bulat antara 0 hingga 100.000.000')
    }
    if (typeof durasi !== 'number' || !Number.isInteger(durasi) || durasi < 1 || durasi > 480) {
      return fail(400, 'VALIDATION_ERROR', 'Durasi harus bilangan bulat antara 1–480 menit')
    }
    if (typeof isActive !== 'boolean') {
      return fail(400, 'VALIDATION_ERROR', 'is_active harus berupa boolean')
    }
    if (
      rawTotalTables !== undefined &&
      (typeof rawTotalTables !== 'number' ||
        !Number.isInteger(rawTotalTables) ||
        rawTotalTables < 1 ||
        rawTotalTables > 500)
    ) {
      return fail(400, 'VALIDATION_ERROR', 'Jumlah meja harus bilangan bulat antara 1–500')
    }
    if (
      rawMaxGuests !== undefined &&
      rawMaxGuests !== null &&
      (typeof rawMaxGuests !== 'number' ||
        !Number.isInteger(rawMaxGuests) ||
        rawMaxGuests < 1 ||
        rawMaxGuests > 50)
    ) {
      return fail(400, 'VALIDATION_ERROR', 'Kapasitas tamu per meja harus antara 1–50 orang')
    }

    const db = getDb()
    const nowIso = formatIsoWib()
    const created: MockService = {
      id: generateId(),
      business_id: auth.business.id,
      nama_layanan: nama,
      harga,
      durasi_menit: durasi,
      is_active: isActive,
      ...(rawTotalTables !== undefined ? { total_tables: rawTotalTables } : {}),
      ...(rawMaxGuests !== undefined ? { max_guests: rawMaxGuests } : {}),
      created_at: nowIso,
      updated_at: nowIso,
    }

    db.services.push(created)
    saveDb(db)

    return ok({ service: toAdminService(created) }, 201)
  }),

  http.put('*/api/v1/admin/services/:id', async ({ params, request }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const nama = typeof parsed.data.nama_layanan === 'string' ? parsed.data.nama_layanan.trim() : ''
    const harga = parsed.data.harga
    const durasi = parsed.data.durasi_menit
    const isActive = parsed.data.is_active
    const rawTotalTables = parsed.data.total_tables
    const rawMaxGuests = parsed.data.max_guests

    if (nama.length < 1 || nama.length > 120) {
      return fail(400, 'VALIDATION_ERROR', 'Nama layanan wajib 1–120 karakter')
    }
    if (typeof harga !== 'number' || !Number.isInteger(harga) || harga < 0 || harga > 100_000_000) {
      return fail(400, 'VALIDATION_ERROR', 'Harga harus bilangan bulat antara 0 hingga 100.000.000')
    }
    if (typeof durasi !== 'number' || !Number.isInteger(durasi) || durasi < 1 || durasi > 480) {
      return fail(400, 'VALIDATION_ERROR', 'Durasi harus bilangan bulat antara 1–480 menit')
    }
    if (typeof isActive !== 'boolean') {
      return fail(400, 'VALIDATION_ERROR', 'is_active wajib boolean')
    }
    if (
      rawTotalTables !== undefined &&
      (typeof rawTotalTables !== 'number' ||
        !Number.isInteger(rawTotalTables) ||
        rawTotalTables < 1 ||
        rawTotalTables > 500)
    ) {
      return fail(400, 'VALIDATION_ERROR', 'Jumlah meja harus bilangan bulat antara 1–500')
    }
    if (
      rawMaxGuests !== undefined &&
      rawMaxGuests !== null &&
      (typeof rawMaxGuests !== 'number' ||
        !Number.isInteger(rawMaxGuests) ||
        rawMaxGuests < 1 ||
        rawMaxGuests > 50)
    ) {
      return fail(400, 'VALIDATION_ERROR', 'Kapasitas tamu per meja harus antara 1–50 orang')
    }

    const db = getDb()
    const serviceId = decodeURIComponent(String(params.id ?? ''))
    const service = db.services.find(
      (item) => item.id === serviceId && item.business_id === auth.business.id,
    )
    if (!service) {
      return fail(404, 'NOT_FOUND', 'Layanan tidak ditemukan')
    }

    service.nama_layanan = nama
    service.harga = harga
    service.durasi_menit = durasi
    service.is_active = isActive
    if (rawTotalTables !== undefined) {
      service.total_tables = rawTotalTables
    }
    if (rawMaxGuests !== undefined) {
      service.max_guests = rawMaxGuests
    }
    service.updated_at = formatIsoWib()
    saveDb(db)

    return ok({ service: toAdminService(service) })
  }),

  http.patch('*/api/v1/admin/services/:id/toggle', async ({ params }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const db = getDb()
    const serviceId = decodeURIComponent(String(params.id ?? ''))
    const service = db.services.find(
      (item) => item.id === serviceId && item.business_id === auth.business.id,
    )
    if (!service) {
      return fail(404, 'NOT_FOUND', 'Layanan tidak ditemukan')
    }

    service.is_active = !service.is_active
    service.updated_at = formatIsoWib()
    saveDb(db)

    return ok({ service: toAdminService(service) })
  }),

  // 4.5 Pengaturan Usaha
  http.get('*/api/v1/admin/business', async () => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }
    return ok({ business: auth.business })
  }),

  http.put('*/api/v1/admin/business', async ({ request }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const unknownKeys = hasUnknownKeys(parsed.data, UPDATE_BUSINESS_KEYS)
    if (unknownKeys.length > 0) {
      return fail(400, 'VALIDATION_ERROR', `Field tidak dikenal: ${unknownKeys.join(', ')}`)
    }

    const namaUsaha =
      typeof parsed.data.nama_usaha === 'string' ? parsed.data.nama_usaha.trim() : ''
    const deskripsi = typeof parsed.data.deskripsi === 'string' ? parsed.data.deskripsi.trim() : ''
    const alamat = typeof parsed.data.alamat === 'string' ? parsed.data.alamat.trim() : ''
    const rawGmaps = parsed.data.link_gmaps
    const linkGmaps =
      rawGmaps === null || rawGmaps === undefined || rawGmaps === ''
        ? null
        : typeof rawGmaps === 'string'
          ? rawGmaps.trim()
          : null
    const rawWa = typeof parsed.data.no_wa === 'string' ? parsed.data.no_wa : ''
    const jamBuka = typeof parsed.data.jam_buka === 'string' ? parsed.data.jam_buka.trim() : ''
    const jamTutup = typeof parsed.data.jam_tutup === 'string' ? parsed.data.jam_tutup.trim() : ''
    const istirahatMulai =
      parsed.data.jam_istirahat_mulai === null || parsed.data.jam_istirahat_mulai === ''
        ? null
        : typeof parsed.data.jam_istirahat_mulai === 'string'
          ? parsed.data.jam_istirahat_mulai.trim()
          : null
    const istirahatSelesai =
      parsed.data.jam_istirahat_selesai === null || parsed.data.jam_istirahat_selesai === ''
        ? null
        : typeof parsed.data.jam_istirahat_selesai === 'string'
          ? parsed.data.jam_istirahat_selesai.trim()
          : null
    const hariLiburRutin = parsed.data.hari_libur_rutin
    const tanggalLiburKhusus = parsed.data.tanggal_libur_khusus
    const enableStaff = parsed.data.enable_staff_selection

    if (namaUsaha.length < 2 || namaUsaha.length > 150) {
      return fail(400, 'VALIDATION_ERROR', 'Nama usaha wajib 2–150 karakter')
    }
    if (!alamat) {
      return fail(400, 'VALIDATION_ERROR', 'Alamat wajib diisi')
    }
    if (linkGmaps && !isValidGmapsUrl(linkGmaps)) {
      return fail(
        400,
        'VALIDATION_ERROR',
        'Link Google Maps harus memakai https:// dan host resmi Google Maps',
      )
    }

    const normalizedWa = normalizeWa(rawWa)
    if (!normalizedWa) {
      return fail(400, 'VALIDATION_ERROR', 'Nomor WhatsApp usaha tidak valid')
    }

    const openMin = timeToMinutes(jamBuka)
    const closeMin = timeToMinutes(jamTutup)
    if (openMin === null || closeMin === null || closeMin <= openMin) {
      return fail(400, 'VALIDATION_ERROR', 'Jam buka harus lebih kecil dari jam tutup')
    }

    if ((istirahatMulai === null) !== (istirahatSelesai === null)) {
      return fail(400, 'VALIDATION_ERROR', 'Jam istirahat mulai dan selesai harus diisi keduanya')
    }
    if (istirahatMulai !== null && istirahatSelesai !== null) {
      const breakStart = timeToMinutes(istirahatMulai)
      const breakEnd = timeToMinutes(istirahatSelesai)
      if (
        breakStart === null ||
        breakEnd === null ||
        breakStart < openMin ||
        breakEnd <= breakStart ||
        breakEnd > closeMin
      ) {
        return fail(
          400,
          'VALIDATION_ERROR',
          'Jam istirahat harus berada dalam rentang jam buka dan tutup',
        )
      }
    }

    if (
      !Array.isArray(hariLiburRutin) ||
      !hariLiburRutin.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) ||
      new Set(hariLiburRutin).size !== hariLiburRutin.length
    ) {
      return fail(400, 'VALIDATION_ERROR', 'hari_libur_rutin harus array integer unik 0–6')
    }

    if (
      !Array.isArray(tanggalLiburKhusus) ||
      !tanggalLiburKhusus.every((d) => typeof d === 'string' && isValidDateString(d)) ||
      new Set(tanggalLiburKhusus).size !== tanggalLiburKhusus.length
    ) {
      return fail(
        400,
        'VALIDATION_ERROR',
        'tanggal_libur_khusus harus array unik tanggal YYYY-MM-DD valid',
      )
    }

    if (enableStaff !== false) {
      return fail(400, 'VALIDATION_ERROR', 'Fitur pilihan staf belum tersedia pada versi MVP')
    }

    const db = getDb()
    const business = db.businesses.find((item) => item.id === auth.business.id)
    if (!business) {
      return fail(404, 'NOT_FOUND', 'Usaha tidak ditemukan')
    }

    business.nama_usaha = namaUsaha
    business.deskripsi = deskripsi
    business.alamat = alamat
    business.link_gmaps = linkGmaps
    business.no_wa = normalizedWa
    business.jam_buka = jamBuka
    business.jam_tutup = jamTutup
    business.jam_istirahat_mulai = istirahatMulai
    business.jam_istirahat_selesai = istirahatSelesai
    business.hari_libur_rutin = [...(hariLiburRutin as number[])].sort((a, b) => a - b)
    business.tanggal_libur_khusus = [...(tanggalLiburKhusus as string[])].sort()
    business.enable_staff_selection = false

    if ('foto_utama' in parsed.data) {
      const rawFoto = parsed.data.foto_utama
      business.foto_utama =
        typeof rawFoto === 'string' && rawFoto.trim().length > 0 ? rawFoto.trim() : null
    }
    if ('galeri_foto' in parsed.data && Array.isArray(parsed.data.galeri_foto)) {
      business.galeri_foto = parsed.data.galeri_foto
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, 6)
    }
    if ('jam_slot_terblokir' in parsed.data && Array.isArray(parsed.data.jam_slot_terblokir)) {
      business.jam_slot_terblokir = Array.from(
        new Set(
          parsed.data.jam_slot_terblokir.filter(
            (slot): slot is string =>
              typeof slot === 'string' && parseBlockedTimeRange(slot) !== null,
          ),
        ),
      ).sort()
    }
    if ('status_toko' in parsed.data) {
      const rawStatus = parsed.data.status_toko
      if (rawStatus === 'open' || rawStatus === 'closing_after_queue' || rawStatus === 'closed') {
        business.status_toko = rawStatus as StoreOperationalStatus
      }
    }
    if ('tutup_sampai_tanggal' in parsed.data) {
      const rawUntil = parsed.data.tutup_sampai_tanggal
      business.tutup_sampai_tanggal =
        typeof rawUntil === 'string' && isValidDateString(rawUntil) ? rawUntil : null
    }

    saveDb(db)

    return ok({ business })
  }),

  http.patch('*/api/v1/admin/business/status', async ({ request }) => {
    await maybeDelay()
    const auth = getAuthenticatedContext()
    if (!auth) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }

    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const action = parsed.data.action as StoreStatusAction | undefined
    const todayWib =
      typeof parsed.data.date === 'string' && isValidDateString(parsed.data.date)
        ? parsed.data.date
        : getNowWib().date

    const db = getDb()
    const business = db.businesses.find((item) => item.id === auth.business.id)
    if (!business) {
      return fail(404, 'NOT_FOUND', 'Usaha tidak ditemukan')
    }

    let cancelledCount = 0
    const nowIso = formatIsoWib()

    if (action === 'close_finish_queue') {
      business.status_toko = 'closing_after_queue'
      business.tutup_sampai_tanggal = null
    } else if (action === 'close_cancel_all') {
      business.status_toko = 'closed'
      business.tutup_sampai_tanggal = null
      for (const booking of db.bookings) {
        if (
          booking.business_id === business.id &&
          booking.tanggal === todayWib &&
          isActiveBookingStatus(booking.status)
        ) {
          booking.status = 'batal'
          booking.cancel_reason = 'store_closed'
          booking.updated_at = nowIso
          cancelledCount += 1
        }
      }
    } else if (action === 'reopen_now') {
      business.status_toko = 'open'
      business.tutup_sampai_tanggal = null
      business.tanggal_libur_khusus = business.tanggal_libur_khusus.filter((d) => d !== todayWib)
    } else if (action === 'reopen_tomorrow') {
      business.status_toko = 'closed'
      business.tutup_sampai_tanggal = addDays(todayWib, 1)
    } else if (action === 'reopen_day_after_tomorrow') {
      business.status_toko = 'closed'
      business.tutup_sampai_tanggal = addDays(todayWib, 2)
    } else {
      return fail(400, 'VALIDATION_ERROR', 'Aksi status toko tidak dikenali')
    }

    saveDb(db)
    return ok({ business, cancelled_count: cancelledCount })
  }),

  // --- Customer Auth (SIRAM Pelanggan) ---
  http.post('*/api/v1/public/customers/register', async ({ request }) => {
    await maybeDelay()
    const body = (await request.json().catch(() => null)) as {
      nama?: string
      email?: string
      telepon?: string
      password?: string
    } | null

    const nama = body?.nama?.trim() ?? ''
    const email = body?.email?.trim().toLowerCase() ?? ''
    const telepon = body?.telepon?.trim() ?? ''
    const password = body?.password ?? ''

    if (!nama || !email || !telepon || password.length < 6) {
      return fail(
        400,
        'VALIDATION_ERROR',
        'Nama, email, nomor telepon, dan password minimal 6 karakter wajib diisi',
      )
    }

    const accounts = readMockCustomers()
    if (accounts.some((acc) => acc.email.toLowerCase() === email || acc.telepon === telepon)) {
      return fail(409, 'VALIDATION_ERROR', 'Email atau nomor telepon sudah terdaftar')
    }

    const newCustomer = {
      id: generateId(),
      nama,
      email,
      telepon,
      password,
      provider: 'local' as const,
    }
    accounts.push(newCustomer)
    saveMockCustomers(accounts)

    const profile = {
      id: newCustomer.id,
      nama: newCustomer.nama,
      email: newCustomer.email,
      telepon: newCustomer.telepon,
      provider: newCustomer.provider,
    }
    saveMockCustomerSession(profile)
    return ok({ customer: profile }, 201)
  }),

  http.post('*/api/v1/public/customers/login', async ({ request }) => {
    await maybeDelay()
    const body = (await request.json().catch(() => null)) as {
      identifier?: string
      password?: string
    } | null

    const identifier = body?.identifier?.trim().toLowerCase() ?? ''
    const password = body?.password ?? ''

    if (!identifier || !password) {
      return fail(400, 'VALIDATION_ERROR', 'Email/nomor telepon dan password wajib diisi')
    }

    const accounts = readMockCustomers()
    const found = accounts.find(
      (acc) =>
        (acc.email.toLowerCase() === identifier || acc.telepon === identifier) &&
        acc.password === password,
    )

    if (!found) {
      return fail(401, 'UNAUTHORIZED', 'Email/nomor telepon atau password salah')
    }

    const profile = {
      id: found.id,
      nama: found.nama,
      email: found.email,
      telepon: found.telepon,
      kota: found.kota,
      provider: found.provider,
    }
    saveMockCustomerSession(profile)
    return ok({ customer: profile })
  }),

  http.post('*/api/v1/public/customers/google', async ({ request }) => {
    await maybeDelay()
    const body = (await request.json().catch(() => null)) as { code?: string } | null
    if (!body?.code?.trim()) {
      return fail(400, 'VALIDATION_ERROR', 'Kode otorisasi Google tidak valid')
    }

    const accounts = readMockCustomers()
    const existing = accounts.find((acc) => acc.email.toLowerCase() === 'andi.pratama@gmail.com')

    if (existing && !existing.needs_profile_completion && existing.telepon.trim()) {
      const profile = {
        id: existing.id,
        nama: existing.nama,
        email: existing.email,
        telepon: existing.telepon,
        kota: existing.kota,
        provider: 'google' as const,
        is_new_user: false,
        needs_profile_completion: false,
      }
      saveMockCustomerSession(profile)
      return ok({ customer: profile })
    }

    const newGoogleAccount: MockCustomerAccount = existing ?? {
      id: 'cust-google-1',
      nama: 'Andi Pratama',
      email: 'andi.pratama@gmail.com',
      telepon: '',
      password: '',
      provider: 'google',
      needs_profile_completion: true,
    }
    if (!existing) {
      accounts.push(newGoogleAccount)
      saveMockCustomers(accounts)
    }

    const profile = {
      id: newGoogleAccount.id,
      nama: newGoogleAccount.nama,
      email: newGoogleAccount.email,
      telepon: newGoogleAccount.telepon,
      kota: newGoogleAccount.kota,
      provider: 'google' as const,
      is_new_user: true,
      needs_profile_completion: true,
    }
    saveMockCustomerSession(profile)
    return ok({ customer: profile })
  }),

  http.get('*/api/v1/public/customers/me', async () => {
    await maybeDelay()
    const session = readMockCustomerSession()
    if (!session) {
      return fail(401, 'UNAUTHORIZED', 'Belum login sebagai pelanggan')
    }
    return ok({ customer: session })
  }),

  http.patch('*/api/v1/public/customers/me', async ({ request }) => {
    await maybeDelay()
    const session = readMockCustomerSession()
    if (!session) {
      return fail(401, 'UNAUTHORIZED', 'Belum login sebagai pelanggan')
    }

    const body = (await request.json().catch(() => null)) as {
      nama?: string
      email?: string
      telepon?: string
      kota?: string
    } | null
    const nama = body?.nama?.trim() ?? ''
    const email = body?.email?.trim().toLowerCase() ?? ''
    const telepon = body?.telepon?.trim() ?? ''
    const kota = body?.kota?.trim() || undefined

    if (!nama || !email || !telepon) {
      return fail(400, 'VALIDATION_ERROR', 'Nama, email, dan nomor telepon wajib diisi')
    }

    const updated = {
      ...session,
      nama,
      email,
      telepon,
      kota,
      is_new_user: false,
      needs_profile_completion: false,
    }
    const accounts = readMockCustomers()
    const idx = accounts.findIndex((acc) => acc.id === session.id || acc.email === session.email)
    if (idx >= 0) {
      accounts[idx] = {
        ...accounts[idx],
        nama,
        email,
        telepon,
        kota,
        needs_profile_completion: false,
      }
      saveMockCustomers(accounts)
    }
    saveMockCustomerSession(updated)
    return ok({ customer: updated })
  }),

  http.post('*/api/v1/public/customers/logout', async () => {
    await maybeDelay()
    saveMockCustomerSession(null)
    return ok({ message: 'Berhasil keluar' })
  }),

  // POST /api/v1/auth/register — Registrasi mitra/pemilik usaha baru (multi-layer quiz)
  http.post('*/api/v1/auth/register', async ({ request }) => {
    await maybeDelay()
    const parsed = await parseJsonBody(request)
    if (!parsed.ok) {
      return parsed.response
    }

    const email =
      typeof parsed.data.email === 'string' ? parsed.data.email.trim().toLowerCase() : ''
    const password = typeof parsed.data.password === 'string' ? parsed.data.password : ''
    const namaUsaha =
      typeof parsed.data.nama_usaha === 'string' ? parsed.data.nama_usaha.trim() : ''
    const slug = typeof parsed.data.slug === 'string' ? parsed.data.slug.trim().toLowerCase() : ''
    const category =
      parsed.data.category === 'fashion-style' ||
      parsed.data.category === 'health' ||
      parsed.data.category === 'restaurant-cafe'
        ? parsed.data.category
        : null
    const bookingMode = category === 'restaurant-cafe' ? 'table_capacity' : 'time_slot'
    const deskripsi = typeof parsed.data.deskripsi === 'string' ? parsed.data.deskripsi.trim() : ''
    const alamat = typeof parsed.data.alamat === 'string' ? parsed.data.alamat.trim() : ''
    const rawGmaps = parsed.data.link_gmaps
    const linkGmaps =
      rawGmaps === null || rawGmaps === undefined || rawGmaps === ''
        ? null
        : typeof rawGmaps === 'string'
          ? rawGmaps.trim()
          : null
    const rawWa = typeof parsed.data.no_wa === 'string' ? parsed.data.no_wa : ''
    const jamBuka = typeof parsed.data.jam_buka === 'string' ? parsed.data.jam_buka.trim() : ''
    const jamTutup = typeof parsed.data.jam_tutup === 'string' ? parsed.data.jam_tutup.trim() : ''
    const istirahatMulai =
      parsed.data.jam_istirahat_mulai === null ||
      parsed.data.jam_istirahat_mulai === undefined ||
      parsed.data.jam_istirahat_mulai === ''
        ? null
        : typeof parsed.data.jam_istirahat_mulai === 'string'
          ? parsed.data.jam_istirahat_mulai.trim()
          : null
    const istirahatSelesai =
      parsed.data.jam_istirahat_selesai === null ||
      parsed.data.jam_istirahat_selesai === undefined ||
      parsed.data.jam_istirahat_selesai === ''
        ? null
        : typeof parsed.data.jam_istirahat_selesai === 'string'
          ? parsed.data.jam_istirahat_selesai.trim()
          : null
    const hariLiburRutin = Array.isArray(parsed.data.hari_libur_rutin)
      ? parsed.data.hari_libur_rutin
      : []
    const firstServiceRaw =
      parsed.data.first_service && typeof parsed.data.first_service === 'object'
        ? (parsed.data.first_service as Record<string, unknown>)
        : null

    if (!category) {
      return fail(400, 'VALIDATION_ERROR', 'Bidang usaha tidak valid')
    }
    if (namaUsaha.length < 2 || namaUsaha.length > 150) {
      return fail(400, 'VALIDATION_ERROR', 'Nama usaha harus 2 sampai 150 karakter')
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
      return fail(
        400,
        'VALIDATION_ERROR',
        'Tautan usaha hanya boleh huruf kecil, angka, dan tanda hubung',
      )
    }
    if (!alamat) {
      return fail(400, 'VALIDATION_ERROR', 'Alamat usaha wajib diisi')
    }
    if (linkGmaps !== null && !isValidGmapsUrl(linkGmaps)) {
      return fail(
        400,
        'VALIDATION_ERROR',
        'Link Google Maps harus memakai https:// dan host resmi Google Maps',
      )
    }
    const normalizedWa = normalizeWa(rawWa)
    if (!normalizedWa) {
      return fail(400, 'VALIDATION_ERROR', 'Nomor WhatsApp usaha tidak valid')
    }
    const openMin = timeToMinutes(jamBuka)
    const closeMin = timeToMinutes(jamTutup)
    if (openMin === null || closeMin === null || closeMin <= openMin) {
      return fail(400, 'VALIDATION_ERROR', 'Jam buka harus lebih kecil dari jam tutup')
    }
    if ((istirahatMulai === null) !== (istirahatSelesai === null)) {
      return fail(400, 'VALIDATION_ERROR', 'Jam istirahat mulai dan selesai harus diisi keduanya')
    }
    if (istirahatMulai !== null && istirahatSelesai !== null) {
      const breakStart = timeToMinutes(istirahatMulai)
      const breakEnd = timeToMinutes(istirahatSelesai)
      if (
        breakStart === null ||
        breakEnd === null ||
        breakStart < openMin ||
        breakEnd <= breakStart ||
        breakEnd > closeMin
      ) {
        return fail(
          400,
          'VALIDATION_ERROR',
          'Jam istirahat harus berada di dalam jam buka dan tutup',
        )
      }
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail(400, 'VALIDATION_ERROR', 'Format email pemilik tidak valid')
    }
    if (password.length < 8) {
      return fail(400, 'VALIDATION_ERROR', 'Kata sandi minimal 8 karakter')
    }
    if (!firstServiceRaw) {
      return fail(400, 'VALIDATION_ERROR', 'Layanan atau area meja pertama wajib diisi')
    }

    const serviceName =
      typeof firstServiceRaw.nama_layanan === 'string' ? firstServiceRaw.nama_layanan.trim() : ''
    const servicePrice = Number(firstServiceRaw.harga ?? 0)
    const serviceDuration = Number(
      firstServiceRaw.durasi_menit ?? (bookingMode === 'table_capacity' ? 60 : 30),
    )
    const totalTables =
      bookingMode === 'table_capacity' ? Number(firstServiceRaw.total_tables ?? 0) : undefined
    const maxGuests =
      bookingMode === 'table_capacity' ? Number(firstServiceRaw.max_guests ?? 0) : null

    if (serviceName.length < 1 || serviceName.length > 120) {
      return fail(400, 'VALIDATION_ERROR', 'Nama layanan pertama wajib diisi')
    }
    if (!Number.isInteger(servicePrice) || servicePrice < 0 || servicePrice > 100_000_000) {
      return fail(400, 'VALIDATION_ERROR', 'Harga layanan harus bilangan bulat 0 sampai 100000000')
    }
    if (
      !Number.isInteger(serviceDuration) ||
      serviceDuration < 5 ||
      serviceDuration > 480 ||
      serviceDuration % 5 !== 0
    ) {
      return fail(400, 'VALIDATION_ERROR', 'Durasi layanan harus 5 sampai 480 menit kelipatan 5')
    }
    if (bookingMode === 'table_capacity') {
      if (!Number.isInteger(totalTables) || (totalTables ?? 0) < 1) {
        return fail(400, 'VALIDATION_ERROR', 'Jumlah meja minimal 1')
      }
      if (!Number.isInteger(maxGuests) || (maxGuests ?? 0) < 1) {
        return fail(400, 'VALIDATION_ERROR', 'Kapasitas tamu per meja minimal 1')
      }
    }

    const db = getDb()
    if (db.users.some((item) => item.email.toLowerCase() === email)) {
      return fail(409, 'VALIDATION_ERROR', 'Email sudah terdaftar sebagai akun mitra.')
    }
    if (db.businesses.some((item) => item.slug.toLowerCase() === slug)) {
      return fail(
        409,
        'VALIDATION_ERROR',
        'Alamat tautan usaha sudah dipakai. Gunakan nama tautan lain.',
      )
    }

    const nowIso = formatIsoWib()
    const businessId = generateId()
    const serviceId = generateId()
    const userId = generateId()

    const newBusiness: Business = {
      id: businessId,
      slug,
      nama_usaha: namaUsaha,
      deskripsi,
      alamat,
      link_gmaps: linkGmaps,
      no_wa: normalizedWa,
      jam_buka: jamBuka,
      jam_tutup: jamTutup,
      jam_istirahat_mulai: istirahatMulai,
      jam_istirahat_selesai: istirahatSelesai,
      hari_libur_rutin: Array.from(
        new Set(
          (hariLiburRutin as number[]).filter(
            (day) => Number.isInteger(day) && day >= 0 && day <= 6,
          ),
        ),
      ).sort((a, b) => a - b),
      tanggal_libur_khusus: [],
      enable_staff_selection: false,
      timezone: 'Asia/Jakarta',
      category,
      booking_mode: bookingMode,
      status_toko: 'open',
      tutup_sampai_tanggal: null,
    }

    const newService: MockService = {
      id: serviceId,
      business_id: businessId,
      nama_layanan: serviceName,
      harga: servicePrice,
      durasi_menit: serviceDuration,
      is_active: true,
      ...(bookingMode === 'table_capacity'
        ? { total_tables: totalTables, max_guests: maxGuests }
        : {}),
      created_at: nowIso,
      updated_at: nowIso,
    }

    const newUser = {
      id: userId,
      business_id: businessId,
      email,
      password,
    }

    db.businesses.push(newBusiness)
    db.services.push(newService)
    db.users.push(newUser)
    db.session = {
      user_id: userId,
      business_id: businessId,
      expires_at: new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString(),
    }
    saveDb(db)

    return ok(
      {
        user: {
          id: userId,
          email,
          business_id: businessId,
          nama_usaha: namaUsaha,
        },
        business: newBusiness,
        expires_in: SESSION_TTL_SECONDS,
      },
      201,
    )
  }),

  // GET /api/v1/public/customers/bookings — Riwayat aktivitas antrean pelanggan (FE-34 / BE-28)
  http.get('*/api/v1/public/customers/bookings', async () => {
    await maybeDelay()
    const session = readMockCustomerSession()
    if (!session) {
      return fail(401, 'UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.')
    }
    const db = getDb()
    expireOverdueBookings(db)
    const sessionPhone = session.telepon ? (normalizeWa(session.telepon) ?? session.telepon) : null
    const items: CustomerBookingItem[] = db.bookings
      .filter((booking) => {
        if (booking.customer_id && booking.customer_id === session.id) {
          return true
        }
        const bookingPhone = booking.no_wa ? (normalizeWa(booking.no_wa) ?? booking.no_wa) : null
        return Boolean(sessionPhone && bookingPhone && sessionPhone === bookingPhone)
      })
      .slice()
      .sort((a, b) => {
        const keyA = `${a.tanggal}T${a.jam_mulai}`
        const keyB = `${b.tanggal}T${b.jam_mulai}`
        if (keyA !== keyB) return keyB.localeCompare(keyA)
        return b.created_at.localeCompare(a.created_at)
      })
      .map((booking) => {
        const business = db.businesses.find((item) => item.id === booking.business_id)
        const service = db.services.find((item) => item.id === booking.service_id)
        return {
          id: booking.id,
          kode_booking: booking.kode_booking,
          nama_usaha: business?.nama_usaha ?? 'Usaha UMKM',
          nama_layanan: service?.nama_layanan ?? 'Layanan',
          status: booking.status,
          booking_mode:
            booking.booking_mode ??
            (isTableCapacityBusiness(business) ? 'table_capacity' : 'time_slot'),
          jumlah_tamu: booking.jumlah_tamu ?? null,
          expires_at: booking.expires_at ?? null,
          cancel_reason: booking.cancel_reason ?? null,
          waktu_mulai: `${booking.tanggal}T${booking.jam_mulai}:00+07:00`,
          tanggal: booking.tanggal,
          jam_mulai: booking.jam_mulai,
          jam_selesai: booking.jam_selesai,
        }
      })

    return ok(items)
  }),
]

interface MockCustomerAccount {
  id: string
  nama: string
  email: string
  telepon: string
  kota?: string
  password: string
  provider: 'local' | 'google'
  needs_profile_completion?: boolean
}

const MOCK_CUSTOMER_ACCOUNTS_KEY = 'siram_mock_customers_v1'
const MOCK_CUSTOMER_SESSION_KEY = 'siram_customer_session_v1'

const DEFAULT_MOCK_CUSTOMERS: MockCustomerAccount[] = [
  {
    id: 'cust-demo-1',
    nama: 'Budi Santoso',
    email: 'budi@example.com',
    telepon: '081234567890',
    password: 'password123',
    provider: 'local',
  },
]

function readMockCustomers(): MockCustomerAccount[] {
  if (typeof window === 'undefined') return [...DEFAULT_MOCK_CUSTOMERS]
  try {
    const raw = window.localStorage.getItem(MOCK_CUSTOMER_ACCOUNTS_KEY)
    if (!raw) return [...DEFAULT_MOCK_CUSTOMERS]
    const parsed = JSON.parse(raw) as MockCustomerAccount[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_MOCK_CUSTOMERS]
  } catch {
    return [...DEFAULT_MOCK_CUSTOMERS]
  }
}

function saveMockCustomers(accounts: MockCustomerAccount[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(MOCK_CUSTOMER_ACCOUNTS_KEY, JSON.stringify(accounts))
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

function readMockCustomerSession() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(MOCK_CUSTOMER_SESSION_KEY)
    return raw ? (JSON.parse(raw) as Omit<MockCustomerAccount, 'password'>) : null
  } catch {
    return null
  }
}

function saveMockCustomerSession(profile: Omit<MockCustomerAccount, 'password'> | null) {
  if (typeof window === 'undefined') return
  try {
    if (profile) {
      window.localStorage.setItem(MOCK_CUSTOMER_SESSION_KEY, JSON.stringify(profile))
    } else {
      window.localStorage.removeItem(MOCK_CUSTOMER_SESSION_KEY)
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}
