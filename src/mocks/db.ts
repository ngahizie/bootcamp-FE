import type {
  AdminService,
  BookingMode,
  BookingSource,
  BookingStatus,
  Business,
  CancelReason,
} from '@/api/types'
import { addDays, formatIsoWib, getNowWib, getWeekday } from './domain'

export const MOCK_DB_STORAGE_KEY = 'bootcamp_mock_db_v2'
export const SESSION_TTL_SECONDS = 86_400

export interface MockService extends AdminService {
  business_id: string
  created_at: string
  updated_at: string
}

export interface MockBooking {
  id: string
  business_id: string
  service_id: string
  kode_booking: string
  nama_pelanggan: string
  no_wa: string | null
  catatan: string | null
  tanggal: string
  jam_mulai: string
  jam_selesai: string
  status: BookingStatus
  sumber: BookingSource
  booking_mode?: BookingMode
  jumlah_tamu?: number | null
  expires_at?: string | null
  cancel_reason?: CancelReason | null
  customer_id?: string | null
  created_at: string
  updated_at: string
}

export interface MockUser {
  id: string
  business_id: string
  email: string
  password: string
}

export interface MockSession {
  user_id: string
  business_id: string
  expires_at: string
}

export interface MockDatabase {
  businesses: Business[]
  services: MockService[]
  bookings: MockBooking[]
  users: MockUser[]
  session: MockSession | null
}

const BIZ_BARBER_ID = '11111111-1111-4111-8111-111111111111'
const BIZ_SALON_ID = '22222222-2222-4222-8222-222222222222'
const BIZ_CLINIC_DENTAL_ID = '33333333-3333-4333-8333-333333333333'
const BIZ_CAFE_ID = '44444444-4444-4444-8444-444444444444'
const BIZ_CLINIC_PHYSIO_ID = '55555555-5555-4555-8555-555555555555'
const BIZ_RESTO_ID = '66666666-6666-4666-8666-666666666666'

const SRV_BARBER_REGULER = '11111111-aaaa-4111-8111-000000000001'
const SRV_BARBER_CUCI = '11111111-aaaa-4111-8111-000000000002'
const SRV_BARBER_JENGGOT = '11111111-aaaa-4111-8111-000000000003'
const SRV_BARBER_LENGKAP = '11111111-aaaa-4111-8111-000000000004'
const SRV_BARBER_KIDS = '11111111-aaaa-4111-8111-000000000005'
const SRV_BARBER_COLOR = '11111111-aaaa-4111-8111-000000000006'

const SRV_SALON_CUT = '22222222-bbbb-4222-8222-000000000001'
const SRV_SALON_CREAMBATH = '22222222-bbbb-4222-8222-000000000002'
const SRV_SALON_SMOOTHING = '22222222-bbbb-4222-8222-000000000003'
const SRV_SALON_OLD = '22222222-bbbb-4222-8222-000000000004'

const USER_BARBER_ID = '99999999-1111-4999-8999-000000000001'
const USER_SALON_ID = '99999999-2222-4999-8999-000000000002'
const USER_CLINIC_DENTAL_ID = '99999999-3333-4999-8999-000000000003'
const USER_CAFE_ID = '99999999-4444-4999-8999-000000000004'
const USER_CLINIC_PHYSIO_ID = '99999999-5555-4999-8999-000000000005'
const USER_RESTO_ID = '99999999-6666-4999-8999-000000000006'

export const DEMO_ACCOUNTS = {
  barber: { email: 'owner@pangkasrapi.test', password: 'demo12345' },
  salon: { email: 'owner@saloncantik.test', password: 'demo12345' },
  clinicDental: { email: 'owner@senyumsehat.test', password: 'demo12345' },
  clinicPhysio: { email: 'owner@fisioprima.test', password: 'demo12345' },
  cafe: { email: 'owner@kopiteduh.test', password: 'demo12345' },
  resto: { email: 'owner@saungsunda.test', password: 'demo12345' },
} as const

function pickNonHolidayOffset(
  baseDate: string,
  routineHolidays: number[],
  startOffset: number,
): string {
  for (let offset = startOffset; offset < startOffset + 14; offset++) {
    const candidate = addDays(baseDate, offset)
    if (!routineHolidays.includes(getWeekday(candidate))) {
      return candidate
    }
  }
  return addDays(baseDate, startOffset)
}

