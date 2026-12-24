import { createContext, useContext } from 'react'
import type { AuthMeResponse, AuthUser, LoginRequest, LoginResponse } from '@/api'

export interface AuthContextValue {
  user: AuthUser | null
  business: AuthMeResponse['business'] | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (payload: LoginRequest) => Promise<LoginResponse>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider')
  }
  return ctx
}
