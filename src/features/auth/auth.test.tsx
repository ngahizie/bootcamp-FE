import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { MemoryRouter, useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getAdminBookings } from '@/api'
import { DEMO_ACCOUNTS, resetDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { AppRoutes } from '@/routes'
import { AuthProvider } from './AuthProvider'
import { sanitizeNextPath } from './redirect'

function LocationDisplay() {
  const location = useLocation()
  return (
    <div data-testid="location-display">
      {location.pathname}
      {location.search}
    </div>
  )
}

function renderWithRouter(initialEntries: string[]) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AuthProvider>
          <AppRoutes />
          <LocationDisplay />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Auth routing, guard, dan form login', () => {
  beforeAll(() => {
    setMockDelayEnabled(false)
    server.listen()
  })

  beforeEach(() => {
    resetDb()
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    setMockDelayEnabled(true)
    server.close()
  })

  it('mengarahkan akses /admin/services tanpa sesi ke login, lalu kembali ke next setelah login', async () => {
    const user = userEvent.setup()
    renderWithRouter(['/admin/services'])

    expect(
      await screen.findByRole('heading', { name: /masuk dashboard admin/i }, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('location-display')).toHaveTextContent(
      '/admin/login?next=%2Fadmin%2Fservices',
    )

    await user.type(screen.getByLabelText(/email/i), DEMO_ACCOUNTS.barber.email)
    await user.type(screen.getByLabelText(/password/i), DEMO_ACCOUNTS.barber.password)
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))

    expect(
      await screen.findByRole('heading', { name: /manajemen layanan/i }, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('location-display')).toHaveTextContent('/admin/services')

    // Pastikan tidak ada token disimpan di web storage
    expect(window.sessionStorage.length).toBe(0)
    expect(window.localStorage.getItem('access_token')).toBeNull()
    expect(window.localStorage.getItem('admin_session')).toBeNull()
  })

  it('tetap login saat sesi /auth/me masih aktif dan keluar ke login saat logout', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          data: {
            user: {
              id: 'u-1',
              email: DEMO_ACCOUNTS.barber.email,
              business_id: 'b-1',
              nama_usaha: 'Pangkas Rapi Studio',
            },
            business: {
              id: 'b-1',
              slug: 'pangkas-rapi-studio',
              nama_usaha: 'Pangkas Rapi Studio',
            },
          },
        }),
      ),
    )

    renderWithRouter(['/admin'])

    expect(await screen.findByRole('heading', { name: /antrean hari ini/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /keluar/i }))

    expect(
      await screen.findByRole('heading', { name: /masuk dashboard admin/i }, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('location-display')).toHaveTextContent('/admin/login')
  })

  it('memvalidasi input form login dan menampilkan pesan generik saat kredensial salah', async () => {
    const user = userEvent.setup()
    renderWithRouter(['/admin/login'])

    await user.click(screen.getByRole('button', { name: /^masuk$/i }))
    expect(await screen.findByText(/email wajib diisi/i)).toBeInTheDocument()
    expect(screen.getByText(/password wajib diisi/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/email/i), 'bukan-email')
    await user.type(screen.getByLabelText(/password/i), 'salah')
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))
    expect(await screen.findByText(/format email tidak valid/i)).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/email/i))
    await user.type(screen.getByLabelText(/email/i), DEMO_ACCOUNTS.barber.email)
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email atau password salah')
  })

  it('menampilkan waktu tunggu saat login terkena rate limit 429', async () => {
    const user = userEvent.setup()
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'RATE_LIMITED',
              message: 'Terlalu banyak percobaan login',
            },
          },
          { status: 429, headers: { 'Retry-After': '30' } },
        ),
      ),
    )

    renderWithRouter(['/admin/login'])
    await user.type(screen.getByLabelText(/email/i), DEMO_ACCOUNTS.barber.email)
    await user.type(screen.getByLabelText(/password/i), 'demo12345')
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/30 detik/i)
  })

  it('membersihkan sesi dan redirect ke login saat API mengembalikan 401 di halaman admin', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          data: {
            user: {
              id: 'u-1',
              email: DEMO_ACCOUNTS.barber.email,
              business_id: 'b-1',
              nama_usaha: 'Pangkas Rapi Studio',
            },
            business: {
              id: 'b-1',
              slug: 'pangkas-rapi-studio',
              nama_usaha: 'Pangkas Rapi Studio',
            },
          },
        }),
      ),
      http.get('*/api/v1/admin/bookings', () =>
        HttpResponse.json(
          {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Sesi berakhir' },
          },
          { status: 401 },
        ),
      ),
    )

    renderWithRouter(['/admin'])
    expect(await screen.findByRole('heading', { name: /antrean hari ini/i })).toBeInTheDocument()

    await expect(getAdminBookings()).rejects.toMatchObject({ status: 401 })

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/admin/login?next=%2Fadmin')
    })
  })

  it('menolak redirect eksternal pada parameter next', () => {
    expect(sanitizeNextPath(null)).toBe('/admin')
    expect(sanitizeNextPath('https://evil.test')).toBe('/admin')
    expect(sanitizeNextPath('//evil.test')).toBe('/admin')
    expect(sanitizeNextPath('/admin/login')).toBe('/admin')
    expect(sanitizeNextPath('/admin/settings?tab=hours')).toBe('/admin/settings?tab=hours')
  })
})
