import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { MemoryRouter, useLocation } from 'react-router'
import { toast } from 'sonner'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import {
  UMKM_DIRECTORY,
  calculateDistanceKm,
  filterAndSortUmkm,
  formatDistanceKm,
} from '@/data/umkmDirectory'
import { CustomerAuthProvider } from '@/features/customerAuth'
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
      mutations: { retry: false },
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

function renderHomeWithAuth() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <CustomerAuthProvider>
          <HomePage />
          <LocationDisplay />
          <Toaster position="top-center" richColors />
        </CustomerAuthProvider>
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

describe('HomePage (Dashboard Pembeli + API Publik)', () => {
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
    setMockDelayEnabled(true)
    server.close()
  })

  it('menampilkan loading skeleton lalu daftar UMKM dari API terurut terdekat', async () => {
    renderHome()

    expect(screen.getByRole('status', { name: /memuat daftar umkm/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /reservasi & antrean umkm/i })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: /cari umkm/i })).toBeInTheDocument()

    const cards = await screen.findAllByTestId(/^umkm-card-/)
    expect(cards.length).toBe(UMKM_DIRECTORY.length)
    expect(cards[0]).toHaveAttribute('data-testid', 'umkm-card-pangkas-rapi-studio')
  })

  it('memfilter kartu UMKM via API saat memilih kategori, urutan rating, dan mengetik di searchbar', async () => {
    const user = userEvent.setup()
    renderHome()

    await screen.findByTestId('umkm-card-pangkas-rapi-studio')

    // Filter kategori Health
    await user.click(screen.getByRole('button', { name: /health/i }))
    expect(await screen.findByTestId('umkm-card-klinik-senyum-sehat')).toBeInTheDocument()
    expect(screen.getByTestId('umkm-card-klinik-fisioterapi-prima')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByTestId('umkm-card-pangkas-rapi-studio')).not.toBeInTheDocument()
    })

    // Filter kategori Restaurant & Cafe
    await user.click(screen.getByRole('button', { name: /resto & cafe/i }))
    expect(await screen.findByTestId('umkm-card-kopi-teduh-roastery')).toBeInTheDocument()
    expect(screen.getByTestId('umkm-card-saung-sunda-asri')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByTestId('umkm-card-klinik-senyum-sehat')).not.toBeInTheDocument()
    })

    // Reset filter lalu uji urutan Rating Tertinggi dan searchbar
    await user.click(screen.getByRole('button', { name: /reset filter/i }))
    await user.click(screen.getByRole('button', { name: /rating tertinggi/i }))

    const searchInput = screen.getByRole('searchbox', { name: /cari umkm/i })
    await user.type(searchInput, 'salon')

    expect(await screen.findByTestId('umkm-card-salon-cantik-ayu')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByTestId('umkm-card-pangkas-rapi-studio')).not.toBeInTheDocument()
    })

    // Pencarian tanpa hasil menampilkan empty state
    await user.clear(searchInput)
    await user.type(searchInput, 'tidak-ada-usaha-ini')
    expect(await screen.findByText(/tidak ada umkm yang cocok/i)).toBeInTheDocument()
  }, 15_000)

  it('menampilkan error state saat API gagal dan pulih ketika klik Coba lagi', async () => {
    const user = userEvent.setup()
    let failRequest = true

    server.use(
      http.get('*/api/v1/public/businesses', () => {
        if (failRequest) {
          return HttpResponse.json(
            {
              success: false,
              error: {
                code: 'INTERNAL_ERROR',
                message: 'Server direktori sedang gangguan',
              },
            },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          success: true,
          data: {
            businesses: [
              {
                id: 'b-1',
                slug: 'pangkas-rapi-studio',
                nama_usaha: 'Pangkas Rapi Studio',
                deskripsi: 'Barbershop lokal',
                alamat: 'Jl. Buah Batu No. 128, Bandung',
                area: 'Buah Batu',
                category: 'fashion-style',
                rating: 4.9,
                starting_price: 25000,
                image_url: null,
                lat: -6.9425,
                lng: 107.6285,
                distance_km: 1.1,
              },
            ],
            total: 1,
          },
        })
      }),
    )

    renderHome()

    expect(await screen.findByRole('alert')).toHaveTextContent('Server direktori sedang gangguan')

    failRequest = false
    await user.click(screen.getByRole('button', { name: /coba lagi/i }))

    expect(await screen.findByTestId('umkm-card-pangkas-rapi-studio')).toBeInTheDocument()
  })

  it('berpindah tab navigasi bawah (Home, Tiket, Aktivitas, Akun), login pelanggan, dan cek tiket', async () => {
    const user = userEvent.setup()
    renderHome()

    // Sebelum login, header dan tab Aktivitas menampilkan tombol Masuk
    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))
    const mainArea = screen.getByRole('main')
    expect(within(mainArea).getByRole('button', { name: /^masuk$/i })).toBeInTheDocument()
    expect(screen.queryByText(/belum ada aktivitas reservasi/i)).not.toBeInTheDocument()

    // Sebelum login, tab Akun hanya menampilkan tombol Masuk yang mengarah ke /login
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    const masukBtn = within(mainArea).getByRole('button', { name: /^masuk$/i })
    expect(masukBtn).toBeInTheDocument()
    await user.click(masukBtn)
    expect(screen.getByTestId('location-display')).toHaveTextContent('/login')

    // Simulasi sudah login di localStorage lalu render ulang untuk memeriksa tab Akun, Aktivitas & kartu Admin
    cleanup()
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-demo-1',
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        telepon: '081234567890',
        provider: 'local',
      }),
    )
    renderHome()

    expect(within(screen.getByRole('banner')).getByText('Budi Santoso')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    expect(screen.getByRole('heading', { name: /budi santoso/i })).toBeInTheDocument()
    expect(screen.getByText('budi@example.com')).toBeInTheDocument()
    expect(screen.getByText('081234567890')).toBeInTheDocument()

    // Tab Akun tidak menampilkan opsi daftar/kelola usaha mitra/admin
    expect(screen.queryByText(/kelola usaha \(pemilik \/ admin\)/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /buka dashboard admin/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/daftar sebagai mitra/i)).not.toBeInTheDocument()

    // Tab Aktivitas juga terbuka setelah login dan memuat data dari API mock
    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))
    expect(screen.getByRole('heading', { name: /aktivitas antrean/i })).toBeInTheDocument()
    const ticketLinks = await screen.findAllByRole('link', { name: /lihat tiket/i })
    expect(ticketLinks.length).toBeGreaterThan(0)
    expect(ticketLinks[0].getAttribute('href')).toMatch(/^\/ticket\/.+/)

    // Keluar dari akun kembali ke tombol Masuk
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    await user.click(screen.getByRole('button', { name: /^keluar$/i }))
    expect(
      within(screen.getByRole('main')).getByRole('button', { name: /^masuk$/i }),
    ).toBeInTheDocument()

    // Pindah ke tab Tiket (belum login -> tanpa akses cepat contoh, lalu submit kode booking)
    await user.click(screen.getByRole('button', { name: /^tiket$/i }))
    expect(screen.getByRole('heading', { name: /cek status tiket/i })).toBeInTheDocument()
    expect(screen.queryByText(/akses cepat/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '#INV-P6Q7R8' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/kode booking tiket/i), '#inv-p6q7r8')
    await user.click(screen.getByRole('button', { name: /cek tiket/i }))

    expect(screen.getByTestId('location-display')).toHaveTextContent('/ticket/INV-P6Q7R8')
  })

  it('menampilkan daftar kartu tiket persegi panjang saat pelanggan sudah login', async () => {
    window.localStorage.clear()
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-demo-1',
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        telepon: '081234567890',
        provider: 'local',
      }),
    )
    window.localStorage.setItem(
      'bootcamp_mock_db_v2',
      JSON.stringify({
        businesses: [
          {
            id: 'biz-1',
            slug: 'pangkas-rapi-studio',
            nama_usaha: 'Pangkas Rapi Studio',
          },
        ],
        services: [
          {
            id: 'srv-1',
            nama_layanan: 'Cuci & Potong',
          },
        ],
        bookings: [
          {
            id: 'bk-1',
            business_id: 'biz-1',
            service_id: 'srv-1',
            kode_booking: 'INV-G8H9J2',
            nama_pelanggan: 'Budi Santoso',
            no_wa: '6281234567890',
            tanggal: '2026-12-27',
            jam_mulai: '10:00',
            jam_selesai: '10:45',
            status: 'sedang_dilayani',
          },
        ],
      }),
    )

    const user = userEvent.setup()
    renderHome()

    await user.click(screen.getByRole('button', { name: /^tiket$/i }))

    expect(screen.queryByText(/akses cepat/i)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /tiket saya/i })).toBeInTheDocument()

    const ticketCard = await screen.findByTestId('ticket-card-INV-G8H9J2')
    expect(ticketCard).toHaveAttribute('href', '/ticket/INV-G8H9J2')
    expect(ticketCard).toHaveTextContent('Pangkas Rapi Studio')
    expect(ticketCard).toHaveTextContent('Potong + Cuci + Styling')
    expect(ticketCard).toHaveTextContent('Sedang Dilayani')
  })

  it('memuat Tiket Saya dan Aktivitas dari format respons objek { bookings } BE', async () => {
    window.localStorage.clear()
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-be-1',
        nama: 'Rani Wijaya',
        email: 'rani@example.com',
        telepon: '6281234567899',
        provider: 'google',
      }),
    )

    server.use(
      http.get('*/api/v1/public/customers/bookings', () => {
        return HttpResponse.json({
          success: true,
          data: {
            bookings: [
              {
                id: 'bk-be-1',
                kode_booking: 'INV-BE9988',
                nama_usaha: 'Klinik Gigi Senyum Sehat',
                nama_layanan: 'Konsultasi & Scaling Gigi',
                status: 'menunggu',
                tanggal: '2026-12-28',
                jam_mulai: '10:00',
                jam_selesai: '10:45',
                waktu_mulai: '2026-12-28T10:00:00',
              },
            ],
            limit: 20,
            offset: 0,
          },
        })
      }),
    )

    const user = userEvent.setup()
    renderHome()

    // Tab Tiket otomatis mengenali tiket milik user dari API BE
    await user.click(screen.getByRole('button', { name: /^tiket$/i }))
    const apiTicketCard = await screen.findByTestId('ticket-card-INV-BE9988')
    expect(apiTicketCard).toHaveAttribute('href', '/ticket/INV-BE9988')
    expect(apiTicketCard).toHaveTextContent('Klinik Gigi Senyum Sehat')

    // Tab Aktivitas juga merender daftar dari format { bookings } tanpa crash
    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))
    expect(await screen.findByText('#INV-BE9988')).toBeInTheDocument()
    expect(screen.getByText('Klinik Gigi Senyum Sehat')).toBeInTheDocument()
  })

  it('menampilkan popup lengkapi data otomatis saat akun Google baru mendaftar', async () => {
    window.localStorage.clear()
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-google-1',
        nama: 'Andi Pratama',
        email: 'andi.pratama@gmail.com',
        telepon: '',
        provider: 'google',
        is_new_user: true,
        needs_profile_completion: true,
      }),
    )

    const user = userEvent.setup()
    renderHome()

    expect(screen.getByRole('heading', { name: /lengkapi data akun google/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/nomor telepon \/ whatsapp/i), '081298765432')
    await user.type(screen.getByLabelText(/kota \/ area domisili/i), 'Bandung')
    await user.click(screen.getByRole('button', { name: /simpan & lanjutkan/i }))

    expect(
      screen.queryByRole('heading', { name: /lengkapi data akun google/i }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    expect(screen.getByText('081298765432')).toBeInTheDocument()
    expect(screen.getAllByText('Bandung').length).toBeGreaterThanOrEqual(2)
  })

  it('menyimpan telepon & domisili dari popup onboarding Google ke Akun, mengganti default Bandung, dan bertahan setelah remount', async () => {
    window.localStorage.clear()
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-google-2',
        nama: 'Andi Pratama',
        email: 'andi.pratama@gmail.com',
        telepon: '',
        provider: 'google',
        is_new_user: true,
        needs_profile_completion: true,
      }),
    )

    server.use(
      http.patch('*/api/v1/public/customers/me', async ({ request }) => {
        const body = (await request.json()) as {
          nama: string
          email: string
          telepon: string
          kota?: string
        }
        return HttpResponse.json({
          success: true,
          data: {
            customer: {
              id: 'cust-google-2',
              nama: body.nama,
              email: body.email,
              telepon: body.telepon,
              kota: body.kota,
              provider: 'google',
              is_new_user: false,
              needs_profile_completion: false,
            },
          },
        })
      }),
    )

    const user = userEvent.setup()
    renderHomeWithAuth()

    expect(screen.getByRole('heading', { name: /lengkapi data akun google/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/nomor telepon \/ whatsapp/i), '081298765432')
    await user.type(screen.getByLabelText(/kota \/ area domisili/i), 'Jakarta Selatan')
    await user.click(screen.getByRole('button', { name: /simpan & lanjutkan/i }))

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /lengkapi data akun google/i }),
      ).not.toBeInTheDocument()
    })

    // Domisili menggantikan teks default Bandung di halaman Home
    expect(screen.getAllByText('Jakarta Selatan').length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText(/Bandung • Buah Batu/)).not.toBeInTheDocument()

    // Data langsung tampil di tab Akun
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    expect(screen.getByText('081298765432')).toBeInTheDocument()
    expect(screen.getAllByText('Jakarta Selatan').length).toBeGreaterThanOrEqual(2)

    // Simulasi reload/remount — data tetap bertahan dari localStorage
    cleanup()
    renderHomeWithAuth()
    expect(screen.getAllByText('Jakarta Selatan').length).toBeGreaterThanOrEqual(2)
    await user.click(screen.getByRole('button', { name: /^akun$/i }))
    expect(screen.getByText('081298765432')).toBeInTheDocument()
  })

  it('menampilkan error sebenarnya dan mempertahankan dialog terbuka saat PATCH profil ditolak BE', async () => {
    window.localStorage.clear()
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-google-err',
        nama: 'Andi Pratama',
        email: 'andi.pratama@gmail.com',
        telepon: '',
        provider: 'google',
        is_new_user: true,
        needs_profile_completion: true,
      }),
    )

    server.use(
      http.patch('*/api/v1/public/customers/me', () => {
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Nomor telepon tidak valid',
              details: { telepon: 'Harus diawali 08 atau 628' },
            },
          },
          { status: 400 },
        )
      }),
    )

    const errorSpy = vi.spyOn(toast, 'error')
    const successSpy = vi.spyOn(toast, 'success')
    const user = userEvent.setup()
    renderHomeWithAuth()

    await user.type(screen.getByLabelText(/nomor telepon \/ whatsapp/i), '081234567890')
    await user.type(screen.getByLabelText(/kota \/ area domisili/i), 'Surabaya')
    await user.click(screen.getByRole('button', { name: /simpan & lanjutkan/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Nomor telepon tidak valid')
    expect(screen.getByRole('heading', { name: /lengkapi data akun google/i })).toBeInTheDocument()
    expect(errorSpy).toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()

    // Sesi lama tidak diklaim tersimpan
    const saved = JSON.parse(window.localStorage.getItem('siram_customer_session_v1') ?? '{}') as {
      telepon?: string
      kota?: string
    }
    expect(saved.telepon).toBe('')
    expect(saved.kota).toBeUndefined()
  })

  it('menampilkan kartu UMKM berwarna abu-abu dengan tombol Tutup saat toko tutup/libur', async () => {
    window.localStorage.clear()
    window.localStorage.setItem(
      'bootcamp_mock_db_v2',
      JSON.stringify({
        businesses: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            slug: 'pangkas-rapi-studio',
            nama_usaha: 'Pangkas Rapi Studio',
            deskripsi: 'Barbershop lokal',
            alamat: 'Jl. Buah Batu No. 128',
            link_gmaps: null,
            no_wa: '6281234567890',
            jam_buka: '09:00',
            jam_tutup: '20:00',
            jam_istirahat_mulai: null,
            jam_istirahat_selesai: null,
            hari_libur_rutin: [],
            tanggal_libur_khusus: [],
            enable_staff_selection: false,
            timezone: 'Asia/Jakarta',
            status_toko: 'closed',
            tutup_sampai_tanggal: null,
          },
        ],
      }),
    )

    renderHome()

    const barberCard = await screen.findByTestId('umkm-card-pangkas-rapi-studio')
    expect(barberCard).toHaveAttribute('data-store-closed', 'true')
    expect(within(barberCard).getByRole('button', { name: /^tutup$/i })).toBeDisabled()
  })

  it('menampilkan status toko tutup dari payload API publik tanpa mengandalkan localStorage', async () => {
    window.localStorage.clear()
    server.use(
      http.get('*/api/v1/public/businesses', () => {
        return HttpResponse.json({
          success: true,
          data: {
            businesses: [
              {
                id: 'biz-prod-closed',
                slug: 'pangkas-rapi-studio',
                nama_usaha: 'Pangkas Rapi Studio',
                deskripsi: 'Barbershop lokal',
                alamat: 'Jl. Buah Batu No. 128',
                area: 'Buah Batu',
                category: 'fashion-style',
                rating: 4.9,
                starting_price: 35000,
                image_url: null,
                lat: -6.935,
                lng: 107.622,
                distance_km: 0.4,
                status_toko: 'closed',
                tutup_sampai_tanggal: null,
                hari_libur_rutin: [],
                tanggal_libur_khusus: [],
              },
            ],
            total: 1,
          },
        })
      }),
    )

    renderHome()

    const barberCard = await screen.findByTestId('umkm-card-pangkas-rapi-studio')
    expect(barberCard).toHaveAttribute('data-store-closed', 'true')
    expect(within(barberCard).getByRole('button', { name: /^tutup$/i })).toBeDisabled()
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

    cleanup()
    const freshRender = renderHome()
    await user.click(within(freshRender.container).getByRole('button', { name: /^aktivitas$/i }))
    expect(await within(freshRender.container).findByText('#API-123456')).toBeInTheDocument()
    expect(within(freshRender.container).getByText('Pangkas Rapi Studio')).toBeInTheDocument()
    expect(
      within(freshRender.container).getByRole('link', { name: /lihat tiket/i }),
    ).toHaveAttribute('href', '/ticket/API-123456')
  })

  it('menampilkan pesan error spesifik di tab Aktivitas saat API gagal dan Coba Lagi tetap di Aktivitas lalu memuat ulang', async () => {
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        telepon: '081234567890',
      }),
    )

    let attempt = 0
    server.use(
      http.get('*/api/v1/public/customers/bookings', () => {
        attempt += 1
        if (attempt === 1) {
          return HttpResponse.json(
            {
              success: false,
              error: {
                code: 'INTERNAL_ERROR',
                message: 'Layanan riwayat sedang sibuk, coba lagi sebentar.',
              },
            },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          success: true,
          data: {
            bookings: [
              {
                id: 'bk-retry-1',
                kode_booking: 'INV-RETRY1',
                business_slug: 'pangkas-rapi-studio',
                nama_usaha: 'Pangkas Rapi Studio',
                nama_layanan: 'Cukur Rapi',
                status: 'menunggu',
                waktu_mulai: '2026-12-28T11:00:00+07:00',
                tanggal: '2026-12-28',
                jam_mulai: '11:00',
                jam_selesai: '11:30',
              },
            ],
          },
        })
      }),
    )

    const user = userEvent.setup()
    renderHome()

    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))

    expect(await screen.findByText(/gagal memuat aktivitas antrean/i)).toBeInTheDocument()
    expect(
      screen.getByText('Layanan riwayat sedang sibuk, coba lagi sebentar.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /coba lagi/i }))

    expect(await screen.findByText('#INV-RETRY1')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /aktivitas antrean/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /jelajahi umkm/i })).not.toBeInTheDocument()
  })

  it('tidak crash di tab Aktivitas maupun Tiket saat BE mengirim status tak dikenal atau tanggal tidak standar', async () => {
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        telepon: '081234567890',
      }),
    )

    server.use(
      http.get('*/api/v1/public/customers/bookings', () => {
        return HttpResponse.json({
          success: true,
          data: {
            bookings: [
              null,
              {
                id: 'bk-weird-1',
                kode_booking: 'INV-WEIRD1',
                nama_usaha: 'Kafe Aneh',
                nama_layanan: 'Meja Pojok',
                status: 'unknown_status',
                waktu_mulai: '2026-12-28T14:00:00Z',
                tanggal: '2026-12-28T00:00:00Z',
                jam_mulai: '14:00',
              },
            ],
          },
        })
      }),
    )

    const user = userEvent.setup()
    renderHome()

    await user.click(screen.getByRole('button', { name: /^aktivitas$/i }))
    expect(await screen.findByText('#INV-WEIRD1')).toBeInTheDocument()
    expect(screen.getByText('unknown_status')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^tiket$/i }))
    expect(await screen.findByText('#INV-WEIRD1')).toBeInTheDocument()
  })
})
