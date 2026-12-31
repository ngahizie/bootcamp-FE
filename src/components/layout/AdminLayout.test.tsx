import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AdminLayout } from './AdminLayout'

describe('AdminLayout', () => {
  it('menampilkan nama usaha, tab navigasi, dan menandai tab aktif', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    const onLogout = vi.fn()

    render(
      <AdminLayout
        businessName="Pangkas Rapi Studio"
        activeTab="antrean"
        onNavigate={onNavigate}
        onLogout={onLogout}
      >
        <p>Isi antrean</p>
      </AdminLayout>,
    )

    expect(screen.getByText('SIRAM Pemilik')).toBeInTheDocument()
    expect(screen.getByText('Pangkas Rapi Studio')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Navigasi admin' })).toBeInTheDocument()

    const antrean = screen.getByRole('button', { name: 'Antrean' })
    const layanan = screen.getByRole('button', { name: 'Layanan' })
    const pengaturan = screen.getByRole('button', { name: 'Pengaturan' })

    expect(antrean).toHaveAttribute('aria-current', 'page')
    expect(layanan).not.toHaveAttribute('aria-current')
    expect(pengaturan).not.toHaveAttribute('aria-current')

    await user.click(layanan)
    expect(onNavigate).toHaveBeenCalledWith('layanan')

    await user.click(screen.getByRole('button', { name: 'Keluar' }))
    expect(onLogout).toHaveBeenCalledTimes(1)
  })
})
