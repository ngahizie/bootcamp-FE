import { z } from 'zod'
import type { BookingMode, PartnerCategory, PartnerRegisterRequest } from '@/api'
import { isValidGmapsUrl, WEEKDAY_OPTIONS } from '@/features/admin/settings/businessSettingsSchema'
import { isValidWa, normalizeWa } from '@/lib/phone'
import { isValidTimeString, timeToMinutes } from '@/lib/time'

export { WEEKDAY_OPTIONS }

export interface PartnerCategoryOption {
  id: PartnerCategory
  title: string
  description: string
  bookingMode: BookingMode
  modeLabel: string
  servicePlaceholder: string
}

export const PARTNER_CATEGORIES: ReadonlyArray<PartnerCategoryOption> = [
  {
    id: 'fashion-style',
    title: 'Fashion dan perawatan',
    description: 'Barbershop, salon, spa, atau studio grooming berbasis jadwal layanan.',
    bookingMode: 'time_slot',
    modeLabel: 'Slot waktu per 15 menit',
    servicePlaceholder: 'Potong Rambut Reguler',
  },
  {
    id: 'health',
    title: 'Klinik dan kesehatan',
    description: 'Klinik gigi, dokter umum, atau fisioterapi dengan durasi sesi terukur.',
    bookingMode: 'time_slot',
    modeLabel: 'Slot waktu per 15 menit',
    servicePlaceholder: 'Konsultasi Dokter Umum',
  },
  {
    id: 'restaurant-cafe',
    title: 'Kafe dan restoran',
    description: 'Kedai kopi atau rumah makan yang menerima reservasi berbasis kuota meja.',
    bookingMode: 'table_capacity',
    modeLabel: 'Kapasitas meja dan jumlah tamu',
    servicePlaceholder: 'Area Indoor (4 orang)',
  },
]

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function slugifyBusinessName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function getCategoryOption(
  category: PartnerCategory | '',
): PartnerCategoryOption | undefined {
  return PARTNER_CATEGORIES.find((item) => item.id === category)
}

export interface PartnerQuizState {
  category: PartnerCategory | ''
  nama_usaha: string
  slug: string
  deskripsi: string
  alamat: string
  link_gmaps: string
  no_wa: string
  jam_buka: string
  jam_tutup: string
  has_break: boolean
  jam_istirahat_mulai: string
  jam_istirahat_selesai: string
  hari_libur_rutin: number[]
  service_name: string
  service_price: string
  service_duration: string
  total_tables: string
  max_guests: string
  email: string
  password: string
}

export const INITIAL_PARTNER_QUIZ_STATE: PartnerQuizState = {
  category: '',
  nama_usaha: '',
  slug: '',
  deskripsi: '',
  alamat: '',
  link_gmaps: '',
  no_wa: '',
  jam_buka: '09:00',
  jam_tutup: '20:00',
  has_break: false,
  jam_istirahat_mulai: '12:00',
  jam_istirahat_selesai: '13:00',
  hari_libur_rutin: [],
  service_name: '',
  service_price: '0',
  service_duration: '30',
  total_tables: '6',
  max_guests: '4',
  email: '',
  password: '',
}

export type QuizFieldErrors = Partial<Record<keyof PartnerQuizState, string>>

const layer1Schema = z.object({
  category: z.enum(['fashion-style', 'health', 'restaurant-cafe'], {
    message: 'Pilih salah satu bidang usaha terlebih dahulu.',
  }),
})

const layer2Schema = z.object({
  nama_usaha: z
    .string()
    .trim()
    .min(2, 'Nama usaha minimal 2 karakter.')
    .max(150, 'Nama usaha maksimal 150 karakter.'),
  slug: z
    .string()
    .trim()
    .min(2, 'Tautan usaha minimal 2 karakter.')
    .max(80, 'Tautan usaha maksimal 80 karakter.')
    .regex(SLUG_REGEX, 'Gunakan huruf kecil, angka, dan tanda hubung saja.'),
  deskripsi: z.string().trim().max(500, 'Deskripsi maksimal 500 karakter.'),
})

