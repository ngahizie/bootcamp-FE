import type { CSSProperties, ReactNode } from 'react'
import { ClipboardListIcon, LogOutIcon, ScissorsIcon, SettingsIcon, StoreIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

export type AdminNavTab = 'antrean' | 'layanan' | 'pengaturan'

export interface AdminLayoutProps {
  businessName: string
  title?: string
  activeTab: AdminNavTab
  onNavigate: (tab: AdminNavTab) => void
  onLogout: () => void
  headerAction?: ReactNode
  accentColor?: string
  children: ReactNode
  className?: string
}

const NAV_ITEMS: ReadonlyArray<{
  id: AdminNavTab
  label: string
  icon: typeof ClipboardListIcon
}> = [
  { id: 'antrean', label: 'Antrean', icon: ClipboardListIcon },
  { id: 'layanan', label: 'Layanan', icon: ScissorsIcon },
  { id: 'pengaturan', label: 'Pengaturan', icon: SettingsIcon },
]

export function AdminLayout({
  businessName,
  title,
  activeTab,
  onNavigate,
  onLogout,
  headerAction,
  accentColor,
  children,
  className,
}: AdminLayoutProps) {
  const accentStyle: CSSProperties | undefined = accentColor
    ? ({ '--brand-accent': accentColor } as CSSProperties)
    : undefined

  return (
    <div style={accentStyle} className="bg-background text-foreground flex min-h-svh flex-col">
      <header className="border-border bg-card border-b shadow-2xs">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="bg-brand-accent text-brand-accent-foreground flex size-11 shrink-0 items-center justify-center rounded-2xl shadow-xs">
                <StoreIcon className="size-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="bg-brand-accent/10 text-brand-accent rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase">
                    SIRAM Pemilik
                  </span>
                  <p className="text-muted-foreground truncate text-xs font-medium">
                    {businessName}
                  </p>
                </div>
                <p className="text-foreground truncate text-base font-bold tracking-tight sm:text-lg">
                  {title ?? NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'Admin'}
                </p>
              </div>
            </div>
            {headerAction ? <div className="shrink-0 md:hidden">{headerAction}</div> : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
            {headerAction ? <div className="hidden shrink-0 md:block">{headerAction}</div> : null}

            <nav
              aria-label="Navigasi admin"
              className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 md:w-auto md:pb-0"
            >
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onNavigate(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 sm:gap-2 sm:px-3.5 sm:text-sm',
                      isActive
                        ? 'bg-brand-accent text-brand-accent-foreground shadow-xs'
                        : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                )
              })}
              <button
                type="button"
                onClick={onLogout}
                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 sm:gap-2 sm:px-3.5 sm:text-sm"
              >
                <LogOutIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main className={cn('mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8', className)}>
        {children}
      </main>
    </div>
  )
}
