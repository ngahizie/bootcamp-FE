import { ClockIcon } from 'lucide-react'
import type { Service } from '@/api/types'
import { PriceTag } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatDurasi } from '@/lib/format'

export interface ServiceListCardProps {
  service: Service
  bookingHref: string
}

export function ServiceListCard({ service, bookingHref }: ServiceListCardProps) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-foreground text-base leading-snug font-semibold">
            {service.nama_layanan}
          </h3>
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <PriceTag amount={service.harga} className="text-foreground" />
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="size-3.5 shrink-0" aria-hidden="true" />
              {formatDurasi(service.durasi_menit)}
            </span>
          </div>
        </div>
        <Button
          asChild
          className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 w-full shrink-0 sm:w-auto"
        >
          <a href={bookingHref}>Booking</a>
        </Button>
      </CardContent>
    </Card>
  )
}
