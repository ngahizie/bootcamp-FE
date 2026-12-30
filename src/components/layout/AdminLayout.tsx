import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export type AdminNavTab = 'antrean' | 'layanan' | 'pengaturan'

export interface AdminLayoutProps {
  businessName: string
  activeTab: AdminNavTab
  onNavigate: (tab: AdminNavTab) => void
  onLogout: () => void
  children: ReactNode
  className?: string
}

const NAV_ITEMS: ReadonlyArray<{
  id: AdminNavTab
  label: string
}> = [
  { id: 'antrean', label: 'Antrean' },
  { id: 'layanan', label: 'Layanan' },
  { id: 'pengaturan', label: 'Pengaturan' },
]

export function AdminLayout({
  businessName,
  activeTab,
  onNavigate,
  onLogout,
  children,
  className,
}: AdminLayoutProps) {
  return (
    <div className="siram-v4 flex min-h-svh flex-col">
      <header className="border-b border-[#E4DCCF] bg-[#F3EFE6] md:bg-[#FFFCF7]">
        <div className="mx-auto grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-3 px-4 py-4 md:flex md:items-center md:justify-between md:px-8 md:py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0B7A3E]">SIRAM Pemilik</p>
            <p className="truncate text-base font-bold tracking-tight text-[#1B241C]">
              {businessName}
            </p>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-11 items-center justify-center self-center px-1 text-center text-sm font-medium text-[#6F675C] outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A3E] md:order-3"
          >
            Keluar
          </button>

          <nav
            aria-label="Navigasi admin"
            className="col-span-2 flex flex-wrap items-center gap-2 md:order-2 md:ml-auto md:flex-nowrap"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const isActive = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-11 items-center justify-center rounded-full px-4 py-2 text-center text-sm font-semibold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A3E]',
                    isActive
                      ? 'bg-[#123524] text-white'
                      : 'border border-[#E4DCCF] bg-[#FFFCF7] text-[#1B241C]',
                  )}
                >
                  {label}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      <main className={cn('mx-auto w-full flex-1 px-4 py-4 md:px-8 md:py-6', className)}>
        {children}
      </main>
    </div>
  )
}
