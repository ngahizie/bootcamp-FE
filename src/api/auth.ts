import { apiRequest } from './client'
import type { AuthMeResponse, LoginRequest, LoginResponse, LogoutResponse } from './types'

export function loginAdmin(payload: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: payload,
  })
}

export function getAuthMe(): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/auth/me')
}

export function logoutAdmin(): Promise<LogoutResponse> {
  return apiRequest<LogoutResponse>('/auth/logout', {
    method: 'POST',
  })
}
