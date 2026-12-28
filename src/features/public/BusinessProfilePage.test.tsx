import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { resetDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { BusinessProfilePage } from './BusinessProfilePage'

function renderWithQuery(slug?: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <BusinessProfilePage slug={slug} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('BusinessProfilePage', () => {
  beforeAll(() => {
    server.listen()
  })

  beforeEach(() => {
    setMockDelayEnabled(false)
    resetDb()
    document.title = 'Reservasi & Antrean UMKM'
    window.history.replaceState({}, '', '/')
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    server.close()
  })

  it('renders Pangkas Rapi Studio profile, links, active services, and updates document.title', async () => {
    renderWithQuery('pangkas-rapi-studio')

    expect(screen.getByRole('status', { name: 'Memuat profil usaha...' })).toBeInTheDocument()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pangkas Rapi Studio' }),
    ).toBeInTheDocument()
    expect(document.title).toContain('Pangkas Rapi Studio')

    const primaryCta = screen.getByRole('link', { name: /Booking Sekarang/i })
    expect(primaryCta).toHaveAttribute('href', '/pangkas-rapi-studio/book')

    const waLink = screen.getByRole('link', { name: /Hubungi WA/i })
    expect(waLink.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/628/)

    const mapsLink = screen.getByRole('link', { name: /Buka Google Maps/i })
    expect(mapsLink).toHaveAttribute('target', '_blank')
    expect(mapsLink).toHaveAttribute('rel', 'noopener noreferrer')

    expect(screen.getByText('Jam Operasional')).toBeInTheDocument()
    expect(screen.getByText('Hari Libur Rutin')).toBeInTheDocument()

    const serviceLinks = screen.getAllByRole('link', { name: 'Booking' })
    expect(serviceLinks.length).toBeGreaterThan(0)
    expect(serviceLinks[0].getAttribute('href')).toMatch(
      /^\/pangkas-rapi-studio\/book\?service=.+$/,
    )
  })

  it('renders Salon Cantik Ayu profile and hides inactive services', async () => {
    renderWithQuery('salon-cantik-ayu')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Salon Cantik Ayu' }),
    ).toBeInTheDocument()
    expect(document.title).toContain('Salon Cantik Ayu')

    expect(screen.getByRole('link', { name: /Booking Sekarang/i })).toHaveAttribute(
      'href',
      '/salon-cantik-ayu/book',
    )

    const activeServicesCount = screen.getAllByRole('link', { name: 'Booking' }).length
    expect(activeServicesCount).toBe(3)
    expect(screen.getByText('3 layanan aktif')).toBeInTheDocument()
  })

  it('shows 404 empty state when slug is not found', async () => {
    renderWithQuery('usaha-tidak-ada-123')

    expect(await screen.findByText('Usaha tidak ditemukan')).toBeInTheDocument()
    expect(document.title).toContain('Usaha tidak ditemukan')
    expect(screen.queryByRole('link', { name: /Booking Sekarang/i })).not.toBeInTheDocument()
  })

  it('shows error state and recovers when retry button is clicked', async () => {
    const user = userEvent.setup()
    let shouldFail = true

    server.use(
      http.get('*/api/v1/businesses/:slug', async () => {
        if (shouldFail) {
          return HttpResponse.json(
            {
              success: false,
              error: {
                code: 'INTERNAL_ERROR',
                message: 'Server sedang sibuk.',
              },
            },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          success: true,
          data: {
            business: {
              id: 'biz-test',
              slug: 'usaha-retry',
              nama_usaha: 'Usaha Retry',
              deskripsi: 'Deskripsi singkat',
              alamat: 'Jl. Testing No. 1',
              link_gmaps: null,
              no_wa: '6281234567890',
              jam_buka: '09:00',
              jam_tutup: '18:00',
              jam_istirahat_mulai: null,
              jam_istirahat_selesai: null,
              hari_libur_rutin: [],
              tanggal_libur_khusus: [],
              enable_staff_selection: false,
              timezone: 'Asia/Jakarta',
            },
            services: [],
          },
        })
      }),
    )

    renderWithQuery('usaha-retry')

    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('Gagal memuat profil usaha')).toBeInTheDocument()

    shouldFail = false
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Usaha Retry' })).toBeInTheDocument()
    })
    expect(screen.getByText('Tidak ada (buka setiap hari)')).toBeInTheDocument()
    expect(screen.getByText('Belum ada layanan tersedia')).toBeInTheDocument()
  })

  it('reads slug from window.location.pathname when prop is omitted', async () => {
    window.history.replaceState({}, '', '/pangkas-rapi-studio')
    renderWithQuery()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pangkas Rapi Studio' }),
    ).toBeInTheDocument()
  })
})
