import type { Ticket } from '@/api'
import { V4CodeMark } from '@/features/v4'
import { formatCheckInDeadline } from '@/lib/bookingMode'
import { formatDurasi, formatSafeTanggal } from '@/lib/format'
import { BOOKING_STATUS_META, isActiveStatus } from '@/lib/status'

export interface TicketPrintSlipProps {
  ticket: Ticket
}

export function TicketPrintSlip({ ticket }: TicketPrintSlipProps) {
  const isTableCapacity = ticket.booking_mode === 'table_capacity'
  const queueNumber = isActiveStatus(ticket.status) ? ticket.estimasi_antrean_ke : null
  const statusLabel = BOOKING_STATUS_META[ticket.status]?.label ?? ticket.status
  const checkInDeadline =
    ticket.status === 'menunggu' && ticket.expires_at
      ? formatCheckInDeadline(ticket.expires_at)
      : null
  const scheduleTime = isTableCapacity
    ? `${ticket.jam_mulai} WIB`
    : `${ticket.jam_mulai} – ${ticket.jam_selesai} WIB`

  return (
    <article
      data-testid="ticket-print-slip"
      className="ticket-print-slip hidden print:block"
      aria-hidden="true"
    >
      <header className="ticket-print-slip__header">
        <div>
          <p className="ticket-print-slip__brand">SIRAM</p>
          <p className="ticket-print-slip__kicker">
            {isTableCapacity ? 'Tiket reservasi meja' : 'Tiket antrean'}
          </p>
        </div>
        <p className="ticket-print-slip__status">{statusLabel}</p>
      </header>

      <p className="ticket-print-slip__business">{ticket.business.nama_usaha}</p>
      <p className="ticket-print-slip__address">{ticket.business.alamat}</p>

      {queueNumber !== null ? (
        <div className="ticket-print-slip__queue">
          <p>Nomor antrean</p>
          <strong>{queueNumber}</strong>
        </div>
      ) : null}

      <div className="ticket-print-slip__code">
        <V4CodeMark value={ticket.kode_booking} className="size-24" />
        <div>
          <p>Kode booking</p>
          <strong>#{ticket.kode_booking}</strong>
        </div>
      </div>

      <dl className="ticket-print-slip__details">
        <div>
          <dt>{isTableCapacity ? 'Meja / area' : 'Layanan'}</dt>
          <dd>
            {ticket.service.nama_layanan}
            {!isTableCapacity ? ` · ${formatDurasi(ticket.service.durasi_menit)}` : ''}
          </dd>
        </div>
        {typeof ticket.jumlah_tamu === 'number' && ticket.jumlah_tamu > 0 ? (
          <div>
            <dt>Jumlah tamu</dt>
            <dd>{ticket.jumlah_tamu} orang</dd>
          </div>
        ) : null}
        <div>
          <dt>Tanggal</dt>
          <dd>{formatSafeTanggal(ticket.tanggal)}</dd>
        </div>
        <div>
          <dt>{isTableCapacity ? 'Jam kedatangan' : 'Jam'}</dt>
          <dd>{scheduleTime}</dd>
        </div>
        <div>
          <dt>Pelanggan</dt>
          <dd>{ticket.nama_pelanggan}</dd>
        </div>
        {ticket.no_wa_masked ? (
          <div>
            <dt>WhatsApp</dt>
            <dd>{ticket.no_wa_masked}</dd>
          </div>
        ) : null}
        {checkInDeadline ? (
          <div>
            <dt>Batas check-in</dt>
            <dd>{checkInDeadline}</dd>
          </div>
        ) : null}
        {ticket.catatan ? (
          <div>
            <dt>Catatan</dt>
            <dd>{ticket.catatan}</dd>
          </div>
        ) : null}
      </dl>

      <p className="ticket-print-slip__note">
        Tunjukkan kode booking ini ke petugas saat tiba di lokasi.
      </p>
    </article>
  )
}
