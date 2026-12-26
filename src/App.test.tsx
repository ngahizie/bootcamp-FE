import { render, screen } from '@testing-library/react'
import { QueryProvider } from '@/api'
import App from './App'

describe('App', () => {
  it('menampilkan halaman beranda dengan tautan profil demo dan tombol masuk pelanggan', () => {
    render(
      <QueryProvider>
        <App />
      </QueryProvider>,
    )

    expect(screen.getByRole('heading', { name: /reservasi & antrean umkm/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /pangkas rapi studio/i })).toHaveAttribute(
      'href',
      '/pangkas-rapi-studio',
    )
    expect(screen.getByRole('button', { name: /^masuk$/i })).toBeInTheDocument()
  })
})
