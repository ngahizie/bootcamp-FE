import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { getTicketByCode, isApiError, queryKeys, type Ticket } from '@/api'
import { isTerminalStatus } from '@/lib/status'

export const TICKET_POLL_INTERVAL_MS = 15_000

export function normalizeTicketCode(rawCode: string | undefined): string {
  if (!rawCode) {
    return ''
  }
  return rawCode.trim().replace(/^#/, '').toUpperCase()
}

export function getTicketRefetchInterval(data: Ticket | undefined, error: unknown): number | false {
  if (data && isTerminalStatus(data.status)) {
    return false
  }
  if (isApiError(error) && error.status === 404) {
    return false
  }
  return TICKET_POLL_INTERVAL_MS
}

export function useTicketQuery(rawCode: string | undefined): UseQueryResult<Ticket> {
  const kode = normalizeTicketCode(rawCode)

  return useQuery<Ticket>({
    queryKey: queryKeys.ticket(kode),
    queryFn: () => getTicketByCode(kode),
    enabled: kode.length > 0,
    refetchInterval: (query) => getTicketRefetchInterval(query.state.data, query.state.error),
    refetchOnWindowFocus: true,
    staleTime: 5_000,
    retry: (failureCount, error) => {
      if (isApiError(error) && error.status >= 400 && error.status < 500) {
        return false
      }
      return failureCount < 2
    },
  })
}
