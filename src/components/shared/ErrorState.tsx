import { AlertCircleIcon, RefreshCwIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface ErrorStateProps {
  title?: string
  message?: string
  retryLabel?: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({
  title = 'Terjadi kesalahan',
  message = 'Gagal memuat data. Silakan coba beberapa saat lagi.',
  retryLabel = 'Coba lagi',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'border-destructive/30 bg-destructive/5 flex flex-col items-center justify-center rounded-xl border px-6 py-10 text-center',
        className,
      )}
    >
      <div className="bg-destructive/10 text-destructive mb-3 flex size-12 items-center justify-center rounded-full">
        <AlertCircleIcon className="size-6" aria-hidden="true" />
      </div>
      <h3 className="text-foreground text-base font-semibold">{title}</h3>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">{message}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          className="mt-4 min-h-11 min-w-11 gap-2"
        >
          <RefreshCwIcon className="size-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  )
}
