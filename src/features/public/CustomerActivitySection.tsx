import { useQuery } from '@tanstack/react-query'
import { CalendarIcon, ClipboardListIcon, StoreIcon } from 'lucide-react'
import { Link } from 'react-router'
import { getCustomerBookings, getFriendlyErrorMessage, isApiError, queryKeys } from '@/api'
import type { CustomerBookingItem } from '@/api/types'
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { getCancelReasonLabel } from '@/lib/bookingMode'
import { formatTanggal } from '@/lib/format'
import { getNowTimeWIB, getTodayWIB } from '@/lib/time'

export interface CustomerActivitySectionProps {
  customerName: string
  onExploreUmkm: () => void
}

function formatActivitySchedule(
  waktuMulai?: string | null,
  tanggal?: string | null,
  jamMulai?: string | null,
  jamSelesai?: string | null,
  isTableCapacity?: boolean,
): string {
  if (tanggal && jamMulai) {
    const timeRange =
      !isTableCapacity && jamSelesai ? `${jamMulai}–${jamSelesai} WIB` : `${jamMulai} WIB`
    try {
      return `${formatTanggal(tanggal)} • ${timeRange}`
    } catch {
      return `${tanggal} • ${timeRange}`
    }
  }

  if (waktuMulai) {
    const parsed = new Date(waktuMulai)
    if (!Number.isNaN(parsed.getTime())) {
      try {
        return `${formatTanggal(getTodayWIB(parsed))} • ${getNowTimeWIB(parsed)} WIB`
      } catch {
        return waktuMulai
      }
    }
    return waktuMulai
  }

  return '-'
}

export function CustomerActivitySection({
  customerName,
  onExploreUmkm,
}: CustomerActivitySectionProps) {
  const bookingsQuery = useQuery({
    queryKey: queryKeys.customerBookings,
    queryFn: getCustomerBookings,
  })

  const bookings = Array.isArray(bookingsQuery.data)
    ? bookingsQuery.data.filter((item): item is CustomerBookingItem =>
        Boolean(item && typeof item === 'object'),
      )
    : []
  const isUnauthorized = isApiError(bookingsQuery.error) && bookingsQuery.error.status === 401

  return (
    <section aria-labelledby="aktivitas-heading" className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1
          id="aktivitas-heading"
          className="text-foreground text-lg font-bold tracking-tight sm:text-xl"
        >
          Aktivitas Antrean
        </h1>
        <p className="text-muted-foreground mt-0.5 text-xs sm:text-sm">
          Riwayat reservasi dan antrean aktif untuk {customerName}.
        </p>
      </div>

      {bookingsQuery.isLoading ? (
        <LoadingSkeleton variant="list" count={3} label="Memuat aktivitas antrean..." />
      ) : isUnauthorized ? (
        <EmptyState
          icon={<ClipboardListIcon className="size-5" aria-hidden="true" />}
          title="Sesi masuk Anda telah berakhir"
          description="Silakan masuk kembali untuk melihat riwayat aktivitas antrean Anda."
          action={
            <Button
              asChild
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 rounded-full px-6"
            >
              <Link to="/login">Masuk</Link>
            </Button>
          }
        />
      ) : bookingsQuery.isError ? (
        <ErrorState
          title="Gagal memuat aktivitas antrean"
          message={getFriendlyErrorMessage(bookingsQuery.error)}
          onRetry={() => {
            void bookingsQuery.refetch()
          }}
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<ClipboardListIcon className="size-5" aria-hidden="true" />}
          title="Belum ada aktivitas reservasi"
          description="Pilih UMKM favorit Anda di tab Home untuk membuat reservasi pertama."
          action={
            <Button
              type="button"
              onClick={onExploreUmkm}
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 rounded-full"
            >
              Jelajahi UMKM
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((booking, index) => {
            const bookingCode = typeof booking.kode_booking === 'string' ? booking.kode_booking : ''
            return (
              <article
                key={booking.id || bookingCode || `activity-${index}`}
                className="bg-card border-border flex flex-col gap-3 rounded-2xl border p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-foreground font-mono text-sm font-bold">
                      #{bookingCode || '-'}
                    </p>
                    <StatusBadge status={booking.status} />
                  </div>
                  <p className="text-foreground inline-flex max-w-full items-center gap-1.5 text-sm font-semibold">
                    <StoreIcon
                      className="text-muted-foreground size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{booking.nama_usaha || 'UMKM SIRAM'}</span>
                  </p>
                  <p className="text-muted-foreground truncate text-xs">
                    {booking.nama_layanan || 'Layanan Reservasi'}
                    {typeof booking.jumlah_tamu === 'number' && booking.jumlah_tamu > 0
                      ? ` · ${booking.jumlah_tamu} tamu`
                      : ''}
                  </p>
                  <p className="text-muted-foreground inline-flex items-center gap-1.5 text-xs tabular-nums">
                    <CalendarIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {formatActivitySchedule(
                        booking.waktu_mulai,
                        booking.tanggal,
                        booking.jam_mulai,
                        booking.jam_selesai,
                        booking.booking_mode === 'table_capacity',
                      )}
                    </span>
                  </p>
                  {booking.status === 'batal' && booking.cancel_reason ? (
                    <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                      {getCancelReasonLabel(booking.cancel_reason)}
                    </p>
                  ) : null}
                </div>
                {bookingCode ? (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="min-h-11 w-full shrink-0 rounded-full sm:w-auto"
                  >
                    <Link to={`/ticket/${encodeURIComponent(bookingCode)}`}>Lihat Tiket</Link>
                  </Button>
                ) : null}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
