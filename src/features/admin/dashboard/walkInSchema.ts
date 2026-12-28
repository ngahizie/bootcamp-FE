import { z } from 'zod'
import type { CreateWalkInRequest } from '@/api'
import { isValidWa, normalizeWa } from '@/lib/phone'
import { isValidDateString, isValidTimeString } from '@/lib/time'

export const walkInSchema = z.object({
  service_id: z.string().trim().min(1, 'Pilih layanan terlebih dahulu'),
  tanggal: z
    .string()
    .trim()
    .refine((val) => isValidDateString(val), {
      message: 'Pilih tanggal yang valid (YYYY-MM-DD)',
    }),
  jam_mulai: z
    .string()
    .trim()
    .refine((val) => isValidTimeString(val), {
      message: 'Pilih slot jam kosong terlebih dahulu',
    }),
  nama_pelanggan: z
    .string()
    .trim()
    .min(2, 'Nama pelanggan minimal 2 karakter')
    .max(120, 'Nama pelanggan maksimal 120 karakter'),
  no_wa: z
    .string()
    .trim()
    .refine((val) => val === '' || isValidWa(val), {
      message: 'Nomor WhatsApp tidak valid (gunakan 08xx atau 628xx)',
    }),
  catatan: z.string().trim().max(250, 'Catatan maksimal 250 karakter'),
  jumlah_tamu: z
    .string()
    .trim()
    .refine((val) => val === '' || (/^\d+$/.test(val) && Number(val) >= 1 && Number(val) <= 50), {
      message: 'Jumlah tamu harus antara 1–50 orang',
    })
    .optional(),
})

export type WalkInFormValues = z.infer<typeof walkInSchema>

export function toCreateWalkInPayload(values: WalkInFormValues): CreateWalkInRequest {
  const trimmedWa = values.no_wa.trim()
  const normalizedWa = trimmedWa ? (normalizeWa(trimmedWa) ?? undefined) : undefined
  const trimmedNote = values.catatan.trim()

  return {
    service_id: values.service_id,
    tanggal: values.tanggal,
    jam_mulai: values.jam_mulai,
    nama_pelanggan: values.nama_pelanggan.trim(),
    ...(normalizedWa ? { no_wa: normalizedWa } : { no_wa: '' }),
    catatan: trimmedNote.length > 0 ? trimmedNote : null,
    ...(values.jumlah_tamu && values.jumlah_tamu.trim() !== ''
      ? { jumlah_tamu: Number(values.jumlah_tamu) }
      : {}),
  }
}
