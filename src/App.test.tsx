import { render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { QueryProvider } from '@/api'
import { resetDb } from '@/mocks/db'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import App from './App'

describe('App', () => {
  beforeAll(() => {
    setMockDelayEnabled(false)
    server.listen()
  })

  beforeEach(() => {
    resetDb()
    window.localStorage.clear()
  })

  afterEach(() => {
    server.resetHandlers()
  })

  afterAll(() => {
    setMockDelayEnabled(true)
    server.close()
  })

  it('menampilkan halaman beranda dengan tautan profil demo dan tombol masuk pelanggan', async () => {
    render(
      <QueryProvider>
        <App />
      </QueryProvider>,
    )

    expect(screen.getByRole('heading', { name: /reservasi & antrean umkm/i })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /pangkas rapi studio/i })).toHaveAttribute(
      'href',
      '/pangkas-rapi-studio',
    )
    expect(screen.getByRole('button', { name: /^masuk$/i })).toBeInTheDocument()
  })
})
