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
      <header className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex min-h-14 w-full max-w-lg items-center justify-between gap-3 px-4 py-2">
          <div className="min-w-0">
            <p className="text-foreground truncate text-base font-bold tracking-tight">
              {businessName}
            </p>
            {subtitle ? <p className="text-muted-foreground truncate text-xs">{subtitle}</p> : null}
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </div>
      </header>

      <main className={cn('mx-auto w-full max-w-lg flex-1 px-4 py-5', className)}>{children}</main>

      {footer ? (
        <footer className="border-border bg-background border-t">
          <div className="mx-auto w-full max-w-lg px-4 py-4">{footer}</div>
        </footer>
      ) : null}
    </div>
  )
}
