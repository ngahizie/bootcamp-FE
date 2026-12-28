import { useQuery } from '@tanstack/react-query'
import { getBusinessBySlug, isApiError, queryKeys } from '@/api'

export function useBusinessQuery(
  slug: string,
  options?: { staleTime?: number; enabled?: boolean },
) {
  const normalizedSlug = slug.trim()

  return useQuery({
    queryKey: queryKeys.business(normalizedSlug),
    queryFn: () => getBusinessBySlug(normalizedSlug),
    enabled: (options?.enabled ?? true) && normalizedSlug.length > 0,
    staleTime: options?.staleTime,
    retry: (failureCount, error) => {
      if (isApiError(error) && error.status === 404) {
        return false
      }
      return failureCount < 1
    },
  })
}