export function createSeedDatabase(now: Date = new Date()): MockDatabase {
  const today = getNowWib(now).date
  const yesterday = addDays(today, -1)
  const tomorrow = pickNonHolidayOffset(today, [1], 1)
  const barberSpecialHoliday = pickNonHolidayOffset(today, [1], 5)
  const salonSpecialHoliday = pickNonHolidayOffset(today, [0], 7)
  const seededAt = formatIsoWib(now)

  const businesses: Business[] = [
    {
      id: BIZ_BARBER_ID,
      slug: 'pangkas-rapi-studio',
      nama_usaha: 'Pangkas Rapi Studio',
      deskripsi: 'Barbershop lokal modern & rapi tanpa antre lama di kawasan Buah Batu.',
      alamat: 'Jl. Buah Batu No. 128, Bandung',
      link_gmaps: 'https://maps.google.com/?q=Pangkas+Rapi+Studio+Bandung',
      no_wa: '6281234567890',
      jam_buka: '09:00',
      jam_tutup: '20:00',
      jam_istirahat_mulai: '12:00',
      jam_istirahat_selesai: '13:00',
      hari_libur_rutin: [1],
      tanggal_libur_khusus: [barberSpecialHoliday],
      enable_staff_selection: false,
      timezone: 'Asia/Jakarta',
    },
    {
      id: BIZ_SALON_ID,
      slug: 'salon-cantik-ayu',
      nama_usaha: 'Salon Cantik Ayu',
      deskripsi: 'Perawatan rambut dan styling wanita dengan suasana nyaman dan tenang.',
      alamat: 'Jl. Riau No. 45, Bandung',
      link_gmaps: 'https://maps.google.com/?q=Salon+Cantik+Ayu+Bandung',
      no_wa: '6281987654321',
      jam_buka: '10:00',
      jam_tutup: '19:00',
      jam_istirahat_mulai: '13:00',
      jam_istirahat_selesai: '14:00',
      hari_libur_rutin: [0],
      tanggal_libur_khusus: [salonSpecialHoliday],
      enable_staff_selection: false,
      timezone: 'Asia/Jakarta',
    },
    {
      id: BIZ_CLINIC_DENTAL_ID,
      slug: 'klinik-senyum-sehat',
      nama_usaha: 'Klinik Gigi Senyum Sehat',
      deskripsi: 'Dokter gigi ramah keluarga untuk scaling, tambal estetik, dan kontrol behel.',
      alamat: 'Jl. Ir. H. Juanda (Dago) No. 88, Bandung',
      link_gmaps: 'https://maps.google.com/?q=Klinik+Gigi+Senyum+Sehat+Dago+Bandung',
      no_wa: '6281122334455',
      jam_buka: '09:00',
      jam_tutup: '20:00',
      jam_istirahat_mulai: '12:00',
      jam_istirahat_selesai: '13:00',
      hari_libur_rutin: [0],
      tanggal_libur_khusus: [],
      enable_staff_selection: false,
      timezone: 'Asia/Jakarta',
    },
    {
      id: BIZ_CAFE_ID,
      slug: 'kopi-teduh-roastery',
      nama_usaha: 'Kopi Teduh Roastery & Kitchen',
      deskripsi: 'Kedai kopi artisan & ruang kerja nyaman, reservasi meja instan tanpa antre.',
      alamat: 'Jl. Braga No. 54, Bandung',
      link_gmaps: 'https://maps.google.com/?q=Kopi+Teduh+Braga+Bandung',
      no_wa: '6281322446688',
      jam_buka: '08:00',
      jam_tutup: '22:00',
      jam_istirahat_mulai: null,
      jam_istirahat_selesai: null,
      hari_libur_rutin: [],
      tanggal_libur_khusus: [],
      enable_staff_selection: false,
      timezone: 'Asia/Jakarta',
      category: 'restaurant-cafe',
      booking_mode: 'table_capacity',
    },
    {
      id: BIZ_CLINIC_PHYSIO_ID,
      slug: 'klinik-fisioterapi-prima',
      nama_usaha: 'Klinik Pratama & Fisioterapi Prima',
      deskripsi: 'Pemeriksaan dokter umum, cek lab ringan, dan terapi pemulihan otot & sendi.',
      alamat: 'Jl. Dr. Djunjunan (Pasteur) No. 112, Bandung',
      link_gmaps: 'https://maps.google.com/?q=Klinik+Prima+Pasteur+Bandung',
      no_wa: '6281577889900',
      jam_buka: '08:00',
      jam_tutup: '21:00',
      jam_istirahat_mulai: '12:00',
      jam_istirahat_selesai: '13:00',
      hari_libur_rutin: [],
      tanggal_libur_khusus: [],
      enable_staff_selection: false,
      timezone: 'Asia/Jakarta',
    },
    {
      id: BIZ_RESTO_ID,
      slug: 'saung-sunda-asri',
      nama_usaha: 'Saung Sunda Asri',
      deskripsi: 'Restoran masakan Sunda keluarga dengan saung lesehan dan ruang makan ber-AC.',
      alamat: 'Jl. Dr. Setiabudi No. 176, Bandung',
      link_gmaps: 'https://maps.google.com/?q=Saung+Sunda+Asri+Setiabudi+Bandung',
      no_wa: '6281788990011',
      jam_buka: '10:00',
      jam_tutup: '21:30',
      jam_istirahat_mulai: null,
      jam_istirahat_selesai: null,
      hari_libur_rutin: [],
      tanggal_libur_khusus: [],
      enable_staff_selection: false,
      timezone: 'Asia/Jakarta',
      category: 'restaurant-cafe',
      booking_mode: 'table_capacity',
    },
  ]

  const services: MockService[] = [
    {
      id: SRV_BARBER_REGULER,
      business_id: BIZ_BARBER_ID,
      nama_layanan: 'Potong Rambut Reguler',
      harga: 35000,
      durasi_menit: 30,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_BARBER_CUCI,
      business_id: BIZ_BARBER_ID,
      nama_layanan: 'Potong + Cuci + Styling',
      harga: 50000,
      durasi_menit: 45,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_BARBER_JENGGOT,
      business_id: BIZ_BARBER_ID,
      nama_layanan: 'Cukur & Rapikan Jenggot',
      harga: 25000,
      durasi_menit: 30,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_BARBER_LENGKAP,
      business_id: BIZ_BARBER_ID,
      nama_layanan: 'Paket Lengkap (Potong + Cuci + Jenggot)',
      harga: 70000,
      durasi_menit: 60,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_BARBER_KIDS,
      business_id: BIZ_BARBER_ID,
      nama_layanan: 'Kids Haircut',
      harga: 30000,
      durasi_menit: 30,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_BARBER_COLOR,
      business_id: BIZ_BARBER_ID,
      nama_layanan: 'Hair Coloring',
      harga: 150000,
      durasi_menit: 60,
      is_active: false,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_SALON_CUT,
      business_id: BIZ_SALON_ID,
      nama_layanan: 'Potong & Blow Rambut',
      harga: 75000,
      durasi_menit: 45,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_SALON_CREAMBATH,
      business_id: BIZ_SALON_ID,
      nama_layanan: 'Creambath Herbal',
      harga: 90000,
      durasi_menit: 60,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_SALON_SMOOTHING,
      business_id: BIZ_SALON_ID,
      nama_layanan: 'Hair Spa & Vitamin',
      harga: 120000,
      durasi_menit: 60,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: SRV_SALON_OLD,
      business_id: BIZ_SALON_ID,
      nama_layanan: 'Paket Lama (Nonaktif)',
      harga: 110000,
      durasi_menit: 60,
      is_active: false,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '33333333-cccc-4333-8333-000000000001',
      business_id: BIZ_CLINIC_DENTAL_ID,
      nama_layanan: 'Konsultasi & Scaling Gigi',
      harga: 180000,
      durasi_menit: 45,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '33333333-cccc-4333-8333-000000000002',
      business_id: BIZ_CLINIC_DENTAL_ID,
      nama_layanan: 'Kontrol Behel Rutin',
      harga: 120000,
      durasi_menit: 30,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '33333333-cccc-4333-8333-000000000003',
      business_id: BIZ_CLINIC_DENTAL_ID,
      nama_layanan: 'Tambal Gigi Estetik',
      harga: 220000,
      durasi_menit: 45,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '44444444-dddd-4444-8444-000000000001',
      business_id: BIZ_CAFE_ID,
      nama_layanan: 'Reservasi Meja 2 Orang',
      harga: 0,
      durasi_menit: 60,
      total_tables: 10,
      max_guests: 2,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '44444444-dddd-4444-8444-000000000002',
      business_id: BIZ_CAFE_ID,
      nama_layanan: 'Reservasi Meja 4 Orang',
      harga: 0,
      durasi_menit: 90,
      total_tables: 8,
      max_guests: 4,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '44444444-dddd-4444-8444-000000000003',
      business_id: BIZ_CAFE_ID,
      nama_layanan: 'Private Meeting Booth (6 Orang)',
      harga: 50000,
      durasi_menit: 120,
      total_tables: 3,
      max_guests: 6,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '55555555-eeee-4555-8555-000000000001',
      business_id: BIZ_CLINIC_PHYSIO_ID,
      nama_layanan: 'Konsultasi Dokter Umum',
      harga: 65000,
      durasi_menit: 30,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '55555555-eeee-4555-8555-000000000002',
      business_id: BIZ_CLINIC_PHYSIO_ID,
      nama_layanan: 'Sesi Fisioterapi Otot & Sendi',
      harga: 175000,
      durasi_menit: 60,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '66666666-ffff-4666-8666-000000000001',
      business_id: BIZ_RESTO_ID,
      nama_layanan: 'Reservasi Saung Keluarga (6–8 Orang)',
      harga: 0,
      durasi_menit: 90,
      total_tables: 6,
      max_guests: 8,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '66666666-ffff-4666-8666-000000000002',
      business_id: BIZ_RESTO_ID,
      nama_layanan: 'Reservasi Meja Indoor AC (4 Orang)',
      harga: 0,
      durasi_menit: 60,
      total_tables: 12,
      max_guests: 4,
      is_active: true,
      created_at: seededAt,
      updated_at: seededAt,
    },
  ]

  const bookings: MockBooking[] = [
    {
      id: '31111111-1111-4111-8111-000000000001',
      business_id: BIZ_BARBER_ID,
      service_id: SRV_BARBER_REGULER,
      kode_booking: 'INV-A2B3C4',
      nama_pelanggan: 'Rizky Hidayat',
      no_wa: '6281223344551',
      catatan: 'Model fade tipis samping',
      tanggal: today,
      jam_mulai: '09:00',
      jam_selesai: '09:30',
      status: 'selesai',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '31111111-1111-4111-8111-000000000002',
      business_id: BIZ_BARBER_ID,
      service_id: SRV_BARBER_JENGGOT,
      kode_booking: 'INV-D5E6F7',
      nama_pelanggan: 'Fajar Nugroho',
      no_wa: null,
      catatan: 'Tamu datang langsung',
      tanggal: today,
      jam_mulai: '09:30',
      jam_selesai: '10:00',
      status: 'batal',
      sumber: 'walk_in',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '31111111-1111-4111-8111-000000000003',
      business_id: BIZ_BARBER_ID,
      service_id: SRV_BARBER_CUCI,
      kode_booking: 'INV-G8H9J2',
      nama_pelanggan: 'Budi Santoso',
      no_wa: '6281234567890',
      catatan: 'Potong samping tipis 1 cm',
      tanggal: today,
      jam_mulai: '10:00',
      jam_selesai: '10:45',
      status: 'sedang_dilayani',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '31111111-1111-4111-8111-000000000004',
      business_id: BIZ_BARBER_ID,
      service_id: SRV_BARBER_REGULER,
      kode_booking: 'INV-K3M4N5',
      nama_pelanggan: 'Andi Pratama',
      no_wa: null,
      catatan: null,
      tanggal: today,
      jam_mulai: '11:00',
      jam_selesai: '11:30',
      status: 'menunggu',
      sumber: 'walk_in',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '31111111-1111-4111-8111-000000000005',
      business_id: BIZ_BARBER_ID,
      service_id: SRV_BARBER_LENGKAP,
      kode_booking: 'INV-P6Q7R8',
      nama_pelanggan: 'Deni Kurniawan',
      no_wa: '6285711223344',
      catatan: 'Sekalian rapikan kumis',
      tanggal: today,
      jam_mulai: '13:30',
      jam_selesai: '14:30',
      status: 'menunggu',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '31111111-1111-4111-8111-000000000006',
      business_id: BIZ_BARBER_ID,
      service_id: SRV_BARBER_KIDS,
      kode_booking: 'INV-S9T2U3',
      nama_pelanggan: 'Bagas Saputra',
      no_wa: '6281399887766',
      catatan: 'Anak usia 6 tahun',
      tanggal: today,
      jam_mulai: '16:00',
      jam_selesai: '16:30',
      status: 'menunggu',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '31111111-1111-4111-8111-000000000007',
      business_id: BIZ_BARBER_ID,
      service_id: SRV_BARBER_REGULER,
      kode_booking: 'INV-V4W5X6',
      nama_pelanggan: 'Hendra Wijaya',
      no_wa: '6281877665544',
      catatan: null,
      tanggal: tomorrow,
      jam_mulai: '10:00',
      jam_selesai: '10:30',
      status: 'menunggu',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '32222222-2222-4222-8222-000000000001',
      business_id: BIZ_SALON_ID,
      service_id: SRV_SALON_CUT,
      kode_booking: 'INV-Y7Z8A2',
      nama_pelanggan: 'Nadia Putri',
      no_wa: '6282112233445',
      catatan: 'Layer tipis sebahu',
      tanggal: today,
      jam_mulai: '11:00',
      jam_selesai: '11:45',
      status: 'menunggu',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '32222222-2222-4222-8222-000000000002',
      business_id: BIZ_SALON_ID,
      service_id: SRV_SALON_CREAMBATH,
      kode_booking: 'INV-B3C4D5',
      nama_pelanggan: 'Siti Rahma',
      no_wa: '6281766554433',
      catatan: 'Aroma lidah buaya',
      tanggal: today,
      jam_mulai: '14:30',
      jam_selesai: '15:30',
      status: 'menunggu',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '33333333-3333-4333-8333-000000000001',
      business_id: BIZ_CLINIC_DENTAL_ID,
      service_id: '33333333-cccc-4333-8333-000000000001',
      kode_booking: 'INV-H1J2K3',
      nama_pelanggan: 'Dewi Lestari',
      no_wa: '6281199887766',
      catatan: 'Kontrol karang gigi rutin',
      tanggal: today,
      jam_mulai: '09:00',
      jam_selesai: '09:45',
      status: 'menunggu',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '35555555-5555-4555-8555-000000000001',
      business_id: BIZ_CLINIC_PHYSIO_ID,
      service_id: '55555555-eeee-4555-8555-000000000001',
      kode_booking: 'INV-M4N5P6',
      nama_pelanggan: 'Agus Setiawan',
      no_wa: '6281277665544',
      catatan: 'Konsultasi nyeri bahu',
      tanggal: today,
      jam_mulai: '10:00',
      jam_selesai: '10:30',
      status: 'menunggu',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '33333333-3333-4333-8333-000000000236',
      business_id: BIZ_CLINIC_DENTAL_ID,
      service_id: '33333333-cccc-4333-8333-000000000001',
      kode_booking: 'INV-DEM236',
      nama_pelanggan: 'Pelanggan Google Demo',
      no_wa: '6281200000011',
      catatan: null,
      tanggal: yesterday,
      jam_mulai: '09:00',
      jam_selesai: '09:30',
      status: 'selesai',
      sumber: 'online',
      created_at: seededAt,
      updated_at: seededAt,
    },
    {
      id: '34444444-4444-4444-8444-000000000237',
      business_id: BIZ_CAFE_ID,
      service_id: '44444444-dddd-4444-8444-000000000001',
      kode_booking: 'INV-DEM237',
      nama_pelanggan: 'Pelanggan Demo',
      no_wa: '6281200000010',
      catatan: null,
      tanggal: tomorrow,
      jam_mulai: '19:00',
      jam_selesai: '20:00',
      status: 'menunggu',
      sumber: 'online',
      booking_mode: 'table_capacity',
      jumlah_tamu: 2,
      created_at: seededAt,
      updated_at: seededAt,
    },
  ]

  const users: MockUser[] = [
    {
      id: USER_BARBER_ID,
      business_id: BIZ_BARBER_ID,
      email: DEMO_ACCOUNTS.barber.email,
      password: DEMO_ACCOUNTS.barber.password,
    },
    {
      id: USER_SALON_ID,
      business_id: BIZ_SALON_ID,
      email: DEMO_ACCOUNTS.salon.email,
      password: DEMO_ACCOUNTS.salon.password,
    },
    {
      id: USER_CLINIC_DENTAL_ID,
      business_id: BIZ_CLINIC_DENTAL_ID,
      email: DEMO_ACCOUNTS.clinicDental.email,
      password: DEMO_ACCOUNTS.clinicDental.password,
    },
    {
      id: USER_CLINIC_PHYSIO_ID,
      business_id: BIZ_CLINIC_PHYSIO_ID,
      email: DEMO_ACCOUNTS.clinicPhysio.email,
      password: DEMO_ACCOUNTS.clinicPhysio.password,
    },
    {
      id: USER_CAFE_ID,
      business_id: BIZ_CAFE_ID,
      email: DEMO_ACCOUNTS.cafe.email,
      password: DEMO_ACCOUNTS.cafe.password,
    },
    {
      id: USER_RESTO_ID,
      business_id: BIZ_RESTO_ID,
      email: DEMO_ACCOUNTS.resto.email,
      password: DEMO_ACCOUNTS.resto.password,
    },
  ]

  return {
    businesses,
    services,
    bookings,
    users,
    session: null,
  }
}

