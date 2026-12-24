import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('menampilkan judul dan tombol booking', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /reservasi & antrean umkm/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /booking sekarang/i })).toBeInTheDocument()
  })
})
