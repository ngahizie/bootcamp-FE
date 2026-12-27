import { RefreshCwIcon, SearchXIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getFriendlyErrorMessage, isApiError } from '@/api'
import { PublicLayout } from '@/components/layout'
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { isTerminalStatus } from '@/lib/status'
import { cn } from '@/lib/utils'
import { TicketCard } from './TicketCard'
import { normalizeTicketCode, useTicketQuery } from './useTicketQuery'

export interface TicketPageProps {
  /**
   * Kode booking dari route param `/ticket/:kode`.
   * Jika tidak diberikan, akan dibaca dari `window.location.pathname`.
   */
  kode?: string
}

function extractCodeFromPathname(): string {
  if (typeof window === 'undefined') {
    return ''
  }
  const match = /^\/(?:ticket|tiket)\/([^/]+)/i.exec(window.location.pathname)
  return match ? decodeURIComponent(match[1]) : ''
}

function formatUpdatedAgo(secondsAgo: number): string {
  if (secondsAgo < 2) {
    return 'Diperbarui baru saja'
  }
  if (secondsAgo < 60) {
    return `Diperbarui ${secondsAgo} detik lalu`
  }
  const minutes = Math.floor(secondsAgo / 60)
  return `Diperbarui ${minutes} menit lalu`
}

export function TicketPage({ kode: propKode }: TicketPageProps) {
  const resolvedCode = normalizeTicketCode(propKode ?? extractCodeFromPathname())
  const {
    data: ticket,
    isPending,
    isFetching,
    isError,
    error,
    dataUpdatedAt,
    refetch,
  } = useTicketQuery(resolvedCode)

  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!dataUpdatedAt) {
      return
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1_000)
    return () => window.clearInterval(timer)
  }, [dataUpdatedAt])

  const isNotFound =
    resolvedCode.length === 0 ||
    (isApiError(error) && (error.status === 404 || error.code === 'NOT_FOUND'))

  const isTerminal = ticket ? isTerminalStatus(ticket.status) : false
  const secondsAgo = dataUpdatedAt > 0 ? Math.max(0, Math.floor((nowMs - dataUpdatedAt) / 1000)) : 0

  const headerName = ticket?.business.nama_usaha ?? 'Tiket Antrean'
  const headerSubtitle = ticket ? `Kode #${ticket.kode_booking}` : 'Status Reservasi'

  const footerContent = ticket ? (
    <div className="flex flex-col gap-2 print:hidden">
      <Button asChild className="min-h-11 w-full">
        <Link to={`/${encodeURIComponent(ticket.business.slug)}/book`}>Pesan Jadwal Lain</Link>
      </Button>
      <Button asChild variant="ghost" className="min-h-11 w-full">
        <Link to={`/${encodeURIComponent(ticket.business.slug)}`}>Lihat Profil Usaha</Link>
      </Button>
    </div>
  ) : undefined

  return (
    <PublicLayout businessName={headerName} subtitle={headerSubtitle} footer={footerContent}>
      {isPending && resolvedCode.length > 0 ? (
        <LoadingSkeleton variant="page" count={2} label="Memuat detail tiket..." />
      ) : isNotFound ? (
        <EmptyState
          icon={<SearchXIcon className="size-6" aria-hidden="true" />}
          title="Tiket tidak ditemukan"
          description={
            resolvedCode
              ? `Kode booking #${resolvedCode} tidak ditemukan atau sudah tidak berlaku. Periksa kembali tautan tiket Anda.`
              : 'Kode booking tidak valid. Periksa kembali tautan tiket Anda.'
          }
          action={
            <Button asChild variant="outline" className="min-h-11">
              <Link to="/">Kembali ke Beranda</Link>
            </Button>
          }
        />
      ) : isError ? (
        <ErrorState
          title="Gagal memuat tiket"
          message={getFriendlyErrorMessage(error)}
          onRetry={() => {
            void refetch()
          }}
        />
      ) : ticket ? (
        <div className="mx-auto w-full max-w-xl space-y-4">
          {/* Bar indikator polling & refresh manual */}
          <div className="border-border bg-muted/40 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs print:hidden">
            <div className="min-w-0 space-y-0.5" aria-live="polite">
              <p data-testid="last-updated" className="text-foreground font-medium">
                {formatUpdatedAgo(secondsAgo)}
              </p>
              <p className="text-muted-foreground">
                {isTerminal
                  ? 'Status sudah final — pembaruan otomatis dihentikan.'
                  : 'Status diperbarui otomatis setiap 15 detik.'}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void refetch()
              }}
              disabled={isFetching}
              aria-label="Perbarui status tiket"
              className="min-h-11 shrink-0 gap-1.5"
            >
              <RefreshCwIcon
                className={cn('size-3.5', isFetching && 'animate-spin')}
                aria-hidden="true"
              />
              Perbarui
            </Button>
          </div>

          <TicketCard ticket={ticket} />
        </div>
      ) : null}
    </PublicLayout>
  )
}
