import { useQuery } from '@tanstack/react-query'
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  MessageCircleIcon,
  PlusIcon,
  RefreshCwIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  getAdminBusiness,
  getFriendlyErrorMessage,
  isApiError,
  queryKeys,
  type AdminBooking,
  type AdminBookingStatusFilter,
  type Business,
  type DailySummary,
  type UpdateBookingStatusRequest,
} from '@/api'
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatTanggal } from '@/lib/format'
import { getTodayWIB, isValidDateString } from '@/lib/time'
import { cn } from '@/lib/utils'
import { BookingQueueCard } from './BookingQueueCard'
import { BookingSummaryCards } from './BookingSummaryCards'
import { CancelBookingDialog } from './CancelBookingDialog'
import { useAdminBookingsQuery, useUpdateBookingStatusMutation } from './useAdminBookings'
import { WalkInSheet } from './WalkInSheet'
import { buildWhatsAppConfirmationLink } from './whatsappTemplate'

export interface AdminDashboardPageProps {
  /**
   * Slug usaha admin (untuk mengambil slot kosong walk-in dari endpoint publik).
   * Jika kosong, akan diambil otomatis via `GET /admin/business`.
   */
  businessSlug?: string
  /**
   * Nama usaha admin (untuk template pesan konfirmasi WA).
   */
  businessName?: string
  /**
   * Slot aksi header tambahan opsional.
   */
  headerActions?: ReactNode
  /**
   * Render aksi tambahan di tiap kartu booking opsional.
   */
  renderBookingActions?: (booking: AdminBooking) => ReactNode
}

const STATUS_TABS: ReadonlyArray<{
  value: AdminBookingStatusFilter
  label: string
  summaryKey: keyof DailySummary
}> = [
  { value: 'all', label: 'Semua', summaryKey: 'total' },
  { value: 'menunggu', label: 'Menunggu', summaryKey: 'menunggu' },
  { value: 'sedang_dilayani', label: 'Dilayani', summaryKey: 'sedang_dilayani' },
  { value: 'selesai', label: 'Selesai', summaryKey: 'selesai' },
  { value: 'batal', label: 'Batal', summaryKey: 'batal' },
]

