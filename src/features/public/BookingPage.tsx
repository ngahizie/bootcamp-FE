import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'

export function BookingPage() {
  const { slug } = useParams<{ slug: string }>()

  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-4 p-6">
      <p className="text-muted-foreground text-xs font-medium uppercase">Placeholder FE-08</p>
      <h1 className="text-2xl font-bold tracking-tight">Form Booking: {slug}</h1>
      <p className="text-muted-foreground text-sm">
        Alur pilih layanan, tanggal, slot, dan form booking akan diimplementasikan di issue #8.
      </p>
      <Button asChild variant="outline" className="h-11 w-fit">
        <Link to={`/${slug ?? ''}`}>Kembali ke Profil Usaha</Link>
      </Button>
    </main>
  )
}
