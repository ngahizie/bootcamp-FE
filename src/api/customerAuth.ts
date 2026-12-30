import { apiRequest } from './client'

export interface CustomerProfile {
  id: string
  nama: string
  email: string
  telepon: string | null
  kota?: string
  provider?: 'local' | 'google'
  is_new_user?: boolean
  needs_profile_completion?: boolean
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
  kota?: string
}

export interface CustomerAuthResponse {
  customer: CustomerProfile
}

export interface CustomerRegisterResponse {
  message: string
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

export function registerCustomer(
  payload: CustomerRegisterRequest,
): Promise<CustomerRegisterResponse> {
  return apiRequest<CustomerRegisterResponse>('/public/customers/register', {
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

const GOOGLE_OAUTH_STATE_KEY = 'siram_google_oauth_state_v1'

export function createGoogleOAuthState(): string {
  const randomState =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(GOOGLE_OAUTH_STATE_KEY, randomState)
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
  }
  return randomState
}

export function verifyGoogleOAuthState(incomingState: string | null): boolean {
  if (!incomingState || typeof window === 'undefined') {
    return false
  }
  try {
    const savedState = window.sessionStorage.getItem(GOOGLE_OAUTH_STATE_KEY)
    window.sessionStorage.removeItem(GOOGLE_OAUTH_STATE_KEY)
    return Boolean(savedState) && savedState === incomingState
  } catch {
    return false
  }
}

export function buildGoogleOAuthUrl(): string | null {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  if (!clientId || typeof window === 'undefined') {
    return null
  }
  const state = createGoogleOAuthState()
  const redirectUri = `${window.location.origin}/auth/google/callback`
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}