function shiftDateString(dateStr: string, offsetDays: number): string {
  if (!isValidDateString(dateStr)) {
    return getTodayWIB()
  }
  const [year, month, day] = dateStr.split('-').map(Number)
  const next = new Date(Date.UTC(year, month - 1, day + offsetDays))
  const y = String(next.getUTCFullYear()).padStart(4, '0')
  const m = String(next.getUTCMonth() + 1).padStart(2, '0')
  const d = String(next.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const EMPTY_SUMMARY: DailySummary = {
  total: 0,
  menunggu: 0,
  sedang_dilayani: 0,
  selesai: 0,
  batal: 0,
}

export function AdminDashboardPage({
  businessSlug: propBusinessSlug,
  businessName: propBusinessName,
  headerActions,
  renderBookingActions,
}: AdminDashboardPageProps) {
  const todayWib = getTodayWIB()
  const [selectedDate, setSelectedDate] = useState<string>(todayWib)
  const [statusFilter, setStatusFilter] = useState<AdminBookingStatusFilter>('all')
  const [cancelTarget, setCancelTarget] = useState<AdminBooking | null>(null)
  const [mutatingId, setMutatingId] = useState<string | null>(null)
  const [walkInOpen, setWalkInOpen] = useState(false)

  const needsBusinessFallback = !propBusinessSlug || !propBusinessName
  const businessQuery = useQuery<Business>({
    queryKey: queryKeys.adminBusiness,
    queryFn: getAdminBusiness,
    enabled: needsBusinessFallback,
    staleTime: 5 * 60_000,
  })

  const resolvedBusinessSlug = propBusinessSlug || businessQuery.data?.slug || ''
  const resolvedBusinessName = propBusinessName || businessQuery.data?.nama_usaha || 'Usaha Kami'

  const bookingsQuery = useAdminBookingsQuery(selectedDate, statusFilter)
  const statusMutation = useUpdateBookingStatusMutation()

  const summary = bookingsQuery.data?.summary ?? EMPTY_SUMMARY
  const bookings = bookingsQuery.data?.bookings ?? []
  const isToday = selectedDate === todayWib

  const handleDateInputChange = (value: string) => {
    if (isValidDateString(value)) {
      setSelectedDate(value)
    }
  }

  const handleTransition = async (
    booking: AdminBooking,
    nextStatus: UpdateBookingStatusRequest['status'],
  ) => {
    setMutatingId(booking.id)
    try {
      await statusMutation.mutateAsync({
        id: booking.id,
        kodeBooking: booking.kode_booking,
        nextStatus,
      })

      if (nextStatus === 'sedang_dilayani') {
        toast.success(`Mulai melayani ${booking.nama_pelanggan}.`)
      } else if (nextStatus === 'selesai') {
        toast.success(`Antrean ${booking.nama_pelanggan} selesai dilayani.`)
      } else {
        toast.success(`Antrean ${booking.nama_pelanggan} dibatalkan dan slot dibuka kembali.`)
      }
    } catch (error) {
      if (isApiError(error) && error.code === 'INVALID_STATUS_TRANSITION') {
        toast.error(
          error.message || 'Status antrean tidak dapat diubah. Daftar akan diperbarui otomatis.',
        )
      } else {
        toast.error(getFriendlyErrorMessage(error))
      }
    } finally {
      setMutatingId(null)
    }
  }

  const handleConfirmCancel = (booking: AdminBooking) => {
    setCancelTarget(null)
    void handleTransition(booking, 'batal')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Antrean Hari Ini"
        description={
          isValidDateString(selectedDate)
            ? formatTanggal(selectedDate)
            : 'Pantau dan kelola antrean harian.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => setWalkInOpen(true)}
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 gap-1.5"
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              Tambah Walk-in
            </Button>
            {headerActions}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={bookingsQuery.isFetching}
              onClick={() => {
                void bookingsQuery.refetch()
              }}
              aria-label="Muat ulang daftar antrean"
              className="min-h-11 gap-1.5"
            >
              <RefreshCwIcon
                className={cn('size-4', bookingsQuery.isFetching && 'animate-spin')}
                aria-hidden="true"
              />
              Muat Ulang
            </Button>
          </div>
        }
      />

      {/* Pemilih tanggal (default hari ini WIB) */}
      <div className="bg-card border-border flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
        <div className="flex flex-1 items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Hari sebelumnya"
            onClick={() => setSelectedDate((prev) => shiftDateString(prev, -1))}
            className="min-h-11 min-w-11 shrink-0"
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
          </Button>

          <div className="relative flex-1 sm:max-w-[200px]">
            <CalendarIcon
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              type="date"
              aria-label="Pilih tanggal antrean"
              value={selectedDate}
              onChange={(event) => handleDateInputChange(event.target.value)}
              className="min-h-11 pl-9"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Hari berikutnya"
            onClick={() => setSelectedDate((prev) => shiftDateString(prev, 1))}
            className="min-h-11 min-w-11 shrink-0"
          >
            <ChevronRightIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>

        {!isToday ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setSelectedDate(todayWib)}
            className="min-h-11"
          >
            Hari Ini
          </Button>
        ) : null}
      </div>

      {/* Kartu ringkasan summary */}
      <BookingSummaryCards summary={summary} />

      {/* Tab filter status (scrollable di mobile 360px) */}
      <Tabs
        value={statusFilter}
        onValueChange={(value) => setStatusFilter(value as AdminBookingStatusFilter)}
      >
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <TabsList className="inline-flex h-auto w-max min-w-full justify-start gap-1 p-1 sm:w-full">
            {STATUS_TABS.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="min-h-10 gap-1.5 px-3 text-xs sm:flex-1 sm:text-sm"
              >
                <span>{tab.label}</span>
                <span className="bg-background/80 text-muted-foreground rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                  {summary[tab.summaryKey]}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      {/* Daftar antrean */}
      {bookingsQuery.isPending ? (
        <LoadingSkeleton variant="list" count={4} label="Memuat daftar antrean..." />
      ) : bookingsQuery.isError ? (
        <ErrorState
          title="Gagal memuat antrean"
          message={getFriendlyErrorMessage(bookingsQuery.error)}
          onRetry={() => {
            void bookingsQuery.refetch()
          }}
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<ClipboardListIcon className="size-6" aria-hidden="true" />}
          title="Belum ada antrean"
          description={
            statusFilter === 'all'
              ? `Belum ada reservasi pada ${isValidDateString(selectedDate) ? formatTanggal(selectedDate) : selectedDate}.`
              : 'Tidak ada antrean dengan status yang dipilih pada tanggal ini.'
          }
          action={
            statusFilter !== 'all' ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatusFilter('all')}
                className="min-h-11"
              >
                Tampilkan Semua Status
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2" aria-label="Daftar antrean">
          {bookings.map((booking) => {
            const waHref = buildWhatsAppConfirmationLink({
              booking,
              businessName: resolvedBusinessName,
            })
            const extraNode = (
              <>
                {waHref ? (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-11 gap-1.5 border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Kirim WA ke ${booking.nama_pelanggan}`}
                    >
                      <MessageCircleIcon className="size-4" aria-hidden="true" />
                      Kirim WA
                    </a>
                  </Button>
                ) : null}
                {renderBookingActions ? renderBookingActions(booking) : null}
              </>
            )

            return (
              <BookingQueueCard
                key={booking.id}
                booking={booking}
                isMutating={mutatingId === booking.id}
                onTransition={(item, nextStatus) => {
                  void handleTransition(item, nextStatus)
                }}
                onRequestCancel={(item) => setCancelTarget(item)}
                extraActions={waHref || renderBookingActions ? extraNode : undefined}
              />
            )
          })}
        </div>
      )}

      <WalkInSheet
        open={walkInOpen}
        onOpenChange={setWalkInOpen}
        businessSlug={resolvedBusinessSlug}
        defaultDate={selectedDate}
        onCreated={(created) => {
          if (created.tanggal !== selectedDate) {
            setSelectedDate(created.tanggal)
          }
          if (statusFilter !== 'all' && statusFilter !== 'menunggu') {
            setStatusFilter('all')
          }
        }}
      />

      <CancelBookingDialog
        booking={cancelTarget}
        isPending={statusMutation.isPending}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null)
          }
        }}
        onConfirm={handleConfirmCancel}
      />
    </div>
  )
}
