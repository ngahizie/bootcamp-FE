import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getAvailableSlots, getBusinessBySlug, loginAdmin } from '@/api'
import { Toaster } from '@/components/ui/sonner'
import { DEMO_ACCOUNTS, resetDb } from '@/mocks/db'
import { addDays, getNowWib, getWeekday } from '@/mocks/domain'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { AdminDashboardPage } from './AdminDashboardPage'
import {
  buildTicketShareUrl,
  buildWhatsAppConfirmationLink,
  buildWhatsAppConfirmationMessage,
} from './whatsappTemplate'

function getNextOpenDate(
  routineHolidays: number[],
  specialHolidays: string[] = [],
  startOffset = 2,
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

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AdminDashboardPage />
      <Toaster />
    </QueryClientProvider>,
  )
}

describe('WhatsApp confirmation template & link builder', () => {
  const sampleBooking = {
    kode_booking: 'INV-7K4M92',
    nama_pelanggan: 'Budi Santoso',
    no_wa: '0812-3456-7890',
    tanggal: '2026-12-23',
    jam_mulai: '10:30',
    jam_selesai: '11:00',
    service: {
      id: 'srv-1',
      nama_layanan: 'Potong Rambut Reguler',
      harga: 35000,
      durasi_menit: 30,
    },
  }

  it('menyusun pesan konfirmasi lengkap dengan sapaan, usaha, layanan, jadwal, kode, dan link tiket', () => {
    const ticketUrl = buildTicketShareUrl(sampleBooking.kode_booking, 'https://kantin.example.test')
    expect(ticketUrl).toBe('https://kantin.example.test/ticket/INV-7K4M92')

    const message = buildWhatsAppConfirmationMessage({
      booking: sampleBooking,
      businessName: 'Pangkas Rapi Studio',
      ticketUrl,
    })

    expect(message).toContain('Halo Budi Santoso')
    expect(message).toContain('Pangkas Rapi Studio')
    expect(message).toContain('#INV-7K4M92')
    expect(message).toContain('Potong Rambut Reguler')
    expect(message).toContain('Rabu, 23 Desember 2026')
    expect(message).toContain('10:30 – 11:00 WIB')
    expect(message).toContain('https://kantin.example.test/ticket/INV-7K4M92')
  })

  it('menghasilkan tautan wa.me ter-encode benar dan mengembalikan null bila no_wa kosong/invalid', () => {
    const link = buildWhatsAppConfirmationLink({
      booking: sampleBooking,
      businessName: 'Pangkas Rapi Studio',
      ticketUrl: 'https://demo.test/ticket/INV-7K4M92',
    })

    expect(link).not.toBeNull()
    expect(link).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/)
    expect(link).toContain(encodeURIComponent('#INV-7K4M92'))
    expect(link).toContain(encodeURIComponent('https://demo.test/ticket/INV-7K4M92'))
    expect(link).not.toContain(' ')

    expect(
      buildWhatsAppConfirmationLink({
        booking: { ...sampleBooking, no_wa: null },
        businessName: 'Pangkas Rapi Studio',
      }),
    ).toBeNull()

    expect(
      buildWhatsAppConfirmationLink({
        booking: { ...sampleBooking, no_wa: '' },
        businessName: 'Pangkas Rapi Studio',
      }),
    ).toBeNull()

    expect(
      buildWhatsAppConfirmationLink({
        booking: { ...sampleBooking, no_wa: '02112345' },
        businessName: 'Pangkas Rapi Studio',
      }),
    ).toBeNull()
  })
})