const layer3Schema = z.object({
  alamat: z.string().trim().min(5, 'Alamat lengkap minimal 5 karakter.'),
  link_gmaps: z
    .string()
    .trim()
    .refine((val) => val === '' || isValidGmapsUrl(val), {
      message: 'Gunakan tautan https:// dari domain resmi Google Maps.',
    }),
  no_wa: z
    .string()
    .trim()
    .min(1, 'Nomor WhatsApp usaha wajib diisi.')
    .refine((val) => isValidWa(val), {
      message: 'Gunakan nomor Indonesia format 08xx atau 628xx.',
    }),
})

const layer4Schema = z
  .object({
    jam_buka: z
      .string()
      .trim()
      .refine((val) => isValidTimeString(val), {
        message: 'Format jam buka harus HH:MM.',
      }),
    jam_tutup: z
      .string()
      .trim()
      .refine((val) => isValidTimeString(val), {
        message: 'Format jam tutup harus HH:MM.',
      }),
    has_break: z.boolean(),
    jam_istirahat_mulai: z.string().trim(),
    jam_istirahat_selesai: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    if (!isValidTimeString(data.jam_buka) || !isValidTimeString(data.jam_tutup)) return
    const openMin = timeToMinutes(data.jam_buka)
    const closeMin = timeToMinutes(data.jam_tutup)
    if (closeMin <= openMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['jam_tutup'],
        message: 'Jam tutup harus lebih akhir dari jam buka.',
      })
      return
    }
    if (!data.has_break) return
    if (!isValidTimeString(data.jam_istirahat_mulai)) {
      ctx.addIssue({
        code: 'custom',
        path: ['jam_istirahat_mulai'],
        message: 'Format jam istirahat mulai harus HH:MM.',
      })
    }
    if (!isValidTimeString(data.jam_istirahat_selesai)) {
      ctx.addIssue({
        code: 'custom',
        path: ['jam_istirahat_selesai'],
        message: 'Format jam istirahat selesai harus HH:MM.',
      })
    }
    if (
      isValidTimeString(data.jam_istirahat_mulai) &&
      isValidTimeString(data.jam_istirahat_selesai)
    ) {
      const start = timeToMinutes(data.jam_istirahat_mulai)
      const end = timeToMinutes(data.jam_istirahat_selesai)
      if (start < openMin || start >= closeMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['jam_istirahat_mulai'],
          message: 'Jam istirahat harus di dalam jam buka dan jam tutup.',
        })
      }
      if (end <= start || end > closeMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['jam_istirahat_selesai'],
          message: 'Jam selesai istirahat harus sesudah mulai dan tidak melewati jam tutup.',
        })
      }
    }
  })

const layer6Schema = z.object({
  email: z.string().trim().min(1, 'Email pemilik wajib diisi.').email('Format email tidak valid.'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.'),
})

function issuesToErrors(issues: ReadonlyArray<z.core.$ZodIssue>): QuizFieldErrors {
  const errors: QuizFieldErrors = {}
  for (const issue of issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof PartnerQuizState] = issue.message
    }
  }
  return errors
}

