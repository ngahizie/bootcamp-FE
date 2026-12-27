import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  ApiError,
  createAdminService,
  createBooking,
  createWalkInBooking,
  getAdminBookings,
  getAdminServices,
  getAuthMe,
  getAvailableSlots,
  getBusinessBySlug,
  getTicketByCode,
  loginAdmin,
  logoutAdmin,
  toggleAdminService,
  updateBookingStatus,
} from '@/api'
import { DEMO_ACCOUNTS, getDb, resetDb, saveDb } from './db'
import { addDays, getNowWib, getWeekday } from './domain'
import { setMockDelayEnabled } from './handlers'
import { server } from './server'

function getNextOpenDate(
  routineHolidays: number[],
  specialHolidays: string[] = [],
  startOffset = 3,
): string {
  const today = getNowWib().date
  for (let offset = startOffset; offset < startOffset + 21; offset++) {
    const candidate = addDays(today, offset)
    if (!routineHolidays.includes(getWeekday(candidate)) && !specialHolidays.includes(candidate)) {
      return candidate
    }
  }
  return addDays(today, startOffset)
}

describe('MSW Mock API Handlers', () => {
  beforeAll(() => {
    setMockDelayEnabled(false)
    server.listen({ onUnhandledFrame: 'error' })
  })

  beforeEach(() => {
    window.localStorage.clear()
    resetDb()
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    server.close()
  })

  it('mengembalikan profil usaha publik dan hanya layanan aktif', async () => {
    const result = await getBusinessBySlug('pangkas-rapi-studio')
    expect(result.business.slug).toBe('pangkas-rapi-studio')
    expect(result.services.length).toBeGreaterThan(0)
    expect(result.services.every((s) => s.nama_layanan !== 'Hair Coloring')).toBe(true)
  })

  it('membuat booking online, menyamarkan no_wa di publik, dan menolak bentrok 409', async () => {
    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const service = profile.services[0]
    const date = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
    )

    const before = await getAvailableSlots('pangkas-rapi-studio', service.id, date)
    expect(before.slots.some((s) => s.jam_mulai === '10:00')).toBe(true)

    const created = await createBooking({
      business_slug: 'pangkas-rapi-studio',
      service_id: service.id,
      tanggal: date,
      jam_mulai: '10:00',
      nama_pelanggan: 'Agus Setiawan',
      no_wa: '0812-3456-7890',
      catatan: 'Rapiin bagian atas',
    })

    expect(created.kode_booking).toMatch(/^INV-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/)
    expect(created.no_wa_masked).toBe('0812-****-7890')
    expect('no_wa' in created).toBe(false)

    // Tiket publik tidak pernah membocorkan nomor WA penuh
    const ticket = await getTicketByCode(created.kode_booking)
    expect(ticket.no_wa_masked).toBe('0812-****-7890')
    expect(ticket.estimasi_antrean_ke).toBeGreaterThanOrEqual(1)
    expect('no_wa' in ticket).toBe(false)

    // Slot yang baru dipesan harus hilang
    const after = await getAvailableSlots('pangkas-rapi-studio', service.id, date)
    expect(after.slots.some((s) => s.jam_mulai === '10:00')).toBe(false)

    // Booking ulang slot yang sama -> 409 SLOT_ALREADY_BOOKED
    await expect(
      createBooking({
        business_slug: 'pangkas-rapi-studio',
        service_id: service.id,
        tanggal: date,
        jam_mulai: '10:00',
        nama_pelanggan: 'Pelanggan Kedua',
        no_wa: '081398765432',
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'SLOT_ALREADY_BOOKED',
    })
  })

  it('membatasi maksimal 3 booking aktif per WA per tanggal dengan 429 RATE_LIMITED', async () => {
    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const service = profile.services[0]
    const date = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      3,
    )

    for (const jam of ['09:00', '10:00', '11:00']) {
      await createBooking({
        business_slug: 'pangkas-rapi-studio',
        service_id: service.id,
        tanggal: date,
        jam_mulai: jam,
        nama_pelanggan: 'Spammer Test',
        no_wa: '+62 812 9999 8888',
      })
    }

    let caught: unknown
    try {
      await createBooking({
        business_slug: 'pangkas-rapi-studio',
        service_id: service.id,
        tanggal: date,
        jam_mulai: '14:00',
        nama_pelanggan: 'Spammer Test',
        no_wa: '081299998888',
      })
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(ApiError)
    const apiErr = caught as ApiError
    expect(apiErr.status).toBe(429)
    expect(apiErr.code).toBe('RATE_LIMITED')
    expect(apiErr.retryAfter).toBe(60)
  })

  it('menolak endpoint admin tanpa sesi dengan 401 dan mendukung login/me/logout', async () => {
    await expect(getAdminBookings()).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    })
    await expect(getAuthMe()).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    })

    await expect(
      loginAdmin({ email: DEMO_ACCOUNTS.barber.email, password: 'salah' }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    })

    const loginRes = await loginAdmin(DEMO_ACCOUNTS.barber)
    expect(loginRes.user.email).toBe(DEMO_ACCOUNTS.barber.email)
    expect('access_token' in loginRes).toBe(false)

    const me = await getAuthMe()
    expect(me.business.slug).toBe('pangkas-rapi-studio')

    const bookings = await getAdminBookings({ date: getNowWib().date })
    expect(bookings.bookings.length).toBeGreaterThan(0)
    expect(bookings.summary.total).toBe(bookings.bookings.length)

    await logoutAdmin()
    await expect(getAdminBookings()).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    })
  })

  it('menjalankan transisi status valid, menolak invalid, dan batal membuka slot kembali', async () => {
    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const service = profile.services[0]
    const date = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      4,
    )

    const created = await createBooking({
      business_slug: 'pangkas-rapi-studio',
      service_id: service.id,
      tanggal: date,
      jam_mulai: '15:00',
      nama_pelanggan: 'Rama',
      no_wa: '081211112222',
    })

    await loginAdmin(DEMO_ACCOUNTS.barber)
    const list = await getAdminBookings({ date })
    const booked = list.bookings.find((item) => item.kode_booking === created.kode_booking)
    expect(booked).toBeDefined()
    expect(booked?.no_wa).toBe('6281211112222')

    // Transisi langsung menunggu -> selesai harus gagal
    await expect(updateBookingStatus(booked!.id, { status: 'selesai' })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_STATUS_TRANSITION',
    })

    // Batal valid dan membuka slot kembali
    const cancelled = await updateBookingStatus(booked!.id, { status: 'batal' })
    expect(cancelled.status).toBe('batal')

    // Slot 15:00 harus kembali tersedia di endpoint publik
    const slotsAfterCancel = await getAvailableSlots('pangkas-rapi-studio', service.id, date)
    expect(slotsAfterCancel.slots.some((s) => s.jam_mulai === '15:00')).toBe(true)

    // Status terminal batal tidak bisa diubah lagi
    await expect(
      updateBookingStatus(booked!.id, { status: 'sedang_dilayani' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_STATUS_TRANSITION',
    })
  })

  it('menjaga isolasi tenant antar usaha dan mengunci slot dari input walk-in', async () => {
    await loginAdmin(DEMO_ACCOUNTS.barber)
    const db = getDb()
    const salonBooking = db.bookings.find(
      (b) => b.business_id === '22222222-2222-4222-8222-222222222222',
    )
    expect(salonBooking).toBeDefined()

    // Admin barber tidak boleh mengubah booking salon -> 404 NOT_FOUND
    await expect(
      updateBookingStatus(salonBooking!.id, { status: 'sedang_dilayani' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    })

    // Walk-in tanpa no_wa mengunci slot yang sama dengan booking online
    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const service = profile.services[0]
    const date = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      2,
    )

    const walkIn = await createWalkInBooking({
      service_id: service.id,
      tanggal: date,
      jam_mulai: '13:00',
      nama_pelanggan: 'Tamu Walk-in',
    })
    expect(walkIn.sumber).toBe('walk_in')
    expect(walkIn.no_wa).toBeNull()

    await expect(
      createBooking({
        business_slug: 'pangkas-rapi-studio',
        service_id: service.id,
        tanggal: date,
        jam_mulai: '13:00',
        nama_pelanggan: 'Pelanggan Online',
        no_wa: '081233334444',
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'SLOT_ALREADY_BOOKED',
    })

    // Admin CRUD layanan + toggle nonaktif
    const createdService = await createAdminService({
      nama_layanan: 'Pijat Kepala',
      harga: 40000,
      durasi_menit: 30,
    })
    expect(createdService.is_active).toBe(true)

    const toggled = await toggleAdminService(createdService.id)
    expect(toggled.is_active).toBe(false)

    const services = await getAdminServices()
    expect(services.some((s) => s.id === createdService.id && !s.is_active)).toBe(true)
  })

  it('menandai tanggal libur khusus dan menolak booking pada hari libur atau layanan nonaktif', async () => {
    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const service = profile.services[0]
    const specialHoliday = profile.business.tanggal_libur_khusus[0]

    const holidaySlots = await getAvailableSlots('pangkas-rapi-studio', service.id, specialHoliday)
    expect(holidaySlots.is_holiday).toBe(true)
    expect(holidaySlots.holiday_reason).toBe('special')
    expect(holidaySlots.slots).toEqual([])

    await expect(
      createBooking({
        business_slug: 'pangkas-rapi-studio',
        service_id: service.id,
        tanggal: specialHoliday,
        jam_mulai: '10:00',
        nama_pelanggan: 'Pelanggan Libur',
        no_wa: '081244445555',
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'OUTSIDE_OPERATIONAL_HOURS',
    })

    const openDate = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      2,
    )
    const inactiveService = getDb().services.find(
      (s) => s.business_id === profile.business.id && !s.is_active,
    )
    expect(inactiveService).toBeDefined()

    await expect(
      createBooking({
        business_slug: 'pangkas-rapi-studio',
        service_id: inactiveService!.id,
        tanggal: openDate,
        jam_mulai: '10:00',
        nama_pelanggan: 'Pelanggan Nonaktif',
        no_wa: '081244445555',
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'SERVICE_INACTIVE',
    })
  })

  it('mendukung durasi layanan fleksibel (13 menit), membulatkan slot berikutnya ke 15 menit (09:30), dan memblokir jam istirahat', async () => {
    await loginAdmin(DEMO_ACCOUNTS.barber)
    const customService = await createAdminService({
      nama_layanan: 'Cukur Cepat',
      harga: 25000,
      durasi_menit: 13,
      is_active: true,
    })

    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const openDate = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      2,
    )

    // Booking jam 09:15 untuk layanan 13 menit -> selesai 09:28
    const booked = await createBooking({
      business_slug: 'pangkas-rapi-studio',
      service_id: customService.id,
      tanggal: openDate,
      jam_mulai: '09:15',
      nama_pelanggan: 'Rudi',
      no_wa: '081255556666',
    })
    expect(booked.jam_mulai).toBe('09:15')
    expect(booked.jam_selesai).toBe('09:28')

    // Slot berikutnya dibulatkan ke kelipatan 15 menit (09:30 -> 09:43), 09:15 hilang, jam istirahat 12:00-13:00 terblokir
    const nextSlots = await getAvailableSlots('pangkas-rapi-studio', customService.id, openDate)
    expect(nextSlots.slots.some((s) => s.jam_mulai === '09:15')).toBe(false)
    const slot0930 = nextSlots.slots.find((s) => s.jam_mulai === '09:30')
    expect(slot0930).toEqual({ jam_mulai: '09:30', jam_selesai: '09:43' })
    expect(nextSlots.slots.some((s) => s.jam_mulai >= '12:00' && s.jam_mulai < '13:00')).toBe(false)
  })

  it('memungkinkan pemilik usaha kategori kesehatan login ke dashboard usaha masing-masing', async () => {
    const dentalLogin = await loginAdmin(DEMO_ACCOUNTS.clinicDental)
    expect(dentalLogin.user.email).toBe(DEMO_ACCOUNTS.clinicDental.email)
    expect(dentalLogin.user.nama_usaha).toBe('Klinik Gigi Senyum Sehat')

    const physioLogin = await loginAdmin(DEMO_ACCOUNTS.clinicPhysio)
    expect(physioLogin.user.email).toBe(DEMO_ACCOUNTS.clinicPhysio.email)
    expect(physioLogin.user.nama_usaha).toBe('Klinik Pratama & Fisioterapi Prima')
  })

  it('mendukung booking paralel berbasis kapasitas meja untuk resto/cafe hingga penuh (409 TABLES_FULL)', async () => {
    const profile = await getBusinessBySlug('kopi-teduh-roastery')
    expect(profile.business.booking_mode).toBe('table_capacity')
    const tableService = profile.services[0]
    expect(tableService.total_tables).toBeGreaterThan(0)

    const openDate = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      2,
    )

    const initialSlots = await getAvailableSlots('kopi-teduh-roastery', tableService.id, openDate)
    expect(initialSlots.booking_mode).toBe('table_capacity')
    const remainingBefore = initialSlots.available_tables ?? 0
    expect(remainingBefore).toBeGreaterThan(0)

    // Pesan sebanyak sisa meja pada jam kedatangan yang sama (booking paralel)
    for (let i = 0; i < remainingBefore; i++) {
      const created = await createBooking({
        business_slug: 'kopi-teduh-roastery',
        service_id: tableService.id,
        tanggal: openDate,
        jam_mulai: '10:00',
        jumlah_tamu: 2,
        nama_pelanggan: `Tamu ${i + 1}`,
        no_wa: `08127777000${i}`,
      })
      expect(created.booking_mode).toBe('table_capacity')
      expect(created.jumlah_tamu).toBe(2)
      expect(created.expires_at).toBeTruthy()
    }

    // Pemesanan berikutnya harus ditolak 409 TABLES_FULL
    await expect(
      createBooking({
        business_slug: 'kopi-teduh-roastery',
        service_id: tableService.id,
        tanggal: openDate,
        jam_mulai: '10:00',
        jumlah_tamu: 2,
        nama_pelanggan: 'Tamu Terakhir',
        no_wa: '081277779999',
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'TABLES_FULL',
    })
  })

  it('membatalkan booking menunggu secara otomatis jika melewati expires_at (15 menit)', async () => {
    const profile = await getBusinessBySlug('kopi-teduh-roastery')
    const tableService = profile.services[0]
    const openDate = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      3,
    )

    const created = await createBooking({
      business_slug: 'kopi-teduh-roastery',
      service_id: tableService.id,
      tanggal: openDate,
      jam_mulai: '11:00',
      jumlah_tamu: 2,
      nama_pelanggan: 'Tamu Telat',
      no_wa: '081288881111',
    })

    // Simulasikan waktu expires_at sudah lewat
    const db = getDb()
    const target = db.bookings.find((b) => b.kode_booking === created.kode_booking)
    expect(target).toBeDefined()
    target!.expires_at = new Date(Date.now() - 60_000).toISOString()
    saveDb(db)

    const ticket = await getTicketByCode(created.kode_booking)
    expect(ticket.status).toBe('batal')
    expect(ticket.cancel_reason).toBe('auto_expired_15m')
  })
})
