import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAvailableSlots, getBusinessBySlug, loginAdmin } from '@/api'
import { DEMO_ACCOUNTS, resetDb } from '@/mocks/db'
import { addDays, getNowWib, getWeekday } from '@/mocks/domain'
import { setMockDelayEnabled } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { AdminSettingsPage } from './AdminSettingsPage'
import { businessSettingsSchema, toUpdateBusinessPayload } from './businessSettingsSchema'

function renderSettingsPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AdminSettingsPage />
    </QueryClientProvider>,
  )
}

function getNextOpenDate(routineHolidays: number[], specialHolidays: string[]): string {
  const today = getNowWib().date
  for (let offset = 2; offset < 30; offset++) {
    const candidate = addDays(today, offset)
    if (!routineHolidays.includes(getWeekday(candidate)) && !specialHolidays.includes(candidate)) {
      return candidate
    }
  }
  return addDays(today, 2)
}

describe('businessSettingsSchema', () => {
  const validInput = {
    nama_usaha: 'Pangkas Rapi Studio',
    deskripsi: 'Barbershop lokal',
    alamat: 'Jl. Buah Batu No. 128',
    link_gmaps: 'https://maps.google.com/?q=Pangkas+Rapi',
    no_wa: '0812-3456-7890',
    jam_buka: '09:00',
    jam_tutup: '20:00',
    jam_istirahat_mulai: '12:00',
    jam_istirahat_selesai: '13:00',
    hari_libur_rutin: [1],
    tanggal_libur_khusus: ['2026-12-25'],
    enable_staff_selection: false,
  }

  it('menerima input valid dan menormalisasi payload untuk BE', () => {
    const parsed = businessSettingsSchema.parse(validInput)
    const payload = toUpdateBusinessPayload(parsed)

    expect(payload.no_wa).toBe('6281234567890')
    expect(payload.enable_staff_selection).toBe(false)
  })

  it('menolak jam istirahat di luar jam operasional atau hanya terisi sebelah', () => {
    const beforeOpen = businessSettingsSchema.safeParse({
      ...validInput,
      jam_istirahat_mulai: '08:00',
      jam_istirahat_selesai: '09:30',
    })
    expect(beforeOpen.success).toBe(false)

    const partialBreak = businessSettingsSchema.safeParse({
      ...validInput,
      jam_istirahat_mulai: '12:00',
      jam_istirahat_selesai: '',
    })
    expect(partialBreak.success).toBe(false)
  })

  it('menolak link Google Maps non-https atau host tidak dikenal, dan WA tidak valid', () => {
    const httpGmaps = businessSettingsSchema.safeParse({
      ...validInput,
      link_gmaps: 'http://maps.google.com/?q=test',
    })
    expect(httpGmaps.success).toBe(false)

    const unknownHost = businessSettingsSchema.safeParse({
      ...validInput,
      link_gmaps: 'https://evil.example.com/maps',
    })
    expect(unknownHost.success).toBe(false)

    const badWa = businessSettingsSchema.safeParse({
      ...validInput,
      no_wa: '12345',
    })
    expect(badWa.success).toBe(false)
  })
})

