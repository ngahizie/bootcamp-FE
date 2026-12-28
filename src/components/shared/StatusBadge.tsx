import type { BookingStatus } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { BOOKING_STATUS_META } from '@/lib/status'
import { cn } from '@/lib/utils'

export interface StatusBadgeProps {
  status: BookingStatus
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const meta = BOOKING_STATUS_META[status] ?? {
    label: typeof status === 'string' && status.trim() ? status : 'Tidak diketahui',
    badgeClass: 'bg-muted text-muted-foreground border-border',
    dotClass: 'bg-muted-foreground',
  }

  return (
    <Badge
      variant="outline"
      data-status={status}
      className={cn('gap-1.5 border font-medium', meta.badgeClass, className)}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', meta.dotClass)} />
      {meta.label}
    </Badge>
  )
}
