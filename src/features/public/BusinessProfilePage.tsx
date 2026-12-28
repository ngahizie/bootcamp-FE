import {
  CalendarCheck2Icon,
  CalendarOffIcon,
  CalendarPlusIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  MessageCircleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  StoreIcon,
} from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { getFriendlyErrorMessage, isApiError } from '@/api'
import { PublicLayout } from '@/components/layout'
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { UMKM_DIRECTORY, formatDistanceKm } from '@/data/umkmDirectory'
import { formatRupiah, formatSafeTanggal } from '@/lib/format'
import { waMeLink } from '@/lib/phone'
import { evaluateStoreAvailability } from '@/lib/storeOperational'
import { isTableCapacityBusiness } from '@/lib/bookingMode'
import { getNowMinutesWIB, getTodayWIB, getWeekdayFromDateString, timeToMinutes } from '@/lib/time'
import { cn } from '@/lib/utils'
import { ServiceListCard } from './ServiceListCard'
import { useBusinessQuery } from './useBusinessQuery'

const DEFAULT_TITLE = 'SIRAM — Sistem Reservasi & Antrean UMKM'

const WEEKDAY_LABELS: Readonly<Record<number, string>> = {
  0: 'Minggu',
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
}

export interface BusinessProfilePageProps {
  /**
   * Slug usaha dari route param `/:slug`.
   * Jika tidak diberikan, akan dibaca dari `window.location.pathname`.
   */
  slug?: string
}

function extractSlugFromPathname(): string {
  if (typeof window === 'undefined') {
    return ''
  }
  const match = /^\/([^/]+)\/?$/.exec(window.location.pathname)
  return match ? decodeURIComponent(match[1]) : ''
}

function formatWeeklyHolidays(days: number[]): string {
  if (days.length === 0) {
    return 'Tidak ada (buka setiap hari)'
  }
  return days
    .map((day) => WEEKDAY_LABELS[day])
    .filter((label): label is string => Boolean(label))
    .join(', ')
}

