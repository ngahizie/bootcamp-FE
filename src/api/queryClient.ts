import { QueryClient } from '@tanstack/react-query'
import { isApiError } from './errors'

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < 2
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        refetchOnWindowFocus: true,
        staleTime: 10_000,
      },
      mutations: {
        retry: false,
      },
    },
  })
}
