import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { AlertCircleIcon, CalendarOffIcon, ClockIcon, UserPlusIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import {
  getAdminServices,
  getAvailableSlots,
  getFriendlyErrorMessage,
  isApiError,
  queryKeys,
  type AdminBooking,
  type AdminService,
  type SlotsResponse,
} from '@/api'
import { LoadingSkeleton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { formatDurasi, formatRupiah } from '@/lib/format'
import { getTodayWIB, isValidDateString } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useCreateWalkInMutation } from './useAdminBookings'
import { toCreateWalkInPayload, walkInSchema, type WalkInFormValues } from './walkInSchema'

export interface WalkInSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  businessSlug: string
  defaultDate?: string
  isTableCapacity?: boolean
  onCreated?: (booking: AdminBooking) => void
}

const WALK_IN_FIELDS = new Set<keyof WalkInFormValues>([
  'service_id',
  'tanggal',
  'jam_mulai',
  'nama_pelanggan',
  'no_wa',
  'catatan',
  'jumlah_tamu',
])

interface WalkInSheetBodyProps {
  businessSlug: string
  initialDate: string
  isTableCapacity: boolean
  onClose: () => void
  onCreated?: (booking: AdminBooking) => void
}

function WalkInSheetBody({
  businessSlug,
  initialDate,
  isTableCapacity,
  onClose,
  onCreated,
}: WalkInSheetBodyProps) {
  const [submitAlert, setSubmitAlert] = useState<string | null>(null)

  const servicesQuery = useQuery<AdminService[]>({
    queryKey: queryKeys.adminServices,
    queryFn: getAdminServices,
  })
  const activeServices = (servicesQuery.data ?? []).filter((service) => service.is_active)
  const createWalkInMutation = useCreateWalkInMutation()

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<WalkInFormValues>({
    resolver: zodResolver(walkInSchema),
    defaultValues: {
      service_id: '',
      tanggal: initialDate,
      jam_mulai: '',
      nama_pelanggan: '',
      no_wa: '',
      catatan: '',
      jumlah_tamu: isTableCapacity ? '2' : '',
    },
  })

  const rawServiceId = useWatch({ control, name: 'service_id' }) ?? ''
  const selectedServiceId = rawServiceId || activeServices[0]?.id || ''
  const selectedDate = useWatch({ control, name: 'tanggal' }) ?? initialDate
  const selectedSlot = useWatch({ control, name: 'jam_mulai' }) ?? ''

  const canQuerySlots =
    Boolean(businessSlug) && Boolean(selectedServiceId) && isValidDateString(selectedDate)

  const slotsQuery = useQuery<SlotsResponse>({
    queryKey: queryKeys.slots(businessSlug, selectedServiceId, selectedDate),
    queryFn: () => getAvailableSlots(businessSlug, selectedServiceId, selectedDate),
    enabled: canQuerySlots,
    staleTime: 0,
  })

  const slots = slotsQuery.data?.slots ?? []

  const handleServiceChange = (nextServiceId: string) => {
    setValue('service_id', nextServiceId, { shouldValidate: true })
    setValue('jam_mulai', '', { shouldValidate: false })
    setSubmitAlert(null)
  }

  const handleDateChange = (nextDate: string) => {
    setValue('tanggal', nextDate, { shouldValidate: true })
    setValue('jam_mulai', '', { shouldValidate: false })
    setSubmitAlert(null)
  }

  const handleFormSubmit = () => {
    if (!rawServiceId && selectedServiceId) {
      setValue('service_id', selectedServiceId)
    }
    return handleSubmit(onSubmit)
  }

  const onSubmit = async (values: WalkInFormValues) => {
    setSubmitAlert(null)
    try {
      const created = await createWalkInMutation.mutateAsync(toCreateWalkInPayload(values))
      toast.success(
        `Tamu walk-in ${created.nama_pelanggan} (#${created.kode_booking}) berhasil ditambahkan.`,
      )
      onClose()
      onCreated?.(created)
    } catch (error) {
      if (isApiError(error)) {
        if (error.status === 409 || error.code === 'SLOT_ALREADY_BOOKED') {
          const message =
            error.message || 'Maaf, slot jam ini baru saja terisi. Silakan pilih jam lain.'
          setSubmitAlert(message)
          setValue('jam_mulai', '', { shouldValidate: false })
          toast.warning(message)
          void slotsQuery.refetch()
          return
        }

        if (error.status === 429 || error.code === 'RATE_LIMITED') {
          const waitText =
            error.retryAfter !== undefined
              ? `${error.message || 'Batas permintaan tercapai.'} Coba lagi dalam ${error.retryAfter} detik.`
              : error.message || 'Terlalu banyak permintaan. Silakan tunggu sebentar.'
          setSubmitAlert(waitText)
          toast.error(waitText)
          return
        }

        if (error.status === 400) {
          const detailField =
            typeof error.details?.field === 'string' ? error.details.field : undefined
          if (detailField && WALK_IN_FIELDS.has(detailField as keyof WalkInFormValues)) {
            setError(detailField as keyof WalkInFormValues, {
              type: 'server',
              message: error.message || getFriendlyErrorMessage(error),
            })
          }
          const message = error.message || getFriendlyErrorMessage(error)
          setSubmitAlert(message)
          toast.error(message)
          return
        }
      }

      const fallback = getFriendlyErrorMessage(error)
      setSubmitAlert(fallback)
      toast.error(fallback)
    }
  }

  return (
    <>
      <form
        id="walk-in-form"
        onSubmit={(event) => {
          void handleFormSubmit()(event)
        }}
        noValidate
        className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
      >
        {submitAlert ? (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{submitAlert}</span>
          </div>
        ) : null}

        {/* 1. Pilih Layanan */}
        <div className="space-y-1.5">
          <Label htmlFor="walkin-service">Layanan</Label>
          {servicesQuery.isPending ? (
            <LoadingSkeleton variant="list" count={1} label="Memuat daftar layanan..." />
          ) : activeServices.length === 0 ? (
            <p className="text-muted-foreground rounded-lg border border-dashed p-3 text-xs">
              Belum ada layanan aktif. Aktifkan layanan di menu Layanan terlebih dahulu.
            </p>
          ) : (
            <select
              id="walkin-service"
              aria-label="Layanan"
              aria-invalid={Boolean(errors.service_id)}
              value={selectedServiceId}
              onChange={(event) => handleServiceChange(event.target.value)}
              className="border-input bg-background focus-visible:ring-ring flex min-h-11 w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
            >
              <option value="" disabled>
                Pilih layanan...
              </option>
              {activeServices.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.nama_layanan} — {formatDurasi(service.durasi_menit)} (
                  {formatRupiah(service.harga)})
                </option>
              ))}
            </select>
          )}
          {errors.service_id ? (
            <p className="text-destructive text-xs">{errors.service_id.message}</p>
          ) : null}
        </div>

        {/* 2. Pilih Tanggal */}
        <div className="space-y-1.5">
          <Label htmlFor="walkin-date">Tanggal</Label>
          <Input
            id="walkin-date"
            type="date"
            aria-invalid={Boolean(errors.tanggal)}
            value={selectedDate}
            onChange={(event) => handleDateChange(event.target.value)}
            className="min-h-11"
          />
          {errors.tanggal ? (
            <p className="text-destructive text-xs">{errors.tanggal.message}</p>
          ) : null}
        </div>

        {/* 3. Pilih Slot Kosong (endpoint slot publik) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Pilih Slot Jam Kosong</Label>
            {slotsQuery.isFetching ? (
              <span className="text-muted-foreground text-xs">Memuat slot...</span>
            ) : null}
          </div>

          {!businessSlug ? (
            <p className="text-muted-foreground text-xs">Memuat informasi usaha...</p>
          ) : !selectedServiceId ? (
            <p className="text-muted-foreground text-xs">
              Pilih layanan terlebih dahulu untuk melihat slot kosong.
            </p>
          ) : slotsQuery.isPending ? (
            <LoadingSkeleton variant="card" count={2} label="Memuat slot kosong..." />
          ) : slotsQuery.isError ? (
            <div className="border-destructive/30 bg-destructive/5 rounded-lg border p-3 text-xs">
              <p className="text-destructive">{getFriendlyErrorMessage(slotsQuery.error)}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void slotsQuery.refetch()
                }}
                className="mt-2 min-h-9"
              >
                Coba Muat Ulang Slot
              </Button>
            </div>
          ) : slotsQuery.data?.is_holiday ? (
            <div className="border-border bg-muted/40 flex items-center gap-2 rounded-lg border border-dashed p-3 text-xs">
              <CalendarOffIcon
                className="text-muted-foreground size-4 shrink-0"
                aria-hidden="true"
              />
              <span className="text-muted-foreground">
                Usaha libur pada tanggal ini. Silakan pilih tanggal lain.
              </span>
            </div>
          ) : slots.length === 0 ? (
            <div className="border-border bg-muted/40 flex items-center gap-2 rounded-lg border border-dashed p-3 text-xs">
              <ClockIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
              <span className="text-muted-foreground">
                Tidak ada slot kosong di tanggal ini. Silakan pilih tanggal lain.
              </span>
            </div>
          ) : (
            <div
              role="group"
              aria-label="Daftar slot jam kosong"
              className="grid grid-cols-3 gap-2"
            >
              {slots.map((slot) => {
                const isSelected = selectedSlot === slot.jam_mulai
                return (
                  <Button
                    key={slot.jam_mulai}
                    type="button"
                    variant={isSelected ? 'default' : 'outline'}
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (!rawServiceId && selectedServiceId) {
                        setValue('service_id', selectedServiceId)
                      }
                      setValue('jam_mulai', slot.jam_mulai, { shouldValidate: true })
                      setSubmitAlert(null)
                    }}
                    className={cn(
                      'min-h-11 font-mono text-xs tabular-nums',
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

          {errors.jam_mulai ? (
            <p className="text-destructive text-xs">{errors.jam_mulai.message}</p>
          ) : null}
        </div>

        {/* 4. Nama Pelanggan */}
        <div className="space-y-1.5">
          <Label htmlFor="walkin-name">Nama Pelanggan</Label>
          <Input
            id="walkin-name"
            placeholder="Contoh: Andi Pratama"
            aria-invalid={Boolean(errors.nama_pelanggan)}
            className="min-h-11"
            {...register('nama_pelanggan')}
          />
          {errors.nama_pelanggan ? (
            <p className="text-destructive text-xs">{errors.nama_pelanggan.message}</p>
          ) : null}
        </div>

        {isTableCapacity ? (
          <div className="space-y-1.5">
            <Label htmlFor="walkin-guests">Jumlah Tamu</Label>
            <Input
              id="walkin-guests"
              type="number"
              min={1}
              max={50}
              inputMode="numeric"
              aria-invalid={Boolean(errors.jumlah_tamu)}
              className="min-h-11"
              {...register('jumlah_tamu')}
            />
            {errors.jumlah_tamu ? (
              <p className="text-destructive text-xs">{errors.jumlah_tamu.message}</p>
            ) : null}
          </div>
        ) : null}

        {/* 5. No. WA (Opsional) */}
        <div className="space-y-1.5">
          <Label htmlFor="walkin-wa">
            Nomor WhatsApp <span className="text-muted-foreground font-normal">(opsional)</span>
          </Label>
          <Input
            id="walkin-wa"
            type="tel"
            inputMode="tel"
            placeholder="081234567890"
            aria-invalid={Boolean(errors.no_wa)}
            className="min-h-11"
            {...register('no_wa')}
          />
          {errors.no_wa ? <p className="text-destructive text-xs">{errors.no_wa.message}</p> : null}
        </div>

        {/* 6. Catatan (Opsional) */}
        <div className="space-y-1.5">
          <Label htmlFor="walkin-note">
            Catatan <span className="text-muted-foreground font-normal">(opsional)</span>
          </Label>
          <div className="flex flex-wrap gap-1.5 pb-1">
            {['Datang langsung', 'Booking via WA'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setValue('catatan', preset, { shouldDirty: true })}
                className="border-border bg-muted/50 hover:border-brand-accent hover:text-brand-accent rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
              >
                + {preset}
              </button>
            ))}
          </div>
          <Textarea
            id="walkin-note"
            rows={2}
            placeholder="Mis. tamu langsung, booking via WA, potong pendek samping"
            aria-invalid={Boolean(errors.catatan)}
            {...register('catatan')}
          />
          {errors.catatan ? (
            <p className="text-destructive text-xs">{errors.catatan.message}</p>
          ) : null}
        </div>
      </form>

      <SheetFooter className="border-border flex-row gap-2 border-t px-5 py-4">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={createWalkInMutation.isPending}
          className="min-h-11 flex-1"
        >
          Batal
        </Button>
        <Button
          type="submit"
          form="walk-in-form"
          disabled={createWalkInMutation.isPending || activeServices.length === 0}
          className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 flex-1"
        >
          {createWalkInMutation.isPending ? 'Menyimpan...' : 'Simpan & Kunci Slot'}
        </Button>
      </SheetFooter>
    </>
  )
}

export function WalkInSheet({
  open,
  onOpenChange,
  businessSlug,
  defaultDate,
  isTableCapacity = false,
  onCreated,
}: WalkInSheetProps) {
  const initialDate = defaultDate && isValidDateString(defaultDate) ? defaultDate : getTodayWIB()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        <SheetHeader className="border-border border-b px-5 py-4">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <UserPlusIcon className="size-5 shrink-0" aria-hidden="true" />
            Tambah Tamu Walk-in
          </SheetTitle>
          <SheetDescription>
            Catat tamu yang datang langsung agar slot jadwal terkunci dan tidak bentrok dengan
            booking online.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <WalkInSheetBody
            businessSlug={businessSlug}
            initialDate={initialDate}
            isTableCapacity={isTableCapacity}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