function isSafeHttpUrl(url: string | null): url is string {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function buildWhatsappUrl(noWa: string, namaUsaha: string): string | null {
  try {
    return waMeLink(
      noWa,
      `Halo ${namaUsaha}, saya ingin bertanya mengenai layanan dan jadwal booking.`,
    )
  } catch {
    return null
  }
}

function getOperationalBadge(business: {
  jam_buka: string
  jam_tutup: string
  hari_libur_rutin: number[]
  tanggal_libur_khusus: string[]
}): { label: string; isOpen: boolean } {
  const today = getTodayWIB()
  const weekday = getWeekdayFromDateString(today)
  if (
    business.hari_libur_rutin.includes(weekday) ||
    business.tanggal_libur_khusus.includes(today)
  ) {
    return { label: 'Libur Hari Ini', isOpen: false }
  }

  try {
    const nowMin = getNowMinutesWIB()
    const openMin = timeToMinutes(business.jam_buka)
    const closeMin = timeToMinutes(business.jam_tutup)
    if (nowMin >= openMin && nowMin < closeMin) {
      return { label: 'Buka Sekarang', isOpen: true }
    }
    return { label: 'Tutup Sementara', isOpen: false }
  } catch {
    return { label: 'Jadwal Aktif', isOpen: true }
  }
}

export function BusinessProfilePage({ slug: slugProp }: BusinessProfilePageProps) {
  const slug = (slugProp ?? extractSlugFromPathname()).trim()
  const { data, isLoading, isError, error, refetch, isFetching } = useBusinessQuery(slug)

  const isNotFound = slug.length === 0 || (isApiError(error) && error.status === 404)
  const business = data?.business
  const services = useMemo(() => data?.services ?? [], [data?.services])

  const directoryMeta = useMemo(
    () => UMKM_DIRECTORY.find((item) => item.slug === (business?.slug ?? slug)),
    [business?.slug, slug],
  )

  useEffect(() => {
    const previousTitle = document.title
    if (business) {
      document.title = `${business.nama_usaha} — ${DEFAULT_TITLE}`
    } else if (isNotFound && !isLoading) {
      document.title = `Usaha tidak ditemukan — ${DEFAULT_TITLE}`
    }
    return () => {
      document.title = previousTitle
    }
  }, [business, isNotFound, isLoading])

  if (isLoading) {
    return (
      <PublicLayout businessName="Memuat profil usaha...">
        <LoadingSkeleton variant="page" count={3} label="Memuat profil usaha..." />
      </PublicLayout>
    )
  }

  if (isNotFound) {
    return (
      <PublicLayout businessName={DEFAULT_TITLE}>
        <EmptyState
          icon={<StoreIcon className="size-6" aria-hidden="true" />}
          title="Usaha tidak ditemukan"
          description="Periksa kembali tautan yang Anda buka atau hubungi pemilik usaha untuk mendapatkan alamat halaman yang benar."
        />
      </PublicLayout>
    )
  }

  if (isError || !business) {
    const message = error
      ? getFriendlyErrorMessage(error)
      : 'Gagal memuat profil usaha. Silakan coba beberapa saat lagi.'

    return (
      <PublicLayout businessName={DEFAULT_TITLE}>
        <ErrorState
          title="Gagal memuat profil usaha"
          message={message}
          retryLabel={isFetching ? 'Memuat...' : 'Coba lagi'}
          onRetry={() => {
            void refetch()
          }}
        />
      </PublicLayout>
    )
  }

  const encodedSlug = encodeURIComponent(business.slug)
  const bookingBaseUrl = `/${encodedSlug}/book`
  const hasBreak = business.jam_istirahat_mulai !== null && business.jam_istirahat_selesai !== null
  const safeMapsUrl = isSafeHttpUrl(business.link_gmaps) ? business.link_gmaps : null
  const whatsappUrl = buildWhatsappUrl(business.no_wa, business.nama_usaha)
  const opStatus = getOperationalBadge(business)
  const storeAvailability = evaluateStoreAvailability(business)
  const isManuallyClosed =
    business.status_toko === 'closed' || business.status_toko === 'closing_after_queue'
  const effectiveIsOpen = !isManuallyClosed && !storeAvailability.isClosedToday && opStatus.isOpen
  const effectiveStatusLabel = isManuallyClosed
    ? storeAvailability.badgeLabel
    : storeAvailability.isClosedToday
      ? storeAvailability.badgeLabel
      : opStatus.label
  const heroImageUrl = business.foto_utama || directoryMeta?.imageUrl || null
  const galleryPhotos = business.galeri_foto ?? []

  const lowestPrice =
    services.length > 0 ? Math.min(...services.map((service) => service.harga)) : null

  return (
    <PublicLayout
      businessName={business.nama_usaha}
      subtitle={`${business.jam_buka}–${business.jam_tutup} WIB`}
      footer={
        <div className="flex flex-col items-center justify-between gap-2 text-xs sm:flex-row">
          <p className="text-muted-foreground">
            Reservasi online cepat &amp; tanpa antre lama di {business.nama_usaha}.
          </p>
          <Link to="/" className="text-brand-accent font-medium underline-offset-4 hover:underline">
            Jelajahi UMKM Lainnya
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Merchant Hero Header Card ala Grab/Gojek */}
        <section
          aria-labelledby="business-name-heading"
          className="border-border bg-card overflow-hidden rounded-3xl border shadow-xs"
        >
          <div
            className={cn(
              'relative overflow-hidden bg-gradient-to-r px-5 pt-6 pb-12 text-white sm:px-7',
              isManuallyClosed
                ? 'from-zinc-700 via-zinc-600 to-zinc-700'
                : 'from-brand-accent via-emerald-600 to-teal-700',
            )}
          >
            {heroImageUrl ? (
              <>
                <img
                  src={heroImageUrl}
                  alt=""
                  className={cn(
                    'absolute inset-0 size-full object-cover opacity-30',
                    isManuallyClosed && 'grayscale',
                  )}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/75 via-emerald-900/60 to-teal-900/70" />
              </>
            ) : null}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {directoryMeta ? (
                  <Badge className="border-white/25 bg-white/15 text-white hover:bg-white/20">
                    {directoryMeta.categoryLabel}
                  </Badge>
                ) : null}
                <Badge
                  className={cn(
                    'border',
                    effectiveIsOpen
                      ? 'border-emerald-200/40 bg-emerald-400/20 text-white'
                      : 'border-amber-200/40 bg-amber-400/20 text-white',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mr-1.5 inline-block size-2 rounded-full',
                      effectiveIsOpen ? 'bg-emerald-300' : 'bg-amber-300',
                    )}
                  />
                  {effectiveStatusLabel}
                </Badge>
              </div>

              {directoryMeta ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-3 py-1 text-xs font-medium text-white">
                  <MapPinIcon className="size-3.5" aria-hidden="true" />
                  {formatDistanceKm(directoryMeta.defaultDistanceKm)} • {directoryMeta.area}
                </span>
              ) : null}
            </div>
          </div>

          <div className="px-5 pt-3 pb-6 sm:px-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="bg-card border-border text-brand-accent relative z-10 -mt-10 flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 shadow-sm sm:-mt-12 sm:size-20">
                  {heroImageUrl ? (
                    <img
                      src={heroImageUrl}
                      alt={business.nama_usaha}
                      className={cn('size-full object-cover', isManuallyClosed && 'grayscale')}
                    />
                  ) : (
                    <StoreIcon className="size-8 sm:size-9" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1
                      id="business-name-heading"
                      className="text-foreground text-2xl font-bold tracking-tight sm:text-3xl"
                    >
                      {business.nama_usaha}
                    </h1>
                    <span
                      title="Mitra Terverifikasi"
                      className="text-brand-accent inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold dark:bg-emerald-950/60"
                    >
                      <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
                      Terverifikasi
                    </span>
                  </div>
                  <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs sm:text-sm">
                    <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{business.alamat}</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {isManuallyClosed ? (
                  <Button
                    type="button"
                    size="lg"
                    variant="secondary"
                    disabled
                    className="min-h-11 rounded-full px-6 font-semibold"
                  >
                    {storeAvailability.badgeLabel}
                  </Button>
                ) : (
                  <Button
                    asChild
                    size="lg"
                    className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 rounded-full px-6 font-semibold shadow-xs"
                  >
                    <Link to={bookingBaseUrl}>
                      <CalendarPlusIcon className="size-4" aria-hidden="true" />
                      Booking Sekarang
                    </Link>
                  </Button>
                )}
                {whatsappUrl ? (
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="min-h-11 rounded-full px-5"
                  >
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircleIcon className="size-4 text-emerald-600" aria-hidden="true" />
                      Hubungi WA
                    </a>
                  </Button>
                ) : null}
              </div>
            </div>

            {business.deskripsi ? (
              <p className="text-muted-foreground mt-4 max-w-3xl text-sm leading-relaxed">
                {business.deskripsi}
              </p>
            ) : null}

            {/* Quick Stats Strip */}
            <div className="border-border/80 mt-5 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4">
              <div className="bg-muted/40 rounded-2xl px-3.5 py-2.5">
                <p className="text-muted-foreground text-[11px] font-medium uppercase">Penilaian</p>
                <p className="text-foreground mt-0.5 flex items-center gap-1 text-sm font-bold">
                  <StarIcon className="size-4 fill-amber-500 text-amber-500" aria-hidden="true" />
                  {directoryMeta
                    ? `${directoryMeta.rating.toFixed(1)} (${directoryMeta.reviewCount})`
                    : '4.9 (Mitra)'}
                </p>
              </div>
              <div className="bg-muted/40 rounded-2xl px-3.5 py-2.5">
                <p className="text-muted-foreground text-[11px] font-medium uppercase">Jam Buka</p>
                <p className="text-foreground mt-0.5 font-mono text-sm font-bold tabular-nums">
                  {business.jam_buka}–{business.jam_tutup}
                </p>
              </div>
              <div className="bg-muted/40 rounded-2xl px-3.5 py-2.5">
                <p className="text-muted-foreground text-[11px] font-medium uppercase">
                  Mulai Dari
                </p>
                <p className="text-brand-accent mt-0.5 text-sm font-bold tabular-nums">
                  {lowestPrice === null
                    ? '-'
                    : lowestPrice === 0
                      ? 'Gratis'
                      : formatRupiah(lowestPrice)}
                </p>
              </div>
              <div className="bg-muted/40 rounded-2xl px-3.5 py-2.5">
                <p className="text-muted-foreground text-[11px] font-medium uppercase">Katalog</p>
                <p className="text-foreground mt-0.5 text-sm font-bold">
                  {services.length} pilihan
                </p>
              </div>
            </div>
            {galleryPhotos.length > 0 ? (
              <div className="border-border mt-5 border-t pt-4">
                <p className="text-foreground mb-2.5 text-xs font-bold tracking-wide uppercase">
                  Galeri Tempat
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {galleryPhotos.map((photoUrl, index) => (
                    <div
                      key={`${photoUrl.slice(0, 32)}-${index}`}
                      className="border-border aspect-video overflow-hidden rounded-xl border"
                    >
                      <img
                        src={photoUrl}
                        alt={`Foto ${business.nama_usaha} ${index + 1}`}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Konten 2 Kolom Responsif */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Kolom Kiri: Info Operasional & Keunggulan */}
          <aside className="space-y-4 lg:col-span-4">
            <Card className="gap-0 rounded-2xl py-0 shadow-xs">
              <CardHeader className="border-border/70 border-b px-5 py-4">
                <CardTitle className="text-base">Informasi Usaha</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-5 text-sm">
                <div className="flex items-start gap-3">
                  <div className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-xl">
                    <MapPinIcon className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="text-foreground font-semibold">Alamat</p>
                      <p className="text-muted-foreground mt-0.5 leading-relaxed">
                        {business.alamat}
                      </p>
                    </div>
                    {safeMapsUrl ? (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-10 w-full rounded-full sm:w-auto"
                      >
                        <a href={safeMapsUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                          Buka Google Maps
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="border-border/70 flex items-start gap-3 border-t pt-4">
                  <div className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-xl">
                    <ClockIcon className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-foreground font-semibold">Jam Operasional</p>
                    <p className="text-muted-foreground font-mono tabular-nums">
                      {business.jam_buka}–{business.jam_tutup} WIB
                    </p>
                    {hasBreak ? (
                      <p className="text-muted-foreground text-xs">
                        Istirahat: {business.jam_istirahat_mulai}–{business.jam_istirahat_selesai}{' '}
                        WIB
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="border-border/70 flex items-start gap-3 border-t pt-4">
                  <div className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-xl">
                    <CalendarOffIcon className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-foreground font-semibold">Hari Libur Rutin</p>
                    <p className="text-muted-foreground">
                      {formatWeeklyHolidays(business.hari_libur_rutin)}
                    </p>
                    {business.tanggal_libur_khusus.length > 0 ? (
                      <p className="text-muted-foreground text-xs">
                        Libur khusus:{' '}
                        {business.tanggal_libur_khusus.map(formatSafeTanggal).join(', ')}
                      </p>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-brand-accent/20 bg-brand-accent/5 gap-0 rounded-2xl py-0 shadow-none">
              <CardContent className="space-y-2.5 p-4 text-xs">
                <p className="text-foreground flex items-center gap-1.5 text-sm font-semibold">
                  <CalendarCheck2Icon className="text-brand-accent size-4" aria-hidden="true" />
                  Kenapa Booking di Sini?
                </p>
                <ul className="text-muted-foreground space-y-1.5 leading-relaxed">
                  <li>• Tanpa wajib buat akun, selesai kurang dari 1 menit.</li>
                  <li>• Jadwal terhubung real-time, bebas bentrok antrean.</li>
                  <li>• Dapat tiket digital untuk pantau giliran dari HP.</li>
                </ul>
              </CardContent>
            </Card>
          </aside>

          {/* Kolom Kanan: Daftar Layanan */}
          <section aria-labelledby="services-heading" className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="bg-brand-accent/10 text-brand-accent flex size-9 items-center justify-center rounded-xl">
                  <SparklesIcon className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="services-heading" className="text-foreground text-lg font-bold">
                    Daftar Layanan
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    Pilih layanan untuk langsung melihat slot jam kosong
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs font-semibold">
                {services.length} layanan aktif
              </Badge>
            </div>

            {services.length === 0 ? (
              <EmptyState
                title="Belum ada layanan tersedia"
                description="Usaha ini belum mengaktifkan layanan untuk reservasi online."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {services.map((service) => (
                  <ServiceListCard
                    key={service.id}
                    service={service}
                    isTableCapacity={isTableCapacityBusiness(business)}
                    bookingHref={`${bookingBaseUrl}?service=${encodeURIComponent(service.id)}`}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </PublicLayout>
  )
}
