import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CustomerAuthProvider } from '@/features/customerAuth'
import { resetDb } from '@/mocks/db'
import { addDays, getNowWib, getWeekday } from '@/mocks/domain'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { BookingPage, type BookingPageProps } from './BookingPage'

function findNextOpenDayNumber(routineHolidays: number[]): {
  ymd: string
  day: number
  monthOffset: number
} {
  const todayYmd = getNowWib().date
  const [todayYear, todayMonth] = todayYmd.split('-').map(Number)

  for (let offset = 2; offset <= 25; offset++) {
    const candidate = addDays(todayYmd, offset)
    if (!routineHolidays.includes(getWeekday(candidate))) {
      const [candYear, candMonth, candDay] = candidate.split('-').map(Number)
      const monthOffset = (candYear - todayYear) * 12 + (candMonth - todayMonth)
      return { ymd: candidate, day: candDay, monthOffset }
    }
  }
  throw new Error('Tidak menemukan tanggal buka')
}

async function selectOpenDateInCalendar(
  user: ReturnType<typeof userEvent.setup>,
  routineHolidays: number[],
) {
  const { ymd, day, monthOffset } = findNextOpenDayNumber(routineHolidays)
  if (monthOffset > 0) {
    for (let i = 0; i < monthOffset; i++) {
      await user.click(screen.getByRole('button', { name: /next month/i }))
    }
  }

  const dayButtons = screen.getAllByRole('button').filter((btn) => {
    return (
      btn.hasAttribute('data-day') &&
      btn.textContent?.trim() === String(day) &&
      !btn.hasAttribute('disabled') &&
      btn.getAttribute('aria-disabled') !== 'true'
    )
  })
  const target = dayButtons[0]
  if (!target) {
    throw new Error(`Tombol tanggal ${day} tidak tersedia atau disabled`)
  }
  await user.click(target)
  return ymd
}

