import type { CSSProperties, ReactNode } from 'react'
import { ClipboardListIcon, LogOutIcon, ScissorsIcon, SettingsIcon } from 'lucide-react'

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
      <header className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex min-h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="min-w-0">
            <p className="text-muted-foreground truncate text-xs font-medium">{businessName}</p>
            <p className="text-foreground truncate text-base font-bold tracking-tight">
              {title ?? NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'Admin'}
            </p>
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </div>
      </header>

      <main className={cn('mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-24 sm:px-6', className)}>
        {children}
      </main>

      <nav
        aria-label="Navigasi admin"
        className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/85 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <div className="mx-auto grid w-full max-w-5xl grid-cols-4 px-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'focus-visible:ring-ring flex min-h-14 min-w-11 flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset',
                  isActive
                    ? 'text-brand-accent'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={onLogout}
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-ring flex min-h-14 min-w-11 flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset"
          >
            <LogOutIcon className="size-5 shrink-0" aria-hidden="true" />
            <span className="truncate">Keluar</span>
          </button>
        </div>
      </nav>
    </div>
  )
}
