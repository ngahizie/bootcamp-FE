import { TIMEZONE_WIB, isValidDateString } from '@/lib/time'

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const tanggalUtcFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const tanggalWibFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIMEZONE_WIB,
})

/**
 * Memformat angka rupiah integer menjadi format Indonesia, contoh: `Rp 35.000`.
 */
export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) {
    throw new Error(`Nominal rupiah tidak valid: ${amount}`)
  }
  // Normalisasi non-breaking space dari Intl agar konsisten di semua runtime/test.
  return rupiahFormatter.format(amount).replace(/\u00a0/g, ' ')
}

/**
 * Memformat tanggal ke Bahasa Indonesia, contoh: `"Rabu, 23 Desember 2026"`.
 * String `YYYY-MM-DD` diformat sebagai tanggal kalender tanpa pergeseran timezone.
 * Objek `Date` diformat dalam zona waktu `Asia/Jakarta`.
 */
export function formatTanggal(date: string | Date): string {
  if (typeof date === 'string') {
    if (!isValidDateString(date)) {
      throw new Error(`Format tanggal tidak valid: "${date}". Gunakan YYYY-MM-DD.`)
    }
    const [year, month, day] = date.split('-').map(Number)
    return tanggalUtcFormatter.format(new Date(Date.UTC(year, month - 1, day)))
  }
  if (Number.isNaN(date.getTime())) {
    throw new Error('Objek Date tidak valid.')
  }
  return tanggalWibFormatter.format(date)
}

/**
 * Wrapper aman untuk `formatTanggal`: menerima `YYYY-MM-DD`, string ISO, atau `Date`.
 * Jika input tidak dapat diformat, mengembalikan string aslinya tanpa melempar Error.
 */
export function formatSafeTanggal(date: string | Date): string {
  if (typeof date === 'string') {
    if (isValidDateString(date)) {
      return formatTanggal(date)
    }
    const parsed = new Date(date)
    if (!Number.isNaN(parsed.getTime())) {
      return tanggalWibFormatter.format(parsed)
    }
    return date
  }
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return tanggalWibFormatter.format(date)
}

/**
 * Memformat durasi menit menjadi teks ringkas Bahasa Indonesia,
 * contoh: `45` → `"45 menit"`, `60` → `"1 jam"`, `90` → `"1 jam 30 menit"`.
 */
export function formatDurasi(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0) {
    throw new Error(`Durasi tidak valid: ${minutes}. Harus bilangan bulat >= 0.`)
  }
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (hours === 0) return `${remainingMinutes} menit`
  if (remainingMinutes === 0) return `${hours} jam`
  return `${hours} jam ${remainingMinutes} menit`
}
