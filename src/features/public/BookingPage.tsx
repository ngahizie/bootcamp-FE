import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircleIcon,
  CalendarIcon,
  CalendarOffIcon,
  CheckIcon,
  ClockIcon,
  Loader2Icon,
  MinusIcon,
  PlusIcon,
  StoreIcon,
  UsersIcon,
  UtensilsIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { getFriendlyErrorMessage, isApiError, queryKeys } from '@/api'
import type { Service, Slot } from '@/api/types'
import { PublicLayout } from '@/components/layout'
import { useOptionalCustomerAuth } from '@/features/customerAuth'
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader, PriceTag } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatDurasi, formatTanggal } from '@/lib/format'
import { isTableCapacityBusiness } from '@/lib/bookingMode'
import { normalizeWa } from '@/lib/phone'
import { addDaysToYmd, getTodayWIB } from '@/lib/time'
import { cn } from '@/lib/utils'
import { bookingFormSchema, type BookingFormValues } from './bookingSchema'
import { useBusinessQuery } from './useBusinessQuery'
import { useCreateBookingMutation } from './useCreateBookingMutation'
import { useSlotsQuery } from './useSlotsQuery'

type BookingStep = 1 | 2 | 3 | 4 | 5

const MAX_ADVANCE_DAYS = 30

const STEP_LABELS: ReadonlyArray<{ step: BookingStep; label: string }> = [
  { step: 1, label: 'Layanan' },
  { step: 2, label: 'Tanggal' },
  { step: 3, label: 'Jam' },
  { step: 4, label: 'Data' },
  { step: 5, label: 'Konfirmasi' },
]

const STEP_LABELS_TABLE_CAPACITY: ReadonlyArray<{ step: BookingStep; label: string }> = [
  { step: 1, label: 'Meja' },
  { step: 2, label: 'Tanggal' },
  { step: 3, label: 'Kedatangan' },
  { step: 4, label: 'Data' },
  { step: 5, label: 'Konfirmasi' },
]

export interface BookingPageProps {
  /**
   * Slug usaha dari route param `/:slug/book`.
   * Jika tidak diberikan, akan dibaca dari `window.location.pathname`.
   */
  slug?: string
  /**
   * ID layanan awal dari query param `?service=<id>`.
   */
  initialServiceId?: string
  /**
   * Callback setelah booking berhasil dibuat (default redirect ke `/ticket/:kode_booking`).
   */
  onBooked?: (kodeBooking: string) => void
}

function extractSlugFromPathname(): string {
  if (typeof window === 'undefined') return ''
  const match = /^\/([^/]+)\/book\/?$/.exec(window.location.pathname)
  return match ? decodeURIComponent(match[1]) : ''
}

function extractServiceFromSearch(): string {
  if (typeof window === 'undefined') return ''
  const params = new URLSearchParams(window.location.search)
  return params.get('service') ?? ''
}

