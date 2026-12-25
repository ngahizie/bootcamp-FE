import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function HomePage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold tracking-tight">Reservasi &amp; Antrean UMKM</h1>
      <p className="text-muted-foreground text-sm">
        Pilih halaman demo usaha atau masuk ke dashboard pemilik usaha.
      </p>
      <div className="flex w-full flex-col gap-2">
        <Button asChild className="h-11 w-full">
          <Link to="/pangkas-rapi-studio">Lihat Profil Pangkas Rapi Studio</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 w-full">
          <Link to="/admin/login">Masuk Dashboard Admin</Link>
        </Button>
      </div>
    </main>
  )
}
