import type { ReactNode } from 'react'
import { ArrowLeftIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
  onBack?: () => void
  backLabel?: string
  className?: string
}

export function PageHeader({
  title,
  description,
  actions,
  onBack,
  backLabel = 'Kembali',
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="flex min-w-0 items-start gap-2">
        {onBack ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onBack}
            aria-label={backLabel}
            className="mt-0.5 min-h-11 min-w-11 shrink-0"
          >
            <ArrowLeftIcon className="size-5" aria-hidden="true" />
          </Button>
        ) : null}
        <div className="min-w-0">
          <h1 className="text-foreground text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
          {description ? <p className="text-muted-foreground mt-1 text-sm">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
