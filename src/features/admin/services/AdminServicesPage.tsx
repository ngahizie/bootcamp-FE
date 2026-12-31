import { useQuery } from '@tanstack/react-query'
import { LayoutGridIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { getAdminBusiness, getFriendlyErrorMessage, queryKeys } from '@/api'
import type { AdminService } from '@/api/types'
import { EmptyState, ErrorState, LoadingSkeleton, PriceTag } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { isTableCapacityBusiness } from '@/lib/bookingMode'
import { formatDurasi } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ServiceFormDialog } from './ServiceFormDialog'
import type { ServiceFormValues } from './serviceSchema'
import {
  useAdminServicesQuery,
  useCreateServiceMutation,
  useToggleServiceMutation,
  useUpdateServiceMutation,
} from './useAdminServices'

export function AdminServicesPage() {
  const businessQuery = useQuery({
    queryKey: queryKeys.adminBusiness,
    queryFn: getAdminBusiness,
  })
  const servicesQuery = useAdminServicesQuery()
  const createMutation = useCreateServiceMutation()
  const updateMutation = useUpdateServiceMutation()
  const toggleMutation = useToggleServiceMutation()

  const isTableCapacity = isTableCapacityBusiness(businessQuery.data)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingService, setEditingService] = useState<AdminService | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const openCreateDialog = () => {
    setEditingService(null)
    setDialogOpen(true)
  }

  const openEditDialog = (service: AdminService) => {
    setEditingService(service)
    setDialogOpen(true)
  }

  const handleSubmitForm = async (values: ServiceFormValues) => {
    const payload = {
      nama_layanan: values.nama_layanan,
      harga: values.harga,
      durasi_menit: values.durasi_menit,
      is_active: values.is_active,
      ...(isTableCapacity
        ? {
            total_tables: values.total_tables ?? 1,
            max_guests: values.max_guests ?? null,
          }
        : {}),
    }
    if (editingService) {
      await updateMutation.mutateAsync({
        id: editingService.id,
        payload,
      })
      toast.success('Layanan berhasil diperbarui.')
    } else {
      await createMutation.mutateAsync(payload)
      toast.success('Layanan baru berhasil ditambahkan.')
    }
  }

  const handleToggle = async (service: AdminService) => {
    setTogglingId(service.id)
    try {
      const updated = await toggleMutation.mutateAsync(service.id)
      toast.success(
        updated.is_active
          ? `Layanan "${updated.nama_layanan}" diaktifkan.`
          : `Layanan "${updated.nama_layanan}" dinonaktifkan.`,
      )
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error))
    } finally {
      setTogglingId(null)
    }
  }

  const services = servicesQuery.data ?? []
  const activeCount = services.filter((service) => service.is_active).length

  return (
    <div className="siram-v4 space-y-5">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-[28px] leading-tight font-bold tracking-tight text-[#1B241C] sm:text-3xl">
            Layanan
          </h1>
          <p className="text-sm text-[#6F675C]">
            {servicesQuery.isSuccess
              ? `${activeCount} ${isTableCapacity ? 'meja' : 'layanan'} aktif`
              : 'Tambah, ubah, atau nonaktifkan layanan usaha Anda.'}
          </p>
        </div>

        <Button
          type="button"
          onClick={openCreateDialog}
          className="min-h-11 justify-center rounded-full bg-[#123524] px-6 text-center text-sm font-semibold text-white hover:bg-[#123524]/90"
        >
          Tambah layanan
        </Button>
      </div>

      {servicesQuery.isLoading ? (
        <LoadingSkeleton variant="list" count={4} label="Memuat daftar layanan..." />
      ) : servicesQuery.isError ? (
        <ErrorState
          title="Gagal memuat layanan"
          message={getFriendlyErrorMessage(servicesQuery.error)}
          onRetry={() => {
            void servicesQuery.refetch()
          }}
        />
      ) : services.length === 0 ? (
        <EmptyState
          icon={<LayoutGridIcon className="size-6" aria-hidden="true" />}
          title="Belum ada layanan"
          description="Tambahkan layanan pertama agar pelanggan dapat mulai melakukan booking."
          action={
            <Button
              type="button"
              onClick={openCreateDialog}
              className="min-h-11 justify-center rounded-full bg-[#123524] px-6 text-center text-sm font-semibold text-white hover:bg-[#123524]/90"
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              Tambah layanan
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {services.map((service) => {
            const isToggling = togglingId === service.id
            return (
              <Card
                key={service.id}
                className={cn(
                  'gap-0 rounded-[20px] border border-[#E4DCCF] bg-[#FFFCF7] py-0 shadow-none',
                  !service.is_active && 'bg-[#FAF6EE]',
                )}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h2
                        className={cn(
                          'text-base leading-snug font-bold text-[#1B241C]',
                          !service.is_active && 'text-[#6F675C]',
                        )}
                      >
                        {service.nama_layanan}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <PriceTag
                          amount={service.harga}
                          className={cn(
                            'font-bold',
                            service.is_active ? 'text-[#0B7A3E]' : 'text-[#6F675C]',
                          )}
                        />
                        {isTableCapacity && typeof service.total_tables === 'number' ? (
                          <span className="text-[#6F675C] tabular-nums">
                            {service.total_tables} meja
                            {typeof service.max_guests === 'number'
                              ? ` · maks. ${service.max_guests} tamu`
                              : ''}
                          </span>
                        ) : (
                          <span className="text-[#6F675C] tabular-nums">
                            {formatDurasi(service.durasi_menit)}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditDialog(service)}
                      aria-label={`Edit ${service.nama_layanan}`}
                      className="-my-2 inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-2 text-center text-sm font-semibold text-[#0B7A3E] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0B7A3E]"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <Badge
                      variant={service.is_active ? 'default' : 'secondary'}
                      className={cn(
                        'min-h-7 justify-center rounded-full px-4 text-center text-xs font-semibold',
                        service.is_active
                          ? 'border-0 bg-[#123524] text-white'
                          : 'border border-[#E4DCCF] bg-[#EBE4D8] text-[#6F675C]',
                      )}
                    >
                      {service.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>

                    <Switch
                      aria-label={`Status aktif ${service.nama_layanan}`}
                      checked={service.is_active}
                      disabled={isToggling}
                      onCheckedChange={() => {
                        void handleToggle(service)
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <ServiceFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        service={editingService}
        isTableCapacity={isTableCapacity}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmitValues={handleSubmitForm}
      />
    </div>
  )
}
