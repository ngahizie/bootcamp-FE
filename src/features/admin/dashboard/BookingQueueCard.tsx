import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  LayoutGridIcon,
  PlayIcon,
  StickyNoteIcon,
  TimerIcon,
  UserIcon,
  UsersIcon,
  XCircleIcon,
} from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import type { AdminBooking, UpdateBookingStatusRequest } from '@/api'
import { PriceTag, StatusBadge } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  formatCountdownMMSS,
  getCancelReasonLabel,
  getRemainingSecondsUntil,
} from '@/lib/bookingMode'
import { formatDurasi } from '@/lib/format'
import { canTransition, isTerminalStatus } from '@/lib/status'
import { cn } from '@/lib/utils'

export interface BookingQueueCardProps {
  booking: AdminBooking
  isTableCapacity?: boolean
  isMutating?: boolean
  onTransition: (booking: AdminBooking, nextStatus: UpdateBookingStatusRequest['status']) => void
  onRequestCancel: (booking: AdminBooking) => void
  /**
   * Slot aksi tambahan (mis. tombol "Kirim WA" dari FE-11).
   */
  extraActions?: ReactNode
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

  return (
    <Card
      data-testid={`booking-card-${booking.id}`}
      className={cn('gap-0 py-0 shadow-xs transition-opacity', isTerminal && 'bg-muted/25')}
    >
      <CardContent className="space-y-3 p-4">
        {/* Baris atas: jam, kode booking, status */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums">
              <ClockIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
              {isTableCapacity
                ? `Tiba ${booking.jam_mulai} WIB`
                : `${booking.jam_mulai} – ${booking.jam_selesai}`}
            </span>
            <span className="text-muted-foreground font-mono text-xs font-medium">
              #{booking.kode_booking}
            </span>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        {/* Info pelanggan, sumber, layanan, catatan */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground inline-flex items-center gap-1.5 text-base font-semibold">
              <UserIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
              {booking.nama_pelanggan}
            </span>
            <Badge
              variant="outline"
              className={cn(
                'text-xs font-medium',
                booking.sumber === 'online'
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
              )}
            >
              {booking.sumber === 'online' ? 'Online' : 'Walk-in'}
            </Badge>
          </div>

          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <LayoutGridIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{booking.service.nama_layanan}</span>
              {!isTableCapacity ? (
                <span className="text-xs">({formatDurasi(booking.service.durasi_menit)})</span>
              ) : null}
            </span>
            {typeof booking.jumlah_tamu === 'number' && booking.jumlah_tamu > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium">
                <UsersIcon className="size-3.5 shrink-0" aria-hidden="true" />
                {booking.jumlah_tamu} tamu
              </span>
            ) : null}
            <PriceTag amount={booking.service.harga} className="text-sm" />
          </div>

          {remainingSeconds !== null ? (
            <p className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              <TimerIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                {remainingSeconds > 0
                  ? `Batas check-in: ${formatCountdownMMSS(remainingSeconds)}`
                  : 'Batas check-in 15 menit habis'}
              </span>
            </p>
          ) : null}

          {cancelReasonText ? (
            <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{cancelReasonText}</span>
            </p>
          ) : null}

          {booking.catatan ? (
            <p className="text-muted-foreground bg-muted/40 flex items-start gap-1.5 rounded-lg px-2.5 py-2 text-xs leading-relaxed">
              <StickyNoteIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span className="break-words">{booking.catatan}</span>
            </p>
          ) : null}
        </div>

        {/* Tombol aksi satu ketuk ramah jempol (min-h-11) */}
        {!isTerminal || extraActions ? (
          <div className="border-border/70 flex flex-wrap items-center gap-2 border-t pt-3">
            {canStart ? (
              <Button
                type="button"
                size="sm"
                disabled={isMutating}
                onClick={() => onTransition(booking, 'sedang_dilayani')}
                className="min-h-11 flex-1 gap-1.5 bg-blue-600 text-white hover:bg-blue-700 sm:flex-none"
              >
                <PlayIcon className="size-4" aria-hidden="true" />
                {isTableCapacity ? 'Check-in / Pelanggan Tiba' : 'Mulai Layani'}
              </Button>
            ) : null}

            {canFinish ? (
              <Button
                type="button"
                size="sm"
                disabled={isMutating}
                onClick={() => onTransition(booking, 'selesai')}
                className="min-h-11 flex-1 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 sm:flex-none"
              >
                <CheckCircle2Icon className="size-4" aria-hidden="true" />
                {isTableCapacity ? 'Selesai Makan' : 'Selesai'}
              </Button>
            ) : null}

            {extraActions}

            {canCancel ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isMutating}
                onClick={() => onRequestCancel(booking)}
                className="min-h-11 gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                <XCircleIcon className="size-4" aria-hidden="true" />
                Batal
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
