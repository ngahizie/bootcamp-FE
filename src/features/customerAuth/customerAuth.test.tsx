import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { vi } from 'vitest'
import * as api from '@/api'
import {
  CustomerAuthProvider,
  CustomerLoginPage,
  CustomerRegisterPage,
  GoogleCallbackPage,
} from './index'

function LocationSpy() {
  const location = useLocation()
  return (
    <span data-testid="location-display">
      {location.pathname}
      {location.search}
    </span>
  )
}

function renderCustomerAuthRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <CustomerAuthProvider>
        <Routes>
          <Route path="/" element={<div data-testid="home-screen">Beranda</div>} />
          <Route path="/admin" element={<div data-testid="admin-screen">Dashboard Admin</div>} />
          <Route path="/login" element={<CustomerLoginPage />} />
          <Route path="/register" element={<CustomerRegisterPage />} />
          <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
        </Routes>
        <LocationSpy />
      </CustomerAuthProvider>
    </MemoryRouter>,
  )
}

describe('CustomerAuth', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('memvalidasi form login, toggle password, dan mengarahkan ke Google callback', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'loginCustomer').mockResolvedValue({
      customer: {
        id: 'cust-1',
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        telepon: '081234567890',
        provider: 'local',
      },
    })

    renderCustomerAuthRoute('/login')

    // Validasi input kosong
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/email atau nomor telepon wajib diisi/i)

    // Toggle lihat password
    const passwordInput = screen.getByLabelText(/^password$/i)
    expect(passwordInput).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: /lihat password/i }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    // Submit login valid
    await user.type(screen.getByLabelText(/email atau nomor telepon/i), 'budi@example.com')
    await user.type(passwordInput, 'password123')
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/')
    })
  })

  it('mengarahkan tombol Masuk dengan Google ke halaman callback', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'loginCustomerWithGoogle').mockResolvedValue({
      customer: {
        id: 'cust-google-1',
        nama: 'Andi Pratama',
        email: 'andi.pratama@gmail.com',
        telepon: '081298765432',
        provider: 'google',
      },
    })

    renderCustomerAuthRoute('/login')

    await user.click(screen.getByRole('button', { name: /masuk dengan google/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/')
    })
    expect(api.loginCustomerWithGoogle).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'mock-google-oauth-code' }),
    )
  })

  it('mengarahkan akun owner ke dashboard toko (/admin) saat login di /login', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'loginCustomer').mockRejectedValue(
      new api.ApiError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Email/nomor telepon atau password salah',
      }),
    )
    vi.spyOn(api, 'loginAdmin').mockResolvedValue({
      user: {
        id: 'owner-1',
        email: 'owner@pangkasrapi.test',
        business_id: 'biz-1',
        nama_usaha: 'Pangkas Rapi Studio',
      },
      expires_in: 86400,
    })

    renderCustomerAuthRoute('/login')

    await user.type(screen.getByLabelText(/email atau nomor telepon/i), 'owner@pangkasrapi.test')
    await user.type(screen.getByLabelText(/^password$/i), 'demo12345')
    await user.click(screen.getByRole('button', { name: /^masuk$/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/admin')
    })
    expect(api.loginAdmin).toHaveBeenCalledWith({
      email: 'owner@pangkasrapi.test',
      password: 'demo12345',
    })
  })

  it('memvalidasi form registrasi, tanpa tombol Google dan tanpa kembali ke beranda, lalu mendaftarkan pelanggan baru', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'registerCustomer').mockResolvedValue({
      customer: {
        id: 'cust-2',
        nama: 'Siti Aminah',
        email: 'siti@example.com',
        telepon: '081222333444',
        provider: 'local',
      },
    })

    renderCustomerAuthRoute('/register')

    expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /kembali ke beranda/i })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/nama lengkap/i), 'Siti Aminah')
    await user.type(screen.getByLabelText(/^email$/i), 'siti@example.com')
    await user.type(screen.getByLabelText(/nomor telepon/i), '081222333444')
    await user.type(screen.getByLabelText(/^password$/i), 'rahasia123')
    await user.type(screen.getByLabelText(/konfirmasi password/i), 'berbeda123')
    await user.click(screen.getByRole('button', { name: /^daftar$/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/konfirmasi password tidak cocok/i)

    await user.clear(screen.getByLabelText(/konfirmasi password/i))
    await user.type(screen.getByLabelText(/konfirmasi password/i), 'rahasia123')
    await user.click(screen.getByRole('button', { name: /^daftar$/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/')
    })
    expect(api.registerCustomer).toHaveBeenCalledWith({
      nama: 'Siti Aminah',
      email: 'siti@example.com',
      telepon: '081222333444',
      password: 'rahasia123',
    })
  })

  it('menampilkan error pada Google callback jika parameter error dikirim atau state tidak valid', async () => {
    renderCustomerAuthRoute('/auth/google/callback?error=access_denied')
    expect(screen.getByText(/gagal masuk dengan google/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /kembali ke halaman masuk/i })).toHaveAttribute(
      'href',
      '/login',
    )

    renderCustomerAuthRoute('/auth/google/callback?code=fake-code&state=invalid-state')
    await waitFor(() => {
      expect(screen.getByText(/sesi oauth google tidak valid/i)).toBeInTheDocument()
    })
  })
})