function formatDateLocalYmd(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseYmdToLocalDate(ymd: string): Date {
  const [year, month, day] = ymd.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function BookingPage({
  slug: slugProp,
  initialServiceId: initialServiceIdProp,
  onBooked,
}: BookingPageProps) {
  const navigate = useNavigate()
  const slug = (slugProp ?? extractSlugFromPathname()).trim()
  const prefillServiceId = (initialServiceIdProp ?? extractServiceFromSearch()).trim()

  const queryClient = useQueryClient()
  const businessQuery = useBusinessQuery(slug)
  const business = businessQuery.data?.business
  const services = useMemo(() => businessQuery.data?.services ?? [], [businessQuery.data?.services])

  const todayYmd = useMemo(() => getTodayWIB(), [])
  const maxDateYmd = useMemo(() => addDaysToYmd(todayYmd, MAX_ADVANCE_DAYS), [todayYmd])
  const minCalendarDate = useMemo(() => parseYmdToLocalDate(todayYmd), [todayYmd])
  const maxCalendarDate = useMemo(() => parseYmdToLocalDate(maxDateYmd), [maxDateYmd])

  const [step, setStep] = useState<BookingStep>(1)
  const [selectedServiceId, setSelectedServiceId] = useState<string>('')
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)
  const [guestCount, setGuestCount] = useState<number>(1)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isSubmittingRef = useRef(false)

  const prefilledService = useMemo(
    () =>
      prefillServiceId ? services.find((service) => service.id === prefillServiceId) : undefined,
    [prefillServiceId, services],
  )
  const activeServiceId = selectedServiceId || prefilledService?.id || ''
  const selectedService: Service | undefined = services.find((s) => s.id === activeServiceId)

  useEffect(() => {
    const previousTitle = document.title
    if (business) {
      document.title = `Booking — ${business.nama_usaha}`
    }
    return () => {
      document.title = previousTitle
    }
  }, [business])

  const slotsQuery = useSlotsQuery(business?.slug ?? slug, activeServiceId, selectedDate)
  const createBookingMutation = useCreateBookingMutation()

  const form = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    mode: 'onTouched',
    defaultValues: {
      nama_pelanggan: '',
      no_wa: '',
      catatan: '',
    },
  })

  const watchedWa = useWatch({ control: form.control, name: 'no_wa' }) ?? ''
  const watchedCatatan = useWatch({ control: form.control, name: 'catatan' }) ?? ''
  const normalizedWaPreview = watchedWa.trim().length > 0 ? normalizeWa(watchedWa) : null
  const customerAuth = useOptionalCustomerAuth()
  const prefilledCustomerRef = useRef(false)

  useEffect(() => {
    const customer = customerAuth?.customer
    if (!customer || prefilledCustomerRef.current) return
    prefilledCustomerRef.current = true
    const customerName = customer.nama?.trim() ?? ''
    if (customerName && !form.getValues('nama_pelanggan').trim()) {
      form.setValue('nama_pelanggan', customerName, { shouldValidate: true })
    }
    const customerPhone = customer.telepon?.trim() ?? ''
    if (customerPhone && !form.getValues('no_wa').trim()) {
      form.setValue('no_wa', customerPhone, { shouldValidate: true })
    }
  }, [customerAuth?.customer, form])

  const isNotFound =
    slug.length === 0 || (isApiError(businessQuery.error) && businessQuery.error.status === 404)

  if (businessQuery.isLoading) {
    return (
      <PublicLayout businessName="Memuat jadwal...">
        <LoadingSkeleton variant="page" count={3} label="Memuat data booking..." />
      </PublicLayout>
    )
  }

  if (isNotFound) {
    return (
      <PublicLayout businessName="SIRAM — Sistem Reservasi & Antrean UMKM">
        <EmptyState
          icon={<StoreIcon className="size-6" aria-hidden="true" />}
          title="Usaha tidak ditemukan"
          description="Periksa kembali tautan booking yang Anda buka."
        />
      </PublicLayout>
    )
  }

  if (businessQuery.isError || !business) {
    return (
      <PublicLayout businessName="SIRAM — Sistem Reservasi & Antrean UMKM">
        <ErrorState
          title="Gagal memuat data usaha"
          message={getFriendlyErrorMessage(businessQuery.error)}
          onRetry={() => {
            void businessQuery.refetch()
          }}
        />
      </PublicLayout>
    )
  }

  const holidaySet = new Set(business.tanggal_libur_khusus)
  const weeklyHolidaySet = new Set(business.hari_libur_rutin)

  const isDateDisabled = (date: Date): boolean => {
    const ymd = formatDateLocalYmd(date)
    if (ymd < todayYmd || ymd > maxDateYmd) return true
    if (
      ymd === todayYmd &&
      (business.status_toko === 'closed' || business.status_toko === 'closing_after_queue')
    ) {
      return true
    }
    if (
      business.status_toko === 'closed' &&
      business.tutup_sampai_tanggal &&
      ymd < business.tutup_sampai_tanggal
    ) {
      return true
    }
    if (holidaySet.has(ymd)) return true
    if (weeklyHolidaySet.has(date.getDay())) return true
    return false
  }

  const isTableCapacity = isTableCapacityBusiness(business)
  const stepLabels = isTableCapacity ? STEP_LABELS_TABLE_CAPACITY : STEP_LABELS
  const maxGuestsForService = selectedService?.max_guests ?? 20
  const effectiveGuestCount = Math.min(Math.max(1, guestCount), maxGuestsForService)

  const handleSelectService = (service: Service) => {
    setSelectedServiceId(service.id)
    setSelectedSlot(null)
    setSubmitError(null)
    const maxG = service.max_guests ?? 20
    setGuestCount((prev) => Math.min(Math.max(1, prev), maxG))
    setStep(2)
  }

  const handleSelectDate = (date: Date | undefined) => {
    if (!date) return
    const ymd = formatDateLocalYmd(date)
    if (isDateDisabled(date)) return
    setSelectedDate(ymd)
    setSelectedSlot(null)
    setSubmitError(null)
    setStep(3)
  }

  const handleSelectSlot = (slot: Slot) => {
    setSelectedSlot(slot)
    setSubmitError(null)
    setStep(4)
  }

  const handleBack = () => {
    setSubmitError(null)
    if (step > 1) {
      setStep((step - 1) as BookingStep)
      return
    }
    void navigate(`/${encodeURIComponent(business.slug)}`)
  }

  const handleFormNext = form.handleSubmit(() => {
    setSubmitError(null)
    setStep(5)
  })

  const handleConfirmBooking = async () => {
    if (
      isSubmittingRef.current ||
      createBookingMutation.isPending ||
      !selectedService ||
      !selectedDate ||
      !selectedSlot
    ) {
      return
    }

    const values = form.getValues()
    const normalizedWa = normalizeWa(values.no_wa)
    if (!normalizedWa) {
      form.setError('no_wa', {
        message: 'Nomor WhatsApp tidak valid. Gunakan format 08xx atau 628xx.',
      })
      setStep(4)
      return
    }

    isSubmittingRef.current = true
    setSubmitError(null)

    try {
      const result = await createBookingMutation.mutateAsync({
        business_slug: business.slug,
        service_id: selectedService.id,
        tanggal: selectedDate,
        jam_mulai: selectedSlot.jam_mulai,
        nama_pelanggan: values.nama_pelanggan.trim(),
        no_wa: normalizedWa,
        catatan: values.catatan.trim().length > 0 ? values.catatan.trim() : null,
        ...(isTableCapacity ? { jumlah_tamu: effectiveGuestCount } : {}),
      })

      if (onBooked) {
        onBooked(result.kode_booking)
      } else {
        void navigate(`/ticket/${encodeURIComponent(result.kode_booking)}`)
      }
    } catch (error) {
      if (isApiError(error)) {
        if (error.status === 409) {
          toast.error(
            error.code === 'TABLES_FULL'
              ? 'Maaf, seluruh meja untuk layanan ini sudah penuh.'
              : 'Maaf, slot baru saja terisi. Silakan pilih jam lain.',
          )
          setSelectedSlot(null)
          setStep(3)
          await queryClient.invalidateQueries({
            queryKey: queryKeys.slots(business.slug, selectedService.id, selectedDate),
          })
          await slotsQuery.refetch()
          return
        }

        if (error.status === 429) {
          setSubmitError(
            error.message ||
              'Terlalu banyak permintaan booking. Silakan tunggu sebentar lalu coba lagi.',
          )
          return
        }

        if (error.status === 400 && error.details) {
          const validFields = new Set<keyof BookingFormValues>([
            'nama_pelanggan',
            'no_wa',
            'catatan',
          ])
          let hasFieldError = false
          const detailField =
            typeof error.details.field === 'string' ? error.details.field : undefined
          if (detailField && validFields.has(detailField as keyof BookingFormValues)) {
            form.setError(detailField as keyof BookingFormValues, {
              type: 'server',
              message: error.message || getFriendlyErrorMessage(error),
            })
            hasFieldError = true
          }
          for (const [field, message] of Object.entries(error.details)) {
            if (validFields.has(field as keyof BookingFormValues) && typeof message === 'string') {
              form.setError(field as keyof BookingFormValues, { type: 'server', message })
              hasFieldError = true
            }
          }
          if (hasFieldError) {
            setStep(4)
            return
          }
        }
      }

      setSubmitError(getFriendlyErrorMessage(error))
    } finally {
      isSubmittingRef.current = false
    }
  }

  const formValues = form.getValues()
  const summaryWa = normalizeWa(formValues.no_wa) ?? formValues.no_wa

  return (
    <PublicLayout businessName={business.nama_usaha} subtitle="Formulir Reservasi Online">
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <PageHeader
          title={isTableCapacity ? 'Reservasi Meja' : 'Buat Booking'}
          description={stepLabels.find((item) => item.step === step)?.label}
          onBack={handleBack}
          backLabel={step === 1 ? 'Kembali ke profil usaha' : 'Kembali ke langkah sebelumnya'}
        />

        <nav aria-label="Tahapan booking" className="grid grid-cols-5 gap-1.5">
          {stepLabels.map((item) => {
            const isCurrent = item.step === step
            const isDone = item.step < step
            return (
              <div key={item.step} className="space-y-1 text-center">
                <div
                  className={cn(
                    'h-1.5 rounded-full transition-colors',
                    isCurrent || isDone ? 'bg-brand-accent' : 'bg-muted',
                  )}
                />
                <span
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cn(
                    'block truncate text-[11px] font-medium',
                    isCurrent ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {item.label}
                </span>
              </div>
            )
          })}
        </nav>

        {submitError ? (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2.5 rounded-xl border p-3.5 text-sm"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        ) : null}

        <div key={step} className="page-enter">
          {step === 1 ? (
            <section aria-labelledby="step-service-heading" className="space-y-3">
              <h2 id="step-service-heading" className="text-foreground text-base font-semibold">
                {isTableCapacity ? '1. Pilih Meja / Area' : '1. Pilih Layanan'}
              </h2>
              {services.length === 0 ? (
                <EmptyState
                  title="Belum ada layanan tersedia"
                  description="Usaha ini belum mengaktifkan layanan untuk reservasi online."
                />
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {services.map((service) => {
                    const isSelected = service.id === activeServiceId
                    const totalTables = service.total_tables
                    const availableTables = service.available_tables ?? totalTables
                    const isTablesFull =
                      isTableCapacity && availableTables !== undefined && availableTables <= 0

                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => handleSelectService(service)}
                        className={cn(
                          'focus-visible:ring-ring flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-2',
                          isSelected
                            ? 'border-brand-accent bg-brand-accent/5'
                            : 'border-border bg-card hover:border-foreground/30',
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-foreground font-semibold">{service.nama_layanan}</p>
                          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            {service.harga === 0 ? (
                              <span className="text-brand-accent font-semibold">Gratis</span>
                            ) : (
                              <PriceTag amount={service.harga} className="text-foreground" />
                            )}
                            {isTableCapacity && totalTables !== undefined ? (
                              <>
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 font-medium',
                                    isTablesFull ? 'text-destructive' : 'text-emerald-700',
                                  )}
                                >
                                  <UtensilsIcon className="size-3.5 shrink-0" aria-hidden="true" />
                                  {isTablesFull
                                    ? 'Penuh hari ini'
                                    : `Tersisa ${availableTables} dari ${totalTables} meja`}
                                </span>
                                {service.max_guests ? (
                                  <span className="inline-flex items-center gap-1">
                                    <UsersIcon className="size-3.5 shrink-0" aria-hidden="true" />
                                    Maks. {service.max_guests} tamu
                                  </span>
                                ) : null}
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <ClockIcon className="size-3.5 shrink-0" aria-hidden="true" />
                                {formatDurasi(service.durasi_menit)}
                              </span>
                            )}
                          </div>
                        </div>
                        {isSelected ? (
                          <CheckIcon
                            className="text-brand-accent size-5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          ) : null}

          {step === 2 ? (
            <section aria-labelledby="step-date-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 id="step-date-heading" className="text-foreground text-base font-semibold">
                  2. Pilih Tanggal
                </h2>
                {selectedService ? (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-brand-accent text-xs font-medium underline-offset-4 hover:underline"
                  >
                    Ubah layanan
                  </button>
                ) : null}
              </div>

              <Card className="gap-0 py-0">
                <CardContent className="flex justify-center p-3">
                  <Calendar
                    mode="single"
                    selected={selectedDate ? parseYmdToLocalDate(selectedDate) : undefined}
                    onSelect={handleSelectDate}
                    disabled={isDateDisabled}
                    startMonth={minCalendarDate}
                    endMonth={maxCalendarDate}
                    defaultMonth={
                      selectedDate ? parseYmdToLocalDate(selectedDate) : minCalendarDate
                    }
                  />
                </CardContent>
              </Card>
              <p className="text-muted-foreground text-center text-xs">
                Pemesanan dibuka hingga {MAX_ADVANCE_DAYS} hari ke depan. Tanggal lampau dan hari
                libur dinonaktifkan.
              </p>
            </section>
          ) : null}

          {step === 3 ? (
            <section aria-labelledby="step-slot-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 id="step-slot-heading" className="text-foreground text-base font-semibold">
                    {isTableCapacity ? '3. Jam Kedatangan & Jumlah Tamu' : '3. Pilih Jam'}
                  </h2>
                  {selectedDate ? (
                    <p className="text-muted-foreground text-xs">{formatTanggal(selectedDate)}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-brand-accent text-xs font-medium underline-offset-4 hover:underline"
                >
                  Ubah tanggal
                </button>
              </div>

              {isTableCapacity ? (
                <div className="border-border bg-card space-y-3 rounded-xl border p-3.5">
                  {slotsQuery.data?.total_tables !== undefined ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-muted-foreground">Ketersediaan Meja</span>
                      <span
                        className={cn(
                          'font-semibold',
                          (slotsQuery.data.available_tables ?? 0) > 0
                            ? 'text-emerald-700'
                            : 'text-destructive',
                        )}
                      >
                        {(slotsQuery.data.available_tables ?? 0) > 0
                          ? `Tersisa ${slotsQuery.data.available_tables} dari ${slotsQuery.data.total_tables} meja`
                          : 'Penuh'}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <Label htmlFor="guest-count-value" className="text-sm font-medium">
                        Jumlah Tamu
                      </Label>
                      <p className="text-muted-foreground text-xs">
                        Maksimal {maxGuestsForService} orang per meja • tanpa batas durasi makan
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Kurangi jumlah tamu"
                        disabled={effectiveGuestCount <= 1}
                        onClick={() => setGuestCount((prev) => Math.max(1, prev - 1))}
                        className="min-h-11 min-w-11"
                      >
                        <MinusIcon className="size-4" aria-hidden="true" />
                      </Button>
                      <span
                        id="guest-count-value"
                        data-testid="guest-count"
                        className="min-w-8 text-center text-sm font-bold tabular-nums"
                      >
                        {effectiveGuestCount}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Tambah jumlah tamu"
                        disabled={effectiveGuestCount >= maxGuestsForService}
                        onClick={() =>
                          setGuestCount((prev) => Math.min(maxGuestsForService, prev + 1))
                        }
                        className="min-h-11 min-w-11"
                      >
                        <PlusIcon className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}

              {slotsQuery.isLoading ? (
                <LoadingSkeleton variant="card" count={4} label="Memuat slot tersedia..." />
              ) : slotsQuery.isError ? (
                <ErrorState
                  title="Gagal memuat slot"
                  message={getFriendlyErrorMessage(slotsQuery.error)}
                  onRetry={() => {
                    void slotsQuery.refetch()
                  }}
                />
              ) : slotsQuery.data?.is_holiday ? (
                <EmptyState
                  icon={<CalendarOffIcon className="size-6" aria-hidden="true" />}
                  title="Libur"
                  description="Usaha tutup pada tanggal yang dipilih. Silakan pilih tanggal lain."
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setStep(2)}
                    >
                      <CalendarIcon className="size-4" aria-hidden="true" />
                      Pilih Tanggal Lain
                    </Button>
                  }
                />
              ) : (slotsQuery.data?.slots.length ?? 0) === 0 ? (
                <EmptyState
                  icon={<ClockIcon className="size-6" aria-hidden="true" />}
                  title={isTableCapacity ? 'Meja penuh' : 'Slot penuh'}
                  description={
                    isTableCapacity
                      ? 'Seluruh meja untuk area ini sedang terisi pada tanggal yang dipilih.'
                      : 'Semua jadwal pada tanggal ini sudah terisi atau telah lewat. Silakan pilih tanggal lain.'
                  }
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setStep(2)}
                    >
                      <CalendarIcon className="size-4" aria-hidden="true" />
                      Pilih Tanggal Lain
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {slotsQuery.data?.slots.map((slot) => {
                    const isSelected = selectedSlot?.jam_mulai === slot.jam_mulai
                    return (
                      <Button
                        key={slot.jam_mulai}
                        type="button"
                        variant={isSelected ? 'default' : 'outline'}
                        onClick={() => handleSelectSlot(slot)}
                        className={cn(
                          'min-h-11 tabular-nums',
                          isSelected &&
                            'bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90',
                        )}
                      >
                        {slot.jam_mulai}
                      </Button>
                    )
                  })}
                </div>
              )}
            </section>
          ) : null}

          {step === 4 ? (
            <section aria-labelledby="step-form-heading" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 id="step-form-heading" className="text-foreground text-base font-semibold">
                  4. Data Pelanggan
                </h2>
                {selectedSlot ? (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="text-brand-accent text-xs font-medium underline-offset-4 hover:underline"
                  >
                    Ubah jam ({selectedSlot.jam_mulai})
                  </button>
                ) : null}
              </div>

              <form noValidate onSubmit={handleFormNext} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="nama_pelanggan">Nama Lengkap</Label>
                  <Input
                    id="nama_pelanggan"
                    type="text"
                    autoComplete="name"
                    placeholder="Contoh: Budi Santoso"
                    aria-invalid={Boolean(form.formState.errors.nama_pelanggan)}
                    className="min-h-11"
                    {...form.register('nama_pelanggan')}
                  />
                  {form.formState.errors.nama_pelanggan ? (
                    <p role="alert" className="text-destructive text-xs">
                      {form.formState.errors.nama_pelanggan.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="no_wa">Nomor WhatsApp</Label>
                  <Input
                    id="no_wa"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="Contoh: 081234567890"
                    aria-invalid={Boolean(form.formState.errors.no_wa)}
                    className="min-h-11"
                    {...form.register('no_wa')}
                  />
                  {normalizedWaPreview && !form.formState.errors.no_wa ? (
                    <p className="text-muted-foreground text-xs">
                      Format tersimpan:{' '}
                      <span className="font-mono font-medium">{normalizedWaPreview}</span>
                    </p>
                  ) : null}
                  {form.formState.errors.no_wa ? (
                    <p role="alert" className="text-destructive text-xs">
                      {form.formState.errors.no_wa.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="catatan">Catatan (opsional)</Label>
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {watchedCatatan.length}/250
                    </span>
                  </div>
                  <Textarea
                    id="catatan"
                    rows={3}
                    placeholder="Misal: potong pendek bagian samping"
                    aria-invalid={Boolean(form.formState.errors.catatan)}
                    {...form.register('catatan')}
                  />
                  {form.formState.errors.catatan ? (
                    <p role="alert" className="text-destructive text-xs">
                      {form.formState.errors.catatan.message}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 w-full"
                >
                  Lanjut ke Ringkasan
                </Button>
              </form>
            </section>
          ) : null}

          {step === 5 && selectedService && selectedDate && selectedSlot ? (
            <section aria-labelledby="step-summary-heading" className="space-y-4">
              <h2 id="step-summary-heading" className="text-foreground text-base font-semibold">
                5. Ringkasan Booking
              </h2>

              <Card className="gap-0 py-0">
                <CardContent className="space-y-3 p-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-muted-foreground">
                      {isTableCapacity ? 'Meja / Area' : 'Layanan'}
                    </span>
                    <span className="text-foreground text-right font-semibold">
                      {selectedService.nama_layanan}
                    </span>
                  </div>
                  {isTableCapacity ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Jumlah Tamu</span>
                      <span className="text-foreground font-medium">
                        {effectiveGuestCount} orang
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Durasi</span>
                      <span className="text-foreground">
                        {formatDurasi(selectedService.durasi_menit)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Harga</span>
                    {selectedService.harga === 0 ? (
                      <span className="text-brand-accent font-semibold">Gratis</span>
                    ) : (
                      <PriceTag amount={selectedService.harga} />
                    )}
                  </div>
                  <div className="border-border flex items-start justify-between gap-3 border-t pt-3">
                    <span className="text-muted-foreground">
                      {isTableCapacity ? 'Kedatangan' : 'Jadwal'}
                    </span>
                    <div className="text-right">
                      <p className="text-foreground font-medium">{formatTanggal(selectedDate)}</p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {isTableCapacity
                          ? `Pukul ${selectedSlot.jam_mulai} WIB`
                          : `${selectedSlot.jam_mulai}–${selectedSlot.jam_selesai} WIB`}
                      </p>
                    </div>
                  </div>
                  <div className="border-border space-y-2 border-t pt-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Nama</span>
                      <span className="text-foreground font-medium">
                        {formValues.nama_pelanggan.trim()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">WhatsApp</span>
                      <span className="text-foreground font-mono">{summaryWa}</span>
                    </div>
                    {formValues.catatan.trim().length > 0 ? (
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-muted-foreground">Catatan</span>
                        <span className="text-foreground max-w-[60%] text-right">
                          {formValues.catatan.trim()}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={createBookingMutation.isPending}
                  onClick={() => setStep(4)}
                  className="min-h-11 flex-1"
                >
                  Ubah Data
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={createBookingMutation.isPending}
                  onClick={() => {
                    void handleConfirmBooking()
                  }}
                  className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 flex-1"
                >
                  {createBookingMutation.isPending ? (
                    <>
                      <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                      Mengirim...
                    </>
                  ) : (
                    'Konfirmasi Booking'
                  )}
                </Button>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </PublicLayout>
  )
}
