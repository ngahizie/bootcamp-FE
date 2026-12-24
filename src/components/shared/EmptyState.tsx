import type { ReactNode } from 'react'
import { InboxIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface EmptyStateProps {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'border-border bg-muted/30 flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center',
        className,
      )}
    >
      <div className="bg-muted text-muted-foreground mb-3 flex size-12 items-center justify-center rounded-full">
        {icon ?? <InboxIcon className="size-6" aria-hidden="true" />}
      </div>
      <h3 className="text-foreground text-base font-semibold">{title}</h3>
      {description ? (
        <p className="text-muted-foreground mt-1 max-w-sm text-sm">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
