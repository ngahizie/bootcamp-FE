import { describe, expect, it } from 'vitest'

import { formatDurasi, formatRupiah, formatTanggal } from '@/lib/format'

describe('format utilities', () => {
  it('formats rupiah integers without decimals', () => {
    expect(formatRupiah(0)).toBe('Rp 0')
    expect(formatRupiah(35000)).toBe('Rp 35.000')
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000')
    expect(() => formatRupiah(Number.NaN)).toThrow()
  })

  it('formats YYYY-MM-DD and Date objects in Indonesian', () => {
    expect(formatTanggal('2026-12-23')).toBe('Rabu, 23 Desember 2026')
    // 2026-12-23T18:00:00Z === Kamis, 24 Desember 2026 pukul 01:00 WIB
    expect(formatTanggal(new Date('2026-12-23T18:00:00Z'))).toBe('Kamis, 24 Desember 2026')
    expect(() => formatTanggal('2026-02-30')).toThrow()
    expect(() => formatTanggal(new Date('invalid'))).toThrow()
  })

  it('formats durations in Indonesian', () => {
    expect(formatDurasi(0)).toBe('0 menit')
    expect(formatDurasi(45)).toBe('45 menit')
    expect(formatDurasi(60)).toBe('1 jam')
    expect(formatDurasi(90)).toBe('1 jam 30 menit')
    expect(formatDurasi(120)).toBe('2 jam')
    expect(() => formatDurasi(-5)).toThrow()
    expect(() => formatDurasi(15.5)).toThrow()
  })
})
