import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  getPublicBusinesses,
  queryKeys,
  type PublicDirectoryParams,
  type PublicDirectoryResponse,
} from '@/api'

export function usePublicBusinessesQuery(
  params: PublicDirectoryParams,
  options?: { enabled?: boolean },
) {
  return useQuery<PublicDirectoryResponse>({
    queryKey: queryKeys.publicBusinesses(params),
    queryFn: () => getPublicBusinesses(params),
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
}
