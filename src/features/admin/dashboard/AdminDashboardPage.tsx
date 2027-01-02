import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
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
import { ErrorState, LoadingSkeleton } from '@/components/shared'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isTableCapacityBusiness } from '@/lib/bookingMode'
import { formatTanggal } from '@/lib/format'
import { evaluateStoreAvailability } from '@/lib/storeOperational'
import { addDaysToYmd, getTodayWIB, isValidDateString } from '@/lib/time'
import { cn } from '@/lib/utils'
import { BookingQueueCard } from './BookingQueueCard'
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
}> = [
  { value: 'all', label: 'Semua' },
  { value: 'menunggu', label: 'Menunggu' },
  { value: 'sedang_dilayani', label: 'Dilayani' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'batal', label: 'Batal' },
]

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
  const allDateBookingsQuery = useAdminBookingsQuery(
    selectedDate,
    'all',
    isTableCapacity && statusFilter !== 'all',
  )
  const todayBookingsQuery = useAdminBookingsQuery(todayWib, 'all', selectedDate !== todayWib)
  const adminServicesQuery = useQuery({
    queryKey: queryKeys.adminServices,
    queryFn: getAdminServices,
    enabled: isTableCapacity,
    staleTime: 60_000,
  })
  const statusMutation = useUpdateBookingStatusMutation()

  const storeStatusMutation = useMutation({
    mutationFn: (action: StoreStatusAction) =>
      updateAdminStoreStatus({ action, date: getTodayWIB() }),
    onSuccess: (res, action) => {
      queryClient.setQueryData(queryKeys.adminBusiness, res.business)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['public', 'businesses'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.business(res.business.slug) })
      void queryClient.invalidateQueries({ queryKey: ['slots', res.business.slug] })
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
  const allDateBookings =
    statusFilter === 'all' ? bookings : (allDateBookingsQuery.data?.bookings ?? [])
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

  const queueNoun = isTableCapacity ? 'reservasi' : 'antrean'

  const storeStatusAndWalkIn = (
    <div className="space-y-3">
      {availability ? (
        <section
          aria-label="Status operasional toko"
          className="flex items-center justify-between gap-3 rounded-3xl border border-[#E4DCCF] bg-[#FFFCF7] p-4 sm:p-5 lg:flex-col lg:items-start lg:gap-4"
        >
          <div className="min-w-0 space-y-1">
            <div
              data-testid="store-status-badge"
              className={cn(
                'inline-flex items-center gap-2 text-base font-bold',
                !availability.isClosedToday
                  ? 'text-[#0B7A3E]'
                  : availability.status === 'closing_after_queue'
                    ? 'text-[#9A6700]'
                    : 'text-[#6F675C]',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'size-2.5 shrink-0 rounded-full',
                  !availability.isClosedToday
                    ? 'bg-[#0B7A3E]'
                    : availability.status === 'closing_after_queue'
                      ? 'bg-[#C2820A]'
                      : 'bg-[#9A9185]',
                )}
              />
              <span>{availability.badgeLabel}</span>
            </div>
            <p className="text-sm text-[#6F675C]">{availability.detailLabel}</p>
          </div>

          <div className="shrink-0">
            {!availability.isClosedToday ? (
              <button
                type="button"
                onClick={() => setStoreDialogMode('close')}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#E4DCCF] bg-[#FFFCF7] px-5 text-center text-sm font-semibold whitespace-nowrap text-[#8A2C22] outline-none hover:bg-[#F5E1DE]/40 focus-visible:ring-2 focus-visible:ring-[#8A2C22]"
              >
                Tutup toko
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStoreDialogMode('reopen')}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#0B7A3E] px-5 text-center text-sm font-semibold whitespace-nowrap text-[#FFFCF7] outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
              >
                Buka toko
              </button>
            )}
          </div>
        </section>
      ) : null}

      <button
        type="button"
        onClick={() => setWalkInOpen(true)}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#123524] px-6 text-center text-sm font-semibold text-[#FFFCF7] transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
      >
        Tambah walk-in
      </button>

      {headerActions ? (
        <div className="flex flex-wrap items-center gap-2">{headerActions}</div>
      ) : null}
    </div>
  )

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      {/* Judul halaman */}
      <div className="order-1 space-y-1 lg:col-start-1 lg:row-start-1">
        <h1 className="text-[30px] leading-tight font-bold tracking-tight text-[#1B241C]">
          Antrean
        </h1>
        <p className="text-sm text-[#6F675C]">
          {isValidDateString(selectedDate)
            ? formatTanggal(selectedDate)
            : 'Pantau dan kelola antrean harian.'}
        </p>
      </div>

      {/* Status toko & Tambah walk-in: di bawah judul (HP), bawah daftar (tablet), kolom kanan (laptop) */}
      <aside className="order-2 md:order-4 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {storeStatusAndWalkIn}
      </aside>

      {/* Kolom kerja utama: tanggal, filter chip, ringkasan 1 baris, meja, daftar booking */}
      <div className="order-3 space-y-4 lg:col-start-1 lg:row-start-2">
        {/* Pemilih tanggal (tetap: hari sebelumnya, kolom tanggal, hari berikutnya) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            aria-label="Hari sebelumnya"
            onClick={() => setSelectedDate((prev) => addDaysToYmd(prev, -1))}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[#E4DCCF] bg-[#FFFCF7] text-[#1B241C] outline-none hover:bg-[#FAF6EE] focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
          </button>

          <input
            type="date"
            aria-label="Pilih tanggal antrean"
            value={selectedDate}
            onChange={(event) => handleDateInputChange(event.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-full border border-[#E4DCCF] bg-[#FFFCF7] px-4 text-sm font-semibold text-[#1B241C] outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A3E] md:max-w-[220px] md:flex-none"
          />

          <button
            type="button"
            aria-label="Hari berikutnya"
            onClick={() => setSelectedDate((prev) => addDaysToYmd(prev, 1))}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[#E4DCCF] bg-[#FFFCF7] text-[#1B241C] outline-none hover:bg-[#FAF6EE] focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
          >
            <ChevronRightIcon className="size-4" aria-hidden="true" />
          </button>

          {!isToday ? (
            <button
              type="button"
              onClick={() => setSelectedDate(todayWib)}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#E4DCCF] bg-[#FFFCF7] px-4 text-center text-sm font-semibold text-[#1B241C] outline-none hover:bg-[#FAF6EE] focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
            >
              Hari Ini
            </button>
          ) : null}
        </div>

        {/* Chip filter status */}
        <Tabs
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as AdminBookingStatusFilter)}
        >
          <div className="-mx-1 overflow-x-auto overflow-y-hidden px-1 py-1">
            <TabsList className="inline-flex h-auto! w-max justify-start gap-2 rounded-none bg-transparent p-0">
              {STATUS_TABS.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="inline-flex h-auto min-h-10 flex-none items-center justify-center rounded-full border border-[#E4DCCF] bg-[#FFFCF7] px-4 py-1.5 text-center text-sm font-semibold whitespace-nowrap text-[#1B241C] shadow-none transition-colors focus-visible:ring-2 focus-visible:ring-[#0B7A3E] data-[state=active]:border-[#123524] data-[state=active]:bg-[#123524] data-[state=active]:text-[#FFFCF7] data-[state=active]:shadow-none"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </Tabs>

        {/* Ringkasan satu baris */}
        <p aria-label="Ringkasan antrean harian" className="text-sm text-[#6F675C] tabular-nums">
          {summary.total === 0 ? (
            <>
              <span data-testid="summary-total">0</span> {queueNoun} hari ini
              <span data-testid="summary-menunggu" className="sr-only">
                0
              </span>
              <span data-testid="summary-sedang_dilayani" className="sr-only">
                0
              </span>
              <span data-testid="summary-selesai" className="sr-only">
                0
              </span>
            </>
          ) : (
            <>
              <span data-testid="summary-total">{summary.total}</span> {queueNoun}
              {' · '}
              <span data-testid="summary-menunggu">{summary.menunggu}</span> menunggu
              {' · '}
              <span data-testid="summary-sedang_dilayani">{summary.sedang_dilayani}</span> dilayani
              {summary.selesai > 0 ? (
                <>
                  {' · '}
                  <span data-testid="summary-selesai">{summary.selesai}</span> selesai
                </>
              ) : (
                <span data-testid="summary-selesai" className="sr-only">
                  0
                </span>
              )}
            </>
          )}
        </p>

        {/* Ringkasan ketersediaan meja (khusus resto/kafe) */}
        {isTableCapacity && tableSummaries.length > 0 ? (
          <section
            aria-label="Ketersediaan meja"
            className="space-y-3 rounded-3xl border border-[#E4DCCF] bg-[#FFFCF7] p-5"
          >
            <h2 className="text-sm font-bold text-[#1B241C]">Ketersediaan meja</h2>
            <ul className="space-y-2.5 text-sm">
              {tableSummaries.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-[#6F675C]">{item.nama_layanan}</span>
                  <span
                    className={cn(
                      'shrink-0 font-semibold tabular-nums',
                      item.available > 0 ? 'text-[#0B7A3E]' : 'text-[#8A2C22]',
                    )}
                  >
                    {item.available > 0 ? `Tersisa ${item.available} / ${item.total}` : 'Penuh'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Daftar antrean */}
        {bookingsQuery.isPending ? (
          <LoadingSkeleton variant="list" count={3} label="Memuat daftar antrean..." />
        ) : bookingsQuery.isError ? (
          <ErrorState
            title="Gagal memuat antrean"
            message={getFriendlyErrorMessage(bookingsQuery.error)}
            onRetry={() => {
              void bookingsQuery.refetch()
            }}
          />
        ) : bookings.length === 0 ? (
          <section
            aria-label="Antrean kosong"
            className="space-y-3 rounded-3xl border border-[#E4DCCF] bg-[#FFFCF7] p-5"
          >
            <div className="space-y-1">
              <h2 className="text-[19px] font-bold tracking-tight text-[#1B241C]">
                Belum ada antrean
              </h2>
              <p className="text-sm text-[#6F675C]">
                {statusFilter === 'all'
                  ? 'Tambah walk-in jika pelanggan datang langsung.'
                  : 'Tidak ada antrean dengan status yang dipilih pada tanggal ini.'}
              </p>
            </div>
            <div className="pt-1">
              {statusFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#E4DCCF] bg-[#FFFCF7] px-5 text-center text-sm font-semibold text-[#1B241C] outline-none hover:bg-[#FAF6EE] focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
                >
                  Tampilkan Semua Status
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setWalkInOpen(true)}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#123524] px-6 text-center text-sm font-semibold text-[#FFFCF7] transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
                >
                  Tambah walk-in
                </button>
              )}
            </div>
          </section>
        ) : (
          <div className="space-y-3" aria-label="Daftar antrean">
            {bookings.map((booking) => {
              const waHref = buildWhatsAppConfirmationLink({
                booking,
                businessName: resolvedBusinessName,
              })
              const extraNode = (
                <>
                  {waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Kirim WA ke ${booking.nama_pelanggan}`}
                      className="inline-flex min-h-10 items-center justify-center px-1 text-center text-sm font-semibold text-[#0B7A3E] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
                    >
                      Kirim WA
                    </a>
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
      </div>

      <WalkInSheet
        open={walkInOpen}
        onOpenChange={setWalkInOpen}
        businessSlug={resolvedBusinessSlug}
        defaultDate={selectedDate}
        isTableCapacity={isTableCapacity}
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