export function validateLayer(layer: number, state: PartnerQuizState): QuizFieldErrors {
  if (layer === 1) {
    const res = layer1Schema.safeParse({ category: state.category })
    return res.success ? {} : issuesToErrors(res.error.issues)
  }

  if (layer === 2) {
    const res = layer2Schema.safeParse({
      nama_usaha: state.nama_usaha,
      slug: state.slug,
      deskripsi: state.deskripsi,
    })
    return res.success ? {} : issuesToErrors(res.error.issues)
  }

  if (layer === 3) {
    const res = layer3Schema.safeParse({
      alamat: state.alamat,
      link_gmaps: state.link_gmaps,
      no_wa: state.no_wa,
    })
    return res.success ? {} : issuesToErrors(res.error.issues)
  }

  if (layer === 4) {
    const res = layer4Schema.safeParse({
      jam_buka: state.jam_buka,
      jam_tutup: state.jam_tutup,
      has_break: state.has_break,
      jam_istirahat_mulai: state.jam_istirahat_mulai,
      jam_istirahat_selesai: state.jam_istirahat_selesai,
    })
    return res.success ? {} : issuesToErrors(res.error.issues)
  }

  if (layer === 5) {
    const errors: QuizFieldErrors = {}
    const isTable = state.category === 'restaurant-cafe'
    const name = state.service_name.trim()
    if (name.length < 1 || name.length > 120) {
      errors.service_name = isTable
        ? 'Nama area meja wajib diisi (1 sampai 120 karakter).'
        : 'Nama layanan pertama wajib diisi (1 sampai 120 karakter).'
    }
    const price = Number(state.service_price)
    if (!Number.isInteger(price) || price < 0 || price > 100_000_000) {
      errors.service_price = 'Harga harus bilangan bulat Rp 0 sampai Rp 100.000.000.'
    }
    if (isTable) {
      const tables = Number(state.total_tables)
      const guests = Number(state.max_guests)
      if (!Number.isInteger(tables) || tables < 1 || tables > 500) {
        errors.total_tables = 'Jumlah meja minimal 1.'
      }
      if (!Number.isInteger(guests) || guests < 1 || guests > 50) {
        errors.max_guests = 'Kapasitas tamu per meja minimal 1.'
      }
    } else {
      const duration = Number(state.service_duration)
      if (!Number.isInteger(duration) || duration < 5 || duration > 480 || duration % 5 !== 0) {
        errors.service_duration = 'Durasi harus 5 sampai 480 menit dan kelipatan 5.'
      }
    }
    return errors
  }

  if (layer === 6) {
    const res = layer6Schema.safeParse({
      email: state.email,
      password: state.password,
    })
    return res.success ? {} : issuesToErrors(res.error.issues)
  }

  return {}
}

export function toPartnerRegisterPayload(state: PartnerQuizState): PartnerRegisterRequest {
  const category = (state.category || 'fashion-style') as PartnerCategory
  const bookingMode: BookingMode = category === 'restaurant-cafe' ? 'table_capacity' : 'time_slot'
  const normalizedWa = normalizeWa(state.no_wa)
  if (!normalizedWa) {
    throw new Error('Nomor WhatsApp usaha tidak valid.')
  }

  return {
    email: state.email.trim().toLowerCase(),
    password: state.password,
    nama_usaha: state.nama_usaha.trim(),
    slug: state.slug.trim().toLowerCase(),
    category,
    booking_mode: bookingMode,
    deskripsi: state.deskripsi.trim(),
    alamat: state.alamat.trim(),
    link_gmaps: state.link_gmaps.trim() === '' ? null : state.link_gmaps.trim(),
    no_wa: normalizedWa,
    jam_buka: state.jam_buka.trim(),
    jam_tutup: state.jam_tutup.trim(),
    jam_istirahat_mulai: state.has_break ? state.jam_istirahat_mulai.trim() : null,
    jam_istirahat_selesai: state.has_break ? state.jam_istirahat_selesai.trim() : null,
    hari_libur_rutin: Array.from(new Set(state.hari_libur_rutin)).sort((a, b) => a - b),
    first_service: {
      nama_layanan: state.service_name.trim(),
      harga: Number(state.service_price) || 0,
      durasi_menit: bookingMode === 'table_capacity' ? 60 : Number(state.service_duration) || 30,
      ...(bookingMode === 'table_capacity'
        ? {
            total_tables: Number(state.total_tables) || 1,
            max_guests: Number(state.max_guests) || 1,
          }
        : {}),
    },
  }
}
