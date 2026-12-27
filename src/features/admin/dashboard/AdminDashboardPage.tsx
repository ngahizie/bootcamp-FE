import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArmchairIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  MessageCircleIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  StoreIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  getAdminBusiness,
  getAdminServices,
  getFriendlyErrorMessage,
  isApiError,
  queryKeys,
  updateAdminStoreStatus,
  type AdminBooking,
  type AdminBookingStatusFilter,
  type Business,
  type DailySummary,
  type StoreStatusAction,
  type UpdateBookingStatusRequest,
} from '@/api'
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isTableCapacityBusiness } from '@/lib/bookingMode'
import { formatTanggal } from '@/lib/format'
import { evaluateStoreAvailability } from '@/lib/storeOperational'
import { getTodayWIB, isValidDateString } from '@/lib/time'
import { cn } from '@/lib/utils'
import { BookingQueueCard } from './BookingQueueCard'
import { BookingSummaryCards } from './BookingSummaryCards'
import { CancelBookingDialog } from './CancelBookingDialog'
import { StoreStatusDialog } from './StoreStatusDialog'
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
  const queryClient = useQueryClient()
  const todayWib = getTodayWIB()
  const [selectedDate, setSelectedDate] = useState<string>(todayWib)
  const [statusFilter, setStatusFilter] = useState<AdminBookingStatusFilter>('all')
  const [cancelTarget, setCancelTarget] = useState<AdminBooking | null>(null)
  const [mutatingId, setMutatingId] = useState<string | null>(null)
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [storeDialogMode, setStoreDialogMode] = useState<'close' | 'reopen' | null>(null)

  const businessQuery = useQuery<Business>({
    queryKey: queryKeys.adminBusiness,
    queryFn: getAdminBusiness,
    staleTime: 60_000,
  })

  const resolvedBusinessSlug = propBusinessSlug || businessQuery.data?.slug || ''
  const resolvedBusinessName = businessQuery.data?.nama_usaha || propBusinessName || 'Usaha Kami'
  const isTableCapacity = isTableCapacityBusiness(businessQuery.data)

  const bookingsQuery = useAdminBookingsQuery(selectedDate, statusFilter)
  const allDateBookingsQuery = useAdminBookingsQuery(selectedDate, 'all')
  const todayBookingsQuery = useAdminBookingsQuery(todayWib, 'all')
  const adminServicesQuery = useQuery({
    queryKey: queryKeys.adminServices,
    queryFn: getAdminServices,
    enabled: isTableCapacity,
    staleTime: 60_000,
  })
  const statusMutation = useUpdateBookingStatusMutation()

  const storeStatusMutation = useMutation({
    mutationFn: (action: StoreStatusAction) => updateAdminStoreStatus({ action, date: todayWib }),
    onSuccess: (res, action) => {
      queryClient.setQueryData(queryKeys.adminBusiness, res.business)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['public', 'business'] })
      void queryClient.invalidateQueries({ queryKey: ['public', 'slots'] })
      setStoreDialogMode(null)

      if (action === 'close_finish_queue') {
        toast.success('Pesanan baru ditutup. Silakan selesaikan antrean hingga pelanggan terakhir.')
      } else if (action === 'close_cancel_all') {
        toast.success(
          res.cancelled_count > 0
            ? `Toko ditutup dan ${res.cancelled_count} antrean aktif dibatalkan.`
            : 'Toko berhasil ditutup.',
        )
      } else if (action === 'reopen_now') {
        toast.success('Toko kembali buka sekarang dan siap menerima pesanan.')
      } else if (action === 'reopen_tomorrow') {
        toast.success('Toko dijadwalkan buka kembali besok.')
      } else if (action === 'reopen_day_after_tomorrow') {
        toast.success('Toko dijadwalkan buka kembali lusa.')
      }
    },
    onError: (error) => {
      toast.error(getFriendlyErrorMessage(error))
    },
  })

  const summary = bookingsQuery.data?.summary ?? EMPTY_SUMMARY
  const bookings = bookingsQuery.data?.bookings ?? []
  const allDateBookings = allDateBookingsQuery.data?.bookings ?? []
  const isToday = selectedDate === todayWib
  const todaySummary = isToday ? summary : (todayBookingsQuery.data?.summary ?? EMPTY_SUMMARY)
  const activeTodayCount = todaySummary.menunggu + todaySummary.sedang_dilayani
  const availability = businessQuery.data
    ? evaluateStoreAvailability(businessQuery.data, todayWib)
    : null
  const tableSummaries = isTableCapacity
    ? (adminServicesQuery.data ?? [])
        .filter((service) => service.is_active && typeof service.total_tables === 'number')
        .map((service) => {
          const total = service.total_tables ?? 0
          const occupied = allDateBookings.filter(
            (item) =>
              item.service.id === service.id &&
              (item.status === 'menunggu' || item.status === 'sedang_dilayani'),
          ).length
          return {
            id: service.id,
            nama_layanan: service.nama_layanan,
            total,
            available: Math.max(0, total - occupied),
          }
        })
    : []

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
        toast.success(
          isTableCapacity
            ? `${booking.nama_pelanggan} berhasil check-in.`
            : `Mulai melayani ${booking.nama_pelanggan}.`,
        )
      } else if (nextStatus === 'selesai') {
        toast.success(
          isTableCapacity
            ? `${booking.nama_pelanggan} selesai makan. Meja kembali tersedia.`
            : `Antrean ${booking.nama_pelanggan} selesai dilayani.`,
        )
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
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 gap-1.5 rounded-full px-4"
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              Tambah Walk-in / WA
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

      {/* Panel Cepat Status Buka / Tutup Toko */}
      {availability ? (
        <section
          aria-label="Status operasional toko"
          className={cn(
            'flex flex-col gap-3 rounded-2xl border p-4 shadow-2xs transition-colors sm:flex-row sm:items-center sm:justify-between',
            !availability.isClosedToday
              ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30'
              : availability.status === 'closing_after_queue'
                ? 'border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30'
                : 'border-border bg-muted/60',
          )}
        >
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl',
                !availability.isClosedToday
                  ? 'bg-brand-accent text-brand-accent-foreground'
                  : availability.status === 'closing_after_queue'
                    ? 'bg-amber-500 text-white'
                    : 'bg-muted-foreground/20 text-muted-foreground',
              )}
            >
              <StoreIcon className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-foreground text-sm font-bold">{resolvedBusinessName}</span>
                <span
                  data-testid="store-status-badge"
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                    !availability.isClosedToday
                      ? 'bg-emerald-600/15 text-emerald-800 dark:text-emerald-300'
                      : availability.status === 'closing_after_queue'
                        ? 'bg-amber-600/15 text-amber-900 dark:text-amber-300'
                        : 'bg-muted-foreground/20 text-muted-foreground',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2 rounded-full',
                      !availability.isClosedToday
                        ? 'bg-emerald-500'
                        : availability.status === 'closing_after_queue'
                          ? 'bg-amber-500'
                          : 'bg-muted-foreground',
                    )}
                  />
                  {availability.badgeLabel}
                </span>
              </div>
              <p className="text-muted-foreground text-xs">{availability.detailLabel}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!availability.isClosedToday ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStoreDialogMode('close')}
                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive min-h-11 gap-1.5 rounded-full px-4 font-semibold"
              >
                <PowerIcon className="size-4" aria-hidden="true" />
                Tutup Toko
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setStoreDialogMode('reopen')}
                className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 gap-1.5 rounded-full px-4 font-semibold"
              >
                <PowerIcon className="size-4" aria-hidden="true" />
                Buka Toko
              </Button>
            )}
          </div>
        </section>
      ) : null}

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

      {/* Ringkasan ketersediaan meja (khusus resto/cafe) */}
      {isTableCapacity && tableSummaries.length > 0 ? (
        <section
          aria-label="Ketersediaan meja"
          className="bg-card border-border space-y-2.5 rounded-2xl border p-4 shadow-2xs"
        >
          <div className="flex items-center gap-2">
            <ArmchairIcon className="text-muted-foreground size-4" aria-hidden="true" />
            <h2 className="text-foreground text-sm font-semibold">Ketersediaan Meja</h2>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {tableSummaries.map((item) => (
              <div
                key={item.id}
                className="border-border/80 bg-muted/30 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
              >
                <span className="text-foreground truncate font-medium">{item.nama_layanan}</span>
                <span
                  className={cn(
                    'shrink-0 font-semibold tabular-nums',
                    item.available > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400',
                  )}
                >
                  {item.available > 0 ? `Tersisa ${item.available} / ${item.total}` : 'Penuh'}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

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
                isTableCapacity={isTableCapacity}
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

      <StoreStatusDialog
        mode={storeDialogMode}
        activeCustomerCount={activeTodayCount}
        isPending={storeStatusMutation.isPending}
        onOpenChange={(open) => {
          if (!open) {
            setStoreDialogMode(null)
          }
        }}
        onSelectAction={(action) => {
          storeStatusMutation.mutate(action)
        }}
      />
    </div>
  )
}
