import { apiRequest } from './client'

export interface CustomerProfile {
  id: string
  nama: string
  email: string
  telepon: string
  provider?: 'local' | 'google'
}

export interface CustomerLoginRequest {
  identifier: string
  password: string
}

export interface CustomerRegisterRequest {
  nama: string
  email: string
  telepon: string
  password: string
}

export interface CustomerGoogleAuthRequest {
  code: string
  redirect_uri?: string
}

export interface CustomerUpdateProfileRequest {
  nama: string
  email: string
  telepon: string
}

export interface CustomerAuthResponse {
  customer: CustomerProfile
}

export interface CustomerLogoutResponse {
  message: string
}

export function loginCustomer(payload: CustomerLoginRequest): Promise<CustomerAuthResponse> {
  return apiRequest<CustomerAuthResponse>('/public/customers/login', {
    method: 'POST',
    body: payload,
  })
}

export function registerCustomer(payload: CustomerRegisterRequest): Promise<CustomerAuthResponse> {
  return apiRequest<CustomerAuthResponse>('/public/customers/register', {
    method: 'POST',
    body: payload,
  })
}

export function loginCustomerWithGoogle(
  payload: CustomerGoogleAuthRequest,
): Promise<CustomerAuthResponse> {
  return apiRequest<CustomerAuthResponse>('/public/customers/google', {
    method: 'POST',
    body: payload,
  })
}

export function getCustomerMe(): Promise<CustomerAuthResponse> {
  return apiRequest<CustomerAuthResponse>('/public/customers/me')
}

export function updateCustomerProfile(
  payload: CustomerUpdateProfileRequest,
): Promise<CustomerAuthResponse> {
  return apiRequest<CustomerAuthResponse>('/public/customers/me', {
    method: 'PATCH',
    body: payload,
  })
}

export function logoutCustomer(): Promise<CustomerLogoutResponse> {
  return apiRequest<CustomerLogoutResponse>('/public/customers/logout', {
    method: 'POST',
  })
}

export function buildGoogleOAuthUrl(): string | null {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  if (!clientId || typeof window === 'undefined') {
    return null
  }
  const redirectUri = `${window.location.origin}/auth/google/callback`
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}
