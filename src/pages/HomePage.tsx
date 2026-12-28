import {
  CalendarCheck2Icon,
  CheckIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  ClockIcon,
  HomeIcon,
  LocateFixedIcon,
  LogOutIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  StarIcon,
  StoreIcon,
  TicketIcon,
  UserRoundIcon,
  XIcon,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { getCustomerBookings, getFriendlyErrorMessage, isApiError, queryKeys } from '@/api'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { BrandLogo, EmptyState, ErrorState, LoadingSkeleton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  UMKM_CATEGORIES,
  UMKM_DIRECTORY,
  formatDistanceKm,
  type Coordinates,
  type UmkmCategoryFilter,
  type UmkmSortOption,
} from '@/data/umkmDirectory'
import type { CustomerProfile } from '@/api'
import {
  readCustomerSession,
  saveCustomerSession,
  useOptionalCustomerAuth,
} from '@/features/customerAuth'
import { usePublicBusinessesQuery } from '@/features/public'
import { CustomerActivitySection } from '@/features/public/CustomerActivitySection'
import { DEMO_SAMPLE_TICKETS } from '@/lib/demoTickets'
import { formatDurasi, formatRupiah, formatTanggal } from '@/lib/format'
import { normalizeWa } from '@/lib/phone'
import { evaluateStoreAvailability, readStoredBusinessesMap } from '@/lib/storeOperational'
import { cn } from '@/lib/utils'

type CustomerTab = 'home' | 'tiket' | 'aktivitas' | 'akun'

interface LocalBookingItem {
  id: string
  kode_booking: string
  business_id?: string
  service_id?: string
  nama_pelanggan?: string
  no_wa?: string | null
  status?: string
  tanggal?: string
  jam_mulai?: string
  jam_selesai?: string
  businessName?: string
  serviceName?: string
}

const BOOKING_STATUS_LABEL: Readonly<Record<string, string>> = {
  menunggu: 'Menunggu',
  sedang_dilayani: 'Sedang Dilayani',
  selesai: 'Selesai',
  batal: 'Batal',
}

const BOOKING_STATUS_CLASS: Readonly<Record<string, string>> = {
  menunggu: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  sedang_dilayani: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  selesai: 'bg-muted text-muted-foreground',
  batal: 'bg-destructive/10 text-destructive',
}

const DEFAULT_BANDUNG_COORDS: Coordinates = {
  lat: -6.935,
  lng: 107.622,
}

const USER_COORDS_STORAGE_KEY = 'siram_user_coords_v1'

function readStoredUserCoords(): Coordinates | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(USER_COORDS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Coordinates>
    if (
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lng)
    ) {
      return { lat: parsed.lat, lng: parsed.lng }
    }
    return null
  } catch {
    return null
  }
}

