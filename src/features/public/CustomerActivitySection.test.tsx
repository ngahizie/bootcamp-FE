import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api'
import * as api from '@/api'
import { CustomerActivitySection } from './CustomerActivitySection'

function renderActivity() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CustomerActivitySection customerName="Budi" onExploreUmkm={() => undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CustomerActivitySection', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('menampilkan empty state saat belum ada aktivitas', async () => {
    vi.spyOn(api, 'getCustomerBookings').mockResolvedValue([])
    renderActivity()
    expect(await screen.findByText('Belum ada aktivitas reservasi')).toBeInTheDocument()
  })

  it('menampilkan ajakan masuk saat API mengembalikan 401', async () => {
    vi.spyOn(api, 'getCustomerBookings').mockRejectedValue(
      new ApiError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
      }),
    )
    renderActivity()
    expect(await screen.findByText('Sesi masuk Anda telah berakhir')).toBeInTheDocument()
  })

  it('memakai fallback waktu_mulai saat tanggal dan jam kosong', async () => {
    vi.spyOn(api, 'getCustomerBookings').mockResolvedValue([
      {
        id: 'bk-1',
        kode_booking: 'INV-TIME01',
        nama_usaha: 'Kafe Senja',
        nama_layanan: 'Meja Reguler',
        status: 'menunggu',
        waktu_mulai: '2026-12-29T19:00:00+07:00',
      },
    ])
    renderActivity()
    expect(await screen.findByText('#INV-TIME01')).toBeInTheDocument()
    expect(screen.getByText(/19:00 WIB/)).toBeInTheDocument()
  })
})
