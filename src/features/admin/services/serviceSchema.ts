import { z } from 'zod'

export const MAX_SERVICE_NAME_LENGTH = 120
export const MAX_SERVICE_PRICE = 100_000_000
export const MIN_SERVICE_DURATION = 1
export const MAX_SERVICE_DURATION = 480
export const SERVICE_DURATION_STEP = 1
export const MIN_TOTAL_TABLES = 1
export const MAX_TOTAL_TABLES = 500
export const MIN_MAX_GUESTS = 1
export const MAX_MAX_GUESTS = 50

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
    .min(MIN_SERVICE_DURATION, 'Durasi minimal 1 menit.')
    .max(MAX_SERVICE_DURATION, 'Durasi maksimal 480 menit.'),
  is_active: z.boolean(),
  total_tables: z
    .number({ message: 'Jumlah meja harus berupa angka.' })
    .int('Jumlah meja harus berupa bilangan bulat.')
    .min(MIN_TOTAL_TABLES, 'Jumlah meja minimal 1.')
    .max(MAX_TOTAL_TABLES, 'Jumlah meja maksimal 500.')
    .nullable()
    .optional(),
  max_guests: z
    .number({ message: 'Kapasitas tamu harus berupa angka.' })
    .int('Kapasitas tamu harus berupa bilangan bulat.')
    .min(MIN_MAX_GUESTS, 'Kapasitas tamu minimal 1 orang.')
    .max(MAX_MAX_GUESTS, 'Kapasitas tamu maksimal 50 orang.')
    .nullable()
    .optional(),
})

export type ServiceFormValues = z.infer<typeof serviceFormSchema>
