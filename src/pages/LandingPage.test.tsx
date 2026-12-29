import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { LandingPage } from './LandingPage'

function renderLanding() {
  return render(
    <MemoryRouter initialEntries={['/landing']}>
      <LandingPage />
    </MemoryRouter>,
  )
}

describe('LandingPage', () => {
  it('renders hero heading, primary CTA link to /, and footer owner login link', () => {
    renderLanding()

    expect(
      screen.getByRole('heading', { level: 1, name: /antre tanpa menunggu di tempat\./i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /cari umkm sekitar/i })).toHaveAttribute('href', '/')

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: /dashboard pemilik/i })).toHaveAttribute(
      'href',
      '/admin/login',
    )
    expect(within(footer).getByRole('link', { name: /cek tiket/i })).toHaveAttribute(
      'href',
      '/ticket/INV-DEM237',
    )
  })

  it('switches interactive booking preview between time slot and table capacity modes', async () => {
    const user = userEvent.setup()
    renderLanding()

    expect(screen.getByText('Pangkas Rapi Studio')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: '11:00' }))
    expect(screen.getByText(/11:00 sampai 11:30 WIB/i)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /kapasitas meja/i }))
    expect(screen.getByText('Kopi Teduh Roastery & Kitchen')).toBeInTheDocument()
    expect(screen.getByText(/tersisa 4 dari 6 meja/i)).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: '6 orang' }))
    expect(screen.getByText('Meja untuk 6 orang')).toBeInTheDocument()
  })

  it('switches role workflow tabs between customer and owner', async () => {
    const user = userEvent.setup()
    renderLanding()

    expect(screen.getByRole('link', { name: /mulai pesan sekarang/i })).toHaveAttribute('href', '/')

    await user.click(screen.getByRole('tab', { name: /untuk pemilik usaha/i }))
    expect(
      screen.getByText(/kelola antrean harian dan tamu walk-in satu ketuk/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /masuk ke dashboard pemilik/i })).toHaveAttribute(
      'href',
      '/admin/login',
    )
  })

  it('toggles native details FAQ items cleanly', async () => {
    const user = userEvent.setup()
    renderLanding()

    const question = screen.getByText(/apakah pelanggan wajib membuat akun untuk booking\?/i)
    const details = question.closest('details')
    expect(details).not.toBeNull()
    expect(details).not.toHaveAttribute('open')

    await user.click(question)
    expect(details).toHaveAttribute('open')

    await user.click(question)
    expect(details).not.toHaveAttribute('open')
  })
})
