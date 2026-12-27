import type { ErrorCode } from './types'

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Data yang dimasukkan tidak valid. Silakan periksa kembali.',
  SERVICE_INACTIVE: 'Layanan tidak tersedia, silakan pilih ulang.',
  OUTSIDE_OPERATIONAL_HOURS: 'Jadwal di luar jam operasional usaha.',
  INVALID_STATUS_TRANSITION: 'Perubahan status antrean tidak diizinkan.',
  UNAUTHORIZED: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
  FORBIDDEN: 'Anda tidak memiliki izin untuk melakukan tindakan ini.',
  NOT_FOUND: 'Data yang dicari tidak ditemukan.',
  SLOT_ALREADY_BOOKED: 'Maaf, slot jam ini baru saja terisi. Silakan pilih jam lain.',
  TABLES_FULL: 'Maaf, seluruh meja untuk layanan ini sudah penuh.',
  PAYLOAD_TOO_LARGE: 'Ukuran data terlalu besar.',
  UNSUPPORTED_MEDIA_TYPE: 'Format permintaan tidak didukung.',
  RATE_LIMITED: 'Terlalu banyak permintaan. Silakan tunggu sebentar dan coba lagi.',
  INTERNAL_ERROR: 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.',
  NETWORK_ERROR: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
  UNKNOWN_ERROR: 'Terjadi kesalahan yang tidak diketahui. Silakan coba lagi.',
}

export interface ApiErrorOptions {
  status: number
  code: ErrorCode | string
  message: string
  details?: Record<string, unknown>
  retryAfter?: number
}

export class ApiError extends Error {
  readonly status: number
  readonly code: ErrorCode | string
  readonly details?: Record<string, unknown>
  readonly retryAfter?: number

  constructor(options: ApiErrorOptions) {
    super(options.message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.details = options.details
    this.retryAfter = options.retryAfter
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function getFriendlyErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.message) {
      return error.message
    }
    const mapped = ERROR_MESSAGES[error.code as ErrorCode]
    if (mapped) {
      return mapped
    }
    return ERROR_MESSAGES.UNKNOWN_ERROR
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return ERROR_MESSAGES.UNKNOWN_ERROR
}