describe('Walk-in sheet & tombol Kirim WA pada AdminDashboardPage', () => {
  beforeAll(() => {
    setMockDelayEnabled(false)
    server.listen({ onUnhandledFrame: 'error' })
  })

  beforeEach(async () => {
    window.localStorage.clear()
    resetDb()
    await loginAdmin(DEMO_ACCOUNTS.barber)
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    server.close()
  })

  it('menampilkan tombol Kirim WA hanya untuk booking yang memiliki no_wa', async () => {
    renderDashboard()

    // Budi Santoso punya no_wa 6281234567890 -> tombol Kirim WA tampil
    const budiCard = await screen.findByTestId('booking-card-31111111-1111-4111-8111-000000000003')
    const waLink = within(budiCard).getByRole('link', { name: /kirim wa ke budi santoso/i })
    expect(waLink).toHaveAttribute('target', '_blank')
    expect(waLink).toHaveAttribute('rel', 'noopener noreferrer')
    expect(waLink.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/)
    expect(waLink.getAttribute('href')).toContain(encodeURIComponent('#INV-G8H9J2'))

    // Andi Pratama (walk-in tanpa no_wa) -> tombol Kirim WA tidak tampil
    const andiCard = screen.getByTestId('booking-card-31111111-1111-4111-8111-000000000004')
    expect(within(andiCard).queryByRole('link', { name: /kirim wa/i })).not.toBeInTheDocument()
  })

  it('menambah tamu walk-in baru sehingga langsung muncul di daftar dan slot-nya hilang dari endpoint publik', async () => {
    const user = userEvent.setup()
    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const firstService = profile.services[0]
    const openDate = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      2,
    )

    // Verifikasi slot 10:00 tersedia sebelum walk-in
    const slotsBefore = await getAvailableSlots('pangkas-rapi-studio', firstService.id, openDate)
    expect(slotsBefore.slots.some((slot) => slot.jam_mulai === '10:00')).toBe(true)

    renderDashboard()
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()

    // Buka sheet "+ Tambah Walk-in"
    await user.click(screen.getByRole('button', { name: /tambah walk-in/i }))
    const sheet = await screen.findByRole('dialog')

    // Pilih tanggal terbuka agar slot pasti tersedia
    const dateInput = within(sheet).getByLabelText(/^tanggal$/i)
    fireEvent.change(dateInput, { target: { value: openDate } })

    // Pilih slot 10:00
    const slotButton = await within(sheet).findByRole('button', { name: '10:00' })
    await user.click(slotButton)

    // Isi nama tanpa no_wa + catatan opsional
    await user.type(within(sheet).getByLabelText(/nama pelanggan/i), 'Tamu Langsung Baru')
    await user.type(within(sheet).getByLabelText(/catatan/i), 'Datang langsung pagi')

    await user.click(within(sheet).getByRole('button', { name: /simpan & kunci slot/i }))

    // Walk-in baru langsung muncul di dashboard pada tanggal tersebut (tanpa tombol WA)
    expect(await screen.findByText('Tamu Langsung Baru')).toBeInTheDocument()
    const newCard = screen.getByText('Tamu Langsung Baru').closest('[data-slot="card"]')
    expect(newCard).not.toBeNull()
    expect(within(newCard as HTMLElement).getByText('Walk-in')).toBeInTheDocument()
    expect(
      within(newCard as HTMLElement).queryByRole('link', { name: /kirim wa/i }),
    ).not.toBeInTheDocument()

    // Slot 10:00 langsung hilang dari endpoint slot publik
    const slotsAfter = await getAvailableSlots('pangkas-rapi-studio', firstService.id, openDate)
    expect(slotsAfter.slots.some((slot) => slot.jam_mulai === '10:00')).toBe(false)
  })

  it('menangani 409 SLOT_ALREADY_BOOKED dengan refetch slot dan menangani 429 RATE_LIMITED', async () => {
    const user = userEvent.setup()
    const profile = await getBusinessBySlug('pangkas-rapi-studio')
    const openDate = getNextOpenDate(
      profile.business.hari_libur_rutin,
      profile.business.tanggal_libur_khusus,
      3,
    )

    let slotsFetchCount = 0
    server.use(
      http.get('*/api/v1/businesses/:slug/slots', ({ request }) => {
        const reqDate = new URL(request.url).searchParams.get('date')
        if (reqDate === openDate) {
          slotsFetchCount += 1
        }
        return HttpResponse.json({
          success: true,
          data: {
            date: reqDate ?? openDate,
            is_holiday: false,
            holiday_reason: null,
            service_id: profile.services[0].id,
            durasi_menit: 30,
            slots:
              slotsFetchCount <= 1
                ? [
                    { jam_mulai: '10:00', jam_selesai: '10:30' },
                    { jam_mulai: '10:30', jam_selesai: '11:00' },
                  ]
                : [{ jam_mulai: '10:30', jam_selesai: '11:00' }],
          },
        })
      }),
      http.post('*/api/v1/admin/bookings/walk-in', () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'SLOT_ALREADY_BOOKED',
              message: 'Maaf, slot jam ini baru saja terisi. Silakan pilih jam lain',
            },
          },
          { status: 409 },
        ),
      ),
    )

    renderDashboard()
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /tambah walk-in/i }))
    const sheet = await screen.findByRole('dialog')

    fireEvent.change(within(sheet).getByLabelText(/^tanggal$/i), { target: { value: openDate } })
    await user.click(await within(sheet).findByRole('button', { name: '10:00' }))
    await user.type(within(sheet).getByLabelText(/nama pelanggan/i), 'Pelanggan Bentrok')

    await user.click(within(sheet).getByRole('button', { name: /simpan & kunci slot/i }))

    // Alert 409 muncul dan slot 10:00 hilang setelah refetch
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(/baru saja terisi/i)
    await waitFor(() => {
      expect(slotsFetchCount).toBeGreaterThanOrEqual(2)
      expect(within(sheet).queryByRole('button', { name: '10:00' })).not.toBeInTheDocument()
    })

    // Uji 429 RATE_LIMITED dengan Retry-After
    server.use(
      http.post('*/api/v1/admin/bookings/walk-in', () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'RATE_LIMITED',
              message: 'Batas maksimal booking aktif tercapai',
            },
          },
          { status: 429, headers: { 'Retry-After': '45' } },
        ),
      ),
    )

    await user.click(within(sheet).getByRole('button', { name: '10:30' }))
    await user.click(within(sheet).getByRole('button', { name: /simpan & kunci slot/i }))

    expect(await within(sheet).findByRole('alert')).toHaveTextContent(/45 detik/i)
  })
})
