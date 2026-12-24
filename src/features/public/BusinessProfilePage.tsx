import {
  CalendarOffIcon,
  CalendarPlusIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  MessageCircleIcon,
  StoreIcon,
} from 'lucide-react'
import { useEffect } from 'react'
import { getFriendlyErrorMessage, isApiError } from '@/api'
import { PublicLayout } from '@/components/layout'
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { waMeLink } from '@/lib/phone'
import { ServiceListCard } from './ServiceListCard'
import { useBusinessQuery } from './useBusinessQuery'

const DEFAULT_TITLE = 'Reservasi & Antrean UMKM'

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
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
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

export function BusinessProfilePage({ slug: slugProp }: BusinessProfilePageProps) {
  const slug = (slugProp ?? extractSlugFromPathname()).trim()
  const { data, isLoading, isError, error, refetch, isFetching } = useBusinessQuery(slug)

  const isNotFound = slug.length === 0 || (isApiError(error) && error.status === 404)
  const business = data?.business
  const services = data?.services ?? []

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

  return (
    <PublicLayout
      businessName={business.nama_usaha}
      subtitle={`${business.jam_buka}–${business.jam_tutup} WIB`}
      footer={
        <p className="text-muted-foreground text-center text-xs">
          Reservasi online cepat &amp; tanpa antre lama.
        </p>
      }
    >
      <div className="space-y-5">
        <section aria-labelledby="business-name-heading" className="space-y-3">
          <div>
            <h1
              id="business-name-heading"
              className="text-foreground text-2xl font-bold tracking-tight"
            >
              {business.nama_usaha}
            </h1>
            {business.deskripsi ? (
              <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
                {business.deskripsi}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 flex-1"
            >
              <a href={bookingBaseUrl}>
                <CalendarPlusIcon className="size-4" aria-hidden="true" />
                Booking Sekarang
              </a>
            </Button>
            {whatsappUrl ? (
              <Button asChild variant="outline" size="lg" className="min-h-11 flex-1">
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircleIcon className="size-4" aria-hidden="true" />
                  Hubungi WA
                </a>
              </Button>
            ) : null}
          </div>
        </section>

        <Card className="gap-0 py-0">
          <CardContent className="space-y-3 p-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPinIcon
                className="text-muted-foreground mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-foreground font-medium">Alamat</p>
                <p className="text-muted-foreground">{business.alamat}</p>
                {safeMapsUrl ? (
                  <Button asChild variant="outline" size="sm" className="mt-1 min-h-11">
                    <a href={safeMapsUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                      Buka Google Maps
                    </a>
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="border-border border-t pt-3">
              <div className="flex items-start gap-3">
                <ClockIcon
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-foreground font-medium">Jam Operasional</p>
                  <p className="text-muted-foreground">
                    {business.jam_buka}–{business.jam_tutup} WIB
                  </p>
                  {hasBreak ? (
                    <p className="text-muted-foreground text-xs">
                      Istirahat: {business.jam_istirahat_mulai}–{business.jam_istirahat_selesai} WIB
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="border-border border-t pt-3">
              <div className="flex items-start gap-3">
                <CalendarOffIcon
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-foreground font-medium">Hari Libur Rutin</p>
                  <p className="text-muted-foreground">
                    {formatWeeklyHolidays(business.hari_libur_rutin)}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <section aria-labelledby="services-heading" className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="services-heading" className="text-foreground text-lg font-semibold">
              Layanan
            </h2>
            <span className="text-muted-foreground text-xs">{services.length} layanan aktif</span>
          </div>

          {services.length === 0 ? (
            <EmptyState
              title="Belum ada layanan tersedia"
              description="Usaha ini belum mengaktifkan layanan untuk reservasi online."
            />
          ) : (
            <div className="space-y-3">
              {services.map((service) => (
                <ServiceListCard
                  key={service.id}
                  service={service}
                  bookingHref={`${bookingBaseUrl}?service=${encodeURIComponent(service.id)}`}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </PublicLayout>
  )
}
