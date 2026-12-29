import {
  AlertTriangleIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  LinkIcon,
  PrinterIcon,
  TimerIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { Ticket } from '@/api'
import { PriceTag, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { V4CodeMark } from '@/features/v4'
import {
  formatCheckInDeadline,
  getCancelReasonLabel,
  getRemainingSecondsUntil,
} from '@/lib/bookingMode'
import { formatDurasi, formatSafeTanggal } from '@/lib/format'
import { isActiveStatus } from '@/lib/status'
import { TicketPrintSlip } from './TicketPrintSlip'

export interface TicketCardProps {
  ticket: Ticket
  ticketUrl?: string
  photoUrl?: string | null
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

export function TicketCard({ ticket, ticketUrl, photoUrl }: TicketCardProps) {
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
  const queueNumber = ticket.estimasi_antrean_ke
  const peopleAhead = queueNumber !== null ? Math.max(0, queueNumber - 1) : null
  const estimatedWaitMinutes =
    peopleAhead !== null ? peopleAhead * ticket.service.durasi_menit : null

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

  const handleArrived = () => {
    toast.info(`Tunjukkan kode ${displayCode} ke petugas saat tiba di lokasi.`)
  }

  return (
    <>
      <div className="space-y-3 print:hidden">
        {photoUrl ? (
          <img src={photoUrl} alt="" className="h-36 w-full rounded-[1.25rem] object-cover" />
        ) : null}

        <div className="flex items-center justify-between gap-2">
          <StatusBadge status={ticket.status} className="px-2.5 py-1 text-xs" />
          {isActive && queueNumber !== null ? (
            <span
              data-testid="queue-estimate"
              className="inline-flex items-center rounded-full bg-[#E7F3EB] px-3 py-1 text-xs font-semibold text-[#123524]"
            >
              Antrean ke-{queueNumber}
            </span>
          ) : null}
        </div>

        {isActive && queueNumber !== null ? (
          <div className="rounded-[1.25rem] bg-[#123524] px-4 py-3 text-white">
            <p className="text-[10px] font-bold tracking-[0.14em] text-[#C5D9CC]">NOMOR ANDA</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">{queueNumber}</p>
          </div>
        ) : null}

        {ticket.status === 'menunggu' && peopleAhead !== null ? (
          <div className="rounded-[1.25rem] bg-[#E7F3EB] px-4 py-3">
            <p className="text-sm font-extrabold text-[#123524]">
              {peopleAhead} orang di depan Anda
            </p>
            <p className="mt-1 text-xs text-[#0B7A3E]">
              {estimatedWaitMinutes && estimatedWaitMinutes > 0
                ? `Perkiraan tunggu ${estimatedWaitMinutes} menit · `
                : 'Giliran Anda berikutnya · '}
              {isTableCapacity
                ? 'check-in maksimal 15 menit setelah jam datang'
                : 'mohon hadir 5–10 menit sebelum jadwal'}
            </p>
          </div>
        ) : null}

        <p className="text-xs leading-relaxed text-[#6F675C]">{getStatusHelperText(ticket)}</p>

        {remainingSeconds !== null ? (
          <div
            data-testid="ticket-expiry-countdown"
            className="flex items-center justify-between gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <TimerIcon className="size-4 shrink-0" aria-hidden="true" />
              {remainingSeconds > 0 ? 'Batas konfirmasi / check-in' : 'Waktu check-in telah habis'}
            </span>
            {remainingSeconds > 0 && ticket.expires_at ? (
              <span className="text-sm font-bold tabular-nums">
                {formatCheckInDeadline(ticket.expires_at, new Date(nowMs))}
              </span>
            ) : null}
          </div>
        ) : null}

        {cancelReasonText ? (
          <div
            role="status"
            data-testid="ticket-cancel-reason"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{cancelReasonText}</span>
          </div>
        ) : null}

        <div className="v4-card flex items-center gap-3 p-3.5">
          <V4CodeMark value={ticket.kode_booking} />
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.14em] text-[#6F675C]">KODE BOOKING</p>
            <p
              data-testid="ticket-code"
              className="font-mono text-xl font-extrabold tracking-tight"
            >
              {displayCode}
            </p>
            <p className="text-sm font-semibold">{ticket.business.nama_usaha}</p>
            <p className="text-xs text-[#6F675C]">
              {formatSafeTanggal(ticket.tanggal)} · {ticket.jam_mulai} WIB
            </p>
            <p className="text-xs text-[#6F675C]">{ticket.business.alamat}</p>
          </div>
        </div>

        <dl className="v4-card divide-y divide-[#E4DCCF] px-4 text-sm">
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-[#6F675C]">{isTableCapacity ? 'Meja / Area' : 'Layanan'}</dt>
            <dd className="text-right font-medium">
              <div>{ticket.service.nama_layanan}</div>
              {!isTableCapacity ? (
                <div className="text-xs font-normal text-[#6F675C]">
                  {formatDurasi(ticket.service.durasi_menit)}
                </div>
              ) : null}
            </dd>
          </div>
          {typeof ticket.jumlah_tamu === 'number' && ticket.jumlah_tamu > 0 ? (
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-[#6F675C]">Jumlah Tamu</dt>
              <dd className="font-medium">{ticket.jumlah_tamu} orang</dd>
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-[#6F675C]">Tanggal</dt>
            <dd className="font-medium">{formatSafeTanggal(ticket.tanggal)}</dd>
          </div>
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-[#6F675C]">{isTableCapacity ? 'Jam Kedatangan' : 'Jam'}</dt>
            <dd className="font-mono font-semibold tabular-nums">
              {isTableCapacity
                ? `${ticket.jam_mulai} WIB`
                : `${ticket.jam_mulai} – ${ticket.jam_selesai} WIB`}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-[#6F675C]">Estimasi Harga</dt>
            <dd>
              <PriceTag amount={ticket.service.harga} />
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-[#6F675C]">Pelanggan</dt>
            <dd className="font-medium">{ticket.nama_pelanggan}</dd>
          </div>
          {ticket.no_wa_masked ? (
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-[#6F675C]">WhatsApp</dt>
              <dd
                data-testid="ticket-masked-wa"
                className="font-mono text-xs font-medium tabular-nums"
              >
                {ticket.no_wa_masked}
              </dd>
            </div>
          ) : null}
          {ticket.catatan ? (
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-[#6F675C]">Catatan</dt>
              <dd className="max-w-[65%] text-right break-words">{ticket.catatan}</dd>
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-[#6F675C]">Lokasi</dt>
            <dd className="max-w-[65%] space-y-1.5 text-right">
              <p className="leading-snug">{ticket.business.alamat}</p>
              {safeMapsUrl ? (
                <a
                  href={safeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B7A3E] underline-offset-4 hover:underline"
                >
                  Buka di Google Maps
                  <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </dd>
          </div>
        </dl>

        {isActive ? (
          <Button type="button" onClick={handleArrived} className="v4-primary print:hidden">
            Saya sudah di lokasi
          </Button>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5 print:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" className="min-h-11 gap-2">
                {copiedTarget ? (
                  <CheckIcon className="size-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <CopyIcon className="size-4" aria-hidden="true" />
                )}
                {copiedTarget === 'code'
                  ? 'Kode Tersalin'
                  : copiedTarget === 'link'
                    ? 'Link Tersalin'
                    : 'Salin'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              <DropdownMenuItem
                onSelect={() => {
                  void handleCopyCode()
                }}
              >
                <CopyIcon className="size-4" aria-hidden="true" />
                Salin kode
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  void handleCopyLink()
                }}
              >
                <LinkIcon className="size-4" aria-hidden="true" />
                Salin link
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button type="button" variant="outline" onClick={handlePrint} className="min-h-11 gap-2">
            <PrinterIcon className="size-4" aria-hidden="true" />
            Cetak
          </Button>
        </div>
      </div>
      <TicketPrintSlip ticket={ticket} />
    </>
  )
}
