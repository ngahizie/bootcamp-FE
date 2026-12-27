import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, type ReactNode } from 'react'
import {
  getAuthMe,
  isApiError,
  loginAdmin,
  logoutAdmin,
  queryKeys,
  setUnauthorizedHandler,
  type AuthMeResponse,
  type LoginRequest,
  type LoginResponse,
} from '@/api'
import { AuthContext, type AuthContextValue } from './AuthContext'

export interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient()

  const { data, isPending } = useQuery<AuthMeResponse | null>({
    queryKey: queryKeys.authMe,
    queryFn: async () => {
      try {
        return await getAuthMe()
      } catch (error) {
        if (isApiError(error) && error.status === 401) {
          return null
        }
        throw error
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  })

  const clearSession = useCallback(() => {
    queryClient.setQueryData(queryKeys.authMe, null)
    queryClient.removeQueries({ queryKey: ['admin'] })
  }, [queryClient])

  useEffect(() => {
    setUnauthorizedHandler(clearSession)
    return () => {
      setUnauthorizedHandler(null)
    }
  }, [clearSession])

  const login = useCallback(
    async (payload: LoginRequest): Promise<LoginResponse> => {
      const response = await loginAdmin(payload)
      queryClient.setQueryData<AuthMeResponse>(queryKeys.authMe, {
        user: response.user,
        business: {
          id: response.user.business_id,
          slug: '',
          nama_usaha: response.user.nama_usaha,
        },
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.authMe })
      return response
    },
    [queryClient],
  )

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutAdmin().catch(() => undefined)
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value: AuthContextValue = {
    user: data?.user ?? null,
    business: data?.business ?? null,
    isLoading: isPending,
    isAuthenticated: Boolean(data?.user),
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
