import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getBusinessBySlug } from '@/api'
import { Toaster } from '@/components/ui/sonner'
import { resetDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { PartnerRegisterPage } from './PartnerRegisterPage'
import { slugifyBusinessName } from './partnerRegisterSchema'

function renderQuiz() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/mitra/daftar']}>
        <Routes>
          <Route path="/mitra/daftar" element={<PartnerRegisterPage />} />
          <Route path="/admin" element={<div>Halaman Dashboard Admin</div>} />
        </Routes>
        <Toaster position="top-center" richColors />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PartnerRegisterPage', () => {
  beforeAll(() => {
    server.listen()
  })

  beforeEach(() => {
    setMockDelayEnabled(false)
    resetDb()
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    server.close()
  })

  it('slugifies business names cleanly', () => {
    expect(slugifyBusinessName('Barbershop Jaya & Co!')).toBe('barbershop-jaya-co')
    expect(slugifyBusinessName('  Kopi Teduh 24/7  ')).toBe('kopi-teduh-24-7')
  })

  it('completes 6-layer registration for time_slot business and creates retrievable shop', async () => {
    const user = userEvent.setup()
    renderQuiz()

    // Layer 1: Bidang usaha
    expect(screen.getByText('Langkah 1 dari 6')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /fashion dan perawatan/i }))
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    // Layer 2: Identitas usaha (auto-slug)
    expect(screen.getByText('Langkah 2 dari 6')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/nama usaha/i), 'Studio Cukur Mandiri')
    expect(screen.getByLabelText(/alamat tautan publik/i)).toHaveValue('studio-cukur-mandiri')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    // Layer 3: Alamat & WhatsApp (validasi error dulu, lalu benar)
    expect(screen.getByText('Langkah 3 dari 6')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/alamat lengkap/i), 'Jl. Dipatiukur No. 42, Bandung')
    await user.type(screen.getByRole('textbox', { name: /nomor whatsapp usaha/i }), '021-12345')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))
    expect(
      await screen.findByText(/gunakan nomor indonesia format 08xx atau 628xx/i),
    ).toBeInTheDocument()

    const waInput = screen.getByRole('textbox', { name: /nomor whatsapp usaha/i })
    await user.clear(waInput)
    await user.type(waInput, '0812-3456-7899')
    expect(screen.getAllByText(/6281234567899/).length).toBeGreaterThanOrEqual(1)
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    // Layer 4: Jam operasional
    expect(screen.getByText('Langkah 4 dari 6')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /senin/i }))
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    // Layer 5: Layanan pertama (time_slot)
    expect(screen.getByText('Langkah 5 dari 6')).toBeInTheDocument()
    expect(screen.getByLabelText(/durasi layanan/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/nama layanan pertama/i), 'Cukur Premium')
    const priceInput = screen.getByLabelText(/harga layanan/i)
    await user.clear(priceInput)
    await user.type(priceInput, '45000')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    // Layer 6: Akun pemilik & submit
    expect(screen.getByText('Langkah 6 dari 6')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/email pemilik usaha/i), 'owner@cukurmandiri.test')
    await user.type(screen.getByLabelText(/kata sandi baru/i), 'rahasia12345')
    await user.click(screen.getByRole('button', { name: /daftarkan usaha/i }))

    expect(await screen.findByText('Halaman Dashboard Admin')).toBeInTheDocument()

    const profile = await getBusinessBySlug('studio-cukur-mandiri')
    expect(profile.business.nama_usaha).toBe('Studio Cukur Mandiri')
    expect(profile.business.no_wa).toBe('6281234567899')
    expect(profile.business.hari_libur_rutin).toEqual([1])
    expect(profile.services[0]?.nama_layanan).toBe('Cukur Premium')
  })

  it('adapts layer 5 for restaurant-cafe table_capacity businesses', async () => {
    const user = userEvent.setup()
    renderQuiz()

    await user.click(screen.getByRole('radio', { name: /kafe dan restoran/i }))
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    await user.type(screen.getByLabelText(/nama usaha/i), 'Kedai Senja')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    await user.type(screen.getByLabelText(/alamat lengkap/i), 'Jl. Braga No. 10, Bandung')
    await user.type(screen.getByRole('textbox', { name: /nomor whatsapp usaha/i }), '081355667788')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    expect(screen.getByText(/tambahkan area meja pertama anda/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/jumlah meja/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/maksimal tamu per meja/i)).toBeInTheDocument()
  })

  it('handles duplicate email 409 error and stays on layer 6', async () => {
    const user = userEvent.setup()
    renderQuiz()

    await user.click(screen.getByRole('radio', { name: /klinik dan kesehatan/i }))
    await user.click(screen.getByRole('button', { name: /lanjut/i }))
    await user.type(screen.getByLabelText(/nama usaha/i), 'Klinik Baru')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))
    await user.type(screen.getByLabelText(/alamat lengkap/i), 'Jl. Dago No. 5, Bandung')
    await user.type(screen.getByRole('textbox', { name: /nomor whatsapp usaha/i }), '081200001111')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))
    await user.click(screen.getByRole('button', { name: /lanjut/i }))
    await user.type(screen.getByLabelText(/nama layanan pertama/i), 'Konsultasi Awal')
    await user.click(screen.getByRole('button', { name: /lanjut/i }))

    // Gunakan email yang sudah terdaftar di seed db.ts
    await user.type(screen.getByLabelText(/email pemilik usaha/i), 'owner@pangkasrapi.test')
    await user.type(screen.getByLabelText(/kata sandi baru/i), 'rahasia12345')
    await user.click(screen.getByRole('button', { name: /daftarkan usaha/i }))

    await waitFor(() => {
      expect(screen.getAllByText(/email sudah terdaftar/i).length).toBeGreaterThanOrEqual(1)
    })
    expect(screen.getByText('Langkah 6 dari 6')).toBeInTheDocument()
  })

  it('shows session switch dialog when customer is already logged in on /mitra/daftar', async () => {
    window.localStorage.setItem(
      'siram_customer_session_v1',
      JSON.stringify({
        id: 'cust-1',
        nama: 'Budi Pelanggan',
        email: 'budi@example.com',
        telepon: '6281234567890',
        provider: 'local',
      }),
    )

    const { CustomerAuthProvider } = await import('@/features/customerAuth')
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/mitra/daftar']}>
          <CustomerAuthProvider>
            <PartnerRegisterPage />
          </CustomerAuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Akun Pelanggan Masih Aktif')).toBeInTheDocument()
    expect(screen.getByText('Budi Pelanggan')).toBeInTheDocument()
  })
})
