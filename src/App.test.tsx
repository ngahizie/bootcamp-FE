import { render, screen } from '@testing-library/react'
import { QueryProvider } from '@/api'
import App from './App'

describe('App', () => {
  it('menampilkan halaman beranda dengan tautan profil demo dan login admin', () => {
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
    expect(screen.getByRole('link', { name: /masuk dashboard admin/i })).toHaveAttribute(
      'href',
      '/admin/login',
    )
  })
})
