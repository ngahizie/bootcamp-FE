import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRightIcon, ClockIcon, UsersIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type BookingStageMode = 'time_slot' | 'table_capacity'

const SAMPLE_SLOTS: ReadonlyArray<{ time: string; end: string; available: boolean }> = [
  { time: '09:30', end: '10:00', available: true },
  { time: '10:00', end: '10:30', available: false },
  { time: '10:30', end: '11:00', available: true },
  { time: '11:00', end: '11:30', available: true },
  { time: '13:30', end: '14:00', available: true },
  { time: '14:00', end: '14:30', available: true },
]

const GUEST_OPTIONS = [2, 4, 6] as const

export function InteractiveBookingStage() {
  const [mode, setMode] = useState<BookingStageMode>('time_slot')
  const [selectedTime, setSelectedTime] = useState('10:30')
  const [guestCount, setGuestCount] = useState<(typeof GUEST_OPTIONS)[number]>(4)

  const selectedSlot = SAMPLE_SLOTS.find((slot) => slot.time === selectedTime) ?? SAMPLE_SLOTS[0]

  return (
    <div className="mx-auto w-full max-w-5xl rounded-2xl border border-[var(--lp-border)] bg-white shadow-[0_24px_60px_-32px_rgba(11,59,43,0.18)]">
      <div className="flex flex-col gap-4 border-b border-[var(--lp-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="text-base font-semibold text-[var(--lp-ink)]">
            {mode === 'time_slot' ? 'Pangkas Rapi Studio' : 'Kopi Teduh Roastery & Kitchen'}
          </p>
          <p className="text-sm text-[var(--lp-muted)]">
            {mode === 'time_slot'
              ? 'Pratinjau jadwal 15 menit untuk barbershop dan klinik'
              : 'Pratinjau reservasi kuota meja untuk kafe dan restoran'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Mode pratinjau reservasi"
          className="inline-flex shrink-0 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            id="stage-tab-slot"
            aria-selected={mode === 'time_slot'}
            aria-controls="stage-panel-slot"
            onClick={() => setMode('time_slot')}
            className={cn(
              'min-h-10 rounded-md px-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
              mode === 'time_slot'
                ? 'bg-white text-[var(--lp-ink)] shadow-xs'
                : 'text-[var(--lp-muted)] hover:text-[var(--lp-ink)]',
            )}
          >
            Slot waktu
          </button>
          <button
            type="button"
            role="tab"
            id="stage-tab-table"
            aria-selected={mode === 'table_capacity'}
            aria-controls="stage-panel-table"
            onClick={() => setMode('table_capacity')}
            className={cn(
              'min-h-10 rounded-md px-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
              mode === 'table_capacity'
                ? 'bg-white text-[var(--lp-ink)] shadow-xs'
                : 'text-[var(--lp-muted)] hover:text-[var(--lp-ink)]',
            )}
          >
            Kapasitas meja
          </button>
        </div>
      </div>

      {mode === 'time_slot' ? (
        <div
          role="tabpanel"
          id="stage-panel-slot"
          aria-labelledby="stage-tab-slot"
          className="grid gap-8 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[1.25fr_1fr] lg:items-center"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-sm text-[var(--lp-muted)]">
              <span className="font-medium text-[var(--lp-ink)]">Pilih jam tersedia</span>
              <span className="tabular-nums">Durasi 30 menit</span>
            </div>

            <div
              role="radiogroup"
              aria-label="Contoh slot waktu tersedia"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
            >
              {SAMPLE_SLOTS.map((slot) => {
                const isSelected = slot.time === selectedSlot.time
                return (
                  <button
                    key={slot.time}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={!slot.available}
                    onClick={() => setSelectedTime(slot.time)}
                    className={cn(
                      'min-h-12 rounded-xl border px-3 text-sm font-semibold tabular-nums transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
                      !slot.available &&
                        'cursor-not-allowed border-[var(--lp-border)] bg-[var(--lp-surface)]/70 text-[var(--lp-muted)]/60 line-through',
                      slot.available &&
                        !isSelected &&
                        'border-[var(--lp-border)] bg-white text-[var(--lp-ink)] hover:border-[var(--lp-accent)]',
                      isSelected && 'border-[var(--lp-accent)] bg-[var(--lp-accent)] text-white',
                    )}
                  >
                    {slot.time}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-5 border-t border-[var(--lp-border)] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <div className="space-y-2">
              <p className="text-sm font-medium text-[var(--lp-muted)]">Ringkasan pilihan</p>
              <p className="leading-tight font-bold tracking-tight text-[var(--lp-ink)] text-[var(--lp-text-heading)] tabular-nums">
                {selectedSlot.time} sampai {selectedSlot.end} WIB
              </p>
              <p className="text-sm text-[var(--lp-muted)]">
                Potong Rambut Reguler, estimasi Rp 35.000. Slot langsung dikunci begitu booking
                dikonfirmasi.
              </p>
            </div>

            <Link
              to="/pangkas-rapi-studio/book"
              className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-[var(--lp-accent)] underline-offset-4 transition-colors duration-150 hover:text-[var(--lp-accent-hover)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]"
            >
              Coba pesan di Pangkas Rapi Studio
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div
          role="tabpanel"
          id="stage-panel-table"
          aria-labelledby="stage-tab-table"
          className="grid gap-8 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[1.25fr_1fr] lg:items-center"
        >
          <div className="space-y-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-[var(--lp-border)] pb-4">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--lp-ink)]">
                <UsersIcon className="size-4 text-[var(--lp-accent)]" aria-hidden="true" />
                Ketersediaan meja hari ini
              </span>
              <span className="text-base font-bold text-[var(--lp-ink)] tabular-nums">
                Tersisa 4 dari 6 meja
              </span>
            </div>

            <div className="space-y-2.5">
              <p className="text-sm font-medium text-[var(--lp-ink)]">Jumlah tamu</p>
              <div
                role="radiogroup"
                aria-label="Pilih jumlah tamu"
                className="inline-flex rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-1"
              >
                {GUEST_OPTIONS.map((count) => {
                  const active = guestCount === count
                  return (
                    <button
                      key={count}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setGuestCount(count)}
                      className={cn(
                        'min-h-11 rounded-lg px-5 text-sm font-semibold tabular-nums transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
                        active
                          ? 'bg-white text-[var(--lp-ink)] shadow-xs'
                          : 'text-[var(--lp-muted)] hover:text-[var(--lp-ink)]',
                      )}
                    >
                      {count} orang
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-5 border-t border-[var(--lp-border)] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-[var(--lp-muted)]">
                <ClockIcon className="size-4" aria-hidden="true" />
                Ketentuan kedatangan
              </p>
              <p className="leading-tight font-bold tracking-tight text-[var(--lp-ink)] text-[var(--lp-text-heading)] tabular-nums">
                Meja untuk {guestCount} orang
              </p>
              <p className="text-sm text-[var(--lp-muted)]">
                Batas check-in 15 menit setelah jadwal kedatangan agar meja tetap tersedia untuk
                tamu berikutnya.
              </p>
            </div>

            <Link
              to="/kopi-teduh-roastery/book"
              className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-[var(--lp-accent)] underline-offset-4 transition-colors duration-150 hover:text-[var(--lp-accent-hover)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]"
            >
              Coba reservasi meja di Kopi Teduh
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
