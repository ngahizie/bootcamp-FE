import type { DailySummary } from '@/api'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface BookingSummaryCardsProps {
  summary: DailySummary
}

interface SummaryCardItem {
  key: keyof DailySummary
  label: string
  accentClass: string
}

const SUMMARY_ITEMS: ReadonlyArray<SummaryCardItem> = [
  {
    key: 'total',
    label: 'Total Antrean',
    accentClass: 'text-foreground',
  },
  {
    key: 'menunggu',
    label: 'Menunggu',
    accentClass: 'text-amber-700 dark:text-amber-400',
  },
  {
    key: 'sedang_dilayani',
    label: 'Sedang Dilayani',
    accentClass: 'text-blue-700 dark:text-blue-400',
  },
  {
    key: 'selesai',
    label: 'Selesai',
    accentClass: 'text-emerald-700 dark:text-emerald-400',
  },
]

export function BookingSummaryCards({ summary }: BookingSummaryCardsProps) {
  return (
    <section
      aria-label="Ringkasan antrean harian"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {SUMMARY_ITEMS.map((item) => (
        <Card key={item.key} className="gap-0 py-0 shadow-xs">
          <CardContent className="p-3.5 sm:p-4">
            <p className="text-muted-foreground text-xs font-medium">{item.label}</p>
            <p
              data-testid={`summary-${item.key}`}
              className={cn(
                'mt-1 text-2xl font-bold tracking-tight tabular-nums',
                item.accentClass,
              )}
            >
              {summary[item.key]}
            </p>
          </CardContent>
        </Card>
      ))}
    </section>
  )
}
