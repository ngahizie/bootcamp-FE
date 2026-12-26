export type UmkmCategory = 'fashion-style' | 'health' | 'restaurant-cafe'

export type UmkmCategoryFilter = 'all' | UmkmCategory

export type DistanceFilterOption = 'all' | '1' | '3' | '5'

export type UmkmSortOption = 'nearest' | 'rating' | 'cheapest'

export interface Coordinates {
  lat: number
  lng: number
}

export interface UmkmDirectoryItem {
  slug: string
  nama_usaha: string
  category: UmkmCategory
  categoryLabel: string
  deskripsi: string
  alamat: string
  area: string
  jam_buka: string
  jam_tutup: string
  rating: number
  reviewCount: number
  startingPrice: number
  estimatedDurationMin: number
  defaultDistanceKm: number
  coords: Coordinates
  highlights: string[]
  accentBadge: string
  imageUrl: string
}

export const UMKM_CATEGORIES: ReadonlyArray<{
  id: UmkmCategoryFilter
  label: string
  shortLabel: string
  imageUrl: string
}> = [
  {
    id: 'all',
    label: 'Semua UMKM',
    shortLabel: 'Semua',
    imageUrl:
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 'fashion-style',
    label: 'Fashion / Style',
    shortLabel: 'Fashion & Style',
    imageUrl:
      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 'health',
    label: 'Health',
    shortLabel: 'Health',
    imageUrl:
      'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=500&q=80',
  },
  {
    id: 'restaurant-cafe',
    label: 'Restaurant / Cafe',
    shortLabel: 'Resto & Cafe',
    imageUrl:
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=500&q=80',
  },
]

export const DISTANCE_FILTERS: ReadonlyArray<{
  value: DistanceFilterOption
  label: string
  maxKm: number | null
}> = [
  { value: 'all', label: 'Semua Jarak', maxKm: null },
  { value: '1', label: '< 1 km', maxKm: 1 },
  { value: '3', label: '< 3 km', maxKm: 3 },
  { value: '5', label: '< 5 km', maxKm: 5 },
]

export const UMKM_DIRECTORY: ReadonlyArray<UmkmDirectoryItem> = [
  {
    slug: 'pangkas-rapi-studio',
    nama_usaha: 'Pangkas Rapi Studio',
    category: 'fashion-style',
    categoryLabel: 'Fashion / Style',
    deskripsi: 'Barbershop lokal modern & rapi tanpa antre lama di kawasan Buah Batu.',
    alamat: 'Jl. Buah Batu No. 128, Bandung',
    area: 'Buah Batu',
    jam_buka: '09:00',
    jam_tutup: '20:00',
    rating: 4.9,
    reviewCount: 248,
    startingPrice: 25000,
    estimatedDurationMin: 30,
    defaultDistanceKm: 0.6,
    coords: { lat: -6.9425, lng: 107.6285 },
    highlights: ['Potong Reguler', 'Potong + Cuci', 'Cukur Jenggot'],
    accentBadge: 'Favorit',
    imageUrl:
      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80',
  },
  {
    slug: 'kopi-teduh-roastery',
    nama_usaha: 'Kopi Teduh Roastery & Kitchen',
    category: 'restaurant-cafe',
    categoryLabel: 'Restaurant / Cafe',
    deskripsi: 'Kedai kopi artisan & ruang kerja nyaman, reservasi meja instan tanpa antre.',
    alamat: 'Jl. Braga No. 54, Bandung',
    area: 'Braga',
    jam_buka: '08:00',
    jam_tutup: '22:00',
    rating: 4.8,
    reviewCount: 312,
    startingPrice: 0,
    estimatedDurationMin: 60,
    defaultDistanceKm: 0.9,
    coords: { lat: -6.9178, lng: 107.6095 },
    highlights: ['Meja 2 Orang', 'Meja 4 Orang', 'Meeting Booth'],
    accentBadge: 'Gratis',
    imageUrl:
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80',
  },
  {
    slug: 'salon-cantik-ayu',
    nama_usaha: 'Salon Cantik Ayu',
    category: 'fashion-style',
    categoryLabel: 'Fashion / Style',
    deskripsi: 'Perawatan rambut, creambath herbal, dan styling wanita dengan suasana tenang.',
    alamat: 'Jl. Riau No. 45, Bandung',
    area: 'Jl. Riau',
    jam_buka: '10:00',
    jam_tutup: '19:00',
    rating: 4.8,
    reviewCount: 184,
    startingPrice: 75000,
    estimatedDurationMin: 45,
    defaultDistanceKm: 1.4,
    coords: { lat: -6.9092, lng: 107.6213 },
    highlights: ['Potong & Blow', 'Creambath Herbal', 'Hair Spa'],
    accentBadge: 'Populer',
    imageUrl:
      'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=80',
  },
  {
    slug: 'klinik-senyum-sehat',
    nama_usaha: 'Klinik Gigi Senyum Sehat',
    category: 'health',
    categoryLabel: 'Health',
    deskripsi: 'Dokter gigi ramah keluarga untuk scaling, tambal estetik, dan kontrol behel.',
    alamat: 'Jl. Ir. H. Juanda (Dago) No. 88, Bandung',
    area: 'Dago',
    jam_buka: '09:00',
    jam_tutup: '20:00',
    rating: 4.9,
    reviewCount: 195,
    startingPrice: 120000,
    estimatedDurationMin: 30,
    defaultDistanceKm: 2.1,
    coords: { lat: -6.8935, lng: 107.6131 },
    highlights: ['Scaling Gigi', 'Kontrol Behel', 'Konsultasi Dokter'],
    accentBadge: 'Spesialis',
    imageUrl:
      'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=600&q=80',
  },
  {
    slug: 'klinik-fisioterapi-prima',
    nama_usaha: 'Klinik Pratama & Fisioterapi Prima',
    category: 'health',
    categoryLabel: 'Health',
    deskripsi: 'Pemeriksaan dokter umum, cek lab ringan, dan terapi pemulihan otot & sendi.',
    alamat: 'Jl. Dr. Djunjunan (Pasteur) No. 112, Bandung',
    area: 'Pasteur',
    jam_buka: '08:00',
    jam_tutup: '21:00',
    rating: 4.7,
    reviewCount: 129,
    startingPrice: 65000,
    estimatedDurationMin: 30,
    defaultDistanceKm: 3.8,
    coords: { lat: -6.8942, lng: 107.588 },
    highlights: ['Dokter Umum', 'Fisioterapi', 'Cek Kesehatan'],
    accentBadge: 'Buka Malam',
    imageUrl:
      'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80',
  },
  {
    slug: 'saung-sunda-asri',
    nama_usaha: 'Saung Sunda Asri',
    category: 'restaurant-cafe',
    categoryLabel: 'Restaurant / Cafe',
    deskripsi: 'Restoran masakan Sunda keluarga dengan saung lesehan dan ruang makan ber-AC.',
    alamat: 'Jl. Dr. Setiabudi No. 176, Bandung',
    area: 'Setiabudi',
    jam_buka: '10:00',
    jam_tutup: '21:30',
    rating: 4.8,
    reviewCount: 410,
    startingPrice: 0,
    estimatedDurationMin: 90,
    defaultDistanceKm: 4.4,
    coords: { lat: -6.8695, lng: 107.594 },
    highlights: ['Saung Keluarga', 'Meja Indoor AC', 'Paket Liwet'],
    accentBadge: 'Keluarga',
    imageUrl:
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80',
  },
]

