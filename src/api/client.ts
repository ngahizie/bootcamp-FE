import { ApiError, ERROR_MESSAGES } from './errors'
import type { ApiEnvelope, ErrorCode } from './types'

export const DEFAULT_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null
let customerUnauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

export function setCustomerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  customerUnauthorizedHandler = handler
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  baseUrl?: string
  params?: Record<string, string | number | boolean | undefined | null>
}

function buildUrl(
  path: string,
  baseUrl: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `${normalizedBase}${normalizedPath}`

  if (!params) {
    return url
  }

  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value))
    }
  }

  const queryString = searchParams.toString()
  return queryString ? `${url}?${queryString}` : url
}

function parseRetryAfter(headers: Headers): number | undefined {
  const raw = headers.get('Retry-After')
  if (!raw) {
    return undefined
  }
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) {
    return null
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function isApiEnvelope(value: unknown): value is ApiEnvelope<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'success' in value &&
    typeof (value as { success: unknown }).success === 'boolean'
  )
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, baseUrl = DEFAULT_API_BASE_URL, params, headers: initHeaders, ...rest } = options
  const url = buildUrl(path, baseUrl, params)

  const headers = new Headers(initHeaders)
  let serializedBody: BodyInit | undefined

  if (body !== undefined) {
    if (body instanceof FormData || typeof body === 'string') {
      serializedBody = body
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
      }
      serializedBody = JSON.stringify(body)
    }
  }

  let response: Response
  try {
    response = await fetch(url, {
      ...rest,
      headers,
      body: serializedBody,
      credentials: 'include',
    })
  } catch {
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: ERROR_MESSAGES.NETWORK_ERROR,
    })
  }

  const retryAfter = parseRetryAfter(response.headers)
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  if (response.status === 401) {
    if (normalizedPath.startsWith('/admin')) {
      unauthorizedHandler?.()
    } else if (
      normalizedPath.startsWith('/public/customers') &&
      normalizedPath !== '/public/customers/login' &&
      normalizedPath !== '/public/customers/register' &&
      normalizedPath !== '/public/customers/google'
    ) {
      customerUnauthorizedHandler?.()
    }
  }

  const payload = await parseJsonSafe(response)

  if (!isApiEnvelope(payload)) {
    throw new ApiError({
      status: response.status,
      code: 'UNKNOWN_ERROR',
      message: ERROR_MESSAGES.UNKNOWN_ERROR,
      retryAfter,
    })
  }

  if (!response.ok || payload.success === false) {
    if (payload.success === false && payload.error) {
      const code = payload.error.code || 'UNKNOWN_ERROR'
      const fallbackMessage = ERROR_MESSAGES[code as ErrorCode] ?? ERROR_MESSAGES.UNKNOWN_ERROR
      throw new ApiError({
        status: response.status,
        code,
        message: payload.error.message || fallbackMessage,
        details: payload.error.details,
        retryAfter,
      })
    }

    throw new ApiError({
      status: response.status,
      code: 'UNKNOWN_ERROR',
      message: ERROR_MESSAGES.UNKNOWN_ERROR,
      retryAfter,
    })
  }

  return payload.data as T
}
