import { z } from 'zod'

export const MAX_SERVICE_NAME_LENGTH = 120
export const MAX_SERVICE_PRICE = 100_000_000
export const MIN_SERVICE_DURATION = 5
export const MAX_SERVICE_DURATION = 480
export const SERVICE_DURATION_STEP = 5

export const serviceFormSchema = z.object({
  nama_layanan: z
    .string()
    .trim()
    .min(1, 'Nama layanan wajib diisi.')
    .max(MAX_SERVICE_NAME_LENGTH, 'Nama layanan maksimal 120 karakter.'),
  harga: z
    .number({ message: 'Harga harus berupa angka.' })
    .int('Harga harus berupa bilangan bulat rupiah.')
    .min(0, 'Harga minimal Rp 0.')
    .max(MAX_SERVICE_PRICE, 'Harga maksimal Rp 100.000.000.'),
  durasi_menit: z
    .number({ message: 'Durasi harus berupa angka.' })
    .int('Durasi harus berupa bilangan bulat menit.')
    .min(MIN_SERVICE_DURATION, 'Durasi minimal 5 menit.')
    .max(MAX_SERVICE_DURATION, 'Durasi maksimal 480 menit.')
    .refine((value) => value % SERVICE_DURATION_STEP === 0, {
      message: 'Durasi harus kelipatan 5 menit.',
    }),
  is_active: z.boolean(),
})

export type ServiceFormValues = z.infer<typeof serviceFormSchema>
