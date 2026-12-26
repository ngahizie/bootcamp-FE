import { ArrowLeftIcon, StoreIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '@/lib/utils'

export interface PublicLayoutProps {
  businessName: string
  subtitle?: string
  headerAction?: ReactNode
  footer?: ReactNode
  accentColor?: string
  children: ReactNode
  className?: string
}

export function PublicLayout({
  businessName,
  subtitle,
  headerAction,
  footer,
  accentColor,
  children,
  className,
}: PublicLayoutProps) {
  const accentStyle: CSSProperties | undefined = accentColor
    ? ({ '--brand-accent': accentColor } as CSSProperties)
    : undefined

  return (
    <div style={accentStyle} className="bg-background text-foreground flex min-h-svh flex-col">
      <header className="border-border bg-card border-b">
        <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/"
              aria-label="Kembali ke beranda"
              className="bg-brand-accent/10 text-brand-accent hover:bg-brand-accent/20 focus-visible:ring-ring inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              <ArrowLeftIcon className="size-4" aria-hidden="true" />
            </a>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <StoreIcon className="text-brand-accent size-4 shrink-0" aria-hidden="true" />
                <p className="text-foreground truncate text-base font-bold tracking-tight sm:text-lg">
                  {businessName}
                </p>
              </div>
              {subtitle ? (
                <p className="text-muted-foreground truncate text-xs">{subtitle}</p>
              ) : null}
            </div>
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </div>
      </header>

      <main className={cn('mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8', className)}>
        {children}
      </main>

      {footer ? (
        <footer className="border-border bg-card border-t">
          <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:px-8">{footer}</div>
        </footer>
      ) : null}
    </div>
  )
}
