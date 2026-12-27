import { ClockIcon, LinkIcon, MapPinIcon, PhoneIcon, StoreIcon } from 'lucide-react'
import { formatDurasi, formatRupiah } from '@/lib/format'
import { normalizeWa } from '@/lib/phone'
import { getCategoryOption, WEEKDAY_OPTIONS, type PartnerQuizState } from './partnerRegisterSchema'

export interface PartnerPreviewCardProps {
  state: PartnerQuizState
}

export function PartnerPreviewCard({ state }: PartnerPreviewCardProps) {
  const category = getCategoryOption(state.category)
  const normalizedWa = state.no_wa.trim() ? normalizeWa(state.no_wa) : null
  const holidayText =
    state.hari_libur_rutin.length > 0
      ? `Libur: ${state.hari_libur_rutin
          .slice()
          .sort((a, b) => a - b)
          .map((day) => WEEKDAY_OPTIONS.find((item) => item.value === day)?.label)
          .filter(Boolean)
          .join(', ')}`
      : 'Buka setiap hari'

  const priceValue = Number(state.service_price)
  const validPrice = Number.isFinite(priceValue) && priceValue >= 0 ? priceValue : 0
  const durationValue = Number(state.service_duration)
  const validDuration = Number.isInteger(durationValue) && durationValue > 0 ? durationValue : 30
  const isTableMode = state.category === 'restaurant-cafe'

  return (
    <aside
      aria-label="Pratinjau profil mitra"
      className="rounded-2xl border border-[var(--lp-border)] bg-white p-6"
    >
      <p className="text-sm font-semibold text-[var(--lp-muted)]">Pratinjau profil usaha</p>

      <div className="mt-5 flex items-start gap-3 border-b border-[var(--lp-border)] pb-5">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--lp-surface)] text-[var(--lp-accent)]">
          <StoreIcon className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-[var(--lp-ink)]">
            {state.nama_usaha.trim() || 'Nama usaha Anda'}
          </p>
          <p className="mt-0.5 text-sm text-[var(--lp-muted)]">
            {category ? `${category.title} (${category.modeLabel})` : 'Pilih bidang usaha'}
          </p>
        </div>
      </div>

      <dl className="divide-y divide-[var(--lp-border)] text-sm">
        <div className="flex items-start gap-3 py-3.5">
          <LinkIcon className="mt-0.5 size-4 shrink-0 text-[var(--lp-muted)]" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="text-[var(--lp-muted)]">Tautan reservasi</dt>
            <dd className="truncate font-semibold text-[var(--lp-accent)]">
              siram.id/{state.slug.trim() || 'nama-usaha'}
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-3 py-3.5">
          <MapPinIcon
            className="mt-0.5 size-4 shrink-0 text-[var(--lp-muted)]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <dt className="text-[var(--lp-muted)]">Alamat</dt>
            <dd className="font-medium text-[var(--lp-ink)]">
              {state.alamat.trim() || 'Belum diisi'}
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-3 py-3.5">
          <PhoneIcon className="mt-0.5 size-4 shrink-0 text-[var(--lp-muted)]" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="text-[var(--lp-muted)]">WhatsApp usaha</dt>
            <dd className="font-medium text-[var(--lp-ink)] tabular-nums">
              {normalizedWa ?? (state.no_wa.trim() || 'Belum diisi')}
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-3 py-3.5">
          <ClockIcon className="mt-0.5 size-4 shrink-0 text-[var(--lp-muted)]" aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            <dt className="text-[var(--lp-muted)]">Jam operasional</dt>
            <dd className="font-medium text-[var(--lp-ink)] tabular-nums">
              {state.jam_buka} sampai {state.jam_tutup} WIB
            </dd>
            {state.has_break ? (
              <dd className="text-[var(--lp-muted)] tabular-nums">
                Istirahat {state.jam_istirahat_mulai} sampai {state.jam_istirahat_selesai} WIB
              </dd>
            ) : null}
            <dd className="text-[var(--lp-muted)]">{holidayText}</dd>
          </div>
        </div>

        <div className="pt-3.5">
          <dt className="text-[var(--lp-muted)]">
            {isTableMode ? 'Area meja pertama' : 'Layanan pertama'}
          </dt>
          <dd className="mt-1 font-semibold text-[var(--lp-ink)]">
            {state.service_name.trim() || (isTableMode ? 'Area indoor utama' : 'Layanan utama')}
          </dd>
          <dd className="mt-0.5 text-[var(--lp-muted)] tabular-nums">
            {isTableMode
              ? `${state.total_tables || 1} meja, maks ${state.max_guests || 1} tamu, ${formatRupiah(validPrice)}`
              : `${formatRupiah(validPrice)}, ${formatDurasi(validDuration)}`}
          </dd>
        </div>
      </dl>
    </aside>
  )
}
