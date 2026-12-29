import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDb, resetDb, saveDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { TicketPage } from './TicketPage'
import { TICKET_POLL_INTERVAL_MS, getTicketRefetchInterval } from './useTicketQuery'

function renderTicketPage(kode: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <TicketPage kode={kode} />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  }
}

describe('TicketPage (/ticket/:kode)', () => {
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
    vi.restoreAllMocks()
  })

  afterAll(() => {
    server.close()
  })

  it('membuka tiket contoh resmi INV-DEM237 dari seed demo', async () => {
    renderTicketPage('INV-DEM237')

    expect(await screen.findByTestId('ticket-code')).toHaveTextContent('#INV-DEM237')
    expect(screen.getAllByText('Kopi Teduh Roastery & Kitchen').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Menunggu').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Pelanggan Demo').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Reservasi Meja 2 Orang').length).toBeGreaterThan(0)
  })

  it('menampilkan detail tiket status aktif, estimasi antrean, dan hanya nomor WA tersamar', async () => {
    // Seed: INV-P6Q7R8 (Deni Kurniawan, no_wa: 6285711223344, status: menunggu)
    renderTicketPage('INV-P6Q7R8')

    expect(await screen.findByTestId('ticket-code')).toHaveTextContent('#INV-P6Q7R8')
    expect(screen.getByTestId('ticket-print-slip')).toHaveClass('hidden')
    expect(screen.getByTestId('ticket-print-slip')).toHaveTextContent('#INV-P6Q7R8')
    expect(screen.getByTestId('ticket-print-slip')).toHaveTextContent(
      'Tunjukkan kode booking ini ke petugas saat tiba di lokasi.',
    )
    expect(screen.getAllByText('Pangkas Rapi Studio').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Menunggu').length).toBeGreaterThan(0)
    expect(screen.getByTestId('queue-estimate')).toHaveTextContent(/Antrean ke-\d+/)
    expect(screen.getAllByText('Deni Kurniawan').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Paket Lengkap (Potong + Cuci + Jenggot)').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/13:30 – 14:30 WIB/).length).toBeGreaterThan(0)
    expect(screen.getByText('Rp 70.000')).toBeInTheDocument()
    expect(screen.getAllByText('Sekalian rapikan kumis').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /buka di google maps/i })).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:\/\//),
    )

    // Nomor WA tersamar tampil, nomor WA penuh tidak pernah ada di DOM
    expect(screen.getByTestId('ticket-masked-wa')).toHaveTextContent('0857-****-3344')
    expect(document.body.textContent).not.toContain('6285711223344')
    expect(document.body.textContent).not.toContain('085711223344')

    // Indikator pembaruan otomatis aktif
    expect(screen.getByTestId('last-updated')).toHaveTextContent(/Diperbarui/i)
    expect(screen.getByText(/otomatis setiap 15 detik/i)).toBeInTheDocument()
  })

  it('menampilkan status selesai tanpa estimasi antrean dan menghentikan polling', async () => {
    // Seed: INV-A2B3C4 (Rizky Hidayat, status: selesai)
    renderTicketPage('INV-A2B3C4')

    expect(await screen.findByTestId('ticket-code')).toHaveTextContent('#INV-A2B3C4')
    expect(screen.getAllByText('Selesai').length).toBeGreaterThan(0)
    expect(screen.queryByTestId('queue-estimate')).not.toBeInTheDocument()
    expect(screen.getByText(/pembaruan otomatis dihentikan/i)).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('6281223344551')

    // Pastikan helper polling berhenti untuk status terminal & aktif 15 detik untuk status aktif
    expect(
      getTicketRefetchInterval(
        {
          kode_booking: 'INV-A2B3C4',
          status: 'selesai',
          sumber: 'online',
          tanggal: '2026-12-24',
          jam_mulai: '09:00',
          jam_selesai: '09:30',
          estimasi_antrean_ke: null,
          nama_pelanggan: 'Rizky',
          no_wa_masked: '0812-****-4551',
          catatan: null,
          service: { id: 's1', nama_layanan: 'Potong', harga: 35000, durasi_menit: 30 },
          business: {
            slug: 'pangkas-rapi-studio',
            nama_usaha: 'Pangkas Rapi Studio',
            alamat: 'Bandung',
            link_gmaps: null,
          },
        },
        null,
      ),
    ).toBe(false)

    expect(
      getTicketRefetchInterval(
        {
          kode_booking: 'INV-P6Q7R8',
          status: 'menunggu',
          sumber: 'online',
          tanggal: '2026-12-24',
          jam_mulai: '13:30',
          jam_selesai: '14:30',
          estimasi_antrean_ke: 3,
          nama_pelanggan: 'Deni',
          no_wa_masked: '0857-****-3344',
          catatan: null,
          service: { id: 's1', nama_layanan: 'Potong', harga: 35000, durasi_menit: 30 },
          business: {
            slug: 'pangkas-rapi-studio',
            nama_usaha: 'Pangkas Rapi Studio',
            alamat: 'Bandung',
            link_gmaps: null,
          },
        },
        null,
      ),
    ).toBe(TICKET_POLL_INTERVAL_MS)
  })

  it('menampilkan halaman 404 "Tiket tidak ditemukan" jika kode tidak ada', async () => {
    renderTicketPage('INV-ZZZZZZ')

    expect(await screen.findByText('Tiket tidak ditemukan')).toBeInTheDocument()
    expect(screen.getByText(/#INV-ZZZZZZ/)).toBeInTheDocument()
  })

  it('memperbarui status tiket saat admin mengubah status dan tombol salin berfungsi', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    renderTicketPage('INV-P6Q7R8')
    expect((await screen.findAllByText('Menunggu')).length).toBeGreaterThan(0)

    // Uji tombol salin kode & salin link
    await user.click(screen.getByRole('button', { name: /^salin$/i }))
    await user.click(await screen.findByRole('menuitem', { name: /salin kode/i }))
    expect(writeText).toHaveBeenCalledWith('INV-P6Q7R8')

    await user.click(screen.getByRole('button', { name: /salin|tersalin/i }))
    await user.click(await screen.findByRole('menuitem', { name: /salin link/i }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/ticket/INV-P6Q7R8'))

    // Simulasikan admin mengubah status menjadi sedang_dilayani
    const db = getDb()
    const target = db.bookings.find((b) => b.kode_booking === 'INV-P6Q7R8')
    expect(target).toBeDefined()
    target!.status = 'sedang_dilayani'
    saveDb(db)

    await user.click(screen.getByRole('button', { name: /perbarui status tiket/i }))

    await waitFor(() => {
      expect(screen.getAllByText('Sedang Dilayani').length).toBeGreaterThan(0)
    })
  })

  it('menampilkan countdown 15 menit untuk tiket menunggu dengan expires_at dan alasan auto-cancel 15 menit', async () => {
    const db = getDb()
    const target = db.bookings.find((b) => b.kode_booking === 'INV-P6Q7R8')
    expect(target).toBeDefined()
    const expiresAt = new Date(Date.now() + 14 * 60_000).toISOString()
    target!.expires_at = expiresAt
    saveDb(db)

    renderTicketPage('INV-P6Q7R8')
    const countdown = await screen.findByTestId('ticket-expiry-countdown')
    expect(countdown).toBeInTheDocument()
    expect(screen.getByText(/Batas konfirmasi \/ check-in/i)).toBeInTheDocument()
    expect(countdown).toHaveTextContent(/WIB/)
    expect(countdown.textContent ?? '').not.toMatch(/\b\d{2,}:\d{2}\b(?!\s*WIB)/)

    // Simulasikan tiket otomatis dibatalkan setelah 15 menit
    const db2 = getDb()
    const target2 = db2.bookings.find((b) => b.kode_booking === 'INV-P6Q7R8')
    target2!.status = 'batal'
    target2!.cancel_reason = 'auto_expired_15m'
    saveDb(db2)

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /perbarui status tiket/i }))

    await waitFor(() => {
      expect(screen.getByTestId('ticket-cancel-reason')).toHaveTextContent(
        'Otomatis dibatalkan karena tidak hadir / belum dikonfirmasi dalam 15 menit',
      )
    })
  })
})
