import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

function ThrowOnce({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Ledakan render aktivitas')
  }
  return <p>Konten aktivitas pulih</p>
}

describe('ErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('mencatat error ke console dan memulihkan section saat klik Coba Lagi tanpa pindah halaman', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onReset = vi.fn()
    const user = userEvent.setup()
    let broken = true

    const { rerender } = render(
      <ErrorBoundary
        variant="section"
        title="Gagal memuat aktivitas antrean"
        onReset={() => {
          broken = false
          onReset()
        }}
      >
        <ThrowOnce shouldThrow={broken} />
      </ErrorBoundary>,
    )

    expect(consoleSpy).toHaveBeenCalled()
    expect(screen.getByText('Gagal memuat aktivitas antrean')).toBeInTheDocument()
    expect(screen.getByText('Ledakan render aktivitas')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /ke beranda/i })).not.toBeInTheDocument()

    rerender(
      <ErrorBoundary
        variant="section"
        title="Gagal memuat aktivitas antrean"
        onReset={() => {
          broken = false
          onReset()
        }}
      >
        <ThrowOnce shouldThrow={false} />
      </ErrorBoundary>,
    )

    await user.click(screen.getByRole('button', { name: /coba lagi/i }))

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Konten aktivitas pulih')).toBeInTheDocument()
  })
})