let memoryDb: MockDatabase | null = null

function canUseLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  } catch {
    return false
  }
}

function mergeMissingSeeds(stored: MockDatabase): MockDatabase {
  const seed = createSeedDatabase()
  const businessIds = new Set(stored.businesses.map((b) => b.id))
  const serviceIds = new Set(stored.services.map((s) => s.id))
  const userIds = new Set(stored.users.map((u) => u.id))
  const userEmails = new Set(stored.users.map((u) => u.email.toLowerCase()))

  const missingBusinesses = seed.businesses.filter((b) => !businessIds.has(b.id))
  const missingServices = seed.services.filter((s) => !serviceIds.has(s.id))
  const missingUsers = seed.users.filter(
    (u) => !userIds.has(u.id) && !userEmails.has(u.email.toLowerCase()),
  )
  const bookingCodes = new Set(stored.bookings.map((booking) => booking.kode_booking.toUpperCase()))
  const missingBookings = seed.bookings.filter(
    (booking) => !bookingCodes.has(booking.kode_booking.toUpperCase()),
  )

  if (
    missingBusinesses.length === 0 &&
    missingServices.length === 0 &&
    missingUsers.length === 0 &&
    missingBookings.length === 0
  ) {
    return stored
  }

  return {
    businesses: [...stored.businesses, ...missingBusinesses],
    services: [...stored.services, ...missingServices],
    bookings: [...stored.bookings, ...missingBookings],
    users: [...stored.users, ...missingUsers],
    session: stored.session,
  }
}

