import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { toast } from 'sonner'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getBusinessBySlug, loginAdmin } from '@/api'
import { DEMO_ACCOUNTS, resetDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { AdminServicesPage } from './AdminServicesPage'

function renderServicesPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AdminServicesPage />
    </QueryClientProvider>,
  )
}

describe('AdminServicesPage', () => {
  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
    server.listen()
  })

  beforeEach(async () => {
    setMockDelayEnabled(false)
    resetDb()
    vi.spyOn(toast, 'success').mockImplementation(() => '')
    vi.spyOn(toast, 'error').mockImplementation(() => '')
    await loginAdmin(DEMO_ACCOUNTS.barber)
  })

  afterEach(() => {
    server.resetHandlers()
    vi.restoreAllMocks()
  })

  afterAll(() => {
    server.close()
  })

  it('lists active and inactive services with Aktif and Nonaktif badges', async () => {
    renderServicesPage()

    expect(await screen.findByText('Potong Rambut Reguler')).toBeInTheDocument()
    expect(screen.getByText(/\d+ layanan aktif/i)).toBeInTheDocument()
    // Seed barber memiliki layanan nonaktif dengan badge "Nonaktif"
    expect(screen.getByText('Nonaktif', { selector: '[data-slot="badge"]' })).toBeInTheDocument()
    expect(
      screen.getAllByText('Aktif', { selector: '[data-slot="badge"]' }).length,
    ).toBeGreaterThan(0)
  })

  it('creates a new service via dialog form', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    expect(await screen.findByText('Potong Rambut Reguler')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /tambah layanan/i }))

    await user.type(screen.getByLabelText('Nama Layanan'), 'Creambath Premium')
    const hargaInput = screen.getByLabelText('Harga (Rp)')
    await user.clear(hargaInput)
    await user.type(hargaInput, '75000')
    const durasiInput = screen.getByLabelText('Durasi (menit)')
    await user.clear(durasiInput)
    await user.type(durasiInput, '45')

    await user.click(screen.getByRole('button', { name: 'Simpan Layanan' }))

    expect(await screen.findByText('Creambath Premium')).toBeInTheDocument()
    expect(toast.success).toHaveBeenCalledWith('Layanan baru berhasil ditambahkan.')
  })

  it('validates client rules and maps server 400 errors per field', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    expect(await screen.findByText('Potong Rambut Reguler')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /tambah layanan/i }))

    const durasiInput = screen.getByLabelText('Durasi (menit)')
    await user.clear(durasiInput)
    await user.type(durasiInput, '0')
    await user.click(screen.getByRole('button', { name: 'Simpan Layanan' }))

    expect(await screen.findByText('Nama layanan wajib diisi.')).toBeInTheDocument()
    expect(screen.getByText('Durasi minimal 1 menit.')).toBeInTheDocument()

    // Perbaiki input agar lolos validasi client, lalu simulasi error 400 dari server
    server.use(
      http.post('*/api/v1/admin/services', () => {
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validasi server gagal',
              details: {
                nama_layanan: 'Nama layanan sudah digunakan.',
              },
            },
          },
          { status: 400 },
        )
      }),
    )

    await user.type(screen.getByLabelText('Nama Layanan'), 'Duplikat')
    await user.clear(durasiInput)
    await user.type(durasiInput, '30')
    await user.click(screen.getByRole('button', { name: 'Simpan Layanan' }))

    expect(await screen.findByText('Nama layanan sudah digunakan.')).toBeInTheDocument()
  })

  it('edits an existing service via dialog', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    expect(await screen.findByText('Potong Rambut Reguler')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit Potong Rambut Reguler' }))

    const namaInput = screen.getByLabelText('Nama Layanan')
    await user.clear(namaInput)
    await user.type(namaInput, 'Potong Rambut Signature')
    await user.click(screen.getByRole('button', { name: 'Simpan Perubahan' }))

    expect(await screen.findByText('Potong Rambut Signature')).toBeInTheDocument()
    expect(toast.success).toHaveBeenCalledWith('Layanan berhasil diperbarui.')
  })

  it('toggles service inactive and hides it from public profile endpoint', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    expect(await screen.findByText('Potong Rambut Reguler')).toBeInTheDocument()

    const beforePublic = await getBusinessBySlug('pangkas-rapi-studio')
    expect(beforePublic.services.some((s) => s.nama_layanan === 'Potong Rambut Reguler')).toBe(true)

    const toggleSwitch = screen.getByRole('switch', {
      name: 'Status aktif Potong Rambut Reguler',
    })
    await user.click(toggleSwitch)

    await waitFor(() => {
      expect(toggleSwitch).toHaveAttribute('data-state', 'unchecked')
    })

    const afterPublic = await getBusinessBySlug('pangkas-rapi-studio')
    expect(afterPublic.services.some((s) => s.nama_layanan === 'Potong Rambut Reguler')).toBe(false)
  })

  it('displays total tables and max guests for table-capacity businesses', async () => {
    await loginAdmin(DEMO_ACCOUNTS.cafe)
    renderServicesPage()

    expect(await screen.findByText('Reservasi Meja 2 Orang')).toBeInTheDocument()
    expect(screen.getByText(/\d+ meja aktif/i)).toBeInTheDocument()
    expect(screen.getByText(/10 meja · maks\. 2 tamu/i)).toBeInTheDocument()
  })
})
