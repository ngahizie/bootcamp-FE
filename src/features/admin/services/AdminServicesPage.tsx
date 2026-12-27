import { useQuery } from '@tanstack/react-query'
import {
  ArmchairIcon,
  ClockIcon,
  LayoutGridIcon,
  PencilIcon,
  PlusIcon,
  UsersIcon,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { getAdminBusiness, getFriendlyErrorMessage, queryKeys } from '@/api'
import type { AdminService } from '@/api/types'
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader, PriceTag } from '@/components/shared'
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
    <div className="space-y-5">
      <PageHeader
        title="Manajemen Layanan"
        description={
          servicesQuery.isSuccess
            ? `${activeCount} aktif dari ${services.length} total layanan`
            : 'Tambah, ubah, atau nonaktifkan layanan usaha Anda.'
        }
        actions={
          <Button
            type="button"
            onClick={openCreateDialog}
            className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11"
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            Tambah Layanan
          </Button>
        }
      />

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
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11"
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              Tambah Layanan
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
                className={cn('gap-0 py-0', !service.is_active && 'bg-muted/30')}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        className={cn(
                          'text-foreground text-base font-semibold',
                          !service.is_active && 'text-muted-foreground',
                        )}
                      >
                        {service.nama_layanan}
                      </h2>
                      {!service.is_active ? (
                        <Badge variant="secondary" className="text-xs">
                          Nonaktif
                        </Badge>
                      ) : null}
                    </div>
                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <PriceTag
                        amount={service.harga}
                        className={service.is_active ? 'text-foreground' : 'text-muted-foreground'}
                      />
                      {isTableCapacity && typeof service.total_tables === 'number' ? (
                        <>
                          <span className="inline-flex items-center gap-1">
                            <ArmchairIcon className="size-3.5 shrink-0" aria-hidden="true" />
                            {service.total_tables} meja
                          </span>
                          {typeof service.max_guests === 'number' ? (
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

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="flex items-center gap-2">
                      <Switch
                        aria-label={`Status aktif ${service.nama_layanan}`}
                        checked={service.is_active}
                        disabled={isToggling}
                        onCheckedChange={() => {
                          void handleToggle(service)
                        }}
                      />
                      <span className="text-muted-foreground text-xs">
                        {service.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditDialog(service)}
                      aria-label={`Edit ${service.nama_layanan}`}
                      className="min-h-11 gap-1.5"
                    >
                      <PencilIcon className="size-4" aria-hidden="true" />
                      Edit
                    </Button>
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
