import { AlertTriangleIcon, StickyNoteIcon, TimerIcon } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import type { AdminBooking, UpdateBookingStatusRequest } from '@/api'
import { PriceTag } from '@/components/shared'
import {
  formatCountdownMMSS,
  getCancelReasonLabel,
  getRemainingSecondsUntil,
} from '@/lib/bookingMode'
import { formatDurasi } from '@/lib/format'
import { BOOKING_STATUS_META, canTransition, isTerminalStatus } from '@/lib/status'
import { cn } from '@/lib/utils'

export interface BookingQueueCardProps {
  booking: AdminBooking
  isTableCapacity?: boolean
  isMutating?: boolean
  onTransition: (booking: AdminBooking, nextStatus: UpdateBookingStatusRequest['status']) => void
  onRequestCancel: (booking: AdminBooking) => void
  /**
   * Slot aksi tambahan (mis. tombol "Kirim WA").
   */
  extraActions?: ReactNode
}

function getV5StatusBadgeClass(status: AdminBooking['status']): string {
  switch (status) {
    case 'menunggu':
      return 'bg-[#F6E9C8] text-[#7A5410]'
    case 'sedang_dilayani':
      return 'bg-[#DCEEE3] text-[#0B7A3E]'
    case 'selesai':
      return 'bg-[#E7F3EB] text-[#123524]'
    case 'batal':
      return 'bg-[#F5E1DE] text-[#8A2C22]'
  }
}

export function BookingQueueCard({
  booking,
  isTableCapacity: isTableCapacityProp = false,
  isMutating = false,
  onTransition,
  onRequestCancel,
  extraActions,
}: BookingQueueCardProps) {
  const canStart = canTransition(booking.status, 'sedang_dilayani')
  const canFinish = canTransition(booking.status, 'selesai')
  const canCancel = canTransition(booking.status, 'batal')
  const isTerminal = isTerminalStatus(booking.status)
  const isTableCapacity = isTableCapacityProp || booking.booking_mode === 'table_capacity'

  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    if (booking.status !== 'menunggu' || !booking.expires_at) {
      return
    }
    const expiresMs = Date.parse(booking.expires_at)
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
  }, [booking.status, booking.expires_at])

  const remainingSeconds =
    booking.status === 'menunggu' && booking.expires_at
      ? getRemainingSecondsUntil(booking.expires_at, nowMs)
      : null
  const cancelReasonText =
    booking.status === 'batal' ? getCancelReasonLabel(booking.cancel_reason) : null
  const sourceLabel = booking.sumber === 'online' ? 'Online' : 'Walk-in'
  const guestLabel =
    typeof booking.jumlah_tamu === 'number' && booking.jumlah_tamu > 0
      ? `${booking.jumlah_tamu} tamu`
      : null
  const hasPrimaryAction = canStart || canFinish
  const hasSecondaryActions = Boolean(extraActions) || canCancel

  return (
    <article
      data-slot="card"
      data-testid={`booking-card-${booking.id}`}
      className={cn(
        'rounded-3xl border border-[#E4DCCF] bg-[#FFFCF7] p-5 transition-opacity',
        isTerminal && 'bg-[#FAF6EE]',
      )}
    >
      {/* Baris atas: jam dan status */}
      <div className="flex items-start justify-between gap-3">
        <p className="text-[17px] leading-tight font-bold tracking-tight text-[#1B241C] tabular-nums">
          {isTableCapacity
            ? `Tiba ${booking.jam_mulai} WIB`
            : `${booking.jam_mulai} – ${booking.jam_selesai}`}
        </p>
        <span
          className={cn(
            'inline-flex shrink-0 items-center justify-center rounded-full px-3 py-1 text-center text-xs font-semibold whitespace-nowrap',
            getV5StatusBadgeClass(booking.status),
          )}
        >
          {BOOKING_STATUS_META[booking.status].label}
        </span>
      </div>

      {/* Info pelanggan, sumber, layanan, dan harga */}
      <div className="mt-2.5 space-y-1">
        <h3 className="text-[19px] leading-snug font-bold tracking-tight text-[#1B241C]">
          {booking.nama_pelanggan}
        </h3>

        {/* Responsif satu DOM: bertumpuk di HP, satu baris ringkas di tablet & laptop */}
        <div className="flex flex-col gap-1 text-sm text-[#6F675C] md:flex-row md:flex-wrap md:items-center md:gap-x-1.5 md:gap-y-0.5">
          <div className="inline-flex items-center gap-1.5">
            <span>{sourceLabel}</span>
            {guestLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{guestLabel}</span>
              </>
            ) : null}
          </div>
          <span aria-hidden="true" className="hidden md:inline">
            ·
          </span>
          <p className="inline-flex flex-wrap items-center gap-1.5">
            <span>{booking.service.nama_layanan}</span>
            {!isTableCapacity ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatDurasi(booking.service.durasi_menit)}</span>
              </>
            ) : null}
          </p>
          <span aria-hidden="true" className="hidden md:inline">
            ·
          </span>
          <PriceTag
            amount={booking.service.harga}
            className="text-sm font-bold text-[#0B7A3E] md:font-medium md:text-[#6F675C]"
          />
        </div>
      </div>

      {remainingSeconds !== null ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#F6E9C8]/70 px-3 py-1.5 text-xs font-medium text-[#7A5410]">
          <TimerIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            {remainingSeconds > 0
              ? `Batas check-in: ${formatCountdownMMSS(remainingSeconds)}`
              : 'Batas check-in 15 menit habis'}
          </span>
        </p>
      ) : null}

      {cancelReasonText ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-[#F5E1DE]/80 px-3 py-2 text-xs font-medium text-[#8A2C22]">
          <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{cancelReasonText}</span>
        </p>
      ) : null}

      {booking.catatan ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-[#F3EFE6] px-3 py-2 text-xs leading-relaxed text-[#6F675C]">
          <StickyNoteIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="break-words">{booking.catatan}</span>
        </p>
      ) : null}

      {/* Tombol aksi: satu aksi utama + Kirim WA + Batal */}
      {hasPrimaryAction || hasSecondaryActions ? (
        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
          {canStart ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onTransition(booking, 'sedang_dilayani')}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#123524] px-6 text-center text-sm font-semibold text-[#FFFCF7] transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#0B7A3E] disabled:opacity-50 md:min-h-11 md:w-auto md:min-w-[168px]"
            >
              {isTableCapacity ? 'Check-in' : 'Mulai Layani'}
            </button>
          ) : null}

          {canFinish ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onTransition(booking, 'selesai')}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#123524] px-6 text-center text-sm font-semibold text-[#FFFCF7] transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#0B7A3E] disabled:opacity-50 md:min-h-11 md:w-auto md:min-w-[168px]"
            >
              Selesai
            </button>
          ) : null}

          {hasSecondaryActions ? (
            <div className="flex flex-1 items-center justify-between gap-4 md:justify-start md:gap-5">
              {extraActions ? <div className="flex items-center gap-4">{extraActions}</div> : null}

              {canCancel ? (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => onRequestCancel(booking)}
                  className="inline-flex min-h-10 items-center justify-center px-1 text-center text-sm font-semibold text-[#8A2C22] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#8A2C22] disabled:opacity-50 md:ml-auto"
                >
                  Batal
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
