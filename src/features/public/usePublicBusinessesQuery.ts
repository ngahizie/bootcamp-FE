import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  getPublicBusinesses,
  queryKeys,
  type PublicDirectoryParams,
  type PublicDirectoryResponse,
} from '@/api'

export function usePublicBusinessesQuery(params: PublicDirectoryParams) {
  return useQuery<PublicDirectoryResponse>({
    queryKey: queryKeys.publicBusinesses(params),
    queryFn: () => getPublicBusinesses(params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
}
