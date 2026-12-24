import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ErrorState } from '@/components/shared/ErrorState'

describe('ErrorState', () => {
  it('renders default title and message with alert role', () => {
    render(<ErrorState />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Terjadi kesalahan')).toBeInTheDocument()
    expect(
      screen.getByText('Gagal memuat data. Silakan coba beberapa saat lagi.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('renders retry button and calls onRetry when clicked', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()

    render(
      <ErrorState
        title="Koneksi terputus"
        message="Tidak dapat menghubungi server."
        retryLabel="Muat ulang"
        onRetry={onRetry}
      />,
    )

    expect(screen.getByText('Koneksi terputus')).toBeInTheDocument()
    expect(screen.getByText('Tidak dapat menghubungi server.')).toBeInTheDocument()

    const retryButton = screen.getByRole('button', { name: 'Muat ulang' })
    await user.click(retryButton)
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
