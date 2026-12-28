import { useQuery } from '@tanstack/react-query'
import { getAvailableSlots, isApiError, queryKeys } from '@/api'

export function useSlotsQuery(
  slug: string,
  serviceId: string,
  date: string,
  options?: { staleTime?: number; enabled?: boolean },
) {
  const normalizedSlug = slug.trim()
  const enabled =
    (options?.enabled ?? true) &&
    normalizedSlug.length > 0 &&
    serviceId.length > 0 &&
    date.length > 0

  return useQuery({
    queryKey: queryKeys.slots(normalizedSlug, serviceId, date),
    queryFn: () => getAvailableSlots(normalizedSlug, serviceId, date),
    enabled,
    staleTime: options?.staleTime ?? 0,
    retry: (failureCount, error) => {
      if (isApiError(error) && error.status === 404) {
        return false
      }
      return failureCount < 1
    },
  })
}
