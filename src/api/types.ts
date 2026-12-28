export type BackendErrorCode =
  | 'VALIDATION_ERROR'
  | 'SERVICE_INACTIVE'
  | 'OUTSIDE_OPERATIONAL_HOURS'
  | 'INVALID_STATUS_TRANSITION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'SLOT_ALREADY_BOOKED'
  | 'TABLES_FULL'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'

export type ErrorCode = BackendErrorCode | 'NETWORK_ERROR' | 'UNKNOWN_ERROR'

export interface ApiSuccessEnvelope<T, M = Record<string, unknown>> {
  success: true
  data: T
  meta?: M
}

export interface ApiErrorBody {
  code: ErrorCode | string
  message: string
  details?: Record<string, unknown>
}

export interface ApiErrorEnvelope {
  success: false
  error: ApiErrorBody
}

export type ApiEnvelope<T, M = Record<string, unknown>> =
  ApiSuccessEnvelope<T, M> | ApiErrorEnvelope

export type BookingStatus = 'menunggu' | 'sedang_dilayani' | 'selesai' | 'batal'

export type BookingSource = 'online' | 'walk_in'

export type AdminBookingStatusFilter = 'all' | BookingStatus

export type HolidayReason = 'weekly' | 'special' | null

export type BookingMode = 'time_slot' | 'table_capacity'

export type CancelReason = 'customer_cancel' | 'owner_cancel' | 'auto_expired_15m' | 'store_closed'

export type StoreOperationalStatus = 'open' | 'closing_after_queue' | 'closed'

export type StoreStatusAction =
  | 'close_finish_queue'
  | 'close_cancel_all'
  | 'reopen_now'
  | 'reopen_tomorrow'
  | 'reopen_day_after_tomorrow'

export interface Business {
  id: string
  slug: string
  nama_usaha: string
  deskripsi: string
  alamat: string
  link_gmaps: string | null
  no_wa: string
  jam_buka: string
  jam_tutup: string
  jam_istirahat_mulai: string | null
  jam_istirahat_selesai: string | null
  hari_libur_rutin: number[]
  tanggal_libur_khusus: string[]
  enable_staff_selection: boolean
  timezone: string
  category?: string | null
  booking_mode?: BookingMode
  foto_utama?: string | null
  galeri_foto?: string[]
  jam_slot_terblokir?: string[]
  status_toko?: StoreOperationalStatus
  tutup_sampai_tanggal?: string | null
}

export interface Service {
  id: string
  nama_layanan: string
  harga: number
  durasi_menit: number
  total_tables?: number
  max_guests?: number | null
  available_tables?: number
}

