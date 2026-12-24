import { describe, expect, it } from 'vitest'

import { isValidWa, maskWa, normalizeWa, waMeLink } from '@/lib/phone'

describe('phone utilities', () => {
  it('normalizes valid Indonesian WhatsApp formats', () => {
    expect(normalizeWa('081234567890')).toBe('6281234567890')
    expect(normalizeWa('+62 812-3456-7890')).toBe('6281234567890')
    expect(normalizeWa('62812 3456 7890')).toBe('6281234567890')
    expect(normalizeWa('  (0812) 3456-7890  ')).toBe('6281234567890')
    expect(normalizeWa('0812345678')).toBe('62812345678') // 8 digit setelah 628
    expect(normalizeWa('08123456789012')).toBe('628123456789012') // 12 digit setelah 628
  })

  it('rejects invalid WhatsApp formats', () => {
    expect(normalizeWa('')).toBeNull()
    expect(normalizeWa('0812345')).toBeNull() // terlalu pendek
    expect(normalizeWa('081234567890123')).toBeNull() // terlalu panjang
    expect(normalizeWa('02112345678')).toBeNull() // bukan seluler 08
    expect(normalizeWa('+6581234567890')).toBeNull() // bukan +62
    expect(normalizeWa('62812abc67890')).toBeNull() // mengandung huruf

    expect(isValidWa('081234567890')).toBe(true)
    expect(isValidWa('12345')).toBe(false)
  })

  it('masks valid WhatsApp numbers to local format', () => {
    expect(maskWa('6281234567890')).toBe('0812-****-7890')
    expect(maskWa('+62 812-3456-7890')).toBe('0812-****-7890')
    expect(maskWa('0856123456')).toBe('0856-****-3456')
    expect(() => maskWa('02112345678')).toThrow()
  })

  it('builds wa.me link with optional encoded text', () => {
    expect(waMeLink('0812-3456-7890')).toBe('https://wa.me/6281234567890')
    expect(waMeLink('+6281234567890', 'Halo, mau tanya booking #ABC-123')).toBe(
      'https://wa.me/6281234567890?text=Halo%2C%20mau%20tanya%20booking%20%23ABC-123',
    )
    expect(() => waMeLink('invalid')).toThrow()
  })
})
