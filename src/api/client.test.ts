import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest, setCustomerUnauthorizedHandler } from './client'
import { ApiError, ERROR_MESSAGES, getFriendlyErrorMessage } from './errors'
import { shouldRetryQuery } from './queryClient'

function mockJsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8')
  }
  return new Response(JSON.stringify(body), { ...init, headers })
}

describe('apiRequest', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('mengembalikan data saat envelope sukses dan mengirim credentials include', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockJsonResponse({
        success: true,
        data: { kode_booking: 'INV-7K4M92' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await apiRequest<{ kode_booking: string }>('/bookings', {
      method: 'POST',
      baseUrl: 'https://example.test/api/v1',
      body: { nama_pelanggan: 'Budi' },
      params: { date: '2026-12-24', empty: '' },
    })

    expect(result).toEqual({ kode_booking: 'INV-7K4M92' })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://example.test/api/v1/bookings?date=2026-12-24')
    expect(init.credentials).toBe('include')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ nama_pelanggan: 'Budi' }))
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
  })

  it('melempar ApiError dengan code, message, dan details dari error envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockJsonResponse(
        {
          success: false,
          error: {
            code: 'SLOT_ALREADY_BOOKED',
            message: 'Maaf, slot jam ini baru saja terisi. Silakan pilih jam lain',
            details: { jam_mulai: '10:30' },
          },
        },
        { status: 409 },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(apiRequest('/bookings', { method: 'POST' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'SLOT_ALREADY_BOOKED',
      message: 'Maaf, slot jam ini baru saja terisi. Silakan pilih jam lain',
      details: { jam_mulai: '10:30' },
    })
  })

  it('membaca header Retry-After saat status 429 RATE_LIMITED', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockJsonResponse(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Terlalu banyak permintaan',
          },
        },
        {
          status: 429,
          headers: { 'Retry-After': '45' },
        },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    let caught: unknown
    try {
      await apiRequest('/auth/login', { method: 'POST' })
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(ApiError)
    const apiErr = caught as ApiError
    expect(apiErr.status).toBe(429)
    expect(apiErr.code).toBe('RATE_LIMITED')
    expect(apiErr.retryAfter).toBe(45)
  })

  it('melempar ApiError generik saat response bukan JSON valid', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('<html>502 Bad Gateway</html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    let caught: unknown
    try {
      await apiRequest('/businesses/pangkas-rapi-studio')
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(ApiError)
    const apiErr = caught as ApiError
    expect(apiErr.status).toBe(502)
    expect(apiErr.code).toBe('UNKNOWN_ERROR')
    expect(apiErr.message).toBe(ERROR_MESSAGES.UNKNOWN_ERROR)
  })

  it('melempar ApiError NETWORK_ERROR saat fetch gagal', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(apiRequest('/auth/me')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
      message: ERROR_MESSAGES.NETWORK_ERROR,
    })
  })

  it('memanggil customerUnauthorizedHandler saat /public/customers/* mengembalikan 401', async () => {
    const handler = vi.fn()
    setCustomerUnauthorizedHandler(handler)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockJsonResponse(
          {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Sesi pelanggan berakhir' },
          },
          { status: 401 },
        ),
      ),
    )

    await expect(apiRequest('/public/customers/bookings')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    })
    expect(handler).toHaveBeenCalledTimes(1)
    setCustomerUnauthorizedHandler(null)
  })
})

describe('getFriendlyErrorMessage & shouldRetryQuery', () => {
  it('memetakan ApiError, Error biasa, dan nilai tak dikenal', () => {
    const apiErr = new ApiError({
      status: 400,
      code: 'SERVICE_INACTIVE',
      message: '',
    })
    expect(getFriendlyErrorMessage(apiErr)).toBe(ERROR_MESSAGES.SERVICE_INACTIVE)
    expect(getFriendlyErrorMessage(new Error('Kustom'))).toBe('Kustom')
    expect(getFriendlyErrorMessage(null)).toBe(ERROR_MESSAGES.UNKNOWN_ERROR)
  })

  it('tidak melakukan retry untuk error 4xx tetapi retry untuk 5xx', () => {
    expect(
      shouldRetryQuery(0, new ApiError({ status: 404, code: 'NOT_FOUND', message: 'x' })),
    ).toBe(false)
    expect(
      shouldRetryQuery(0, new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'x' })),
    ).toBe(true)
    expect(
      shouldRetryQuery(2, new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'x' })),
    ).toBe(false)
  })
})
