import { Link } from 'react-router'
import { BrandLogo } from '@/components/shared'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <BrandLogo size="lg" />
      <p className="text-muted-foreground text-sm font-semibold">404</p>
      <h1 className="text-2xl font-bold tracking-tight">Halaman Tidak Ditemukan</h1>
      <p className="text-muted-foreground text-sm">
        Tautan yang Anda buka tidak tersedia atau sudah dipindahkan.
      </p>
      <Button asChild className="h-11">
        <Link to="/">Kembali ke Beranda</Link>
      </Button>
    </main>
  )
}
