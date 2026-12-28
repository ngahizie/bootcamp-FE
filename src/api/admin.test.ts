import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAdminBusiness, getAdminServices } from './admin'

function mockJsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8')
  }
  return new Response(JSON.stringify(body), { ...init, headers })
}

describe('admin API unwrap', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('membuka wrapper { services } dari backend asli', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockJsonResponse({
          success: true,
          data: {
            services: [{ id: 'svc-1', nama_layanan: 'Potong', harga: 35000, durasi_menit: 30 }],
          },
        }),
      ),
    )

    await expect(getAdminServices()).resolves.toEqual([
      { id: 'svc-1', nama_layanan: 'Potong', harga: 35000, durasi_menit: 30 },
    ])
  })

  it('membuka wrapper { business } dari backend asli', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockJsonResponse({
          success: true,
          data: {
            business: { id: 'biz-1', slug: 'kafe-senja', nama_usaha: 'Kafe Senja' },
          },
        }),
      ),
    )

    await expect(getAdminBusiness()).resolves.toMatchObject({
      id: 'biz-1',
      slug: 'kafe-senja',
    })
  })
})
