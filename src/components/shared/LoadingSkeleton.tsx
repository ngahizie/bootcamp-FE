import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export interface LoadingSkeletonProps {
  variant?: 'card' | 'list' | 'page'
  count?: number
  label?: string
  className?: string
}

export function LoadingSkeleton({
  variant = 'list',
  count = 3,
  label = 'Memuat konten...',
  className,
}: LoadingSkeletonProps) {
  return (
    <div role="status" aria-label={label} className={cn('space-y-3', className)}>
      {variant === 'page' ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-28 w-full rounded-xl" />
          <div className="space-y-3">
            {Array.from({ length: count }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        </div>
      ) : variant === 'card' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: count }).map((_, index) => (
            <div key={index} className="space-y-3 rounded-xl border p-4">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        </div>
      ) : (
        Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-3 rounded-xl border p-4"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3.5 w-3/4" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        ))
      )}
      <span className="sr-only">{label}</span>
    </div>
  )
}
