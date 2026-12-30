import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircleIcon, Loader2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { getFriendlyErrorMessage, isApiError } from '@/api'
import type { AdminService } from '@/api/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { formatDurasi, formatRupiah } from '@/lib/format'
import {
  MAX_MAX_GUESTS,
  MAX_SERVICE_DURATION,
  MAX_SERVICE_PRICE,
  MAX_TOTAL_TABLES,
  MIN_MAX_GUESTS,
  MIN_SERVICE_DURATION,
  MIN_TOTAL_TABLES,
  SERVICE_DURATION_STEP,
  serviceFormSchema,
  type ServiceFormValues,
} from './serviceSchema'

export interface ServiceFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Jika terisi, dialog dalam mode edit; jika null/undefined, mode tambah. */
  service: AdminService | null
  isTableCapacity?: boolean
  isSubmitting: boolean
  onSubmitValues: (values: ServiceFormValues) => Promise<void>
}

const VALID_FIELD_NAMES = new Set<keyof ServiceFormValues>([
  'nama_layanan',
  'harga',
  'durasi_menit',
  'is_active',
  'total_tables',
  'max_guests',
])

export function ServiceFormDialog({
  open,
  onOpenChange,
  service,
  isTableCapacity = false,
  isSubmitting,
  onSubmitValues,
}: ServiceFormDialogProps) {
  const isEditing = service !== null
  const [formError, setFormError] = useState<string | null>(null)

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    mode: 'onTouched',
    defaultValues: {
      nama_layanan: service?.nama_layanan ?? '',
      harga: service?.harga ?? 0,
      durasi_menit: service?.durasi_menit ?? 30,
      is_active: service?.is_active ?? true,
      total_tables: service?.total_tables ?? (isTableCapacity ? 5 : null),
      max_guests: service?.max_guests ?? (isTableCapacity ? 4 : null),
    },
  })

  useEffect(() => {
    if (!open) return
    form.reset({
      nama_layanan: service?.nama_layanan ?? '',
      harga: service?.harga ?? 0,
      durasi_menit: service?.durasi_menit ?? 30,
      is_active: service?.is_active ?? true,
      total_tables: service?.total_tables ?? (isTableCapacity ? 5 : null),
      max_guests: service?.max_guests ?? (isTableCapacity ? 4 : null),
    })
  }, [open, service, isTableCapacity, form])

  const watchedHarga = useWatch({ control: form.control, name: 'harga' })
  const watchedDurasi = useWatch({ control: form.control, name: 'durasi_menit' })

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setFormError(null)
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    if (
      isTableCapacity &&
      (typeof values.total_tables !== 'number' || Number.isNaN(values.total_tables))
    ) {
      form.setError('total_tables', { message: 'Jumlah meja wajib diisi.' })
      return
    }
    try {
      await onSubmitValues({
        ...values,
        nama_layanan: values.nama_layanan.trim(),
        total_tables: isTableCapacity ? (values.total_tables ?? 1) : null,
        max_guests: isTableCapacity
          ? typeof values.max_guests === 'number' && !Number.isNaN(values.max_guests)
            ? values.max_guests
            : null
          : null,
      })
      handleOpenChange(false)
    } catch (error) {
      if (isApiError(error) && error.status === 400 && error.details) {
        let hasFieldError = false
        const detailField =
          typeof error.details.field === 'string' ? error.details.field : undefined
        if (detailField && VALID_FIELD_NAMES.has(detailField as keyof ServiceFormValues)) {
          form.setError(detailField as keyof ServiceFormValues, {
            message: error.message || getFriendlyErrorMessage(error),
          })
          hasFieldError = true
        }
        for (const [field, message] of Object.entries(error.details)) {
          if (
            VALID_FIELD_NAMES.has(field as keyof ServiceFormValues) &&
            typeof message === 'string'
          ) {
            form.setError(field as keyof ServiceFormValues, { message })
            hasFieldError = true
          }
        }
        if (hasFieldError) {
          return
        }
      }
      setFormError(getFriendlyErrorMessage(error))
    }
  })

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-[#E4DCCF] bg-[#FFFCF7] text-[#1B241C] sm:max-w-md sm:rounded-[20px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Layanan' : 'Tambah Layanan'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Perbarui detail layanan. Perubahan langsung memengaruhi halaman booking publik.'
              : 'Layanan baru akan langsung aktif dan tampil di halaman booking publik.'}
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2 rounded-lg border p-3 text-sm"
            >
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="service-nama">
              {isTableCapacity ? 'Nama Area / Tipe Meja' : 'Nama Layanan'}
            </Label>
            <Input
              id="service-nama"
              type="text"
              placeholder={
                isTableCapacity
                  ? 'Contoh: Area Indoor (Meja 2–4 Orang)'
                  : 'Contoh: Potong Rambut Reguler'
              }
              aria-invalid={Boolean(form.formState.errors.nama_layanan)}
              className="min-h-11"
              {...form.register('nama_layanan')}
            />
            {form.formState.errors.nama_layanan ? (
              <p role="alert" className="text-destructive text-xs">
                {form.formState.errors.nama_layanan.message}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="service-harga">Harga (Rp)</Label>
              <Input
                id="service-harga"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_SERVICE_PRICE}
                step={1000}
                aria-invalid={Boolean(form.formState.errors.harga)}
                className="min-h-11 tabular-nums"
                {...form.register('harga', { valueAsNumber: true })}
              />
              {Number.isFinite(watchedHarga) &&
              watchedHarga >= 0 &&
              !form.formState.errors.harga ? (
                <p className="text-muted-foreground text-xs tabular-nums">
                  {formatRupiah(watchedHarga)}
                </p>
              ) : null}
              {form.formState.errors.harga ? (
                <p role="alert" className="text-destructive text-xs">
                  {form.formState.errors.harga.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="service-durasi">Durasi (menit)</Label>
              <Input
                id="service-durasi"
                type="number"
                inputMode="numeric"
                min={MIN_SERVICE_DURATION}
                max={MAX_SERVICE_DURATION}
                step={SERVICE_DURATION_STEP}
                aria-invalid={Boolean(form.formState.errors.durasi_menit)}
                className="min-h-11 tabular-nums"
                {...form.register('durasi_menit', { valueAsNumber: true })}
              />
              {Number.isInteger(watchedDurasi) &&
              watchedDurasi >= 0 &&
              !form.formState.errors.durasi_menit ? (
                <p className="text-muted-foreground text-xs">{formatDurasi(watchedDurasi)}</p>
              ) : null}
              {form.formState.errors.durasi_menit ? (
                <p role="alert" className="text-destructive text-xs">
                  {form.formState.errors.durasi_menit.message}
                </p>
              ) : null}
            </div>
          </div>

          {isTableCapacity ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="service-total-tables">Jumlah Meja</Label>
                <Input
                  id="service-total-tables"
                  type="number"
                  inputMode="numeric"
                  min={MIN_TOTAL_TABLES}
                  max={MAX_TOTAL_TABLES}
                  step={1}
                  aria-invalid={Boolean(form.formState.errors.total_tables)}
                  className="min-h-11 tabular-nums"
                  {...form.register('total_tables', { valueAsNumber: true })}
                />
                <p className="text-muted-foreground text-xs">
                  Total meja yang dapat dipesan paralel.
                </p>
                {form.formState.errors.total_tables ? (
                  <p role="alert" className="text-destructive text-xs">
                    {form.formState.errors.total_tables.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="service-max-guests">Maks. Tamu per Meja</Label>
                <Input
                  id="service-max-guests"
                  type="number"
                  inputMode="numeric"
                  min={MIN_MAX_GUESTS}
                  max={MAX_MAX_GUESTS}
                  step={1}
                  aria-invalid={Boolean(form.formState.errors.max_guests)}
                  className="min-h-11 tabular-nums"
                  {...form.register('max_guests', {
                    setValueAs: (v: string) => (v === '' ? null : Number(v)),
                  })}
                />
                <p className="text-muted-foreground text-xs">
                  Batas tamu saat pelanggan memilih meja ini.
                </p>
                {form.formState.errors.max_guests ? (
                  <p role="alert" className="text-destructive text-xs">
                    {form.formState.errors.max_guests.message}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="border-border flex items-center justify-between gap-3 rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="service-active">Status Aktif</Label>
              <p className="text-muted-foreground text-xs">
                Layanan nonaktif disembunyikan dari pelanggan tanpa menghapus riwayat booking.
              </p>
            </div>
            <Controller
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <Switch
                  id="service-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => handleOpenChange(false)}
              className="min-h-11"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11"
            >
              {isSubmitting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                  Menyimpan...
                </>
              ) : isEditing ? (
                'Simpan Perubahan'
              ) : (
                'Simpan Layanan'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
