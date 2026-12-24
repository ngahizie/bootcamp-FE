import { formatRupiah } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface PriceTagProps {
  amount: number
  className?: string
}

export function PriceTag({ amount, className }: PriceTagProps) {
  return (
    <span className={cn('text-foreground font-semibold tabular-nums', className)}>
      {formatRupiah(amount)}
    </span>
  )
}
