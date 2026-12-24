import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'

export function TicketPage() {
  const { kode } = useParams<{ kode: string }>()

  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-4 p-6">
      <p className="text-muted-foreground text-xs font-medium uppercase">Placeholder FE-09</p>
      <h1 className="text-2xl font-bold tracking-tight">Tiket Antrean: #{kode}</h1>
      <p className="text-muted-foreground text-sm">
        Detail tiket dan pembaruan status antrean otomatis akan diimplementasikan di issue #9.
      </p>
      <Button asChild variant="outline" className="h-11 w-fit">
        <Link to="/">Ke Beranda</Link>
      </Button>
    </main>
  )
}