function loadFromStorage(): MockDatabase | null {
  if (!canUseLocalStorage()) {
    return null
  }
  try {
    const raw = window.localStorage.getItem(MOCK_DB_STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<MockDatabase>
    if (
      Array.isArray(parsed.businesses) &&
      Array.isArray(parsed.services) &&
      Array.isArray(parsed.bookings) &&
      Array.isArray(parsed.users)
    ) {
      return mergeMissingSeeds({
        businesses: parsed.businesses,
        services: parsed.services,
        bookings: parsed.bookings,
        users: parsed.users,
        session: parsed.session ?? null,
      })
    }
    return null
  } catch {
    return null
  }
}

export function saveDb(db: MockDatabase): void {
  memoryDb = db
  if (!canUseLocalStorage()) {
    return
  }
  try {
    window.localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Abaikan error quota / restricted storage, state tetap hidup di memory.
  }
}

export function getDb(): MockDatabase {
  if (!memoryDb) {
    memoryDb = loadFromStorage() ?? createSeedDatabase()
    saveDb(memoryDb)
  }
  return memoryDb
}

export function resetDb(now: Date = new Date()): MockDatabase {
  const seeded = createSeedDatabase(now)
  saveDb(seeded)
  return seeded
}

export function getAuthenticatedContext(): { user: MockUser; business: Business } | null {
  const db = getDb()
  if (!db.session) {
    return null
  }

  const expiresAt = Date.parse(db.session.expires_at)
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    db.session = null
    saveDb(db)
    return null
  }

  const user = db.users.find((item) => item.id === db.session?.user_id)
  const business = db.businesses.find((item) => item.id === db.session?.business_id)
  if (!user || !business) {
    db.session = null
    saveDb(db)
    return null
  }

  return { user, business }
}
