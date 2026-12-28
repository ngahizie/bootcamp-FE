import { z } from 'zod'
import type { Business, UpdateBusinessRequest } from '@/api'
import { isValidWa, normalizeWa } from '@/lib/phone'
import { isValidDateString, isValidTimeString, timeToMinutes } from '@/lib/time'

export const ALLOWED_GMAPS_HOSTS = new Set([
  'maps.google.com',
  'www.google.com',
  'google.com',
  'maps.app.goo.gl',
  'goo.gl',
])

export function isValidGmapsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:') {
      return false
    }
    return ALLOWED_GMAPS_HOSTS.has(parsed.hostname.toLowerCase())
  } catch {
    return false
  }
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i

export function isSafeImageUrl(raw: string): boolean {
  if (SAFE_DATA_IMAGE_RE.test(raw)) {
    return true
  }
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export const WEEKDAY_OPTIONS: ReadonlyArray<{ value: number; shortLabel: string; label: string }> =
  [
    { value: 0, shortLabel: 'Min', label: 'Minggu' },
    { value: 1, shortLabel: 'Sen', label: 'Senin' },
    { value: 2, shortLabel: 'Sel', label: 'Selasa' },
    { value: 3, shortLabel: 'Rab', label: 'Rabu' },
    { value: 4, shortLabel: 'Kam', label: 'Kamis' },
    { value: 5, shortLabel: 'Jum', label: 'Jumat' },
    { value: 6, shortLabel: 'Sab', label: 'Sabtu' },
  ]

export const businessSettingsSchema = z
  .object({
    nama_usaha: z
      .string()
      .trim()
      .min(2, 'Nama usaha minimal 2 karakter')
      .max(150, 'Nama usaha maksimal 150 karakter'),
    deskripsi: z.string().trim().max(500, 'Deskripsi maksimal 500 karakter'),
    alamat: z.string().trim().min(1, 'Alamat wajib diisi'),
    link_gmaps: z
      .string()
      .trim()
      .refine((val) => val === '' || isValidGmapsUrl(val), {
        message: 'Link Google Maps harus memakai https:// dan host resmi Google Maps',
      }),
    no_wa: z
      .string()
      .trim()
      .min(1, 'Nomor WhatsApp usaha wajib diisi')
      .refine((val) => isValidWa(val), {
        message: 'Nomor WhatsApp tidak valid (gunakan format 08xx atau 628xx)',
      }),
    jam_buka: z
      .string()
      .trim()
      .refine((val) => isValidTimeString(val), {
        message: 'Format jam buka harus HH:MM (24 jam)',
      }),
    jam_tutup: z
      .string()
      .trim()
      .refine((val) => isValidTimeString(val), {
        message: 'Format jam tutup harus HH:MM (24 jam)',
      }),
    jam_istirahat_mulai: z
      .string()
      .trim()
      .refine((val) => val === '' || isValidTimeString(val), {
        message: 'Format jam istirahat mulai harus HH:MM (24 jam)',
      }),
    jam_istirahat_selesai: z
      .string()
      .trim()
      .refine((val) => val === '' || isValidTimeString(val), {
        message: 'Format jam istirahat selesai harus HH:MM (24 jam)',
      }),
    hari_libur_rutin: z.array(z.number().int().min(0).max(6)),
    tanggal_libur_khusus: z.array(
      z.string().refine((val) => isValidDateString(val), {
        message: 'Format tanggal libur khusus harus YYYY-MM-DD valid',
      }),
    ),
    enable_staff_selection: z.boolean(),
    foto_utama: z
      .string()
      .trim()
      .refine((val) => val === '' || isSafeImageUrl(val), {
        message: 'URL foto utama harus berupa tautan http(s) atau gambar base64 yang valid',
      })
      .optional(),
    galeri_foto: z
      .array(
        z.string().refine((val) => isSafeImageUrl(val), {
          message: 'URL galeri foto tidak valid',
        }),
      )
      .optional(),
    jam_slot_terblokir: z.array(z.string()).optional(),
  })
  .superRefine((data, ctx) => {
    const openValid = isValidTimeString(data.jam_buka)
    const closeValid = isValidTimeString(data.jam_tutup)

    if (openValid && closeValid) {
      const openMin = timeToMinutes(data.jam_buka)
      const closeMin = timeToMinutes(data.jam_tutup)

      if (closeMin <= openMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['jam_tutup'],
          message: 'Jam tutup harus lebih akhir dari jam buka',
        })
      }

      const hasStart = data.jam_istirahat_mulai !== ''
      const hasEnd = data.jam_istirahat_selesai !== ''

      if (hasStart !== hasEnd) {
        ctx.addIssue({
          code: 'custom',
          path: [hasStart ? 'jam_istirahat_selesai' : 'jam_istirahat_mulai'],
          message: 'Jam istirahat mulai dan selesai harus diisi keduanya atau dikosongkan keduanya',
        })
      } else if (
        hasStart &&
        hasEnd &&
        isValidTimeString(data.jam_istirahat_mulai) &&
        isValidTimeString(data.jam_istirahat_selesai)
      ) {
        const breakStart = timeToMinutes(data.jam_istirahat_mulai)
        const breakEnd = timeToMinutes(data.jam_istirahat_selesai)

        if (breakStart < openMin || breakStart >= closeMin) {
          ctx.addIssue({
            code: 'custom',
            path: ['jam_istirahat_mulai'],
            message: 'Jam istirahat harus berada di dalam jam buka dan jam tutup',
          })
        }

        if (breakEnd <= breakStart) {
          ctx.addIssue({
            code: 'custom',
            path: ['jam_istirahat_selesai'],
            message: 'Jam istirahat selesai harus lebih akhir dari jam istirahat mulai',
          })
        } else if (breakEnd > closeMin) {
          ctx.addIssue({
            code: 'custom',
            path: ['jam_istirahat_selesai'],
            message: 'Jam istirahat tidak boleh melewati jam tutup',
          })
        }
      }
    }
  })

