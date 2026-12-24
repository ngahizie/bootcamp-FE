import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'

export function BusinessProfilePage() {
  const { slug } = useParams<{ slug: string }>()

  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-4 p-6">
      <p className="text-muted-foreground text-xs font-medium uppercase">Placeholder FE-07</p>
      <h1 className="text-2xl font-bold tracking-tight">Profil Usaha: {slug}</h1>
      <p className="text-muted-foreground text-sm">
        Halaman profil usaha dan daftar layanan akan diimplementasikan di issue #7.
      </p>
      <Button asChild className="h-11 w-fit">
        <Link to={`/${slug ?? ''}/book`}>Booking Sekarang</Link>
      </Button>
    </main>
  )
}
