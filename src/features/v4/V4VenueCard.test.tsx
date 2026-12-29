import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { PublicDirectoryBusiness } from '@/api'
import { getTodayWIB } from '@/lib/time'
import { server } from '@/mocks/server'
import { V4VenueCard } from './V4VenueCard'

const BASE_UMKM: PublicDirectoryBusiness = {
  id: 'biz-v4-1',
  slug: 'kopi-v4',
  nama_usaha: 'Kopi V4',
  deskripsi: 'Kopi spesialti di Dago',
  category: 'restaurant-cafe',
  area: 'Dago',
  alamat: 'Jl. Dago No. 1',
  rating: 4.8,
  starting_price: 25000,
  image_url: null,
  lat: -6.89,
  lng: 107.61,
  distance_km: 1.2,
}

function renderCard(props?: Partial<React.ComponentProps<typeof V4VenueCard>>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <V4VenueCard
          umkm={BASE_UMKM}
          date={getTodayWIB()}
          imageUrl=""
          categoryLabel="Resto & Cafe"
          isClosed={false}
          variant="home"
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('V4VenueCard', () => {
  beforeAll(() => {
    server.listen()
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    server.close()
  })

  it('renders the venue photo in a 16:9 frame', () => {
    renderCard({ imageUrl: 'https://cdn.example.com/kopi.jpg' })

    const photo = screen.getByRole('presentation', { hidden: true })
    expect(photo).toHaveAttribute('src', 'https://cdn.example.com/kopi.jpg')
    expect(photo.className).toMatch(/aspect-video/)
    expect(photo.className).toMatch(/object-cover/)
  })

  it('shows "Hari ini penuh · slot besok ..." when today is open with 0 slots and tomorrow has slots', async () => {
    const today = getTodayWIB()
    server.use(
      http.get('*/api/v1/businesses/kopi-v4', () =>
        HttpResponse.json({
          success: true,
          data: {
            business: {
              id: 'biz-v4-1',
              slug: 'kopi-v4',
              nama_usaha: 'Kopi V4',
              alamat: 'Jl. Dago No. 1',
              no_wa: '628123456789',
              link_gmaps: null,
              jam_buka: '09:00',
              jam_tutup: '21:00',
              hari_libur_rutin: [],
              tanggal_libur_khusus: [],
              enable_staff_selection: false,
            },
            services: [
              { id: 'svc-1', nama_layanan: 'Meja Indoor', harga: 25000, durasi_menit: 60 },
            ],
          },
        }),
      ),
      http.get('*/api/v1/businesses/kopi-v4/slots', ({ request }) => {
        const url = new URL(request.url)
        const date = url.searchParams.get('date')
        if (date === today) {
          return HttpResponse.json({
            success: true,
            data: { date, service_id: 'svc-1', is_holiday: false, slots: [] },
          })
        }
        return HttpResponse.json({
          success: true,
          data: {
            date,
            service_id: 'svc-1',
            is_holiday: false,
            slots: [{ jam_mulai: '10:00', jam_selesai: '11:00' }],
          },
        })
      }),
    )

    renderCard({ date: today })

    expect(await screen.findByText('Hari ini penuh · slot besok 10:00')).toBeInTheDocument()
    const slotLink = screen.getByRole('link', { name: '10:00' })
    expect(slotLink).toHaveAttribute('href', '/kopi-v4/book?service=svc-1')
  })

  it('shows "Libur hari ini · slot besok ..." when today is a holiday and does not query closed stores', async () => {
    const today = getTodayWIB()
    server.use(
      http.get('*/api/v1/businesses/kopi-v4', () =>
        HttpResponse.json({
          success: true,
          data: {
            business: {
              id: 'biz-v4-1',
              slug: 'kopi-v4',
              nama_usaha: 'Kopi V4',
              alamat: 'Jl. Dago No. 1',
              no_wa: '628123456789',
              link_gmaps: null,
              jam_buka: '09:00',
              jam_tutup: '21:00',
              hari_libur_rutin: [],
              tanggal_libur_khusus: [today],
              enable_staff_selection: false,
            },
            services: [
              { id: 'svc-1', nama_layanan: 'Meja Indoor', harga: 25000, durasi_menit: 60 },
            ],
          },
        }),
      ),
      http.get('*/api/v1/businesses/kopi-v4/slots', ({ request }) => {
        const url = new URL(request.url)
        const date = url.searchParams.get('date')
        if (date === today) {
          return HttpResponse.json({
            success: true,
            data: { date, service_id: 'svc-1', is_holiday: true, slots: [] },
          })
        }
        return HttpResponse.json({
          success: true,
          data: {
            date,
            service_id: 'svc-1',
            is_holiday: false,
            slots: [{ jam_mulai: '09:00', jam_selesai: '10:00' }],
          },
        })
      }),
    )

    renderCard({ date: today })
    expect(await screen.findByText('Libur hari ini · slot besok 09:00')).toBeInTheDocument()

    renderCard({ isClosed: true, closedLabel: 'Tutup sementara' })
    expect(screen.getByText('Tutup sementara')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tutup' })).toBeDisabled()
  })
})