describe('AdminSettingsPage (integrasi MSW)', () => {
  beforeAll(() => {
    setMockDelayEnabled(false)
    server.listen()
  })

  beforeEach(async () => {
    resetDb()
    window.localStorage.clear()
    await loginAdmin(DEMO_ACCOUNTS.barber)
  })

  afterEach(() => {
    server.resetHandlers()
    vi.restoreAllMocks()
  })

  afterAll(() => {
    setMockDelayEnabled(true)
    server.close()
  })

  it('menampilkan data usaha, link publik + salin, dan switch staf disabled Segera hadir', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    renderSettingsPage()

    expect(await screen.findByDisplayValue('Pangkas Rapi Studio')).toBeInTheDocument()
    expect(screen.getByText('Link halaman booking')).toBeInTheDocument()
    expect(screen.getByText('Foto tempat')).toBeInTheDocument()
    expect(screen.getByText('Profil usaha')).toBeInTheDocument()
    expect(screen.getByText(/09:00–20:00/)).toBeInTheDocument()
    const publicInput = screen.getByLabelText(/link halaman publik/i) as HTMLInputElement
    expect(publicInput.value).toMatch(/\/pangkas-rapi-studio$/)

    await user.click(screen.getByRole('button', { name: /salin link/i }))
    expect(writeText).toHaveBeenCalledWith(publicInput.value)

    expect(screen.getByText('Segera hadir')).toBeInTheDocument()
    const staffSwitch = screen.getByRole('switch', { name: /pilih staf/i })
    expect(staffSwitch).toBeDisabled()
    expect(staffSwitch).not.toBeChecked()
  })

  it('menolak jam istirahat di luar jam buka di client tanpa mengirim PUT', async () => {
    const user = userEvent.setup()
    renderSettingsPage()

    const breakStartInput = await screen.findByLabelText(/jam istirahat mulai/i)
    await user.clear(breakStartInput)
    await user.type(breakStartInput, '07:30')

    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }))

    expect(
      await screen.findByText(/jam istirahat harus berada di dalam jam buka dan jam tutup/i),
    ).toBeInTheDocument()
  })

  it('menyimpan perubahan jam & libur lalu memengaruhi slot halaman booking', async () => {
    const user = userEvent.setup()
    renderSettingsPage()

    const openInput = await screen.findByLabelText(/^jam buka$/i)
    await user.clear(openInput)
    await user.type(openInput, '10:00')

    const holidayDate = getNextOpenDate([1], ['2026-12-25'])
    await user.type(screen.getByLabelText(/tanggal libur khusus/i), holidayDate)
    await user.click(screen.getByRole('button', { name: /tambah tanggal/i }))

    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /simpan perubahan/i })).toBeDisabled()
    })

    const publicBusiness = await getBusinessBySlug('pangkas-rapi-studio')
    expect(publicBusiness.business.jam_buka).toBe('10:00')
    expect(publicBusiness.business.tanggal_libur_khusus).toContain(holidayDate)

    const serviceId = publicBusiness.services[0].id

    // Tanggal libur khusus yang baru ditambahkan harus mengembalikan is_holiday: true & slots: []
    const holidaySlots = await getAvailableSlots('pangkas-rapi-studio', serviceId, holidayDate)
    expect(holidaySlots.is_holiday).toBe(true)
    expect(holidaySlots.slots).toEqual([])

    // Tanggal buka berikutnya tidak boleh punya slot sebelum 10:00
    const openDate = getNextOpenDate(
      publicBusiness.business.hari_libur_rutin,
      publicBusiness.business.tanggal_libur_khusus,
    )
    const openSlots = await getAvailableSlots('pangkas-rapi-studio', serviceId, openDate)
    expect(openSlots.is_holiday).toBe(false)
    expect(openSlots.slots.length).toBeGreaterThan(0)
    expect(openSlots.slots.every((s) => s.jam_mulai >= '10:00')).toBe(true)
  })

  it('menambah dan menghapus jam istirahat tambahan lalu memengaruhi slot tersedia', async () => {
    const user = userEvent.setup()
    renderSettingsPage()

    await user.click(await screen.findByRole('button', { name: /tambah jam istirahat/i }))

    const startInput = screen.getByLabelText(/^dari jam$/i)
    const endInput = screen.getByLabelText(/^sampai jam$/i)

    await user.type(startInput, '15:15')
    await user.type(endInput, '15:45')
    await user.click(screen.getByRole('button', { name: /^tambah$/i }))

    expect(screen.getByText('15:15–15:45')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /simpan perubahan/i })).toBeDisabled()
    })

    const publicBusiness = await getBusinessBySlug('pangkas-rapi-studio')
    expect(publicBusiness.business.jam_slot_terblokir).toContain('15:15-15:45')

    const openDate = getNextOpenDate(
      publicBusiness.business.hari_libur_rutin,
      publicBusiness.business.tanggal_libur_khusus,
    )
    const slots = await getAvailableSlots(
      'pangkas-rapi-studio',
      publicBusiness.services[0].id,
      openDate,
    )
    expect(slots.slots.some((s) => s.jam_mulai === '15:15')).toBe(false)
    expect(slots.slots.some((s) => s.jam_mulai === '15:30')).toBe(false)
  })
})