const EARTH_RADIUS_KM = 6371

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180
}

/**
 * Menghitung jarak garis lurus (Haversine) dalam kilometer antara dua koordinat.
 */
export function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10
}

export function formatDistanceKm(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`
  }
  return `${distanceKm.toFixed(1).replace('.', ',')} km`
}

export interface UmkmWithDistance extends UmkmDirectoryItem {
  distanceKm: number
}

export interface FilterUmkmOptions {
  query?: string
  category?: UmkmCategoryFilter
  distanceFilter?: DistanceFilterOption
  sortBy?: UmkmSortOption
  userCoords?: Coordinates | null
}

export function filterAndSortUmkm(
  items: ReadonlyArray<UmkmDirectoryItem>,
  options: FilterUmkmOptions = {},
): UmkmWithDistance[] {
  const {
    query = '',
    category = 'all',
    distanceFilter = 'all',
    sortBy = 'nearest',
    userCoords = null,
  } = options

  const normalizedQuery = query.trim().toLowerCase()
  const maxKm = DISTANCE_FILTERS.find((item) => item.value === distanceFilter)?.maxKm ?? null

  const enriched: UmkmWithDistance[] = items.map((item) => ({
    ...item,
    distanceKm: userCoords ? calculateDistanceKm(userCoords, item.coords) : item.defaultDistanceKm,
  }))

  const filtered = enriched.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false
    }
    if (maxKm !== null && item.distanceKm > maxKm) {
      return false
    }
    if (normalizedQuery.length > 0) {
      const haystack = [
        item.nama_usaha,
        item.deskripsi,
        item.alamat,
        item.area,
        item.categoryLabel,
        ...item.highlights,
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(normalizedQuery)) {
        return false
      }
    }
    return true
  })

  return filtered.sort((a, b) => {
    if (sortBy === 'rating') {
      return b.rating - a.rating || a.distanceKm - b.distanceKm
    }
    if (sortBy === 'cheapest') {
      return a.startingPrice - b.startingPrice || a.distanceKm - b.distanceKm
    }
    return a.distanceKm - b.distanceKm || b.rating - a.rating
  })
}
