import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'

export interface AdminPlaceholderShellProps {
  title: string
  children: ReactNode
}

export function AdminPlaceholderShell({ title, children }: AdminPlaceholderShellProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
      void navigate('/admin/login', { replace: true })
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-3xl flex-col p-4 sm:p-6">
      <header className="border-border mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <p className="text-muted-foreground text-xs font-medium">
            {user?.nama_usaha ?? 'Dashboard Admin'} ({user?.email})
          </p>
          <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin">Antrean</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/services">Layanan</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/settings">Pengaturan</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Keluar...' : 'Keluar'}
          </Button>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  )
}
