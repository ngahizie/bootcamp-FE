import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { BookingStatus } from '@/api/types'
import { StatusBadge } from '@/components/shared/StatusBadge'

describe('StatusBadge', () => {
  const cases: Array<{ status: BookingStatus; label: string }> = [
    { status: 'menunggu', label: 'Menunggu' },
    { status: 'sedang_dilayani', label: 'Sedang Dilayani' },
    { status: 'selesai', label: 'Selesai' },
    { status: 'batal', label: 'Batal' },
  ]

  it.each(cases)('renders label "$label" for status "$status"', ({ status, label }) => {
    render(<StatusBadge status={status} />)
    const badge = screen.getByText(label)
    expect(badge).toBeInTheDocument()
    expect(badge).toHaveAttribute('data-status', status)
  })
})