export type BusinessSettingsFormValues = z.infer<typeof businessSettingsSchema>

export function toBusinessFormValues(business: Business): BusinessSettingsFormValues {
  return {
    nama_usaha: business.nama_usaha,
    deskripsi: business.deskripsi ?? '',
    alamat: business.alamat,
    link_gmaps: business.link_gmaps ?? '',
    no_wa: business.no_wa,
    jam_buka: business.jam_buka,
    jam_tutup: business.jam_tutup,
    jam_istirahat_mulai: business.jam_istirahat_mulai ?? '',
    jam_istirahat_selesai: business.jam_istirahat_selesai ?? '',
    hari_libur_rutin: [...business.hari_libur_rutin].sort((a, b) => a - b),
    tanggal_libur_khusus: [...business.tanggal_libur_khusus].sort(),
    enable_staff_selection: false,
    foto_utama: business.foto_utama ?? '',
    galeri_foto: [...(business.galeri_foto ?? [])],
    jam_slot_terblokir: [...(business.jam_slot_terblokir ?? [])],
  }
}

export function toUpdateBusinessPayload(values: BusinessSettingsFormValues): UpdateBusinessRequest {
  const normalizedWa = normalizeWa(values.no_wa)
  if (!normalizedWa) {
    throw new Error('Nomor WhatsApp tidak valid')
  }

  const breakStart = values.jam_istirahat_mulai.trim()
  const breakEnd = values.jam_istirahat_selesai.trim()
  const hasBreak = breakStart !== '' && breakEnd !== ''
  const fotoUtama = (values.foto_utama ?? '').trim()

  return {
    nama_usaha: values.nama_usaha.trim(),
    deskripsi: values.deskripsi.trim(),
    alamat: values.alamat.trim(),
    link_gmaps: values.link_gmaps.trim() === '' ? null : values.link_gmaps.trim(),
    no_wa: normalizedWa,
    jam_buka: values.jam_buka.trim(),
    jam_tutup: values.jam_tutup.trim(),
    jam_istirahat_mulai: hasBreak ? breakStart : null,
    jam_istirahat_selesai: hasBreak ? breakEnd : null,
    hari_libur_rutin: Array.from(new Set(values.hari_libur_rutin)).sort((a, b) => a - b),
    tanggal_libur_khusus: Array.from(new Set(values.tanggal_libur_khusus)).sort(),
    enable_staff_selection: false,
    foto_utama: fotoUtama === '' ? null : fotoUtama,
    galeri_foto: (values.galeri_foto ?? []).filter((item) => item.trim().length > 0).slice(0, 6),
    jam_slot_terblokir: Array.from(new Set(values.jam_slot_terblokir ?? [])).sort(),
  }
}
