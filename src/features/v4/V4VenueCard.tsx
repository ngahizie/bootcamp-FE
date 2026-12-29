import { Link } from 'react-router'
import type { PublicDirectoryBusiness } from '@/api'
import { formatDistanceKm } from '@/data/umkmDirectory'
import { formatRupiah } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useVenuePreview } from './useVenuePreview'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80'

export interface V4VenueCardProps {
  umkm: PublicDirectoryBusiness
  date: string
  imageUrl: string
  categoryLabel: string
  isClosed: boolean
  closedLabel?: string
  variant: 'home' | 'tempat'
}

export function V4VenueCard({
  umkm,
  date,
  imageUrl,
  categoryLabel,
  isClosed,
  closedLabel,
  variant,
}: V4VenueCardProps) {
  const preview = useVenuePreview(umkm.slug, date, { enabled: !isClosed })
  const hours =
    preview.business?.jam_buka && preview.business.jam_tutup
      ? `Buka ${preview.business.jam_buka}–${preview.business.jam_tutup}`
      : null
  const distance =
    umkm.distance_km !== null && umkm.distance_km !== undefined
      ? formatDistanceKm(umkm.distance_km)
      : null
  const price =
    umkm.starting_price === null
      ? null
      : umkm.starting_price === 0
        ? 'Gratis'
        : `mulai ${formatRupiah(umkm.starting_price)}`
  const remaining = preview.slots.length
  const statusText = isClosed
    ? (closedLabel ?? 'Tutup')
    : remaining > 0 && preview.usingNextDay
      ? preview.isHoliday
        ? `Libur hari ini · slot besok ${preview.slots[0]?.jam_mulai}`
        : `Hari ini penuh · slot besok ${preview.slots[0]?.jam_mulai}`
      : remaining > 0
        ? variant === 'home'
          ? `Slot terdekat ${preview.slots[0]?.jam_mulai}`
          : remaining === 1
            ? '1 slot tersisa'
            : `${remaining} slot tersisa`
        : preview.isLoading
          ? 'Memuat slot...'
          : preview.isHoliday
            ? 'Libur hari ini'
            : 'Slot hari ini habis'

  const bookingHref = preview.service
    ? `/${umkm.slug}/book?service=${encodeURIComponent(preview.service.id)}`
    : `/${umkm.slug}/book`

  const meta =
    variant === 'tempat'
      ? [hours, umkm.alamat || umkm.area].filter(Boolean).join(' · ')
      : [categoryLabel, distance, price].filter(Boolean).join(' · ')

  return (
    <article
      data-testid={`umkm-card-${umkm.slug}`}
      data-store-closed={isClosed ? 'true' : 'false'}
      className={cn('v4-card overflow-hidden p-3', isClosed && 'opacity-70')}
    >
      <Link
        to={`/${umkm.slug}`}
        aria-hidden="true"
        tabIndex={-1}
        className="block overflow-hidden rounded-2xl"
      >
        <img
          src={imageUrl || FALLBACK_IMAGE}
          alt=""
          loading="lazy"
          className={cn('aspect-video w-full object-cover', isClosed && 'grayscale')}
        />
      </Link>
      <div className="mt-3 space-y-1">
        <Link to={`/${umkm.slug}`} className="block text-[15px] font-extrabold tracking-tight">
          {umkm.nama_usaha}
        </Link>
        {meta ? <p className="text-[12px] text-[#6F675C]">{meta}</p> : null}
        {umkm.distance_km !== null ? (
          <p data-testid={`distance-${umkm.slug}`} className="sr-only">
            {formatDistanceKm(umkm.distance_km)}
          </p>
        ) : null}
        <p
          className={cn(
            'text-[12px] font-semibold',
            isClosed ? 'text-[#6F675C]' : 'text-[#0B7A3E]',
          )}
        >
          {statusText}
        </p>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {isClosed ? (
          <button type="button" disabled className="v4-slot opacity-60">
            Tutup
          </button>
        ) : (
          preview.slots.slice(0, 3).map((slot, index) => (
            <Link
              key={slot.jam_mulai}
              to={bookingHref}
              data-active={index === 0 ? 'true' : 'false'}
              className="v4-slot inline-flex items-center"
            >
              {slot.jam_mulai}
            </Link>
          ))
        )}
        {!isClosed && preview.slots.length === 0 && !preview.isLoading ? (
          <Link to={bookingHref} className="v4-slot inline-flex items-center">
            Lihat jadwal
          </Link>
        ) : null}
      </div>
    </article>
  )
}
