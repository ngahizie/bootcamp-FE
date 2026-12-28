import { Link } from 'react-router'
import { StatusBadge } from '@/components/shared'
import type { BookingStatus } from '@/api'
import { cn } from '@/lib/utils'

export interface V4TicketStubProps {
  kode: string
  namaUsaha: string
  detail: string
  status: string
  queueNumber?: number | null
  href: string
  testId?: string
}

function isKnownStatus(status: string): status is BookingStatus {
  return (
    status === 'menunggu' ||
    status === 'sedang_dilayani' ||
    status === 'selesai' ||
    status === 'batal'
  )
}

export function V4TicketStub({
  kode,
  namaUsaha,
  detail,
  status,
  queueNumber,
  href,
  testId,
}: V4TicketStubProps) {
  const active = status === 'menunggu' || status === 'sedang_dilayani'
  return (
    <Link to={href} data-testid={testId} className="v4-card flex overflow-hidden">
      <div
        className={cn(
          'flex w-[4.6rem] shrink-0 flex-col items-center justify-center px-2 py-4 text-center',
          active ? 'bg-[#123524] text-white' : 'bg-[#EBE4D8] text-[#6F675C]',
        )}
      >
        <span className="text-[9px] font-bold tracking-[0.14em]">ANTREAN</span>
        <span className="mt-1 text-2xl font-extrabold tabular-nums">
          {active && queueNumber ? queueNumber : '—'}
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-1 px-3.5 py-3">
        <div className="flex items-start justify-between gap-2">
          <p className="font-mono text-xs font-bold tracking-wide text-[#6F675C]">{kode}</p>
          {isKnownStatus(status) ? (
            <StatusBadge status={status} className="px-2 py-0.5 text-[10px]" />
          ) : (
            <span className="text-[10px] font-semibold text-[#6F675C]">{status}</span>
          )}
        </div>
        <p className="truncate text-sm font-extrabold">{namaUsaha}</p>
        <p className="truncate text-xs text-[#6F675C]">{detail}</p>
      </div>
    </Link>
  )
}