function renderBookingPage(props: BookingPageProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CustomerAuthProvider>
          <BookingPage {...props} />
        </CustomerAuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('BookingPage', () => {
  beforeAll(() => {
    server.listen()
  })

  beforeEach(() => {
    window.localStorage.clear()
    setMockDelayEnabled(false)
    resetDb()
    vi.spyOn(toast, 'error').mockImplementation(() => '')
  })

  afterEach(() => {
    server.resetHandlers()
    vi.restoreAllMocks()
  })

  afterAll(() => {
    server.close()
  })

  it('completes happy path booking, calls onBooked with kode_booking, and hides booked slot on refetch', async () => {
    const user = userEvent.setup()
    const onBooked = vi.fn()

    renderBookingPage({ slug: 'pangkas-rapi-studio', onBooked })

    // Step 1: Pilih layanan
    expect(await screen.findByText('1. Pilih Layanan')).toBeInTheDocument()
    expect(screen.queryByText(/pilih staf/i)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Potong Rambut Reguler/i }))

    // Step 2: Pilih tanggal buka (Senin=1 libur rutin di seed barber)
    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
    const chosenDate = await selectOpenDateInCalendar(user, [1])

    // Step 3: Pilih slot pertama yang tersedia
    expect(await screen.findByText('3. Pilih Jam')).toBeInTheDocument()
    const slotButtons = await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })
    const chosenSlot = slotButtons[0].textContent ?? ''
    await user.click(slotButtons[0])

    // Step 4: Form pelanggan + preview normalisasi WA
    expect(await screen.findByText('4. Data Pelanggan')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nama Lengkap'), 'Budi Santoso')
    await user.type(screen.getByLabelText('Nomor WhatsApp'), '0812-3456-7890')
    expect(await screen.findByText('6281234567890')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Catatan/), 'Rapikan samping')
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Ringkasan' }))

    // Step 5: Ringkasan & konfirmasi
    expect(await screen.findByText('5. Ringkasan Booking')).toBeInTheDocument()
    expect(screen.getByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByText('6281234567890')).toBeInTheDocument()
    expect(screen.getByText('Rapikan samping')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Konfirmasi Booking' }))

    await waitFor(() => {
      expect(onBooked).toHaveBeenCalledTimes(1)
    })
    expect(onBooked.mock.calls[0][0]).toMatch(/^[A-Z0-9-]+$/)

    // Verifikasi slot yang baru dibooking tidak lagi muncul pada query slot berikutnya
    const verifyRes = await fetch(
      `/api/v1/businesses/pangkas-rapi-studio/slots?service_id=11111111-aaaa-4111-8111-000000000001&date=${chosenDate}`,
    )
    const verifyJson = (await verifyRes.json()) as {
      data: { slots: Array<{ jam_mulai: string }> }
    }
    expect(verifyJson.data.slots.some((slot) => slot.jam_mulai === chosenSlot)).toBe(false)
  })

  it('prefills service from initialServiceId and stays on step 1 until the user continues', async () => {
    const user = userEvent.setup()
    renderBookingPage({
      slug: 'pangkas-rapi-studio',
      initialServiceId: '11111111-aaaa-4111-8111-000000000001',
    })

    expect(await screen.findByText('1. Pilih Layanan')).toBeInTheDocument()
    expect(screen.queryByText('2. Pilih Tanggal')).not.toBeInTheDocument()
    const selectedService = screen.getByRole('button', { name: /Potong Rambut Reguler/i })
    expect(selectedService.className).toMatch(/border-brand-accent/)

    await user.click(selectedService)
    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
  })

  it('validates invalid WhatsApp number before proceeding to summary', async () => {
    const user = userEvent.setup()

    renderBookingPage({
      slug: 'pangkas-rapi-studio',
      initialServiceId: '11111111-aaaa-4111-8111-000000000001',
    })

    expect(await screen.findByText('1. Pilih Layanan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Potong Rambut Reguler/i }))
    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
    await selectOpenDateInCalendar(user, [1])

    const slotButtons = await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })
    await user.click(slotButtons[0])

    await user.type(screen.getByLabelText('Nama Lengkap'), 'Siti Rahma')
    await user.type(screen.getByLabelText('Nomor WhatsApp'), '021-12345')
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Ringkasan' }))

    expect(
      await screen.findByText('Nomor WhatsApp tidak valid. Gunakan format 08xx atau 628xx.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('5. Ringkasan Booking')).not.toBeInTheDocument()
  })

  it('handles 409 conflict by showing toast, returning to step 3, and refetching slots', async () => {
    const user = userEvent.setup()
    let slotsFetchCount = 0

    server.use(
      http.get('*/api/v1/businesses/:slug/slots', () => {
        slotsFetchCount += 1
        return HttpResponse.json({
          success: true,
          data: {
            date: '2026-12-26',
            is_holiday: false,
            holiday_reason: null,
            service_id: '11111111-aaaa-4111-8111-000000000001',
            durasi_menit: 30,
            slots: [{ jam_mulai: '10:00', jam_selesai: '10:30' }],
          },
        })
      }),
      http.post('*/api/v1/bookings', () => {
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'SLOT_ALREADY_BOOKED',
              message: 'Slot baru saja terisi.',
            },
          },
          { status: 409 },
        )
      }),
    )

    renderBookingPage({
      slug: 'pangkas-rapi-studio',
      initialServiceId: '11111111-aaaa-4111-8111-000000000001',
    })

    expect(await screen.findByText('1. Pilih Layanan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Potong Rambut Reguler/i }))
    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
    await selectOpenDateInCalendar(user, [1])

    await user.click(await screen.findByRole('button', { name: '10:00' }))
    await user.type(screen.getByLabelText('Nama Lengkap'), 'Andi Wijaya')
    await user.type(screen.getByLabelText('Nomor WhatsApp'), '081234567890')
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Ringkasan' }))
    await user.click(await screen.findByRole('button', { name: 'Konfirmasi Booking' }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Maaf, slot baru saja terisi. Silakan pilih jam lain.',
      )
    })
    expect(await screen.findByText('3. Pilih Jam')).toBeInTheDocument()
    expect(slotsFetchCount).toBeGreaterThanOrEqual(2)
  })

  it('shows rate limit alert on 429 and maps 400 field errors back to step 4', async () => {
    const user = userEvent.setup()
    let mode: '429' | '400' = '429'

    server.use(
      http.post('*/api/v1/bookings', () => {
        if (mode === '429') {
          return HttpResponse.json(
            {
              success: false,
              error: {
                code: 'RATE_LIMITED',
                message: 'Terlalu banyak permintaan booking. Coba lagi nanti.',
              },
            },
            { status: 429 },
          )
        }
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validasi gagal',
              details: {
                no_wa: 'Nomor WA ditolak oleh server.',
              },
            },
          },
          { status: 400 },
        )
      }),
    )

    renderBookingPage({
      slug: 'pangkas-rapi-studio',
      initialServiceId: '11111111-aaaa-4111-8111-000000000001',
    })

    expect(await screen.findByText('1. Pilih Layanan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Potong Rambut Reguler/i }))
    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
    await selectOpenDateInCalendar(user, [1])

    const slotButtons = await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })
    await user.click(slotButtons[0])
    await user.type(screen.getByLabelText('Nama Lengkap'), 'Rina Kusuma')
    await user.type(screen.getByLabelText('Nomor WhatsApp'), '081234567890')
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Ringkasan' }))
    await user.click(await screen.findByRole('button', { name: 'Konfirmasi Booking' }))

    expect(
      await screen.findByText('Terlalu banyak permintaan booking. Coba lagi nanti.'),
    ).toBeInTheDocument()

    mode = '400'
    await user.click(screen.getByRole('button', { name: 'Konfirmasi Booking' }))

    expect(await screen.findByText('4. Data Pelanggan')).toBeInTheDocument()
    expect(await screen.findByText('Nomor WA ditolak oleh server.')).toBeInTheDocument()
  })

  it('supports table_capacity flow for restaurant-cafe with guest stepper and handles TABLES_FULL 409', async () => {
    const user = userEvent.setup()

    renderBookingPage({
      slug: 'kopi-teduh-roastery',
    })

    expect(await screen.findByText('1. Pilih Meja / Area')).toBeInTheDocument()
    const tableBadges = await screen.findAllByText(/Tersisa \d+ dari \d+ meja/)
    expect(tableBadges.length).toBeGreaterThan(0)

    await user.click(tableBadges[0])

    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
    await selectOpenDateInCalendar(user, [])

    expect(await screen.findByText('3. Jam Kedatangan & Jumlah Tamu')).toBeInTheDocument()
    expect(screen.getByText('Jumlah Tamu')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tambah jumlah tamu' }))

    const arrivalSlots = await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })
    await user.click(arrivalSlots[0])

    expect(await screen.findByText('4. Data Pelanggan')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nama Lengkap'), 'Budi Resto')
    await user.type(screen.getByLabelText('Nomor WhatsApp'), '081234567890')
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Ringkasan' }))

    expect(await screen.findByText('5. Ringkasan Booking')).toBeInTheDocument()
    expect(screen.getByText('2 orang')).toBeInTheDocument()

    server.use(
      http.post('*/api/v1/bookings', () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'TABLES_FULL',
              message: 'Meja di area ini sudah penuh.',
            },
          },
          { status: 409 },
        ),
      ),
    )

    await user.click(screen.getByRole('button', { name: 'Konfirmasi Booking' }))
    expect(await screen.findByText('3. Jam Kedatangan & Jumlah Tamu')).toBeInTheDocument()
  })

  it('does not trigger premature no_wa error when logged-in customer has empty telepon', async () => {
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-google-empty-phone',
        nama: 'Rina Google',
        email: 'rina@gmail.com',
        telepon: '',
        provider: 'google',
      }),
    )

    const user = userEvent.setup()
    renderBookingPage({
      slug: 'pangkas-rapi-studio',
      initialServiceId: '11111111-aaaa-4111-8111-000000000001',
    })

    expect(await screen.findByText('1. Pilih Layanan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Potong Rambut Reguler/i }))
    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
    await selectOpenDateInCalendar(user, [1])

    const slotButtons = await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })
    await user.click(slotButtons[0])

    expect(await screen.findByText('4. Data Pelanggan')).toBeInTheDocument()
    expect(screen.getByLabelText('Nama Lengkap')).toHaveValue('Rina Google')
    expect(screen.getByLabelText('Nomor WhatsApp')).toHaveValue('')
    expect(screen.queryByText(/nomor whatsapp wajib diisi/i)).not.toBeInTheDocument()
  })

  it('maps 400 validation error with details.field format back to step 4', async () => {
    const user = userEvent.setup()

    server.use(
      http.post('*/api/v1/bookings', () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Format nomor WhatsApp tidak valid di server.',
              details: {
                field: 'no_wa',
              },
            },
          },
          { status: 400 },
        ),
      ),
    )

    renderBookingPage({
      slug: 'pangkas-rapi-studio',
      initialServiceId: '11111111-aaaa-4111-8111-000000000001',
    })

    expect(await screen.findByText('1. Pilih Layanan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Potong Rambut Reguler/i }))
    expect(await screen.findByText('2. Pilih Tanggal')).toBeInTheDocument()
    await selectOpenDateInCalendar(user, [1])

    const slotButtons = await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })
    await user.click(slotButtons[0])
    await user.type(screen.getByLabelText('Nama Lengkap'), 'Rina Kusuma')
    await user.type(screen.getByLabelText('Nomor WhatsApp'), '081234567890')
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Ringkasan' }))
    await user.click(await screen.findByRole('button', { name: 'Konfirmasi Booking' }))

    expect(await screen.findByText('4. Data Pelanggan')).toBeInTheDocument()
    expect(
      await screen.findByText('Format nomor WhatsApp tidak valid di server.'),
    ).toBeInTheDocument()
  })
})
