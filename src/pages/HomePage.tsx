import {
  LocateFixedIcon,
  LogOutIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  SearchIcon,
  ShieldCheckIcon,
  StoreIcon,
  UserRoundIcon,
  XIcon,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  getCustomerBookings,
  getFriendlyErrorMessage,
  getTicketByCode,
  isApiError,
  queryKeys,
} from '@/api'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/shared'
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
  UMKM_DIRECTORY,
  type Coordinates,
  type UmkmCategoryFilter,
  type UmkmSortOption,
} from '@/data/umkmDirectory'
import type { BookingStatus, CustomerProfile } from '@/api'
import {
  readCustomerSession,
  saveCustomerSession,
  useOptionalCustomerAuth,
} from '@/features/customerAuth'
import { usePublicBusinessesQuery } from '@/features/public'
import { V4Nav, V4TicketStub, V4VenueCard, type V4Tab } from '@/features/v4'
import { formatSafeTanggal } from '@/lib/format'
import { isValidWa, normalizeWa } from '@/lib/phone'
import { evaluateStoreAvailability, readStoredBusinessesMap } from '@/lib/storeOperational'
import { addDaysToYmd, getTodayWIB } from '@/lib/time'
import { isActiveStatus, isTerminalStatus } from '@/lib/status'

type CustomerTab = V4Tab
type TempatDayFilter = 'today' | 'tomorrow'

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
  waktu_mulai?: string
  businessName?: string
  serviceName?: string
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
  'fashion-style': 'Barber',
  health: 'Klinik',
  'restaurant-cafe': 'Kafe',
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
    customerUser && (customerUser.needs_profile_completion || !(customerUser.telepon ?? '').trim()),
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
  const [tempatDay, setTempatDay] = useState<TempatDayFilter>('today')
  const todayYmd = getTodayWIB()
  const slotDate = tempatDay === 'tomorrow' ? addDaysToYmd(todayYmd, 1) : todayYmd
  const customerBookingsQuery = useQuery({
    queryKey: queryKeys.customerBookings,
    queryFn: getCustomerBookings,
    enabled: Boolean(customerUser) && (activeTab === 'home' || activeTab === 'tiket'),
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
      waktu_mulai: item.waktu_mulai,
      businessName: item.nama_usaha,
      serviceName: item.nama_layanan,
    }))
    if (customerBookingsQuery.isError || localBookings.length === 0) {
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
  }, [customerBookingsQuery.data, customerBookingsQuery.isError, localBookings])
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
    if (!isValidWa(telepon)) {
      const msg = 'Nomor WhatsApp tidak valid (gunakan 08xx atau 628xx).'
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
  const directorySort: 'nearest' | 'rating' = sortBy === 'rating' ? 'rating' : 'nearest'
  const directoryParams = useMemo(
    () => ({
      q: searchQuery.trim() || undefined,
      category: selectedCategory === 'all' ? undefined : selectedCategory,
      sort: directorySort,
      lat: effectiveCoords.lat,
      lng: effectiveCoords.lng,
    }),
    [searchQuery, selectedCategory, directorySort, effectiveCoords.lat, effectiveCoords.lng],
  )

  const hasActiveFilters = searchQuery.trim().length > 0 || selectedCategory !== 'all'
  const directoryQuery = usePublicBusinessesQuery(directoryParams)

  const businesses = useMemo(() => directoryQuery.data?.businesses ?? [], [directoryQuery.data])
  const venueListMotionKey =
    businesses.map((business) => business.slug).join('|') ||
    `${directoryQuery.status}:${selectedCategory}`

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
  const locationChip = locating
    ? 'Mencari...'
    : customerKota || (userCoords ? 'Sekitar Anda' : 'Bandung')
  const activeTicket = myTickets.find((item) =>
    isActiveStatus((item.status ?? 'menunggu') as BookingStatus),
  )
  const runningTickets = myTickets.filter((item) =>
    isActiveStatus((item.status ?? 'menunggu') as BookingStatus),
  )
  const finishedTickets = myTickets.filter((item) => {
    const status = item.status ?? ''
    return (
      isTerminalStatus(status as BookingStatus) ||
      (!isActiveStatus(status as BookingStatus) && status.length > 0)
    )
  })
  const categoryChips = [
    { id: 'all' as const, label: 'Semua' },
    { id: 'health' as const, label: 'Klinik' },
    { id: 'fashion-style' as const, label: 'Barber' },
    { id: 'restaurant-cafe' as const, label: 'Kafe' },
  ]
  const activeTicketQuery = useQuery({
    queryKey: queryKeys.ticket(activeTicket?.kode_booking ?? ''),
    queryFn: () => getTicketByCode(activeTicket?.kode_booking ?? ''),
    enabled: Boolean(activeTicket?.kode_booking) && (activeTab === 'home' || activeTab === 'tiket'),
  })

  const renderVenueList = (variant: 'home' | 'tempat') => {
    const listBody = (() => {
      if (directoryQuery.isPending) {
        return <LoadingSkeleton variant="card" count={6} label="Memuat daftar UMKM..." />
      }
      if (directoryQuery.isError) {
        return (
          <ErrorState
            title="Gagal memuat daftar UMKM"
            message={getFriendlyErrorMessage(directoryQuery.error)}
            onRetry={() => {
              void directoryQuery.refetch()
            }}
          />
        )
      }
      if (businesses.length === 0) {
        return (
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
        )
      }
      return (
        <div className="space-y-3">
          {businesses.map((umkm) => {
            const meta = DIRECTORY_META_BY_SLUG.get(umkm.slug)
            const liveBusiness = storedBusinesses[umkm.slug]
            const availability = evaluateStoreAvailability(liveBusiness ?? umkm)
            const isClosed = Boolean(availability?.isClosedToday)
            const imageUrl =
              liveBusiness?.foto_utama || umkm.image_url || meta?.imageUrl || DEFAULT_FALLBACK_IMAGE
            const categoryLabel =
              (umkm.category ? CATEGORY_LABEL_MAP[umkm.category] : undefined) ??
              meta?.categoryLabel ??
              'UMKM Jasa'
            return (
              <V4VenueCard
                key={umkm.slug}
                umkm={{ ...umkm, nama_usaha: liveBusiness?.nama_usaha || umkm.nama_usaha }}
                date={variant === 'tempat' ? slotDate : todayYmd}
                imageUrl={imageUrl}
                categoryLabel={categoryLabel}
                isClosed={isClosed}
                closedLabel={availability?.badgeLabel}
                variant={variant}
              />
            )
          })}
        </div>
      )
    })()

    return (
      <div key={venueListMotionKey} className="page-enter" data-testid="venue-list">
        {listBody}
      </div>
    )
  }

  const ticketDetail = (booking: LocalBookingItem) => {
    const scheduleDate =
      booking.tanggal ?? (booking.waktu_mulai ? booking.waktu_mulai.slice(0, 10) : undefined)
    const scheduleTime =
      booking.jam_mulai ??
      (booking.waktu_mulai && booking.waktu_mulai.length >= 16
        ? booking.waktu_mulai.slice(11, 16)
        : undefined)
    const parts = [
      scheduleDate ? formatSafeTanggal(scheduleDate) : null,
      scheduleTime ? `${scheduleTime} WIB` : null,
      booking.serviceName,
    ].filter(Boolean)
    return parts.join(' · ') || 'Reservasi UMKM'
  }

  return (
    <div className="siram-v4 flex min-h-svh flex-col">
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pt-5 pb-24">
        <div key={activeTab} className="page-enter space-y-5">
          {activeTab === 'home' ? (
            <>
              <header className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[1.65rem] leading-none font-extrabold tracking-tight">SIRAM</p>
                  <p className="mt-1 text-[12px] text-[#6F675C]">Pesan tempat, pantau giliran</p>
                </div>
                <div className="flex items-center gap-2">
                  {!customerUser ? (
                    <button
                      type="button"
                      onClick={() => void navigate('/login')}
                      className="v4-chip"
                    >
                      Masuk
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={locating}
                    className="v4-chip v4-location-chip inline-flex items-center"
                  >
                    {locationChip}
                  </button>
                </div>
              </header>

              {activeTicket ? (
                <Link
                  to={`/ticket/${activeTicket.kode_booking}`}
                  className="block rounded-[1.35rem] bg-[#123524] px-4 py-4 text-white"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-[0.16em] text-[#C5D9CC]">
                        GILIRAN ANDA HARI INI
                      </p>
                      <p className="mt-1 truncate text-lg font-extrabold">
                        {activeTicket.businessName ?? 'Reservasi UMKM'}
                      </p>
                      <p className="mt-1 text-xs text-[#C5D9CC]">{ticketDetail(activeTicket)}</p>
                      <p className="mt-1 text-xs text-[#C5D9CC]">
                        {activeTicket.kode_booking} ·{' '}
                        {activeTicket.status === 'sedang_dilayani' ? 'Sedang Dilayani' : 'Menunggu'}
                      </p>
                      {activeTicketQuery.data?.estimasi_antrean_ke ? (
                        <p className="mt-2 text-xs text-[#C5D9CC]">
                          {Math.max(0, activeTicketQuery.data.estimasi_antrean_ke - 1)} orang di
                          depan
                          {activeTicketQuery.data.status === 'menunggu'
                            ? ` · perkiraan ${Math.max(0, activeTicketQuery.data.estimasi_antrean_ke - 1) * activeTicketQuery.data.service.durasi_menit} menit`
                            : ''}
                        </p>
                      ) : null}
                    </div>
                    <p className="text-4xl font-extrabold tabular-nums">
                      {activeTicketQuery.data?.estimasi_antrean_ke ?? '—'}
                    </p>
                  </div>
                </Link>
              ) : null}

              <section className="space-y-3">
                <h1 className="text-lg font-extrabold tracking-tight">Pesan tempat</h1>
                <div role="group" aria-label="Kategori UMKM" className="flex flex-wrap gap-2">
                  {categoryChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={selectedCategory === chip.id}
                      onClick={() => setSelectedCategory(chip.id)}
                      className="v4-chip"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                {hasActiveFilters ? (
                  <Button type="button" variant="ghost" size="sm" onClick={handleResetFilters}>
                    Reset Filter
                  </Button>
                ) : null}
                {renderVenueList('home')}
              </section>
            </>
          ) : null}

          {activeTab === 'tempat' ? (
            <section className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">Pilih tempat</h1>
                <p className="mt-1 text-[13px] text-[#6F675C]">
                  Lihat slot hari ini, lalu ambil nomor antrean.
                </p>
              </div>
              <div className="relative">
                <SearchIcon
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#6F675C]"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Cari UMKM, layanan, atau lokasi"
                  placeholder="Cari UMKM, layanan, atau area"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="v4-input pr-10 pl-10"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 right-3 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-[#6F675C]"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <div className="flex items-start gap-3">
                <div
                  role="group"
                  aria-label="Filter tanggal"
                  className="min-w-0 flex-1 space-y-1.5"
                >
                  <p className="text-[11px] font-semibold tracking-wide text-[#6F675C]">Tanggal</p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'today', label: 'Hari ini' },
                        { id: 'tomorrow', label: 'Besok' },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={tempatDay === option.id}
                        onClick={() => setTempatDay(option.id)}
                        className="v4-chip"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div aria-hidden="true" className="mt-5 w-px self-stretch bg-[#E4DCCF]" />
                <div role="group" aria-label="Urutan daftar" className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-[11px] font-semibold tracking-wide text-[#6F675C]">Urutan</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={sortBy === 'nearest'}
                      onClick={() => setSortBy('nearest')}
                      className="v4-chip"
                    >
                      Terdekat
                    </button>
                    <button
                      type="button"
                      aria-pressed={sortBy === 'rating'}
                      onClick={() => setSortBy('rating')}
                      className="v4-chip"
                    >
                      Rating Tertinggi
                    </button>
                  </div>
                </div>
              </div>
              {renderVenueList('tempat')}
            </section>
          ) : null}

          {activeTab === 'tiket' ? (
            <section id="cek-tiket" aria-labelledby="check-ticket-heading" className="space-y-4">
              <div>
                <h1 id="check-ticket-heading" className="text-2xl font-extrabold tracking-tight">
                  Tiket antrean
                </h1>
                <p className="mt-1 text-[13px] text-[#6F675C]">
                  Tunjukkan sobekan ini saat tiba di tempat.
                </p>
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
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <h2 className="text-sm font-bold text-[#6F675C]">Sedang berjalan</h2>
                      <h2 className="sr-only">Tiket Saya</h2>
                      {customerBookingsQuery.isLoading && myTickets.length === 0 ? (
                        <LoadingSkeleton variant="list" count={2} label="Memuat tiket saya..." />
                      ) : customerBookingsQuery.isError && myTickets.length === 0 ? (
                        isApiError(customerBookingsQuery.error) &&
                        customerBookingsQuery.error.status === 401 ? (
                          <div className="v4-card p-5 text-center">
                            <p className="text-sm text-[#6F675C]">
                              Sesi masuk Anda telah berakhir. Masuk kembali untuk melihat tiket
                              Anda.
                            </p>
                            <Button asChild className="v4-primary mt-3">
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
                      ) : runningTickets.length === 0 ? (
                        <p className="text-sm text-[#6F675C]">Belum ada tiket aktif.</p>
                      ) : (
                        runningTickets.map((booking) => (
                          <V4TicketStub
                            key={booking.id}
                            kode={booking.kode_booking}
                            namaUsaha={booking.businessName ?? 'Reservasi UMKM'}
                            detail={ticketDetail(booking)}
                            status={booking.status ?? 'menunggu'}
                            queueNumber={
                              booking.kode_booking === activeTicket?.kode_booking
                                ? activeTicketQuery.data?.estimasi_antrean_ke
                                : null
                            }
                            href={`/ticket/${booking.kode_booking}`}
                            testId={`ticket-card-${booking.kode_booking}`}
                          />
                        ))
                      )}
                    </div>

                    {finishedTickets.length > 0 ? (
                      <div className="space-y-2">
                        <h2 className="text-sm font-bold text-[#6F675C]">Selesai</h2>
                        {finishedTickets.map((booking) => (
                          <V4TicketStub
                            key={booking.id}
                            kode={booking.kode_booking}
                            namaUsaha={booking.businessName ?? 'Reservasi UMKM'}
                            detail={ticketDetail(booking)}
                            status={booking.status ?? 'selesai'}
                            href={`/ticket/${booking.kode_booking}`}
                            testId={`ticket-card-${booking.kode_booking}`}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </ErrorBoundary>
              ) : (
                <div className="v4-card p-5 text-center">
                  <p className="text-sm text-[#6F675C]">Masuk untuk melihat tiket tersimpan.</p>
                  <Button
                    type="button"
                    onClick={() => void navigate('/login')}
                    className="v4-primary mt-3"
                  >
                    Masuk
                  </Button>
                </div>
              )}

              <form onSubmit={handleCheckTicket} className="v4-card flex items-center gap-2 p-2">
                <Input
                  type="text"
                  aria-label="Kode booking tiket"
                  placeholder="Punya kode lain? INV-…"
                  value={ticketCodeInput}
                  onChange={(event) => setTicketCodeInput(event.target.value)}
                  className="min-h-11 flex-1 border-0 bg-transparent font-mono uppercase shadow-none"
                />
                <Button
                  type="submit"
                  aria-label="Cek tiket"
                  className="min-h-10 rounded-xl bg-[#0B7A3E] px-4 text-white"
                >
                  Cek
                </Button>
              </form>
            </section>
          ) : null}

          {activeTab === 'akun' ? (
            !customerUser ? (
              <section
                aria-labelledby="akun-heading"
                className="flex min-h-[60svh] flex-col items-center justify-center p-8 text-center"
              >
                <h1 id="akun-heading" className="sr-only">
                  Akun Pelanggan
                </h1>
                <Button
                  type="button"
                  onClick={() => void navigate('/login')}
                  className="v4-primary max-w-xs"
                >
                  Masuk
                </Button>
              </section>
            ) : (
              <section aria-labelledby="akun-heading" className="space-y-4">
                <div className="v4-card flex items-center justify-between gap-4 p-5">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#0B7A3E] text-lg font-extrabold text-white">
                      {getInitials(customerUser.nama)}
                    </div>
                    <div className="min-w-0">
                      <h1 id="akun-heading" className="truncate text-lg font-extrabold">
                        {customerUser.nama}
                      </h1>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0B7A3E]">
                        <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
                        Akun Pelanggan SIRAM
                      </p>
                    </div>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={openLoginModal}>
                    Ubah Profil
                  </Button>
                </div>

                <div className="v4-card divide-y divide-[#E4DCCF]">
                  <div className="flex items-center gap-3 p-4">
                    <UserRoundIcon className="size-4 shrink-0 text-[#6F675C]" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#6F675C]">Nama Lengkap</p>
                      <p className="truncate text-sm font-semibold">{customerUser.nama}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4">
                    <MailIcon className="size-4 shrink-0 text-[#6F675C]" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#6F675C]">Email</p>
                      <p className="truncate text-sm font-semibold">{customerUser.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4">
                    <PhoneIcon className="size-4 shrink-0 text-[#6F675C]" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#6F675C]">Nomor Telepon</p>
                      <p className="truncate text-sm font-semibold tabular-nums">
                        {customerUser.telepon || 'Belum diisi'}
                      </p>
                    </div>
                  </div>
                  {customerUser.kota ? (
                    <div className="flex items-center gap-3 p-4">
                      <MapPinIcon className="size-4 shrink-0 text-[#6F675C]" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-[#6F675C]">Kota / Domisili</p>
                        <p className="truncate text-sm font-semibold">{customerUser.kota}</p>
                      </div>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <MapPinIcon className="size-4 shrink-0 text-[#6F675C]" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs text-[#6F675C]">Lokasi Pencarian</p>
                        <p className="truncate text-sm font-medium">{locationLabel}</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleUseMyLocation}
                      disabled={locating}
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
        </div>
      </main>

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

      <V4Nav activeTab={activeTab} onChange={setActiveTab} />
    </div>
  )
}
