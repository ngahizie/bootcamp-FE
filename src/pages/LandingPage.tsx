import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRightIcon, ChevronDownIcon } from 'lucide-react'
import { BrandLogo } from '@/components/shared'
import { PRIMARY_DEMO_TICKET_PATH } from '@/lib/demoTickets'
import { InteractiveBookingStage } from '@/features/landing/InteractiveBookingStage'
import {
  BarberIllustration,
  CafeIllustration,
  ClinicIllustration,
} from '@/features/landing/LandingIllustrations'
import { cn } from '@/lib/utils'

type WorkflowRole = 'customer' | 'owner'

const CATEGORY_STORIES = [
  {
    id: 'fashion-style',
    title: 'Pangkas rambut dan salon tanpa antre panjang',
    description:
      'Pelanggan memilih layanan, melihat slot kosong per 15 menit, lalu datang tepat saat giliran tiba. Setiap jadwal yang sudah dipesan langsung tertutup agar tidak terjadi bentrok.',
    ctaLabel: 'Lihat Pangkas Rapi Studio',
    to: '/pangkas-rapi-studio',
    Illustration: BarberIllustration,
  },
  {
    id: 'health',
    title: 'Klinik dan terapi dengan jadwal terukur',
    description:
      'Pasien memesan pemeriksaan atau sesi fisioterapi dari ponsel dengan catatan keluhan opsional. Nomor WhatsApp publik disamarkan secara otomatis demi menjaga privasi.',
    ctaLabel: 'Lihat Klinik Senyum Sehat',
    to: '/klinik-senyum-sehat',
    Illustration: ClinicIllustration,
  },
  {
    id: 'restaurant-cafe',
    title: 'Kafe dan restoran dengan kuota meja jelas',
    description:
      'Tamu memilih jumlah orang serta jam kedatangan berdasarkan sisa meja yang tersedia. Reservasi yang tidak dikonfirmasi dalam 15 menit dibatalkan otomatis agar meja kembali kosong.',
    ctaLabel: 'Lihat Kopi Teduh Roastery',
    to: '/kopi-teduh-roastery',
    Illustration: CafeIllustration,
  },
] as const

const WORKFLOW_STEPS: Readonly<
  Record<
    WorkflowRole,
    {
      steps: ReadonlyArray<{ number: number; title: string; description: string }>
      ctaLabel: string
      ctaTo: string
    }
  >
> = {
  customer: {
    steps: [
      {
        number: 1,
        title: 'Pilih layanan dan tanggal tersedia',
        description:
          'Telusuri usaha di sekitar Anda, pilih layanan yang dibutuhkan, lalu tentukan tanggal dan jam yang masih kosong.',
      },
      {
        number: 2,
        title: 'Isi nama dan nomor WhatsApp tanpa daftar akun',
        description:
          'Proses pemesanan selesai kurang dari satu menit. Tambahkan catatan singkat bila diperlukan sebelum mengirim reservasi.',
      },
      {
        number: 3,
        title: 'Pantau tiket dan estimasi giliran dari ponsel',
        description:
          'Setelah konfirmasi, Anda langsung memperoleh kode tiket unik untuk memantau status antrean kapan saja.',
      },
    ],
    ctaLabel: 'Mulai pesan sekarang',
    ctaTo: '/',
  },
  owner: {
    steps: [
      {
        number: 1,
        title: 'Kelola antrean harian dan tamu walk-in satu ketuk',
        description:
          'Tambahkan pelanggan yang datang langsung ke jadwal hari ini dan perbarui status dari menunggu sampai selesai.',
      },
      {
        number: 2,
        title: 'Atur jam buka, istirahat, libur, atau tutup toko mendadak',
        description:
          'Perubahan jadwal dan penutupan sementara langsung menyinkronkan slot tersedia di halaman publik pelanggan.',
      },
      {
        number: 3,
        title: 'Kirim konfirmasi WhatsApp dan pantau kuota meja otomatis',
        description:
          'Gunakan tautan pesan WhatsApp siap kirim untuk mengonfirmasi jadwal sekaligus memantau sisa meja secara teratur.',
      },
    ],
    ctaLabel: 'Masuk ke dashboard pemilik',
    ctaTo: '/admin/login',
  },
}

