import { ClockIcon, SparklesIcon, UsersIcon, UtensilsIcon } from 'lucide-react'
import type { Service } from '@/api/types'
import { PriceTag } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatDurasi } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface ServiceListCardProps {
  service: Service
  bookingHref: string
  isTableCapacity?: boolean
}

export function ServiceListCard({
  service,
  bookingHref,
  isTableCapacity = false,
}: ServiceListCardProps) {
  const totalTables = service.total_tables
  const availableTables = service.available_tables ?? totalTables
  const isTablesFull = isTableCapacity && availableTables !== undefined && availableTables <= 0

  return (
    <Card className="hover:border-brand-accent/50 group gap-0 rounded-2xl py-0 shadow-xs transition-all hover:shadow-sm">
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="bg-brand-accent/10 text-brand-accent mt-0.5 hidden size-10 shrink-0 items-center justify-center rounded-xl sm:flex">
            {isTableCapacity ? (
              <UtensilsIcon className="size-4" aria-hidden="true" />
            ) : (
              <SparklesIcon className="size-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="text-foreground group-hover:text-brand-accent text-base leading-snug font-semibold transition-colors">
              {service.nama_layanan}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {service.harga === 0 ? (
                <span className="text-brand-accent font-bold">Gratis Reservasi</span>
              ) : (
                <PriceTag amount={service.harga} className="text-brand-accent font-bold" />
              )}
              {isTableCapacity && totalTables !== undefined ? (
                <>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs font-medium',
                      isTablesFull
                        ? 'border-destructive/30 bg-destructive/10 text-destructive'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700',
                    )}
                  >
                    {isTablesFull ? 'Penuh' : `Tersisa ${availableTables} dari ${totalTables} meja`}
                  </Badge>
                  {service.max_guests ? (
                    <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
                      <UsersIcon className="size-3 shrink-0" aria-hidden="true" />
                      Maks. {service.max_guests} tamu
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
                  <ClockIcon className="size-3 shrink-0" aria-hidden="true" />
                  {formatDurasi(service.durasi_menit)}
                </span>
              )}
            </div>
          </div>
        </div>
        {isTablesFull ? (
          <Button
            type="button"
            disabled
            className="min-h-11 w-full shrink-0 rounded-full px-6 font-semibold sm:w-auto"
          >
            Meja Penuh
          </Button>
        ) : (
          <Button
            asChild
            className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 w-full shrink-0 rounded-full px-6 font-semibold shadow-xs sm:w-auto"
          >
            <a href={bookingHref}>Booking</a>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
