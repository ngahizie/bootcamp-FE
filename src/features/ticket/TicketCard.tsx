import {
  AlertTriangleIcon,
  CalendarIcon,
  CameraIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  ExternalLinkIcon,
  LayoutGridIcon,
  LinkIcon,
  MapPinIcon,
  PhoneIcon,
  PrinterIcon,
  StickyNoteIcon,
  TimerIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { Ticket } from '@/api'
import { PriceTag, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  formatCountdownMMSS,
  getCancelReasonLabel,
  getRemainingSecondsUntil,
} from '@/lib/bookingMode'
import { formatDurasi, formatSafeTanggal } from '@/lib/format'
import { isActiveStatus } from '@/lib/status'

export interface TicketCardProps {
  ticket: Ticket
  ticketUrl?: string
}

function isSafeHttpsUrl(raw: string | null): raw is string {
  if (!raw) {
    return false
  }
  try {
    return new URL(raw).protocol === 'https:'
  } catch {
    return false
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }
  return false
}

function getStatusHelperText(ticket: Ticket): string {
  switch (ticket.status) {
    case 'menunggu':
      if (ticket.booking_mode === 'table_capacity') {
        return 'Mohon check-in sebelum batas waktu 15 menit agar reservasi meja tidak dibatalkan otomatis.'
      }
      return 'Mohon hadir 5–10 menit sebelum jadwal agar antrean berjalan lancar.'
    case 'sedang_dilayani':
      return ticket.booking_mode === 'table_capacity'
        ? 'Anda sudah check-in dan sedang menikmati layanan di meja.'
        : 'Giliran Anda sedang dilayani saat ini.'
    case 'selesai':
      return 'Layanan telah selesai. Terima kasih sudah berkunjung!'
    case 'batal':
      return (
        getCancelReasonLabel(ticket.cancel_reason) ??
        'Reservasi ini telah dibatalkan. Anda dapat memesan jadwal baru kapan saja.'
      )
  }
}

export function TicketCard({ ticket, ticketUrl }: TicketCardProps) {
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (ticket.status !== 'menunggu' || !ticket.expires_at) {
      return
    }
    const expiresMs = Date.parse(ticket.expires_at)
    if (!Number.isFinite(expiresMs) || Date.now() >= expiresMs) {
      return
    }
    const interval = window.setInterval(() => {
      const currentMs = Date.now()
      setNowMs(currentMs)
      if (currentMs >= expiresMs) {
        window.clearInterval(interval)
      }
    }, 1_000)
    return () => {
      window.clearInterval(interval)
    }
  }, [ticket.status, ticket.expires_at])

  const displayCode = `#${ticket.kode_booking}`
  const isActive = isActiveStatus(ticket.status)
  const isTableCapacity = ticket.booking_mode === 'table_capacity'
  const remainingSeconds =
    ticket.status === 'menunggu' && ticket.expires_at
      ? getRemainingSecondsUntil(ticket.expires_at, nowMs)
      : null
  const cancelReasonText =
    ticket.status === 'batal' ? getCancelReasonLabel(ticket.cancel_reason) : null
  const safeMapsUrl = isSafeHttpsUrl(ticket.business.link_gmaps) ? ticket.business.link_gmaps : null
  const shareUrl =
    ticketUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}/ticket/${encodeURIComponent(ticket.kode_booking)}`
      : `/ticket/${encodeURIComponent(ticket.kode_booking)}`)

  const markCopied = (target: 'code' | 'link', label: string) => {
    setCopiedTarget(target)
    toast.success(label)
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
    }
    resetTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null)
    }, 2_500)
  }

  const handleCopyCode = async () => {
    const ok = await copyToClipboard(ticket.kode_booking)
    if (ok) {
      markCopied('code', `Kode ${displayCode} berhasil disalin`)
    } else {
      toast.error('Gagal menyalin kode booking')
    }
  }

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(shareUrl)
    if (ok) {
      markCopied('link', 'Tautan tiket berhasil disalin')
    } else {
      toast.error('Gagal menyalin tautan tiket')
    }
  }

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print()
    }
  }

  return (
    <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-sm">
      {/* Header Tiket: Status, Kode Booking, Estimasi Antrean */}
      <div className="bg-muted/30 space-y-4 px-5 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={ticket.status} className="px-2.5 py-1 text-xs" />
          {isActive && ticket.estimasi_antrean_ke !== null ? (
            <span
              data-testid="queue-estimate"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <UsersIcon className="size-3.5" aria-hidden="true" />
              Antrean ke-{ticket.estimasi_antrean_ke}
            </span>
          ) : null}
        </div>

        <div className="space-y-1 text-center">
          <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            Kode Booking
          </p>
          <p
            data-testid="ticket-code"
            className="text-foreground font-mono text-3xl font-bold tracking-tight tabular-nums"
          >
            {displayCode}
          </p>
          <p className="text-foreground text-sm font-semibold">{ticket.business.nama_usaha}</p>
        </div>

        <p className="text-muted-foreground text-center text-xs leading-relaxed">
          {getStatusHelperText(ticket)}
        </p>

        {remainingSeconds !== null ? (
          <div
            data-testid="ticket-expiry-countdown"
            className="flex items-center justify-between gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <TimerIcon className="size-4 shrink-0" aria-hidden="true" />
              {remainingSeconds > 0 ? 'Batas konfirmasi / check-in' : 'Waktu check-in telah habis'}
            </span>
            <span className="font-mono text-sm font-bold tabular-nums">
              {formatCountdownMMSS(remainingSeconds)}
            </span>
          </div>
        ) : null}

        {cancelReasonText ? (
          <div
            role="status"
            data-testid="ticket-cancel-reason"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{cancelReasonText}</span>
          </div>
        ) : null}
      </div>

      {/* Garis pemisah putus-putus ala tiket digital */}
      <div className="border-border relative border-t border-dashed" aria-hidden="true" />

      {/* Detail Reservasi */}
      <CardContent className="space-y-4 px-5 py-5">
        <dl className="divide-border/70 divide-y text-sm">
          <div className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
            <dt className="text-muted-foreground flex items-center gap-2">
              <LayoutGridIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>{isTableCapacity ? 'Meja / Area' : 'Layanan'}</span>
            </dt>
            <dd className="text-foreground text-right font-medium">
              <div>{ticket.service.nama_layanan}</div>
              {!isTableCapacity ? (
                <div className="text-muted-foreground text-xs font-normal">
                  {formatDurasi(ticket.service.durasi_menit)}
                </div>
              ) : null}
            </dd>
          </div>

          {typeof ticket.jumlah_tamu === 'number' && ticket.jumlah_tamu > 0 ? (
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground flex items-center gap-2">
                <UsersIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>Jumlah Tamu</span>
              </dt>
              <dd className="text-foreground text-right font-medium">{ticket.jumlah_tamu} orang</dd>
            </div>
          ) : null}

          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-muted-foreground flex items-center gap-2">
              <CalendarIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>Tanggal</span>
            </dt>
            <dd className="text-foreground text-right font-medium">
              {formatSafeTanggal(ticket.tanggal)}
            </dd>
          </div>

          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-muted-foreground flex items-center gap-2">
              <ClockIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>{isTableCapacity ? 'Jam Kedatangan' : 'Jam'}</span>
            </dt>
            <dd className="text-foreground text-right font-mono font-semibold tabular-nums">
              {isTableCapacity
                ? `${ticket.jam_mulai} WIB`
                : `${ticket.jam_mulai} – ${ticket.jam_selesai} WIB`}
            </dd>
          </div>

          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-muted-foreground flex items-center gap-2">
              <span>Estimasi Harga</span>
            </dt>
            <dd className="text-right">
              <PriceTag amount={ticket.service.harga} />
            </dd>
          </div>

          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-muted-foreground flex items-center gap-2">
              <UserIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>Pelanggan</span>
            </dt>
            <dd className="text-foreground text-right font-medium">{ticket.nama_pelanggan}</dd>
          </div>

          {ticket.no_wa_masked ? (
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground flex items-center gap-2">
                <PhoneIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp</span>
              </dt>
              <dd
                data-testid="ticket-masked-wa"
                className="text-foreground text-right font-mono text-xs font-medium tabular-nums"
              >
                {ticket.no_wa_masked}
              </dd>
            </div>
          ) : null}

          {ticket.catatan ? (
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground flex shrink-0 items-center gap-2">
                <StickyNoteIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>Catatan</span>
              </dt>
              <dd className="text-foreground max-w-[65%] text-right break-words">
                {ticket.catatan}
              </dd>
            </div>
          ) : null}

          <div className="flex items-start justify-between gap-3 py-2.5 last:pb-0">
            <dt className="text-muted-foreground flex shrink-0 items-center gap-2">
              <MapPinIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>Lokasi</span>
            </dt>
            <dd className="text-foreground max-w-[65%] space-y-1.5 text-right">
              <p className="leading-snug">{ticket.business.alamat}</p>
              {safeMapsUrl ? (
                <a
                  href={safeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                >
                  Buka di Google Maps
                  <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </dd>
          </div>
        </dl>

        {/* Anjuran simpan / screenshot */}
        <div className="bg-muted/50 border-border/80 flex items-start gap-2.5 rounded-xl border p-3 text-xs">
          <CameraIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="text-muted-foreground leading-relaxed">
            Simpan atau <span className="text-foreground font-medium">screenshot</span> tiket ini
            sebagai bukti reservasi dan tunjukkan kode{' '}
            <span className="font-mono">{displayCode}</span> saat tiba di lokasi.
          </p>
        </div>

        {/* Tombol Aksi */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 print:hidden">
          <Button
            type="button"
            variant="outline"
            onClick={handleCopyCode}
            className="min-h-11 gap-2"
          >
            {copiedTarget === 'code' ? (
              <CheckIcon className="size-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <CopyIcon className="size-4" aria-hidden="true" />
            )}
            {copiedTarget === 'code' ? 'Kode Tersalin' : 'Salin Kode'}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleCopyLink}
            className="min-h-11 gap-2"
          >
            {copiedTarget === 'link' ? (
              <CheckIcon className="size-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <LinkIcon className="size-4" aria-hidden="true" />
            )}
            {copiedTarget === 'link' ? 'Link Tersalin' : 'Salin Link'}
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={handlePrint}
            className="col-span-2 min-h-11 gap-2"
          >
            <PrinterIcon className="size-4" aria-hidden="true" />
            Simpan / Cetak Tiket
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
