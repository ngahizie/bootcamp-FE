import { z } from 'zod'
import { isValidWa } from '@/lib/phone'

export const bookingFormSchema = z.object({
  nama_pelanggan: z
    .string()
    .trim()
    .min(2, 'Nama pelanggan minimal 2 karakter.')
    .max(120, 'Nama pelanggan maksimal 120 karakter.'),
  no_wa: z
    .string()
    .trim()
    .min(1, 'Nomor WhatsApp wajib diisi.')
    .refine((value) => isValidWa(value), {
      message: 'Nomor WhatsApp tidak valid. Gunakan format 08xx atau 628xx.',
    }),
  catatan: z.string().max(250, 'Catatan maksimal 250 karakter.'),
})

export type BookingFormValues = z.infer<typeof bookingFormSchema>
