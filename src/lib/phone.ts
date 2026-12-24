export const WA_REGEX = /^628[0-9]{8,12}$/

const SEPARATORS_REGEX = /[\s\-()]/g

/**
 * Menormalisasi nomor WhatsApp Indonesia (`08xx`, `628xx`, `+628xx`)
 * ke format standar `628xxxxxxxx`. Mengembalikan `null` jika tidak valid.
 */
export function normalizeWa(input: string): string | null {
  let value = input.trim().replace(SEPARATORS_REGEX, '')
  if (value.startsWith('+62')) {
    value = value.slice(1)
  }
  if (value.startsWith('08')) {
    value = `628${value.slice(2)}`
  }
  return WA_REGEX.test(value) ? value : null
}

/**
 * Memeriksa apakah nomor WhatsApp valid menurut format Indonesia `^628[0-9]{8,12}$`.
 */
export function isValidWa(input: string): boolean {
  return normalizeWa(input) !== null
}

/**
 * Menyamarkan nomor WhatsApp ke bentuk lokal `0812-****-7890`.
 * Melempar Error jika nomor tidak valid.
 */
export function maskWa(input: string): string {
  const normalized = normalizeWa(input)
  if (!normalized) {
    throw new Error('Nomor WhatsApp tidak valid; gunakan nomor Indonesia 08xx atau 628xx.')
  }
  const local = `0${normalized.slice(2)}`
  return `${local.slice(0, 4)}-****-${local.slice(-4)}`
}

/**
 * Membuat tautan `https://wa.me/...` dengan pesan opsional yang sudah di-encode.
 * Melempar Error jika nomor tidak valid.
 */
export function waMeLink(no: string, text?: string): string {
  const normalized = normalizeWa(no)
  if (!normalized) {
    throw new Error('Nomor WhatsApp tidak valid; gunakan nomor Indonesia 08xx atau 628xx.')
  }
  const base = `https://wa.me/${normalized}`
  if (!text) return base
  return `${base}?text=${encodeURIComponent(text)}`
}