const FAQ_ITEMS: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'Apakah pelanggan wajib membuat akun untuk booking?',
    answer:
      'Tidak wajib. Pelanggan cukup mengisi nama lengkap dan nomor WhatsApp aktif untuk membuat reservasi serta menerima kode tiket. Login pelanggan tersedia sebagai opsi tambahan untuk menyimpan profil dan melihat riwayat aktivitas.',
  },
  {
    question: 'Bagaimana jika slot yang dipilih baru saja dipesan orang lain?',
    answer:
      'Sistem menolak pemesanan ganda pada jam yang sama dan langsung memperbarui daftar slot tersedia. Pelanggan akan melihat pemberitahuan singkat lalu dapat segera memilih jam kosong lainnya.',
  },
  {
    question: 'Apa beda reservasi slot waktu dan kapasitas meja?',
    answer:
      'Mode slot waktu dipakai usaha jasa seperti barbershop dan klinik dengan interval 15 menit sesuai durasi layanan. Mode kapasitas meja dipakai kafe dan restoran agar beberapa tamu dapat memesan di jam yang sama selama kuota meja masih tersedia.',
  },
  {
    question: 'Bagaimana cara pemilik UMKM mulai mengelola antrean di SIRAM?',
    answer:
      'Pemilik cukup masuk ke halaman dashboard admin untuk melengkapi profil usaha, jam operasional, daftar layanan atau meja, serta foto tempat. Setelah tersimpan, tautan reservasi publik siap dibagikan ke bio media sosial atau Google Maps.',
  },
]

