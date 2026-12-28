import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/api'
import { queryKeys } from '@/api'
import { CustomerAuthProvider } from '@/features/customerAuth'
import { DEMO_ACCOUNTS, resetDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { AppRoutes } from '@/routes'
import { AuthProvider } from './AuthProvider'

const CUSTOMER_SESSION_KEY = 'siram_customer_session_v1'

const MOCK_CUSTOMER = {
  id: 'cust-1',
  nama: 'Budi Santoso',
  email: 'budi@example.com',
  telepon: '081234567890',
  provider: 'local' as const,
}

function LocationDisplay() {
  const location = useLocation()
  return <div data-testid="location-display">{location.pathname + location.search}</div>
}

function renderWithBothAuthProviders(initialEntries: string[]) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AuthProvider>
          <CustomerAuthProvider>
            <AppRoutes />
            <LocationDisplay />
          </CustomerAuthProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )

  return { queryClient, ...view }
}

function mockAdminAuthenticated() {
  server.use(
    http.get('*/api/v1/auth/me', () =>
      HttpResponse.json({
        success: true,
        data: {
          user: {
            id: 'owner-1',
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
}

describe('Isolasi sesi pelanggan & admin (#51)', () => {
  beforeAll(() => {
    setMockDelayEnabled(false)
    server.listen()
  })

  beforeEach(() => {
    resetDb()
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
  })

  afterEach(() => {
    server.resetHandlers()
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  afterAll(() => {
    setMockDelayEnabled(true)
    server.close()
  })

  it('menolak masuk /admin/login diam-diam saat sesi pelanggan aktif dan mengembalikan ke beranda jika batal', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(MOCK_CUSTOMER))
    vi.spyOn(api, 'getCustomerMe').mockResolvedValue({ customer: MOCK_CUSTOMER })
    const logoutCustomerSpy = vi.spyOn(api, 'logoutCustomer')

    renderWithBothAuthProviders(['/admin/login'])

    expect(
      await screen.findByRole('heading', { name: /akun pelanggan masih aktif/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /kembali ke beranda/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent(/^\/$/)
    })
    expect(logoutCustomerSpy).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(CUSTOMER_SESSION_KEY)).not.toBeNull()
  })

  it('membersihkan sesi pelanggan & cache customerBookings lalu mengizinkan login admin setelah konfirmasi', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(MOCK_CUSTOMER))
    vi.spyOn(api, 'getCustomerMe').mockResolvedValue({ customer: MOCK_CUSTOMER })
    const logoutCustomerSpy = vi
      .spyOn(api, 'logoutCustomer')
      .mockResolvedValue({ message: 'Logout berhasil' })

    const { queryClient } = renderWithBothAuthProviders(['/admin/login'])
    queryClient.setQueryData(queryKeys.customerBookings, { items: [{ kode_booking: 'INV-1' }] })

    expect(
      await screen.findByRole('heading', { name: /akun pelanggan masih aktif/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /keluar akun pelanggan & lanjutkan/i }))

    await waitFor(() => {
      expect(logoutCustomerSpy).toHaveBeenCalledTimes(1)
      expect(
        screen.queryByRole('heading', { name: /akun pelanggan masih aktif/i }),
      ).not.toBeInTheDocument()
    })
    expect(window.localStorage.getItem(CUSTOMER_SESSION_KEY)).toBeNull()
    expect(queryClient.getQueryData(queryKeys.customerBookings)).toBeUndefined()

    await user.type(screen.getByLabelText(/email/i), DEMO_ACCOUNTS.barber.email)
    await user.type(screen.getByLabelText(/password/i), DEMO_ACCOUNTS.barber.password)
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))

    expect(await screen.findByRole('heading', { name: /antrean hari ini/i })).toBeInTheDocument()
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })
  })

  it('meminta konfirmasi logout admin saat membuka /login dan kembali ke /admin jika batal', async () => {
    const user = userEvent.setup()
    mockAdminAuthenticated()

    renderWithBothAuthProviders(['/login'])

    expect(
      await screen.findByRole('heading', { name: /sesi admin masih aktif/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /kembali ke dashboard admin/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/admin')
    })
  })

  it('membersihkan sesi admin saat konfirmasi di /register lalu mengizinkan registrasi pelanggan', async () => {
    const user = userEvent.setup()
    let adminLogoutCalled = false
    mockAdminAuthenticated()
    server.use(
      http.post('*/api/v1/auth/logout', () => {
        adminLogoutCalled = true
        return HttpResponse.json({ success: true, data: null })
      }),
    )
    vi.spyOn(api, 'registerCustomer').mockResolvedValue({
      customer: {
        id: 'cust-2',
        nama: 'Siti Aminah',
        email: 'siti@example.com',
        telepon: '081222333444',
        provider: 'local',
      },
    })

    const { queryClient } = renderWithBothAuthProviders(['/register'])
    queryClient.setQueryData(queryKeys.adminBusiness, { id: 'b-1', nama_usaha: 'Demo' })

    expect(
      await screen.findByRole('heading', { name: /sesi admin masih aktif/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /keluar sesi admin & lanjutkan/i }))

    await waitFor(() => {
      expect(adminLogoutCalled).toBe(true)
      expect(
        screen.queryByRole('heading', { name: /sesi admin masih aktif/i }),
      ).not.toBeInTheDocument()
    })
    expect(queryClient.getQueryData(queryKeys.authMe)).toBeNull()
    expect(queryClient.getQueryData(queryKeys.adminBusiness)).toBeUndefined()

    await user.type(screen.getByLabelText(/nama lengkap/i), 'Siti Aminah')
    await user.type(screen.getByLabelText(/^email$/i), 'siti@example.com')
    await user.type(screen.getByLabelText(/nomor telepon/i), '081222333444')
    await user.type(screen.getByLabelText(/^password$/i), 'rahasia123')
    await user.type(screen.getByLabelText(/konfirmasi password/i), 'rahasia123')
    await user.click(screen.getByRole('button', { name: /^daftar$/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent(/^\/$/)
    })
  })

  it('otomatis logout sesi pelanggan saat login akun pemilik melalui form /login', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(MOCK_CUSTOMER))
    vi.spyOn(api, 'getCustomerMe').mockResolvedValue({ customer: MOCK_CUSTOMER })
    const logoutCustomerSpy = vi
      .spyOn(api, 'logoutCustomer')
      .mockResolvedValue({ message: 'Logout berhasil' })
    vi.spyOn(api, 'loginCustomer').mockRejectedValue(
      new api.ApiError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Email atau password salah',
      }),
    )
    const loginAdminSpy = vi.spyOn(api, 'loginAdmin').mockResolvedValue({
      user: {
        id: 'owner-1',
        email: DEMO_ACCOUNTS.barber.email,
        business_id: 'b-1',
        nama_usaha: 'Pangkas Rapi Studio',
      },
      expires_in: 86400,
    })

    const { queryClient } = renderWithBothAuthProviders(['/login'])
    queryClient.setQueryData(queryKeys.customerBookings, { items: [{ kode_booking: 'INV-1' }] })

    await user.type(screen.getByLabelText(/email atau nomor telepon/i), DEMO_ACCOUNTS.barber.email)
    await user.type(screen.getByLabelText(/^password$/i), DEMO_ACCOUNTS.barber.password)
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/admin')
    })
    expect(logoutCustomerSpy).toHaveBeenCalledTimes(1)
    expect(loginAdminSpy).toHaveBeenCalledWith({
      email: DEMO_ACCOUNTS.barber.email,
      password: DEMO_ACCOUNTS.barber.password,
    })
    expect(window.localStorage.getItem(CUSTOMER_SESSION_KEY)).toBeNull()
    expect(queryClient.getQueryData(queryKeys.customerBookings)).toBeUndefined()
  })

  it('otomatis logout sesi admin saat menyelesaikan callback OAuth Google pelanggan', async () => {
    let adminLogoutCalled = false
    mockAdminAuthenticated()
    server.use(
      http.post('*/api/v1/auth/logout', () => {
        adminLogoutCalled = true
        return HttpResponse.json({ success: true, data: null })
      }),
    )
    const googleSpy = vi.spyOn(api, 'loginCustomerWithGoogle').mockResolvedValue({
      customer: MOCK_CUSTOMER,
    })

    const oauthState = api.createGoogleOAuthState()
    const { queryClient } = renderWithBothAuthProviders([
      `/auth/google/callback?code=fake-google-code&state=${oauthState}`,
    ])

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent(/^\/$/)
    })
    expect(adminLogoutCalled).toBe(true)
    expect(googleSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'fake-google-code' }))
    expect(queryClient.getQueryData(queryKeys.authMe)).toBeNull()
  })
})