function saveStoredUserCoords(coords: Coordinates | null): void {
  if (typeof window === 'undefined') return
  try {
    if (coords) {
      window.localStorage.setItem(USER_COORDS_STORAGE_KEY, JSON.stringify(coords))
    } else {
      window.localStorage.removeItem(USER_COORDS_STORAGE_KEY)
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

function formatProfileUpdateError(error: unknown): string {
  if (isApiError(error) && error.details) {
    const detailMessages = Object.values(error.details).filter(
      (value): value is string => typeof value === 'string' && value.trim().length > 0,
    )
    if (detailMessages.length > 0) {
      return `${getFriendlyErrorMessage(error)}: ${detailMessages.join(', ')}`
    }
  }
  return getFriendlyErrorMessage(error)
}

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=600&q=80'

const CATEGORY_LABEL_MAP: Record<string, string> = {
  'fashion-style': 'Fashion / Style',
  health: 'Health',
  'restaurant-cafe': 'Restaurant / Cafe',
}

function formatSafeTanggal(date: string): string {
  try {
    return formatTanggal(date)
  } catch {
    return date
  }
}

const DIRECTORY_META_BY_SLUG = new Map(UMKM_DIRECTORY.map((item) => [item.slug, item]))
function getInitials(nama: string): string {
  const parts = nama.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'P'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}
function readLocalBookings(customer: CustomerProfile | null): LocalBookingItem[] {
  if (typeof window === 'undefined' || !customer) return []
  try {
    const raw = window.localStorage.getItem('bootcamp_mock_db_v2')
    if (!raw) return []
    const parsed = JSON.parse(raw) as {
      bookings?: LocalBookingItem[]
      businesses?: Array<{ id: string; nama_usaha: string }>
      services?: Array<{ id: string; nama_layanan: string }>
    }
    if (!Array.isArray(parsed.bookings)) return []

    const businessMap = new Map((parsed.businesses ?? []).map((biz) => [biz.id, biz.nama_usaha]))
    const serviceMap = new Map((parsed.services ?? []).map((srv) => [srv.id, srv.nama_layanan]))

    const customerPhone = customer.telepon ? normalizeWa(customer.telepon) : null
    const customerNameLower = customer.nama.trim().toLowerCase()

    const matched = parsed.bookings.filter((item) => {
      const bookingPhone = item.no_wa ? normalizeWa(item.no_wa) : null
      if (customerPhone && bookingPhone && customerPhone === bookingPhone) {
        return true
      }
      return (item.nama_pelanggan ?? '').trim().toLowerCase() === customerNameLower
    })

    return matched.slice(0, 12).map((item) => ({
      ...item,
      businessName: item.business_id ? businessMap.get(item.business_id) : undefined,
      serviceName: item.service_id ? serviceMap.get(item.service_id) : undefined,
    }))
  } catch {
    return []
  }
}
export function HomePage() {
  const navigate = useNavigate()
  const customerAuth = useOptionalCustomerAuth()
  const [activeTab, setActiveTab] = useState<CustomerTab>('home')
  const [fallbackCustomer, setFallbackCustomer] = useState<CustomerProfile | null>(() =>
    readCustomerSession(),
  )
  const customerUser = customerAuth ? customerAuth.customer : fallbackCustomer
  const needsOnboarding = Boolean(
    customerUser && (customerUser.needs_profile_completion || !customerUser.telepon.trim()),
  )
  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const [dismissedOnboarding, setDismissedOnboarding] = useState(false)
  const [loginNama, setLoginNama] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginTelepon, setLoginTelepon] = useState('')
  const [loginKota, setLoginKota] = useState('')
  const [profileEdited, setProfileEdited] = useState(false)
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<UmkmCategoryFilter>('all')
  const [sortBy, setSortBy] = useState<UmkmSortOption>('nearest')
  const [userCoords, setUserCoords] = useState<Coordinates | null>(() => readStoredUserCoords())
  const [locating, setLocating] = useState(false)
  const [ticketCodeInput, setTicketCodeInput] = useState('')
  const customerBookingsQuery = useQuery({
    queryKey: queryKeys.customerBookings,
    queryFn: getCustomerBookings,
    enabled: Boolean(customerUser) && (activeTab === 'tiket' || activeTab === 'aktivitas'),
  })
  const localBookings = useMemo(
    () =>
      import.meta.env.VITE_USE_MOCK === 'true' || import.meta.env.MODE === 'test'
        ? readLocalBookings(customerUser)
        : [],
    [customerUser],
  )
  const myTickets = useMemo<LocalBookingItem[]>(() => {
    const apiList = Array.isArray(customerBookingsQuery.data)
      ? customerBookingsQuery.data.filter((item) => Boolean(item && typeof item === 'object'))
      : []
    const mappedApi: LocalBookingItem[] = apiList.map((item) => ({
      id: item.id,
      kode_booking: item.kode_booking,
      status: item.status,
      tanggal: item.tanggal,
      jam_mulai: item.jam_mulai,
      jam_selesai: item.jam_selesai,
      businessName: item.nama_usaha,
      serviceName: item.nama_layanan,
    }))
    if (localBookings.length === 0) {
      return mappedApi
    }
    const seenCodes = new Set(mappedApi.map((item) => item.kode_booking))
    const merged = [...mappedApi]
    for (const localItem of localBookings) {
      if (!seenCodes.has(localItem.kode_booking)) {
        seenCodes.add(localItem.kode_booking)
        merged.push(localItem)
      }
    }
    return merged
  }, [customerBookingsQuery.data, localBookings])
  const storedBusinesses = useMemo(
    () =>
      import.meta.env.VITE_USE_MOCK === 'true' || import.meta.env.MODE === 'test'
        ? readStoredBusinessesMap()
        : {},
    [],
  )
  const isProfileDialogOpen = loginModalOpen || (needsOnboarding && !dismissedOnboarding)
  const effectiveNama = profileEdited ? loginNama : (customerUser?.nama ?? '')
  const effectiveEmail = profileEdited ? loginEmail : (customerUser?.email ?? '')
  const effectiveTelepon = profileEdited ? loginTelepon : (customerUser?.telepon ?? '')
  const effectiveKota = profileEdited ? loginKota : (customerUser?.kota ?? '')

  const openLoginModal = () => {
    setLoginNama(customerUser?.nama ?? '')
    setLoginEmail(customerUser?.email ?? '')
    setLoginTelepon(customerUser?.telepon ?? '')
    setLoginKota(customerUser?.kota ?? '')
    setProfileErrorMsg(null)
    setProfileEdited(true)
    setLoginModalOpen(true)
  }

  const handleProfileDialogOpenChange = (open: boolean) => {
    setLoginModalOpen(open)
    if (!open) {
      setProfileEdited(false)
      setProfileErrorMsg(null)
      if (needsOnboarding) {
        setDismissedOnboarding(true)
      }
    }
  }

  const handleCustomerLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProfileErrorMsg(null)

    const nama = effectiveNama.trim()
    const email = effectiveEmail.trim()
    const telepon = effectiveTelepon.trim()
    const kota = effectiveKota.trim() || undefined
    if (!nama || !email || !telepon) {
      const msg = 'Nama, email, dan nomor telepon wajib diisi.'
      setProfileErrorMsg(msg)
      toast.error(msg)
      return
    }
    if (customerAuth && customerUser) {
      setIsSavingProfile(true)
      try {
        await customerAuth.updateProfile({ nama, email, telepon, kota })
        setLoginModalOpen(false)
        setDismissedOnboarding(false)
        setProfileEdited(false)
        setProfileErrorMsg(null)
        toast.success(
          needsOnboarding ? 'Data akun berhasil dilengkapi!' : 'Profil pelanggan diperbarui.',
        )
        return
      } catch (error) {
        const msg = formatProfileUpdateError(error)
        setProfileErrorMsg(msg)
        toast.error(msg)
        return
      } finally {
        setIsSavingProfile(false)
      }
    }
    const profile: CustomerProfile = {
      ...customerUser,
      id: customerUser?.id ?? 'cust-local',
      nama,
      email,
      telepon,
      kota,
      is_new_user: false,
      needs_profile_completion: false,
    }
    setFallbackCustomer(profile)
    saveCustomerSession(profile)
    setLoginModalOpen(false)
    setDismissedOnboarding(false)
    setProfileEdited(false)
    setProfileErrorMsg(null)
    toast.success(needsOnboarding ? 'Data akun berhasil dilengkapi!' : `Selamat datang, ${nama}!`)
  }

  const handleCustomerLogout = () => {
    if (customerAuth) {
      void customerAuth.logout()
    } else {
      setFallbackCustomer(null)
      saveCustomerSession(null)
    }
    toast.info('Anda telah keluar dari akun pelanggan.')
  }

  const effectiveCoords = userCoords ?? DEFAULT_BANDUNG_COORDS
  const directoryParams = useMemo(
    () => ({
      q: searchQuery.trim() || undefined,
      category: selectedCategory === 'all' ? undefined : selectedCategory,
      sort: (sortBy === 'rating' ? 'rating' : 'nearest') as 'nearest' | 'rating',
      lat: effectiveCoords.lat,
      lng: effectiveCoords.lng,
    }),
    [searchQuery, selectedCategory, sortBy, effectiveCoords.lat, effectiveCoords.lng],
  )

  const hasActiveFilters = searchQuery.trim().length > 0 || selectedCategory !== 'all'
  const directoryQuery = usePublicBusinessesQuery(directoryParams)
  const summaryQuery = usePublicBusinessesQuery({ sort: 'rating' }, { enabled: hasActiveFilters })

  const businesses = useMemo(() => directoryQuery.data?.businesses ?? [], [directoryQuery.data])

  const categoryCounts = useMemo(() => {
    const source = hasActiveFilters ? (summaryQuery.data?.businesses ?? businesses) : businesses
    const counts: Record<UmkmCategoryFilter, number> = {
      all: source.length,
      'fashion-style': 0,
      health: 0,
      'restaurant-cafe': 0,
    }
    for (const item of source) {
      if (
        item.category === 'fashion-style' ||
        item.category === 'health' ||
        item.category === 'restaurant-cafe'
      ) {
        counts[item.category] += 1
      }
    }
    return counts
  }, [hasActiveFilters, summaryQuery.data, businesses])

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.info('Browser belum mendukung deteksi lokasi, memakai lokasi default Bandung.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: Coordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }
        setUserCoords(coords)
        saveStoredUserCoords(coords)
        setSortBy('nearest')
        setLocating(false)
        toast.success('Jarak UMKM diperbarui sesuai lokasi Anda.')
      },
      () => {
        setLocating(false)
        toast.info('Izin lokasi belum aktif, menampilkan estimasi jarak area Bandung.')
      },
      { timeout: 6_000 },
    )
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    setSelectedCategory('all')
    setSortBy('nearest')
  }

  const handleCheckTicket = (event: FormEvent) => {
    event.preventDefault()
    const cleaned = ticketCodeInput.trim().replace(/^#/, '').toUpperCase()
    if (!cleaned) {
      toast.error('Masukkan kode booking terlebih dahulu.')
      return
    }
    void navigate(`/ticket/${encodeURIComponent(cleaned)}`)
  }

  const customerKota = customerUser?.kota?.trim() ?? ''
  const locationLabel = locating
    ? 'Mencari lokasi Anda...'
    : userCoords
      ? customerKota
        ? `${customerKota} • Sekitar Anda`
        : 'Lokasi Terdeteksi • Sekitar Anda'
      : customerKota || 'Bandung • Buah Batu, Braga, Dago & Sekitarnya'

  return (
    <div className="bg-background text-foreground flex min-h-svh flex-col">
      {/* Header putih bersih ala GrabFood (non-fixed) */}
      <header className="border-border bg-card border-b">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <div className="leading-tight">
              <span className="text-brand-accent block text-lg font-extrabold tracking-tight">
                SIRAM
              </span>
              <span className="text-muted-foreground hidden text-[11px] font-medium sm:block">
                Sistem Reservasi &amp; Antrean UMKM
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/landing"
              className="text-muted-foreground hover:text-foreground hidden min-h-9 items-center rounded-full px-3 text-xs font-medium transition-colors sm:inline-flex"
            >
              Tentang
            </Link>
            {customerUser ? (
              <button
                type="button"
                onClick={() => setActiveTab('akun')}
                className="border-border bg-card hover:bg-muted/60 flex min-h-9 max-w-48 items-center gap-2 rounded-full border py-1 pr-3 pl-1 transition-colors"
              >
                <span className="bg-brand-accent text-brand-accent-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                  {getInitials(customerUser.nama)}
                </span>
                <span className="text-foreground truncate text-xs font-semibold">
                  {customerUser.nama}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void navigate('/login')}
                className="border-border bg-card hover:bg-muted/60 flex min-h-9 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 transition-colors"
              >
                <span className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-full">
                  <UserRoundIcon className="size-4" aria-hidden="true" />
                </span>
                <span className="text-foreground text-xs font-semibold">Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        {activeTab === 'home' ? (
          <>
            {/* Blok Lokasi + Searchbar + Kartu Foto Kategori ala GrabFood */}
            <section className="bg-card border-border space-y-4 rounded-2xl border p-4 shadow-2xs sm:p-5">
              {/* Bar Lokasi */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                  className="bg-muted/60 hover:bg-muted flex min-h-11 flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors"
                >
                  <span className="text-muted-foreground shrink-0 text-xs font-medium">Lokasi</span>
                  <MapPinIcon className="size-4 shrink-0 text-rose-500" aria-hidden="true" />
                  <span className="text-foreground truncate text-xs font-semibold sm:text-sm">
                    {locationLabel}
                  </span>
                </button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                  className="min-h-11 shrink-0 gap-1.5 rounded-xl"
                >
                  <LocateFixedIcon className="text-brand-accent size-4" aria-hidden="true" />
                  <span>{locating ? 'Mencari...' : 'Gunakan GPS'}</span>
                </Button>
              </div>

              {/* Searchbar Pill Abu Lembut ala GrabFood */}
              <div className="relative">
                <SearchIcon
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Cari UMKM, layanan, atau lokasi"
                  placeholder="Cari UMKM, layanan, atau area (mis. potong rambut, klinik, kopi)"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="bg-muted/70 placeholder:text-muted-foreground h-11 rounded-full border-0 pr-10 pl-10 text-sm focus-visible:bg-white focus-visible:ring-2"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setSearchQuery('')}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Kartu Foto Kategori ala GrabFood */}
              <div
                role="group"
                aria-label="Kategori UMKM"
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3"
              >
                {UMKM_CATEGORIES.map((category) => {
                  const isSelected = selectedCategory === category.id
                  return (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedCategory(category.id)}
                      className={cn(
                        'group focus-visible:ring-ring relative h-20 overflow-hidden rounded-xl text-left transition-all outline-none focus-visible:ring-2 sm:h-24',
                        isSelected
                          ? 'ring-brand-accent ring-2 ring-offset-2'
                          : 'opacity-90 hover:opacity-100',
                      )}
                    >
                      <img
                        src={category.imageUrl}
                        alt=""
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div
                        className={cn(
                          'absolute inset-0 transition-colors',
                          isSelected ? 'bg-emerald-950/60' : 'bg-black/50 group-hover:bg-black/45',
                        )}
                      />
                      <div className="relative z-10 flex h-full flex-col justify-between p-2.5 text-white sm:p-3">
                        <span className="self-end rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-xs">
                          {categoryCounts[category.id]}
                        </span>
                        <span className="text-xs leading-tight font-bold drop-shadow-xs sm:text-sm">
                          {category.shortLabel}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Heading & Filter Jarak / Urutan */}
            <section aria-labelledby="umkm-list-heading" className="space-y-4">
              <div className="space-y-1">
                <div className="text-muted-foreground flex items-center gap-1 text-xs">
                  <span className="text-brand-accent font-medium">Beranda</span>
                  <ChevronRightIcon className="size-3.5" aria-hidden="true" />
                  <span>
                    {UMKM_CATEGORIES.find((c) => c.id === selectedCategory)?.label ?? 'Semua UMKM'}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h1
                    id="umkm-list-heading"
                    className="text-foreground text-xl font-bold tracking-tight sm:text-2xl"
                  >
                    SIRAM: Sistem Reservasi &amp; Antrean UMKM di{' '}
                    <span className="text-brand-accent">
                      {userCoords ? 'Sekitar Anda' : customerKota || 'Bandung'}
                    </span>
                  </h1>
                  {hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleResetFilters}
                      className="text-brand-accent min-h-9"
                    >
                      Reset Filter
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* Chip Urutan */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground mr-1 inline-flex items-center gap-1 text-xs font-medium">
                  <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
                  Urutkan:
                </span>
                {(
                  [
                    { id: 'nearest', label: 'Terdekat' },
                    { id: 'rating', label: 'Rating Tertinggi' },
                  ] as ReadonlyArray<{ id: UmkmSortOption; label: string }>
                ).map((option) => {
                  const isSelected = sortBy === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSortBy(option.id)}
                      className={cn(
                        'min-h-9 rounded-full border px-3 text-xs font-medium transition-colors',
                        isSelected
                          ? 'border-brand-accent bg-brand-accent/10 text-brand-accent font-semibold'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>

              {/* Daftar Card UMKM ala GrabFood (Horizontal Thumbnail + Verified Check + Badge Hijau) */}
              {directoryQuery.isPending ? (
                <LoadingSkeleton variant="card" count={6} label="Memuat daftar UMKM..." />
              ) : directoryQuery.isError ? (
                <ErrorState
                  title="Gagal memuat daftar UMKM"
                  message={getFriendlyErrorMessage(directoryQuery.error)}
                  onRetry={() => {
                    void directoryQuery.refetch()
                  }}
                />
              ) : businesses.length === 0 ? (
                <EmptyState
                  icon={<StoreIcon className="size-6" aria-hidden="true" />}
                  title="Tidak ada UMKM yang cocok"
                  description="Coba ubah kata kunci pencarian, kategori, atau perluas batas jarak pencarian Anda."
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleResetFilters}
                      className="min-h-11 rounded-full"
                    >
                      Tampilkan Semua UMKM
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {businesses.map((umkm) => {
                    const meta = DIRECTORY_META_BY_SLUG.get(umkm.slug)
                    const liveBusiness = storedBusinesses[umkm.slug]
                    const availability = liveBusiness
                      ? evaluateStoreAvailability(liveBusiness)
                      : null
                    const isClosed = Boolean(availability?.isClosedToday)
                    const displayName = liveBusiness?.nama_usaha || umkm.nama_usaha
                    const imageUrl =
                      liveBusiness?.foto_utama ||
                      umkm.image_url ||
                      meta?.imageUrl ||
                      DEFAULT_FALLBACK_IMAGE
                    const categoryLabel =
                      (umkm.category ? CATEGORY_LABEL_MAP[umkm.category] : undefined) ??
                      meta?.categoryLabel ??
                      'UMKM Jasa'
                    const subtitleDetail = meta?.highlights[0] ?? umkm.area ?? umkm.alamat
                    const accentBadge = isClosed
                      ? (availability?.badgeLabel ?? 'Tutup')
                      : (meta?.accentBadge ?? umkm.area ?? 'Terverifikasi')
                    const estimatedDurationMin = meta?.estimatedDurationMin ?? 30
                    const distanceKm = umkm.distance_km ?? meta?.defaultDistanceKm ?? null
                    const startingPrice = umkm.starting_price ?? meta?.startingPrice ?? null

                    return (
                      <article
                        key={umkm.slug}
                        data-testid={`umkm-card-${umkm.slug}`}
                        data-store-closed={isClosed ? 'true' : 'false'}
                        className={cn(
                          'group flex gap-3.5 rounded-2xl border p-3 shadow-2xs transition-all',
                          isClosed
                            ? 'border-border bg-muted/65 opacity-75'
                            : 'bg-card border-border hover:border-brand-accent/50 hover:shadow-md',
                        )}
                      >
                        {/* Thumbnail Foto Kotak ala GrabFood */}
                        <Link
                          to={`/${umkm.slug}`}
                          aria-hidden="true"
                          tabIndex={-1}
                          className="bg-muted relative size-24 shrink-0 overflow-hidden rounded-xl sm:size-28"
                        >
                          <img
                            src={imageUrl}
                            alt=""
                            loading="lazy"
                            className={cn(
                              'size-full object-cover transition-transform duration-300',
                              isClosed ? 'grayscale' : 'group-hover:scale-105',
                            )}
                          />
                          <span
                            className={cn(
                              'absolute top-1.5 left-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold shadow-2xs',
                              isClosed
                                ? 'bg-muted-foreground/90 text-white'
                                : 'bg-brand-accent text-brand-accent-foreground',
                            )}
                          >
                            {accentBadge}
                          </span>
                          {!isClosed ? (
                            <span
                              aria-hidden="true"
                              className="bg-brand-accent text-brand-accent-foreground absolute right-1.5 bottom-1.5 flex size-5 items-center justify-center rounded-full border-2 border-white shadow-2xs"
                            >
                              <CheckIcon className="size-3 stroke-[3]" />
                            </span>
                          ) : null}
                        </Link>

                        {/* Detail UMKM */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                          <div className="space-y-1">
                            <Link
                              to={`/${umkm.slug}`}
                              className={cn(
                                'line-clamp-1 text-sm leading-snug font-bold transition-colors sm:text-base',
                                isClosed
                                  ? 'text-muted-foreground'
                                  : 'text-foreground group-hover:text-brand-accent',
                              )}
                            >
                              {displayName}
                            </Link>
                            <p className="text-muted-foreground line-clamp-1 text-xs">
                              {categoryLabel} • {subtitleDetail}
                            </p>

                            {/* Rating • Durasi • Jarak persis seperti GrabFood */}
                            <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                              <span className="text-foreground inline-flex items-center gap-1 font-semibold">
                                <StarIcon
                                  className={cn(
                                    'size-3.5',
                                    isClosed
                                      ? 'fill-muted-foreground/50 text-muted-foreground/50'
                                      : 'fill-amber-400 text-amber-400',
                                  )}
                                  aria-hidden="true"
                                />
                                {(umkm.rating ?? 0).toFixed(1)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <ClockIcon className="size-3 shrink-0" aria-hidden="true" />
                                {formatDurasi(estimatedDurationMin)}
                              </span>
                              {distanceKm !== null ? (
                                <span data-testid={`distance-${umkm.slug}`}>
                                  • {formatDistanceKm(distanceKm)}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {/* Harga & Aksi Cepat */}
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span
                              className={cn(
                                'truncate text-xs font-bold tabular-nums',
                                isClosed ? 'text-muted-foreground' : 'text-brand-accent',
                              )}
                            >
                              {startingPrice === null
                                ? 'Lihat layanan'
                                : startingPrice === 0
                                  ? 'Gratis'
                                  : `Mulai ${formatRupiah(startingPrice)}`}
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {isClosed ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  disabled
                                  className="h-8 rounded-full px-3 text-xs font-semibold"
                                >
                                  Tutup
                                </Button>
                              ) : (
                                <Button
                                  asChild
                                  size="sm"
                                  className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 h-8 rounded-full px-3 text-xs font-semibold"
                                >
                                  <Link to={`/${umkm.slug}/book`}>Booking</Link>
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}

        {activeTab === 'tiket' ? (
          <section
            id="cek-tiket"
            aria-labelledby="check-ticket-heading"
            className="mx-auto max-w-2xl space-y-4"
          >
            <div className="bg-card border-border space-y-5 rounded-2xl border p-5 shadow-2xs sm:p-6">
              <div className="flex items-start gap-3">
                <div className="bg-brand-accent/10 text-brand-accent flex size-11 shrink-0 items-center justify-center rounded-xl">
                  <TicketIcon className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h1
                    id="check-ticket-heading"
                    className="text-foreground text-lg font-bold tracking-tight sm:text-xl"
                  >
                    Cek Status Tiket
                  </h1>
                  <p className="text-muted-foreground mt-1 text-xs sm:text-sm">
                    Masukkan kode booking untuk memantau posisi antrean dan status layanan secara
                    real-time tanpa perlu chat admin.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCheckTicket} className="flex flex-col gap-2.5 sm:flex-row">
                <Input
                  type="text"
                  aria-label="Kode booking tiket"
                  placeholder="Contoh: INV-DEM237"
                  value={ticketCodeInput}
                  onChange={(event) => setTicketCodeInput(event.target.value)}
                  className="min-h-11 flex-1 rounded-full font-mono uppercase"
                />
                <Button
                  type="submit"
                  className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 shrink-0 gap-1.5 rounded-full px-5"
                >
                  <CalendarCheck2Icon className="size-4" aria-hidden="true" />
                  Cek Tiket
                </Button>
              </form>

              <div className="border-border border-t pt-4">
                <p className="text-muted-foreground mb-2 text-xs font-medium">
                  Contoh tiket (klik untuk lihat):
                </p>
                <div className="flex flex-wrap gap-2">
                  {DEMO_SAMPLE_TICKETS.map((sample) => (
                    <Link
                      key={sample.kode}
                      to={`/ticket/${sample.kode}`}
                      className="border-border bg-muted/40 text-foreground hover:border-brand-accent/60 inline-flex min-h-11 items-center rounded-full border px-3 font-mono text-xs font-semibold"
                    >
                      #{sample.kode}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {customerUser ? (
              <ErrorBoundary
                variant="section"
                resetKey={activeTab}
                title="Gagal memuat tiket Anda"
                onReset={() => {
                  void customerBookingsQuery.refetch()
                }}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-foreground text-sm font-bold sm:text-base">Tiket Saya</h2>
                    {myTickets.length > 0 ? (
                      <span className="text-muted-foreground text-xs">
                        {myTickets.length} tiket
                      </span>
                    ) : null}
                  </div>

                  {customerBookingsQuery.isLoading && myTickets.length === 0 ? (
                    <LoadingSkeleton variant="list" count={2} label="Memuat tiket saya..." />
                  ) : customerBookingsQuery.isError && myTickets.length === 0 ? (
                    isApiError(customerBookingsQuery.error) &&
                    customerBookingsQuery.error.status === 401 ? (
                      <div className="bg-card border-border flex flex-col items-center justify-center gap-3 rounded-2xl border p-6 text-center shadow-2xs">
                        <p className="text-muted-foreground text-xs sm:text-sm">
                          Sesi masuk Anda telah berakhir. Masuk kembali untuk melihat tiket Anda.
                        </p>
                        <Button
                          asChild
                          size="sm"
                          className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 rounded-full px-6"
                        >
                          <Link to="/login">Masuk</Link>
                        </Button>
                      </div>
                    ) : (
                      <ErrorState
                        title="Gagal memuat tiket Anda"
                        message={getFriendlyErrorMessage(customerBookingsQuery.error)}
                        onRetry={() => {
                          void customerBookingsQuery.refetch()
                        }}
                      />
                    )
                  ) : myTickets.length === 0 ? (
                    <div className="bg-card border-border flex flex-col items-center justify-center gap-3 rounded-2xl border p-6 text-center shadow-2xs">
                      <p className="text-muted-foreground text-xs sm:text-sm">
                        Belum ada tiket reservasi atas nama {customerUser.nama}.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setActiveTab('home')}
                        className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 rounded-full"
                      >
                        Jelajahi UMKM
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {myTickets.map((booking) => {
                        const statusKey = booking.status ?? 'menunggu'
                        const statusLabel = BOOKING_STATUS_LABEL[statusKey] ?? statusKey
                        const statusClass =
                          BOOKING_STATUS_CLASS[statusKey] ?? 'bg-muted text-muted-foreground'
                        return (
                          <Link
                            key={booking.id}
                            to={`/ticket/${booking.kode_booking}`}
                            data-testid={`ticket-card-${booking.kode_booking}`}
                            className="bg-card border-border hover:border-brand-accent/60 group flex w-full items-center justify-between gap-4 rounded-2xl border p-4 shadow-2xs transition-all hover:shadow-md"
                          >
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-foreground font-mono text-sm font-bold">
                                  #{booking.kode_booking}
                                </span>
                                <span
                                  className={cn(
                                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                    statusClass,
                                  )}
                                >
                                  {statusLabel}
                                </span>
                              </div>
                              <p className="text-foreground truncate text-sm font-semibold">
                                {booking.businessName ?? 'Reservasi UMKM'}
                                {booking.serviceName ? ` • ${booking.serviceName}` : ''}
                              </p>
                              {booking.tanggal ? (
                                <p className="text-muted-foreground truncate text-xs tabular-nums">
                                  {formatSafeTanggal(booking.tanggal)}
                                  {booking.jam_mulai
                                    ? ` • ${booking.jam_mulai}${booking.jam_selesai ? `–${booking.jam_selesai}` : ''}`
                                    : ''}
                                </p>
                              ) : null}
                            </div>

                            <div className="text-brand-accent flex shrink-0 items-center gap-1 text-xs font-semibold">
                              <span>Buka</span>
                              <ChevronRightIcon
                                className="size-4 transition-transform group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              </ErrorBoundary>
            ) : null}
          </section>
        ) : null}

        {activeTab === 'aktivitas' ? (
          !customerUser ? (
            <section
              aria-labelledby="aktivitas-heading"
              className="mx-auto flex min-h-[60svh] max-w-2xl flex-col items-center justify-center p-8 text-center"
            >
              <h1 id="aktivitas-heading" className="sr-only">
                Aktivitas Antrean
              </h1>
              <Button
                type="button"
                onClick={() => void navigate('/login')}
                className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 rounded-full px-8 font-semibold"
              >
                Masuk
              </Button>
            </section>
          ) : (
            <ErrorBoundary
              variant="section"
              resetKey={activeTab}
              title="Gagal memuat aktivitas antrean"
              onReset={() => {
                void customerBookingsQuery.refetch()
              }}
            >
              <CustomerActivitySection
                customerName={customerUser.nama}
                onExploreUmkm={() => setActiveTab('home')}
              />
            </ErrorBoundary>
          )
        ) : null}

        {activeTab === 'akun' ? (
          !customerUser ? (
            <section
              aria-labelledby="akun-heading"
              className="mx-auto flex min-h-[60svh] max-w-2xl flex-col items-center justify-center p-8 text-center"
            >
              <h1 id="akun-heading" className="sr-only">
                Akun Pelanggan
              </h1>
              <Button
                type="button"
                onClick={() => void navigate('/login')}
                className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 rounded-full px-8 font-semibold"
              >
                Masuk
              </Button>
            </section>
          ) : (
            <section aria-labelledby="akun-heading" className="mx-auto max-w-2xl space-y-4">
              {/* Kartu Header Profil Pelanggan */}
              <div className="bg-card border-border flex items-center justify-between gap-4 rounded-2xl border p-5 shadow-2xs">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="bg-brand-accent text-brand-accent-foreground flex size-14 shrink-0 items-center justify-center rounded-full text-lg font-extrabold shadow-xs">
                    {getInitials(customerUser.nama)}
                  </div>
                  <div className="min-w-0">
                    <h1
                      id="akun-heading"
                      className="text-foreground truncate text-lg font-bold tracking-tight sm:text-xl"
                    >
                      {customerUser.nama}
                    </h1>
                    <p className="text-brand-accent mt-0.5 inline-flex items-center gap-1 text-xs font-semibold">
                      <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
                      Akun Pelanggan SIRAM
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={openLoginModal}
                  className="shrink-0 rounded-full text-xs"
                >
                  Ubah Profil
                </Button>
              </div>

              {/* Informasi Akun */}
              <div className="bg-card border-border divide-border divide-y rounded-2xl border shadow-2xs">
                <div className="flex items-center gap-3 p-4">
                  <UserRoundIcon
                    className="text-muted-foreground size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground text-xs">Nama Lengkap</p>
                    <p className="text-foreground truncate text-sm font-semibold">
                      {customerUser.nama}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4">
                  <MailIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground text-xs">Email</p>
                    <p className="text-foreground truncate text-sm font-semibold">
                      {customerUser.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4">
                  <PhoneIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground text-xs">Nomor Telepon</p>
                    <p className="text-foreground truncate text-sm font-semibold tabular-nums">
                      {customerUser.telepon || 'Belum diisi'}
                    </p>
                  </div>
                </div>

                {customerUser.kota ? (
                  <div className="flex items-center gap-3 p-4">
                    <MapPinIcon
                      className="text-muted-foreground size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-muted-foreground text-xs">Kota / Domisili</p>
                      <p className="text-foreground truncate text-sm font-semibold">
                        {customerUser.kota}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <MapPinIcon className="size-4 shrink-0 text-rose-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs">Lokasi Pencarian</p>
                      <p className="text-foreground truncate text-sm font-medium">
                        {locationLabel}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleUseMyLocation}
                    disabled={locating}
                    className="rounded-full text-xs"
                  >
                    <LocateFixedIcon className="mr-1.5 size-3.5" aria-hidden="true" />
                    {locating ? 'Mendeteksi...' : 'Perbarui'}
                  </Button>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleCustomerLogout}
                className="text-destructive hover:text-destructive min-h-11 w-full gap-2 rounded-2xl"
              >
                <LogOutIcon className="size-4" aria-hidden="true" />
                Keluar
              </Button>
            </section>
          )
        ) : null}
      </main>

      {/* Dialog Masuk / Lengkapi & Ubah Profil Pelanggan */}
      <Dialog open={isProfileDialogOpen} onOpenChange={handleProfileDialogOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {needsOnboarding
                ? 'Lengkapi Data Akun Google'
                : customerUser
                  ? 'Perbarui Profil Pelanggan'
                  : 'Masuk Akun Pelanggan'}
            </DialogTitle>
            <DialogDescription>
              {needsOnboarding
                ? 'Jawab beberapa pertanyaan singkat berikut untuk melengkapi profil Anda sebelum melakukan reservasi.'
                : 'Lengkapi nama, email, dan nomor telepon Anda untuk mengakses aktivitas antrean dan profil akun.'}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(event) => {
              void handleCustomerLogin(event)
            }}
            className="space-y-4"
            noValidate
          >
            {profileErrorMsg ? (
              <div
                role="alert"
                className="bg-destructive/10 text-destructive border-destructive/20 rounded-xl border px-3 py-2 text-xs font-medium"
              >
                {profileErrorMsg}
              </div>
            ) : null}
            <div className="space-y-1.5">
              <label htmlFor="customer-login-nama" className="text-foreground text-xs font-medium">
                Nama Lengkap
              </label>
              <Input
                id="customer-login-nama"
                type="text"
                required
                placeholder="Contoh: Budi Santoso"
                value={effectiveNama}
                onChange={(event) => {
                  if (!profileEdited) {
                    setLoginEmail(customerUser?.email ?? '')
                    setLoginTelepon(customerUser?.telepon ?? '')
                    setLoginKota(customerUser?.kota ?? '')
                    setProfileEdited(true)
                  }
                  setLoginNama(event.target.value)
                }}
                className="min-h-10"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="customer-login-email" className="text-foreground text-xs font-medium">
                Email
              </label>
              <Input
                id="customer-login-email"
                type="email"
                required
                readOnly={needsOnboarding}
                placeholder="budi@email.com"
                value={effectiveEmail}
                onChange={(event) => {
                  if (!profileEdited) {
                    setLoginNama(customerUser?.nama ?? '')
                    setLoginTelepon(customerUser?.telepon ?? '')
                    setLoginKota(customerUser?.kota ?? '')
                    setProfileEdited(true)
                  }
                  setLoginEmail(event.target.value)
                }}
                className="min-h-10"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="customer-login-telepon"
                className="text-foreground text-xs font-medium"
              >
                Nomor Telepon / WhatsApp
              </label>
              <Input
                id="customer-login-telepon"
                type="tel"
                required
                placeholder="081234567890"
                value={effectiveTelepon}
                onChange={(event) => {
                  if (!profileEdited) {
                    setLoginNama(customerUser?.nama ?? '')
                    setLoginEmail(customerUser?.email ?? '')
                    setLoginKota(customerUser?.kota ?? '')
                    setProfileEdited(true)
                  }
                  setLoginTelepon(event.target.value)
                }}
                className="min-h-10"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="customer-login-kota" className="text-foreground text-xs font-medium">
                Kota / Area Domisili
              </label>
              <Input
                id="customer-login-kota"
                type="text"
                placeholder="Contoh: Bandung"
                value={effectiveKota}
                onChange={(event) => {
                  if (!profileEdited) {
                    setLoginNama(customerUser?.nama ?? '')
                    setLoginEmail(customerUser?.email ?? '')
                    setLoginTelepon(customerUser?.telepon ?? '')
                    setProfileEdited(true)
                  }
                  setLoginKota(event.target.value)
                }}
                className="min-h-10"
              />
            </div>

            <Button
              type="submit"
              disabled={isSavingProfile}
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 w-full rounded-full font-semibold"
            >
              {isSavingProfile
                ? 'Menyimpan...'
                : needsOnboarding
                  ? 'Simpan & Lanjutkan'
                  : customerUser
                    ? 'Simpan Profil'
                    : 'Masuk'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bottom Navigation ala Gojek/Grab */}
      <nav
        aria-label="Navigasi utama pelanggan"
        className="border-border bg-card/95 sticky bottom-0 z-20 border-t backdrop-blur-sm"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-4 px-2 py-1.5">
          {(
            [
              { id: 'home', label: 'Home', icon: HomeIcon },
              { id: 'tiket', label: 'Tiket', icon: TicketIcon },
              { id: 'aktivitas', label: 'Aktivitas', icon: ClipboardListIcon },
              { id: 'akun', label: 'Akun', icon: UserRoundIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-[11px] transition-colors',
                  isActive
                    ? 'text-brand-accent font-bold'
                    : 'text-muted-foreground hover:text-foreground font-medium',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                    isActive ? 'bg-brand-accent text-brand-accent-foreground shadow-2xs' : '',
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
