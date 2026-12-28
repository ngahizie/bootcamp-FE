import { apiRequest } from './client'
import type {
  AuthMeResponse,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  PartnerRegisterRequest,
  PartnerRegisterResponse,
} from './types'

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

export function isPartnerRegisterEnabled(): boolean {
  return import.meta.env.MODE === 'test' || import.meta.env.VITE_USE_MOCK === 'true'
}

export function registerPartner(payload: PartnerRegisterRequest): Promise<PartnerRegisterResponse> {
  return apiRequest<PartnerRegisterResponse>('/auth/register', {
    method: 'POST',
    body: payload,
  })
}
