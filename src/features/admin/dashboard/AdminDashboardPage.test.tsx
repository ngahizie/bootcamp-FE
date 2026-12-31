import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { loginAdmin } from '@/api'
import { Toaster } from '@/components/ui/sonner'
import { DEMO_ACCOUNTS, getDb, resetDb, saveDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { AdminDashboardPage } from './AdminDashboardPage'
import { applyOptimisticStatusUpdate } from './useAdminBookings'

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <AdminDashboardPage />
        <Toaster />
      </QueryClientProvider>,
    ),
  }
}

describe('AdminDashboardPage (/admin)', () => {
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

  it('merender daftar antrean harian urut jam, kartu ringkasan, dan mendukung filter status', async () => {
    const user = userEvent.setup()
    renderDashboard()

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByText('Andi Pratama')).toBeInTheDocument()
    expect(screen.getByText('Deni Kurniawan')).toBeInTheDocument()

    // Ringkasan satu baris sesuai seed hari ini (6 total: 3 menunggu, 1 sedang_dilayani, 1 selesai, 1 batal)
    expect(screen.getByLabelText(/ringkasan antrean harian/i)).toHaveTextContent(
      '6 antrean · 3 menunggu · 1 dilayani · 1 selesai',
    )
    expect(screen.getByTestId('summary-total')).toHaveTextContent('6')
    expect(screen.getByTestId('summary-menunggu')).toHaveTextContent('3')
    expect(screen.getByTestId('summary-sedang_dilayani')).toHaveTextContent('1')
    expect(screen.getByTestId('summary-selesai')).toHaveTextContent('1')

    // Pastikan penanda status Buka terpisah dari tombol Tutup toko & Tambah walk-in
    const statusBadge = screen.getByTestId('store-status-badge')
    expect(statusBadge.tagName).not.toBe('BUTTON')
    expect(screen.getByRole('button', { name: /tutup toko/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /tambah walk-in/i })).toBeInTheDocument()

    // Pastikan label sumber tampil
    expect(screen.getAllByText(/Online/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Walk-in/).length).toBeGreaterThan(0)

    // Filter ke tab Menunggu
    await user.click(screen.getByRole('tab', { name: /menunggu/i }))

    await waitFor(() => {
      expect(screen.queryByText('Rizky Hidayat')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Andi Pratama')).toBeInTheDocument()
    expect(screen.getByText('Deni Kurniawan')).toBeInTheDocument()
  })

  it('menjalankan transisi status valid (menunggu -> sedang_dilayani -> selesai & batal via konfirmasi) dengan ringkasan konsisten', async () => {
    const user = userEvent.setup()
    renderDashboard()

    // Seed: Andi Pratama (id 31111111-1111-4111-8111-000000000004, menunggu)
    const andiCard = await screen.findByTestId('booking-card-31111111-1111-4111-8111-000000000004')

    // 1 ketuk: Mulai Layani
    await user.click(within(andiCard).getByRole('button', { name: /mulai layani/i }))

    await waitFor(() => {
      expect(within(andiCard).getByText('Sedang Dilayani')).toBeInTheDocument()
      expect(screen.getByTestId('summary-menunggu')).toHaveTextContent('2')
      expect(screen.getByTestId('summary-sedang_dilayani')).toHaveTextContent('2')
    })

    // 1 ketuk: Selesai
    await user.click(within(andiCard).getByRole('button', { name: /^selesai$/i }))

    await waitFor(() => {
      expect(within(andiCard).getByText('Selesai')).toBeInTheDocument()
      expect(screen.getByTestId('summary-sedang_dilayani')).toHaveTextContent('1')
      expect(screen.getByTestId('summary-selesai')).toHaveTextContent('2')
    })

    // Status final tidak menampilkan tombol aksi lagi
    expect(within(andiCard).queryByRole('button', { name: /batal/i })).not.toBeInTheDocument()

    // 2 ketuk: Batal dengan dialog konfirmasi untuk Deni Kurniawan (id ...0005, menunggu)
    const deniCard = screen.getByTestId('booking-card-31111111-1111-4111-8111-000000000005')
    await user.click(within(deniCard).getByRole('button', { name: /^batal$/i }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/batalkan antrean/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /ya, batalkan/i }))

    await waitFor(() => {
      expect(within(deniCard).getByText('Batal')).toBeInTheDocument()
      expect(screen.getByTestId('summary-menunggu')).toHaveTextContent('1')
    })
  })

  it('melakukan rollback saat server mengembalikan INVALID_STATUS_TRANSITION', async () => {
    const user = userEvent.setup()

    server.use(
      http.patch('*/api/v1/admin/bookings/:id/status', () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'INVALID_STATUS_TRANSITION',
              message: 'Status sudah berubah di perangkat lain',
            },
          },
          { status: 400 },
        ),
      ),
    )

    renderDashboard()

    const andiCard = await screen.findByTestId('booking-card-31111111-1111-4111-8111-000000000004')
    expect(screen.getByTestId('summary-menunggu')).toHaveTextContent('3')

    await user.click(within(andiCard).getByRole('button', { name: /mulai layani/i }))

    // Rollback ke status awal dan tampilkan pesan error
    await waitFor(() => {
      expect(within(andiCard).getByText('Menunggu')).toBeInTheDocument()
      expect(screen.getByTestId('summary-menunggu')).toHaveTextContent('3')
      expect(screen.getByTestId('summary-sedang_dilayani')).toHaveTextContent('1')
    })
    expect(await screen.findByText(/status sudah berubah di perangkat lain/i)).toBeInTheDocument()
  })

  it('menampilkan empty state "Belum ada antrean" pada tanggal kosong', async () => {
    renderDashboard()

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()

    // Pindah ke tanggal masa depan yang tidak punya booking di seed
    const dateInput = screen.getByLabelText(/pilih tanggal antrean/i)
    fireEvent.change(dateInput, { target: { value: '2099-01-15' } })

    expect(await screen.findByText('Belum ada antrean')).toBeInTheDocument()
    expect(screen.getByTestId('summary-total')).toHaveTextContent('0')
  })

  it('memperbarui cache optimis dengan benar pada filter all dan filter status spesifik', () => {
    const base = {
      date: '2026-12-25',
      summary: { total: 2, menunggu: 1, sedang_dilayani: 1, selesai: 0, batal: 0 },
      bookings: [
        {
          id: 'b-1',
          kode_booking: 'INV-AAAAAA',
          tanggal: '2026-12-25',
          jam_mulai: '10:00',
          jam_selesai: '10:30',
          nama_pelanggan: 'A',
          no_wa: null,
          catatan: null,
          status: 'menunggu' as const,
          sumber: 'online' as const,
          service: { id: 's-1', nama_layanan: 'Potong', harga: 35000, durasi_menit: 30 },
          created_at: '2026-12-25T08:00:00+07:00',
          updated_at: '2026-12-25T08:00:00+07:00',
        },
      ],
    }

    const updatedAll = applyOptimisticStatusUpdate(base, 'b-1', 'sedang_dilayani', 'all')
    expect(updatedAll.summary.menunggu).toBe(0)
    expect(updatedAll.summary.sedang_dilayani).toBe(2)
    expect(updatedAll.bookings[0]?.status).toBe('sedang_dilayani')

    const updatedFiltered = applyOptimisticStatusUpdate(base, 'b-1', 'sedang_dilayani', 'menunggu')
    expect(updatedFiltered.summary.menunggu).toBe(0)
    expect(updatedFiltered.bookings).toHaveLength(0)
  })

  it('menampilkan peringatan saat tutup toko dengan antrean aktif, serta opsi buka sekarang/besok/lusa', async () => {
    const db = getDb()
    const barber = db.businesses.find((b) => b.slug === 'pangkas-rapi-studio')
    if (barber) {
      barber.hari_libur_rutin = []
      saveDb(db)
    }

    const user = userEvent.setup()
    renderDashboard()

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()

    // Klik Tutup Toko -> peringatan muncul karena ada 4 pelanggan aktif (3 menunggu + 1 sedang_dilayani)
    await user.click(await screen.findByRole('button', { name: /tutup toko/i }))
    expect(screen.getByText(/masih ada 4 pelanggan aktif hari ini/i)).toBeInTheDocument()

    // Pilih "Selesaikan hingga pelanggan terakhir"
    await user.click(screen.getByRole('button', { name: /selesaikan hingga pelanggan terakhir/i }))
    await waitFor(() => {
      expect(screen.getByTestId('store-status-badge')).toHaveTextContent('Tutup Pesanan')
    })

    // Klik Buka Toko -> tampil pilihan Buka Sekarang, Buka Besok, Buka Lusa -> pilih Buka Besok
    await user.click(screen.getByRole('button', { name: /buka toko/i }))
    expect(screen.getByRole('button', { name: /buka sekarang/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /buka besok/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /buka lusa/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /buka besok/i }))
    await waitFor(() => {
      expect(screen.getByTestId('store-status-badge')).toHaveTextContent('Tutup • Buka Besok')
    })

    // Buka Sekarang -> kembali Buka, lalu uji Tutup sekarang & batalkan semua pelanggan
    await user.click(screen.getByRole('button', { name: /buka toko/i }))
    await user.click(screen.getByRole('button', { name: /buka sekarang/i }))
    await waitFor(() => {
      expect(screen.getByTestId('store-status-badge')).toHaveTextContent('Buka')
    })

    await user.click(screen.getByRole('button', { name: /tutup toko/i }))
    await user.click(
      screen.getByRole('button', { name: /tutup sekarang & batalkan semua pelanggan/i }),
    )
    await waitFor(() => {
      expect(screen.getByTestId('store-status-badge')).toHaveTextContent('Tutup')
      expect(screen.getByTestId('summary-menunggu')).toHaveTextContent('0')
      expect(screen.getByTestId('summary-sedang_dilayani')).toHaveTextContent('0')
    })
  })
})