export interface AdminService extends Service {
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface PublicBusinessResponse {
  business: Business
  services: Service[]
}

export interface PublicDirectoryBusiness {
  id: string
  slug: string
  nama_usaha: string
  deskripsi: string
  alamat: string
  area: string | null
  category: string | null
  rating: number
  starting_price: number | null
  image_url: string | null
  lat: number | null
  lng: number | null
  distance_km: number | null
  status_toko?: StoreOperationalStatus
  tutup_sampai_tanggal?: string | null
  hari_libur_rutin?: number[]
  tanggal_libur_khusus?: string[]
}

export interface PublicDirectoryParams {
  q?: string
  category?: string
  sort?: 'nearest' | 'rating'
  lat?: number
  lng?: number
}

export interface PublicDirectoryResponse {
  businesses: PublicDirectoryBusiness[]
  total: number
}

export interface Slot {
  jam_mulai: string
  jam_selesai: string
}

export interface SlotsResponse {
  date: string
  is_holiday: boolean
  holiday_reason: HolidayReason
  service_id: string
  durasi_menit: number
  booking_mode?: BookingMode
  total_tables?: number
  available_tables?: number
  max_guests?: number | null
  slots: Slot[]
}

export interface CreateBookingRequest {
  business_slug: string
  service_id: string
  tanggal: string
  jam_mulai: string
  nama_pelanggan: string
  no_wa: string
  catatan?: string | null
  jumlah_tamu?: number
}

export interface CreateBookingResponse {
  kode_booking: string
  status: BookingStatus
  sumber: BookingSource
  booking_mode?: BookingMode
  jumlah_tamu?: number | null
  expires_at?: string | null
  cancel_reason?: CancelReason | null
  tanggal: string
  jam_mulai: string
  jam_selesai: string
  nama_pelanggan: string
  no_wa_masked: string
  service: Service
  nama_usaha: string
}

export interface TicketBusinessSummary {
  slug: string
  nama_usaha: string
  alamat: string
  link_gmaps: string | null
}

export interface Ticket {
  kode_booking: string
  status: BookingStatus
  sumber: BookingSource
  booking_mode?: BookingMode
  jumlah_tamu?: number | null
  expires_at?: string | null
  cancel_reason?: CancelReason | null
  tanggal: string
  jam_mulai: string
  jam_selesai: string
  estimasi_antrean_ke: number | null
  nama_pelanggan: string
  no_wa_masked: string
  catatan: string | null
  service: Service
  business: TicketBusinessSummary
}

export interface CustomerBookingItem {
  id: string
  kode_booking: string
  nama_usaha: string
  nama_layanan: string
  status: BookingStatus
  booking_mode?: BookingMode
  jumlah_tamu?: number | null
  expires_at?: string | null
  cancel_reason?: CancelReason | null
  waktu_mulai: string
  tanggal?: string
  jam_mulai?: string
  jam_selesai?: string
}

export interface AuthUser {
  id: string
  email: string
  business_id: string
  nama_usaha: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  user: AuthUser
  expires_in: number
}

export interface AuthMeResponse {
  user: AuthUser
  business: Partial<Business> & {
    id: string
    slug: string
    nama_usaha: string
  }
}

export interface LogoutResponse {
  message: string
}

export type PartnerCategory = 'fashion-style' | 'health' | 'restaurant-cafe'

export interface PartnerFirstServiceInput {
  nama_layanan: string
  harga: number
  durasi_menit: number
  total_tables?: number
  max_guests?: number
}

export interface PartnerRegisterRequest {
  email: string
  password: string
  nama_usaha: string
  slug: string
  category: PartnerCategory
  booking_mode: BookingMode
  deskripsi: string
  alamat: string
  link_gmaps: string | null
  no_wa: string
  jam_buka: string
  jam_tutup: string
  jam_istirahat_mulai: string | null
  jam_istirahat_selesai: string | null
  hari_libur_rutin: number[]
  first_service: PartnerFirstServiceInput
}

export interface PartnerRegisterResponse {
  user: AuthUser
  business: Business
  expires_in: number
}

export interface DailySummary {
  total: number
  menunggu: number
  sedang_dilayani: number
  selesai: number
  batal: number
}

export interface AdminBooking {
  id: string
  kode_booking: string
  tanggal: string
  jam_mulai: string
  jam_selesai: string
  nama_pelanggan: string
  no_wa: string | null
  catatan: string | null
  status: BookingStatus
  sumber: BookingSource
  booking_mode?: BookingMode
  jumlah_tamu?: number | null
  expires_at?: string | null
  cancel_reason?: CancelReason | null
  service: Service
  created_at: string
  updated_at: string
}

export interface AdminBookingsResponse {
  date: string
  summary: DailySummary
  bookings: AdminBooking[]
}

export interface CreateWalkInRequest {
  service_id: string
  tanggal: string
  jam_mulai: string
  nama_pelanggan: string
  no_wa?: string
  catatan?: string | null
  jumlah_tamu?: number
}

export interface UpdateBookingStatusRequest {
  status: Extract<BookingStatus, 'sedang_dilayani' | 'selesai' | 'batal'>
}

export interface CreateServiceRequest {
  nama_layanan: string
  harga: number
  durasi_menit: number
  is_active?: boolean
  total_tables?: number
  max_guests?: number | null
}

export interface UpdateServiceRequest {
  nama_layanan: string
  harga: number
  durasi_menit: number
  is_active: boolean
  total_tables?: number
  max_guests?: number | null
}

export interface UpdateBusinessRequest {
  nama_usaha: string
  deskripsi: string
  alamat: string
  link_gmaps: string | null
  no_wa: string
  jam_buka: string
  jam_tutup: string
  jam_istirahat_mulai: string | null
  jam_istirahat_selesai: string | null
  hari_libur_rutin: number[]
  tanggal_libur_khusus: string[]
  enable_staff_selection: boolean
  foto_utama?: string | null
  galeri_foto?: string[]
  jam_slot_terblokir?: string[]
  status_toko?: StoreOperationalStatus
  tutup_sampai_tanggal?: string | null
}

export interface UpdateStoreStatusRequest {
  action: StoreStatusAction
  date?: string
}

export interface UpdateStoreStatusResponse {
  business: Business
  cancelled_count: number
}
