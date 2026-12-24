import { describe, expect, it } from 'vitest'

import type { BookingStatus } from '@/api/types'
import {
  BOOKING_STATUS_META,
  canTransition,
  getAllowedTransitions,
  getStatusBadgeClass,
  getStatusLabel,
  isActiveStatus,
  isTerminalStatus,
} from '@/lib/status'

const ALL_STATUSES: BookingStatus[] = ['menunggu', 'sedang_dilayani', 'selesai', 'batal']

describe('booking status state machine', () => {
  it('allows only documented transitions across all status pairs', () => {
    const validPairs = new Set([
      'menunggu->sedang_dilayani',
      'menunggu->batal',
      'sedang_dilayani->selesai',
      'sedang_dilayani->batal',
    ])

    for (const from of ALL_STATUSES) {
      for (const to of ALL_STATUSES) {
        const expected = validPairs.has(`${from}->${to}`)
        expect(canTransition(from, to), `${from} -> ${to}`).toBe(expected)
      }
    }
  })

  it('exposes allowed transitions list per status', () => {
    expect(getAllowedTransitions('menunggu')).toEqual(['sedang_dilayani', 'batal'])
    expect(getAllowedTransitions('sedang_dilayani')).toEqual(['selesai', 'batal'])
    expect(getAllowedTransitions('selesai')).toEqual([])
    expect(getAllowedTransitions('batal')).toEqual([])
  })

  it('classifies active and terminal statuses accurately', () => {
    expect(isActiveStatus('menunggu')).toBe(true)
    expect(isActiveStatus('sedang_dilayani')).toBe(true)
    expect(isActiveStatus('selesai')).toBe(false)
    expect(isActiveStatus('batal')).toBe(false)

    expect(isTerminalStatus('menunggu')).toBe(false)
    expect(isTerminalStatus('sedang_dilayani')).toBe(false)
    expect(isTerminalStatus('selesai')).toBe(true)
    expect(isTerminalStatus('batal')).toBe(true)
  })

  it('provides non-empty label and badge classes for every status', () => {
    expect(getStatusLabel('menunggu')).toBe('Menunggu')
    expect(getStatusLabel('sedang_dilayani')).toBe('Sedang Dilayani')
    expect(getStatusLabel('selesai')).toBe('Selesai')
    expect(getStatusLabel('batal')).toBe('Batal')

    for (const status of ALL_STATUSES) {
      expect(getStatusBadgeClass(status).length).toBeGreaterThan(0)
      expect(BOOKING_STATUS_META[status].dotClass.length).toBeGreaterThan(0)
    }
  })
})