export function LandingPage() {
  const [role, setRole] = useState<WorkflowRole>('customer')
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'SIRAM: Sistem Reservasi dan Antrean UMKM'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12)
    }
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const activeWorkflow = WORKFLOW_STEPS[role]

  return (
    <div className="siram-landing min-h-svh overflow-x-clip">
      <header
        className={cn(
          'sticky top-0 z-30 transition-[background-color,border-color,backdrop-filter] duration-200',
          scrolled
            ? 'border-b border-[var(--lp-border)] bg-[#FBFDFB]/92 backdrop-blur-md'
            : 'border-b border-transparent bg-transparent',
        )}
      >
        <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            to="/landing"
            className="flex shrink-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lp-accent)]"
          >
            <BrandLogo size="sm" />
            <span className="text-xl font-extrabold tracking-tight text-[var(--lp-ink)]">
              SIRAM
            </span>
          </Link>

          <nav aria-label="Navigasi landing page" className="hidden items-center gap-7 md:flex">
            <a
              href="#cara-kerja"
              className="text-sm font-medium whitespace-nowrap text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              Cara kerja
            </a>
            <a
              href="#kategori"
              className="text-sm font-medium whitespace-nowrap text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              Kategori
            </a>
            <a
              href="#alur-peran"
              className="text-sm font-medium whitespace-nowrap text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              Untuk pemilik
            </a>
            <a
              href="#faq"
              className="text-sm font-medium whitespace-nowrap text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              FAQ
            </a>
          </nav>

          <Link
            to="/"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-[var(--lp-accent)] px-5 text-sm font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[var(--lp-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]"
          >
            Jelajahi UMKM
          </Link>
        </div>
      </header>

      <main>
        {/* Hero section bleeding to y = 0 behind borderless header */}
        <section
          className="relative -mt-16 px-5 pt-28 pb-16 sm:px-8 sm:pt-32 sm:pb-24"
          style={{
            background: 'radial-gradient(ellipse 90% 55% at 50% 0%, #E2F1E8 0%, #FBFDFB 68%)',
          }}
        >
          <div className="mx-auto max-w-5xl text-center">
            <h1 className="mx-auto max-w-4xl text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-[var(--lp-ink)]">
              Antre tanpa menunggu di tempat.
            </h1>
            <p className="mx-auto mt-6 max-w-[54ch] leading-relaxed text-[var(--lp-muted)] text-[var(--lp-text-body)]">
              Pesan jadwal barbershop, klinik, hingga meja kafe di sekitar Anda dalam hitungan detik
              tanpa perlu membuat akun.
            </p>
            <div className="mt-8 flex justify-center">
              <Link
                to="/"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--lp-accent)] px-7 text-base font-semibold text-white transition-colors duration-150 hover:bg-[var(--lp-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]"
              >
                Cari UMKM Sekitar
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-12 sm:mt-16">
            <InteractiveBookingStage />
          </div>
        </section>

        {/* Kategori UMKM: asymmetric editorial rows separated by hairline dividers */}
        <section id="kategori" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="max-w-2xl">
            <h2 className="leading-[1.15] font-bold tracking-[-0.025em] text-[var(--lp-ink)] text-[var(--lp-text-heading)]">
              Satu alur reservasi untuk beragam usaha lokal
            </h2>
          </div>

          <div className="mt-12 divide-y divide-[var(--lp-border)] border-y border-[var(--lp-border)]">
            {CATEGORY_STORIES.map(({ id, title, description, ctaLabel, to, Illustration }, idx) => (
              <article
                key={id}
                className="lp-reveal grid items-center gap-8 py-10 sm:py-14 lg:grid-cols-12 lg:gap-12"
              >
                <div className={cn('lg:col-span-5', idx % 2 === 1 ? 'lg:order-2' : 'lg:order-1')}>
                  <Illustration className="h-auto w-full" />
                </div>

                <div
                  className={cn(
                    'space-y-4 lg:col-span-7',
                    idx % 2 === 1 ? 'lg:order-1' : 'lg:order-2',
                  )}
                >
                  <h3 className="leading-[1.2] font-bold tracking-[-0.02em] text-[var(--lp-ink)] text-[var(--lp-text-heading)]">
                    {title}
                  </h3>
                  <p className="max-w-[60ch] leading-relaxed text-[var(--lp-muted)] text-[var(--lp-text-body)]">
                    {description}
                  </p>
                  <Link
                    to={to}
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--lp-accent)] underline-offset-4 transition-colors duration-150 hover:text-[var(--lp-accent-hover)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]"
                  >
                    {ctaLabel}
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Alur pelanggan & pemilik usaha */}
        <section
          id="cara-kerja"
          className="border-y border-[var(--lp-border)] bg-[var(--lp-surface)] py-16 sm:py-24"
        >
          <div id="alur-peran" className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <h2 className="max-w-xl leading-[1.15] font-bold tracking-[-0.025em] text-[var(--lp-ink)] text-[var(--lp-text-heading)]">
                Dirancang cepat bagi pelanggan dan ringkas bagi pemilik
              </h2>

              <div
                role="tablist"
                aria-label="Pilih alur penggunaan"
                className="inline-flex self-start rounded-xl border border-[var(--lp-border)] bg-white p-1"
              >
                <button
                  type="button"
                  role="tab"
                  id="role-tab-customer"
                  aria-selected={role === 'customer'}
                  aria-controls="role-panel-workflow"
                  onClick={() => setRole('customer')}
                  className={cn(
                    'min-h-11 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
                    role === 'customer'
                      ? 'bg-[var(--lp-ink)] text-white'
                      : 'text-[var(--lp-muted)] hover:text-[var(--lp-ink)]',
                  )}
                >
                  Untuk pelanggan
                </button>
                <button
                  type="button"
                  role="tab"
                  id="role-tab-owner"
                  aria-selected={role === 'owner'}
                  aria-controls="role-panel-workflow"
                  onClick={() => setRole('owner')}
                  className={cn(
                    'min-h-11 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
                    role === 'owner'
                      ? 'bg-[var(--lp-ink)] text-white'
                      : 'text-[var(--lp-muted)] hover:text-[var(--lp-ink)]',
                  )}
                >
                  Untuk pemilik usaha
                </button>
              </div>
            </div>

            <div
              role="tabpanel"
              id="role-panel-workflow"
              aria-labelledby={role === 'customer' ? 'role-tab-customer' : 'role-tab-owner'}
              className="mt-12"
            >
              <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
                {activeWorkflow.steps.map((step) => (
                  <li
                    key={step.number}
                    className="flex flex-col gap-3 border-t border-[var(--lp-border)] pt-6"
                  >
                    <span className="text-sm font-bold text-[var(--lp-accent)] tabular-nums">
                      Langkah {step.number}
                    </span>
                    <h3 className="font-bold text-[var(--lp-ink)] text-[var(--lp-text-body)]">
                      {step.title}
                    </h3>
                    <p className="max-w-[42ch] leading-relaxed text-[var(--lp-muted)] text-[var(--lp-text-body)]">
                      {step.description}
                    </p>
                  </li>
                ))}
              </ol>

              <div className="mt-10">
                <Link
                  to={activeWorkflow.ctaTo}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--lp-accent)] px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[var(--lp-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]"
                >
                  {activeWorkflow.ctaLabel}
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ native details accordion */}
        <section id="faq" className="mx-auto w-full max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 className="leading-[1.15] font-bold tracking-[-0.025em] text-[var(--lp-ink)] text-[var(--lp-text-heading)]">
            Pertanyaan yang sering diajukan
          </h2>

          <div className="mt-10 divide-y divide-[var(--lp-border)] border-y border-[var(--lp-border)]">
            {FAQ_ITEMS.map((item) => (
              <details key={item.question} className="lp-faq-item py-5">
                <summary className="min-h-11 font-semibold text-[var(--lp-ink)] text-[var(--lp-text-body)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lp-accent)]">
                  <ChevronDownIcon
                    className="lp-faq-chevron size-5 text-[var(--lp-accent)]"
                    aria-hidden="true"
                  />
                  <span>{item.question}</span>
                </summary>
                <p className="mt-3 max-w-[65ch] pl-8 leading-relaxed text-[var(--lp-muted)] text-[var(--lp-text-body)]">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing emerald band */}
        <section className="bg-[#0B3B2B] px-5 py-16 text-white sm:px-8 sm:py-24">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="leading-[1.15] font-bold tracking-[-0.025em] text-[var(--lp-text-heading)] text-white">
              Siap melayani pelanggan tanpa antrean menumpuk?
            </h2>
            <p className="mx-auto mt-4 max-w-[54ch] leading-relaxed text-[#D7E4DC] text-[var(--lp-text-body)]">
              Mulai jelajahi usaha lokal yang sudah memakai SIRAM atau masuk ke dashboard pemilik
              untuk mengatur jadwal hari ini.
            </p>
            <div className="mt-8 flex justify-center">
              <Link
                to="/"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-7 text-base font-semibold text-[#0B3B2B] transition-colors duration-150 hover:bg-[#EFF5F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Buka Direktori SIRAM
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--lp-border)] bg-[var(--lp-bg)] px-5 py-10 sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <div>
              <p className="text-sm font-bold text-[var(--lp-ink)]">SIRAM</p>
              <p className="text-sm text-[var(--lp-muted)]">Sistem Reservasi dan Antrean UMKM</p>
            </div>
          </div>

          <nav aria-label="Tautan footer" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link
              to="/"
              className="text-sm font-medium text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              Direktori UMKM
            </Link>
            <Link
              to={PRIMARY_DEMO_TICKET_PATH}
              className="text-sm font-medium text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              Cek Tiket
            </Link>
            <Link
              to="/login"
              className="text-sm font-medium text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              Masuk Pelanggan
            </Link>
            <Link
              to="/admin/login"
              className="text-sm font-medium text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)]"
            >
              Dashboard Pemilik
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
