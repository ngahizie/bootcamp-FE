import type { AdminBooking } from '@/api'
import { formatTanggal } from '@/lib/format'
import { normalizeWa, waMeLink } from '@/lib/phone'

export interface WhatsAppConfirmationParams {
  booking: Pick<
    AdminBooking,
    | 'kode_booking'
    | 'nama_pelanggan'
    | 'no_wa'
    | 'tanggal'
    | 'jam_mulai'
    | 'jam_selesai'
    | 'booking_mode'
    | 'jumlah_tamu'
    | 'service'
  >
  businessName: string
  ticketUrl?: string
}

/**
 * Menyusun URL halaman tiket publik untuk dibagikan melalui WhatsApp.
 */
export function buildTicketShareUrl(kodeBooking: string, origin?: string): string {
  const path = `/ticket/${encodeURIComponent(kodeBooking)}`
  const resolvedOrigin =
    origin ??
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '')
  return resolvedOrigin ? `${resolvedOrigin.replace(/\/+$/, '')}${path}` : path
}

/**
 * Template pesan konfirmasi WhatsApp yang dipusatkan dalam satu modul agar mudah diubah.
 */
export function buildWhatsAppConfirmationMessage({
  booking,
  businessName,
  ticketUrl,
}: WhatsAppConfirmationParams): string {
  const resolvedTicketUrl = ticketUrl ?? buildTicketShareUrl(booking.kode_booking)
  const formattedDate = formatTanggal(booking.tanggal)
  const isTableCapacity = booking.booking_mode === 'table_capacity'
  const scheduleLine = isTableCapacity
    ? `Jadwal Kedatangan: ${formattedDate}, pukul ${booking.jam_mulai} WIB`
    : `Jadwal: ${formattedDate}, pukul ${booking.jam_mulai} – ${booking.jam_selesai} WIB`
  const guestLine =
    isTableCapacity && typeof booking.jumlah_tamu === 'number' && booking.jumlah_tamu > 0
      ? `Jumlah Tamu: ${booking.jumlah_tamu} orang`
      : null
  const reminderLine = isTableCapacity
    ? 'Mohon check-in sebelum batas waktu 15 menit agar reservasi meja tidak dibatalkan otomatis. Terima kasih!'
    : 'Mohon hadir 5–10 menit sebelum jadwal ya. Terima kasih!'

  return [
    `Halo ${booking.nama_pelanggan}, reservasi Anda di ${businessName} sudah kami terima.`,
    `Kode Booking: #${booking.kode_booking}`,
    `${isTableCapacity ? 'Meja / Area' : 'Layanan'}: ${booking.service.nama_layanan}`,
    ...(guestLine ? [guestLine] : []),
    scheduleLine,
    `Link Tiket: ${resolvedTicketUrl}`,
    '',
    reminderLine,
  ].join('\n')
}

/**
 * Menghasilkan tautan `https://wa.me/628xxx?text=...` yang ter-encode benar.
 * Mengembalikan `null` jika booking tidak memiliki `no_wa` atau nomornya tidak valid.
 */
export function buildWhatsAppConfirmationLink(params: WhatsAppConfirmationParams): string | null {
  const rawWa = params.booking.no_wa
  if (!rawWa || !normalizeWa(rawWa)) {
    return null
  }
  const message = buildWhatsAppConfirmationMessage(params)
  return waMeLink(rawWa, message)
}
