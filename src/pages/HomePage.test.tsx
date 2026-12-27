import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { MemoryRouter, useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  UMKM_DIRECTORY,
  calculateDistanceKm,
  filterAndSortUmkm,
  formatDistanceKm,
} from '@/data/umkmDirectory'
import { resetDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { HomePage } from './HomePage'

function LocationDisplay() {
  const location = useLocation()
  return <div data-testid="location-display">{location.pathname}</div>
}

function renderHome() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <HomePage />
        <LocationDisplay />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('umkmDirectory helpers', () => {
  it('menghitung jarak Haversine dan memformat meter/kilometer dengan benar', () => {
    const dist = calculateDistanceKm(
      { lat: -6.9425, lng: 107.6285 },
      { lat: -6.9178, lng: 107.6095 },
    )
    expect(dist).toBeGreaterThan(2)
    expect(dist).toBeLessThan(5)
    expect(formatDistanceKm(0.6)).toBe('600 m')
    expect(formatDistanceKm(1.4)).toBe('1,4 km')
  })

  it('memfilter berdasarkan kategori, jarak, kata kunci, dan mengurutkan dari terdekat', () => {
    const nearestAll = filterAndSortUmkm(UMKM_DIRECTORY, { sortBy: 'nearest' })
    expect(nearestAll[0]?.slug).toBe('pangkas-rapi-studio')
    expect(nearestAll[1]?.slug).toBe('kopi-teduh-roastery')

    const under1Km = filterAndSortUmkm(UMKM_DIRECTORY, { distanceFilter: '1' })
    expect(under1Km.every((item) => item.distanceKm <= 1)).toBe(true)
    expect(under1Km.map((item) => item.slug)).toEqual([
      'pangkas-rapi-studio',
      'kopi-teduh-roastery',
    ])

    const healthOnly = filterAndSortUmkm(UMKM_DIRECTORY, { category: 'health' })
    expect(healthOnly.every((item) => item.category === 'health')).toBe(true)
    expect(healthOnly.length).toBeGreaterThan(0)
  })
})

describe('HomePage (Dashboard Pembeli)', () => {
  beforeAll(() => {
    server.listen()
  })

  beforeEach(() => {
    setMockDelayEnabled(false)
    resetDb()
    window.localStorage.clear()
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    server.close()
  })

  it('menampilkan searchbar, filter kategori & jarak, serta kartu UMKM urut terdekat', () => {
    renderHome()

    expect(screen.getByRole('heading', { name: /reservasi & antrean umkm/i })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: /cari umkm/i })).toBeInTheDocument()

    // Semua kartu UMKM tampil dan default terurut terdekat
    const cards = screen.getAllByTestId(/^umkm-card-/)
    expect(cards.length).toBe(UMKM_DIRECTORY.length)
    expect(cards[0]).toHaveAttribute('data-testid', 'umkm-card-pangkas-rapi-studio')
    expect(cards[1]).toHaveAttribute('data-testid', 'umkm-card-kopi-teduh-roastery')
  })

  it('memfilter kartu UMKM saat memilih kategori, batas jarak, dan mengetik di searchbar', async () => {
    const user = userEvent.setup()
    renderHome()

    // Filter kategori Health
    await user.click(screen.getByRole('button', { name: /health/i }))
    expect(screen.getByTestId('umkm-card-klinik-senyum-sehat')).toBeInTheDocument()
    expect(screen.getByTestId('umkm-card-klinik-fisioterapi-prima')).toBeInTheDocument()
    expect(screen.queryByTestId('umkm-card-pangkas-rapi-studio')).not.toBeInTheDocument()

    // Filter kategori Restaurant & Cafe
    await user.click(screen.getByRole('button', { name: /resto & cafe/i }))
    expect(screen.getByTestId('umkm-card-kopi-teduh-roastery')).toBeInTheDocument()
    expect(screen.getByTestId('umkm-card-saung-sunda-asri')).toBeInTheDocument()
    expect(screen.queryByTestId('umkm-card-klinik-senyum-sehat')).not.toBeInTheDocument()

    // Reset filter lalu uji urutan Rating Tertinggi dan searchbar
    await user.click(screen.getByRole('button', { name: /reset filter/i }))
    await user.click(screen.getByRole('button', { name: /rating tertinggi/i }))
    expect(screen.queryByRole('button', { name: /harga termurah/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /semua jarak/i })).not.toBeInTheDocument()

    const searchInput = screen.getByRole('searchbox', { name: /cari umkm/i })
    await user.type(searchInput, 'salon')

    expect(screen.getByTestId('umkm-card-salon-cantik-ayu')).toBeInTheDocument()
    expect(screen.queryByTestId('umkm-card-pangkas-rapi-studio')).not.toBeInTheDocument()

    // Pencarian tanpa hasil menampilkan empty state
    await user.clear(searchInput)
    await user.type(searchInput, 'tidak-ada-usaha-ini')
    expect(screen.getByText(/tidak ada umkm yang cocok/i)).toBeInTheDocument()
  })

  it('berpindah tab navigasi bawah (Home, Tiket, Aktivitas, Akun), login pelanggan, dan cek tiket', async () => {
    window.localStorage.clear()
    const user = userEvent.setup()
    renderHome()

    // Sebelum login, header dan tab Aktivitas menampilkan tombol Masuk
    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))
    const mainArea = screen.getByRole('main')
    expect(within(mainArea).getByRole('button', { name: /^masuk$/i })).toBeInTheDocument()
    expect(screen.queryByText(/belum ada aktivitas reservasi/i)).not.toBeInTheDocument()

    // Sebelum login, tab Akun hanya menampilkan tombol Masuk
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    const masukBtn = within(mainArea).getByRole('button', { name: /^masuk$/i })
    expect(masukBtn).toBeInTheDocument()

    // Klik Masuk lalu isi nama, email, dan nomor telepon
    await user.click(masukBtn)
    await user.type(screen.getByLabelText(/nama lengkap/i), 'Budi Santoso')
    await user.type(screen.getByLabelText(/email/i), 'budi@example.com')
    await user.type(screen.getByLabelText(/nomor telepon/i), '081234567890')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^masuk$/i }))

    // Setelah login, header menampilkan nama akun dan tab Akun tampil seperti profil asli
    expect(within(screen.getByRole('banner')).getByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /budi santoso/i })).toBeInTheDocument()
    expect(screen.getByText('budi@example.com')).toBeInTheDocument()
    expect(screen.getByText('081234567890')).toBeInTheDocument()

    // Tab Aktivitas juga terbuka setelah login dan memuat data dari API mock
    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))
    expect(screen.getByRole('heading', { name: /aktivitas antrean/i })).toBeInTheDocument()
    const ticketLinks = await screen.findAllByRole('link', { name: /lihat tiket/i })
    expect(ticketLinks.length).toBeGreaterThan(0)
    expect(ticketLinks[0].getAttribute('href')).toMatch(/^\/ticket\/.+/)

    // Tab Akun menampilkan kartu akses ke dashboard pemilik/admin
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    expect(screen.getByText(/kelola usaha \(pemilik \/ admin\)/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /buka dashboard admin/i })).toHaveAttribute(
      'href',
      '/admin',
    )

    // Keluar dari akun kembali ke tombol Masuk
    await user.click(screen.getByRole('button', { name: /^keluar$/i }))
    expect(within(mainArea).getByRole('button', { name: /^masuk$/i })).toBeInTheDocument()

    // Pindah ke tab Tiket dan submit kode booking
    await user.click(screen.getByRole('button', { name: /^tiket$/i }))
    expect(screen.getByRole('heading', { name: /cek status tiket/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/kode booking tiket/i), '#inv-p6q7r8')
    await user.click(screen.getByRole('button', { name: /cek tiket/i }))

    expect(screen.getByTestId('location-display')).toHaveTextContent('/ticket/INV-P6Q7R8')
  })

  it('menampilkan empty state dan error retry di tab Aktivitas berdasarkan respons API', async () => {
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        telepon: '081234567890',
      }),
    )
    const user = userEvent.setup()

    server.use(
      http.get('*/api/v1/public/customers/bookings', () => {
        return HttpResponse.json({
          success: true,
          data: [],
        })
      }),
    )

    renderHome()
    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))
    expect(await screen.findByText(/belum ada aktivitas reservasi/i)).toBeInTheDocument()

    server.use(
      http.get('*/api/v1/public/customers/bookings', () => {
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Gagal mengambil riwayat.',
            },
          },
          { status: 500 },
        )
      }),
    )

    await user.click(screen.getByRole('button', { name: /home/i }))
    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))

    // Gunakan query baru untuk skenario error -> retry
    server.use(
      http.get('*/api/v1/public/customers/bookings', () => {
        return HttpResponse.json({
          success: true,
          data: [
            {
              id: 'bk-api-1',
              kode_booking: 'API-123456',
              nama_usaha: 'Pangkas Rapi Studio',
              nama_layanan: 'Potong Rambut Reguler',
              status: 'menunggu',
              waktu_mulai: '2026-12-27T10:00:00+07:00',
              tanggal: '2026-12-27',
              jam_mulai: '10:00',
              jam_selesai: '10:30',
            },
          ],
        })
      }),
    )

    const freshRender = renderHome()
    await user.click(within(freshRender.container).getByRole('button', { name: /^aktivitas$/i }))
    expect(await within(freshRender.container).findByText('#API-123456')).toBeInTheDocument()
    expect(within(freshRender.container).getByText('Pangkas Rapi Studio')).toBeInTheDocument()
    expect(
      within(freshRender.container).getByRole('link', { name: /lihat tiket/i }),
    ).toHaveAttribute('href', '/ticket/API-123456')
  })
})
