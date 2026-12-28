import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  Loader2Icon,
} from 'lucide-react'
import { useContext, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  getFriendlyErrorMessage,
  isApiError,
  queryKeys,
  isPartnerRegisterEnabled,
  registerPartner,
  type AuthMeResponse,
  type PartnerCategory,
} from '@/api'
import { BrandLogo, SessionSwitchDialog } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { AuthContext } from '@/features/auth'
import { useOptionalCustomerAuth } from '@/features/customerAuth'
import { formatDurasi, formatRupiah } from '@/lib/format'
import { normalizeWa } from '@/lib/phone'
import { cn } from '@/lib/utils'
import { PartnerPreviewCard } from './PartnerPreviewCard'
import {
  getCategoryOption,
  INITIAL_PARTNER_QUIZ_STATE,
  PARTNER_CATEGORIES,
  slugifyBusinessName,
  toPartnerRegisterPayload,
  validateLayer,
  WEEKDAY_OPTIONS,
  type PartnerQuizState,
  type QuizFieldErrors,
} from './partnerRegisterSchema'

const TOTAL_LAYERS = 6

const LAYER_META: ReadonlyArray<{ layer: number; heading: string; prompt: string }> = [
  {
    layer: 1,
    heading: 'Apa bidang usaha yang Anda jalankan?',
    prompt:
      'SIRAM otomatis menyesuaikan alur reservasi slot waktu atau kuota meja sesuai bidang usaha.',
  },
  {
    layer: 2,
    heading: 'Bagaimana pelanggan mengenal usaha Anda?',
    prompt:
      'Tulis nama usaha dan tautan publik yang mudah dibagikan di bio media sosial atau Google Maps.',
  },
  {
    layer: 3,
    heading: 'Di mana lokasi dan nomor WhatsApp usaha?',
    prompt:
      'Informasi ini ditampilkan pada halaman profil publik agar pelanggan mudah menghubungi Anda.',
  },
  {
    layer: 4,
    heading: 'Kapan usaha Anda buka melayani pelanggan?',
    prompt:
      'Slot reservasi otomatis mengikuti jam operasional, waktu istirahat, dan hari libur rutin.',
  },
  {
    layer: 5,
    heading: 'Tambahkan layanan pertama Anda',
    prompt:
      'Cukup satu data awal agar halaman reservasi langsung siap. Anda bisa menambah lainnya dari dashboard.',
  },
  {
    layer: 6,
    heading: 'Buat akun pemilik dan periksa ringkasan',
    prompt: 'Gunakan email dan kata sandi ini untuk masuk ke dashboard pengelolaan antrean harian.',
  },
]

export function PartnerRegisterPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const adminAuth = useContext(AuthContext)
  const customerAuth = useOptionalCustomerAuth()

  const [layer, setLayer] = useState(1)
  const [state, setState] = useState<PartnerQuizState>(INITIAL_PARTNER_QUIZ_STATE)
  const [slugTouched, setSlugTouched] = useState(false)
  const [errors, setErrors] = useState<QuizFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSwitchingSession, setIsSwitchingSession] = useState(false)

  const activeCustomer = customerAuth?.customer ?? null
  const activeAdminUser = adminAuth?.isAuthenticated ? adminAuth.user : null

  const handleConfirmSwitchSession = async () => {
    setIsSwitchingSession(true)
    try {
      if (activeCustomer && customerAuth) {
        await customerAuth.logout()
      }
      if (activeAdminUser && adminAuth) {
        await adminAuth.logout()
      }
      toast.info('Sesi sebelumnya telah keluar. Silakan lanjutkan pendaftaran mitra.')
    } finally {
      setIsSwitchingSession(false)
    }
  }

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Daftar Mitra: SIRAM'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const isTableMode = state.category === 'restaurant-cafe'
  const meta =
    layer === 5 && isTableMode
      ? {
          layer: 5,
          heading: 'Tambahkan area meja pertama Anda',
          prompt:
            'Atur nama area, jumlah meja, dan batas tamu agar sistem menjaga kuota reservasi otomatis.',
        }
      : (LAYER_META[layer - 1] ?? LAYER_META[0])

  const progressPercent = Math.round((layer / TOTAL_LAYERS) * 100)
  const normalizedWaPreview = state.no_wa.trim() ? normalizeWa(state.no_wa) : null
  const priceNumber = Number(state.service_price)
  const durationNumber = Number(state.service_duration)
  const categoryOption = getCategoryOption(state.category)

  const updateField = <K extends keyof PartnerQuizState>(key: K, value: PartnerQuizState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    setSubmitError(null)
  }

  const handleBusinessNameChange = (value: string) => {
    setState((prev) => ({
      ...prev,
      nama_usaha: value,
      slug: slugTouched ? prev.slug : slugifyBusinessName(value),
    }))
    setErrors((prev) => {
      if (!prev.nama_usaha && !prev.slug) return prev
      const next = { ...prev }
      delete next.nama_usaha
      if (!slugTouched) delete next.slug
      return next
    })
    setSubmitError(null)
  }

  const handleToggleWeekday = (day: number) => {
    setState((prev) => {
      const exists = prev.hari_libur_rutin.includes(day)
      const nextDays = exists
        ? prev.hari_libur_rutin.filter((item) => item !== day)
        : [...prev.hari_libur_rutin, day].sort((a, b) => a - b)
      return { ...prev, hari_libur_rutin: nextDays }
    })
  }

  const handleSelectCategory = (categoryId: PartnerCategory) => {
    updateField('category', categoryId)
  }

  const handleBack = () => {
    setSubmitError(null)
    setErrors({})
    setLayer((prev) => Math.max(1, prev - 1))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)

    const layerErrors = validateLayer(layer, state)
    if (Object.keys(layerErrors).length > 0) {
      setErrors(layerErrors)
      return
    }

    if (layer < TOTAL_LAYERS) {
      setErrors({})
      setLayer((prev) => prev + 1)
      return
    }

    if (isSubmitting) return

    setIsSubmitting(true)
    try {
      const payload = toPartnerRegisterPayload(state)
      const response = await registerPartner(payload)

      queryClient.setQueryData<AuthMeResponse>(queryKeys.authMe, {
        user: response.user,
        business: response.business,
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.authMe })
      void queryClient.invalidateQueries({ queryKey: ['public', 'businesses'] })

      toast.success(`Usaha ${response.business.nama_usaha} berhasil didaftarkan.`)
      void navigate('/admin', { replace: true })
    } catch (error) {
      const message = getFriendlyErrorMessage(error)
      setSubmitError(message)
      if (isApiError(error) && error.status === 409) {
        const lower = message.toLowerCase()
        if (lower.includes('tautan') || lower.includes('slug')) {
          setLayer(2)
          setErrors({ slug: message })
        } else if (lower.includes('email')) {
          setErrors({ email: message })
        }
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isPartnerRegisterEnabled()) {
    return (
      <div className="bg-background text-foreground flex min-h-svh items-center justify-center px-4">
        <div className="border-border w-full max-w-md space-y-4 rounded-3xl border p-6 text-center shadow-xs">
          <BrandLogo size="md" className="mx-auto" />
          <h1 className="text-lg font-bold">Pendaftaran mitra belum tersedia</h1>
          <p className="text-muted-foreground text-sm">
            Server produksi belum menyediakan endpoint pendaftaran usaha. Silakan masuk jika akun
            mitra Anda sudah aktif.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link
              to="/admin/login"
              className="bg-brand-accent text-brand-accent-foreground inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold"
            >
              Masuk sebagai mitra
            </Link>
            <Link
              to="/"
              className="border-border inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold"
            >
              Kembali ke beranda
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="siram-landing min-h-svh overflow-x-clip">
      <SessionSwitchDialog
        open={Boolean(activeCustomer || activeAdminUser)}
        activeRole={activeAdminUser ? 'admin' : 'customer'}
        activeLabel={
          activeAdminUser ? activeAdminUser.nama_usaha : (activeCustomer?.nama ?? 'Akun Pelanggan')
        }
        targetRoleLabel="Pendaftaran Mitra / Pemilik Usaha"
        isPending={isSwitchingSession}
        onConfirmLogout={() => {
          void handleConfirmSwitchSession()
        }}
        onStay={() => {
          void navigate(activeAdminUser ? '/admin' : '/', { replace: true })
        }}
      />
      <header className="sticky top-0 z-20 border-b border-[var(--lp-border)] bg-[#FBFDFB]/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 w-full max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            to="/landing"
            className="flex shrink-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lp-accent)]"
          >
            <BrandLogo size="sm" />
            <span className="text-xl font-extrabold tracking-tight text-[var(--lp-ink)]">
              SIRAM
            </span>
          </Link>

          <p className="text-sm font-medium text-[var(--lp-muted)] tabular-nums">
            Langkah {layer} dari {TOTAL_LAYERS}
          </p>

          <Link
            to="/admin/login"
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-[var(--lp-accent)] underline-offset-4 transition-colors duration-150 hover:text-[var(--lp-accent-hover)] hover:underline"
          >
            Masuk
          </Link>
        </div>

        <div className="h-[3px] w-full bg-[var(--lp-surface)]" aria-hidden="true">
          <div
            className="h-full bg-[var(--lp-accent)] transition-[width] duration-200 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-12 lg:items-start lg:gap-12">
        <section className="min-w-0 lg:col-span-7" aria-labelledby="quiz-heading">
          <h1
            id="quiz-heading"
            className="leading-[1.15] font-bold tracking-[-0.025em] text-[var(--lp-ink)] text-[var(--lp-text-heading)]"
          >
            {meta.heading}
          </h1>
          <p className="mt-2.5 max-w-[58ch] leading-relaxed text-[var(--lp-muted)] text-[var(--lp-text-body)]">
            {meta.prompt}
          </p>

          <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-6">
            {submitError ? (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm"
              >
                <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            {/* Layer 1: Bidang usaha */}
            {layer === 1 ? (
              <div className="space-y-3">
                <div role="radiogroup" aria-label="Pilih bidang usaha" className="space-y-3">
                  {PARTNER_CATEGORIES.map((item) => {
                    const selected = state.category === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleSelectCategory(item.id)}
                        className={cn(
                          'flex min-h-20 w-full items-start justify-between gap-4 rounded-2xl border p-5 text-left transition-[background-color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
                          selected
                            ? 'border-[var(--lp-accent)] bg-[var(--lp-surface)]'
                            : 'border-[var(--lp-border)] bg-white hover:border-[var(--lp-accent)]/60',
                        )}
                      >
                        <div className="space-y-1">
                          <p className="text-base font-bold text-[var(--lp-ink)]">{item.title}</p>
                          <p className="text-sm leading-relaxed text-[var(--lp-muted)]">
                            {item.description}
                          </p>
                          <p className="pt-1 text-sm font-medium text-[var(--lp-accent)]">
                            Mode: {item.modeLabel}
                          </p>
                        </div>
                        <span
                          aria-hidden="true"
                          className={cn(
                            'mt-1 flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-150',
                            selected
                              ? 'border-[var(--lp-accent)] bg-[var(--lp-accent)] text-white'
                              : 'border-[var(--lp-border)] bg-white',
                          )}
                        >
                          {selected ? <CheckIcon className="size-3.5" /> : null}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {errors.category ? (
                  <p role="alert" className="text-destructive text-sm">
                    {errors.category}
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Layer 2: Identitas usaha */}
            {layer === 2 ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-name"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    Nama usaha
                  </Label>
                  <Input
                    id="partner-name"
                    type="text"
                    required
                    enterKeyHint="next"
                    autoComplete="organization"
                    placeholder="Contoh: Barbershop Jaya"
                    value={state.nama_usaha}
                    onChange={(event) => handleBusinessNameChange(event.target.value)}
                    aria-invalid={Boolean(errors.nama_usaha)}
                    aria-describedby={errors.nama_usaha ? 'partner-name-error' : undefined}
                    className="min-h-12 bg-white text-base"
                  />
                  {errors.nama_usaha ? (
                    <p id="partner-name-error" role="alert" className="text-destructive text-sm">
                      {errors.nama_usaha}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-slug"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    Alamat tautan publik
                  </Label>
                  <p id="partner-slug-hint" className="text-sm text-[var(--lp-muted)]">
                    Akan tampil sebagai siram.id/{state.slug || 'nama-usaha'}
                  </p>
                  <Input
                    id="partner-slug"
                    type="text"
                    required
                    enterKeyHint="next"
                    spellCheck={false}
                    autoCapitalize="none"
                    placeholder="barbershop-jaya"
                    value={state.slug}
                    onChange={(event) => {
                      setSlugTouched(true)
                      updateField('slug', event.target.value.toLowerCase())
                    }}
                    aria-invalid={Boolean(errors.slug)}
                    aria-describedby={
                      errors.slug ? 'partner-slug-hint partner-slug-error' : 'partner-slug-hint'
                    }
                    className="min-h-12 bg-white text-base"
                  />
                  {errors.slug ? (
                    <p id="partner-slug-error" role="alert" className="text-destructive text-sm">
                      {errors.slug}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-desc"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    Deskripsi singkat (opsional)
                  </Label>
                  <Textarea
                    id="partner-desc"
                    rows={3}
                    placeholder="Ceritakan keunggulan layanan atau suasana tempat Anda."
                    value={state.deskripsi}
                    onChange={(event) => updateField('deskripsi', event.target.value)}
                    aria-invalid={Boolean(errors.deskripsi)}
                    className="bg-white text-base"
                  />
                  {errors.deskripsi ? (
                    <p role="alert" className="text-destructive text-sm">
                      {errors.deskripsi}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Layer 3: Lokasi & kontak */}
            {layer === 3 ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-address"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    Alamat lengkap
                  </Label>
                  <Textarea
                    id="partner-address"
                    required
                    rows={3}
                    autoComplete="street-address"
                    placeholder="Contoh: Jl. Buah Batu No. 128, Bandung"
                    value={state.alamat}
                    onChange={(event) => updateField('alamat', event.target.value)}
                    aria-invalid={Boolean(errors.alamat)}
                    aria-describedby={errors.alamat ? 'partner-address-error' : undefined}
                    className="bg-white text-base"
                  />
                  {errors.alamat ? (
                    <p id="partner-address-error" role="alert" className="text-destructive text-sm">
                      {errors.alamat}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-wa"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    Nomor WhatsApp usaha
                  </Label>
                  <p id="partner-wa-hint" className="text-sm text-[var(--lp-muted)]">
                    Format 08xx atau 628xx.
                    {normalizedWaPreview ? ` Tersimpan sebagai ${normalizedWaPreview}.` : ''}
                  </p>
                  <Input
                    id="partner-wa"
                    type="tel"
                    inputMode="tel"
                    required
                    enterKeyHint="next"
                    autoComplete="tel"
                    placeholder="081234567890"
                    value={state.no_wa}
                    onChange={(event) => updateField('no_wa', event.target.value)}
                    aria-invalid={Boolean(errors.no_wa)}
                    aria-describedby={
                      errors.no_wa ? 'partner-wa-hint partner-wa-error' : 'partner-wa-hint'
                    }
                    className="min-h-12 bg-white text-base tabular-nums"
                  />
                  {errors.no_wa ? (
                    <p id="partner-wa-error" role="alert" className="text-destructive text-sm">
                      {errors.no_wa}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-gmaps"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    Tautan Google Maps (opsional)
                  </Label>
                  <p id="partner-gmaps-hint" className="text-sm text-[var(--lp-muted)]">
                    Gunakan tautan https:// dari Google Maps.
                  </p>
                  <Input
                    id="partner-gmaps"
                    type="url"
                    enterKeyHint="next"
                    placeholder="https://maps.google.com/?q=..."
                    value={state.link_gmaps}
                    onChange={(event) => updateField('link_gmaps', event.target.value)}
                    aria-invalid={Boolean(errors.link_gmaps)}
                    aria-describedby={
                      errors.link_gmaps
                        ? 'partner-gmaps-hint partner-gmaps-error'
                        : 'partner-gmaps-hint'
                    }
                    className="min-h-12 bg-white text-base"
                  />
                  {errors.link_gmaps ? (
                    <p id="partner-gmaps-error" role="alert" className="text-destructive text-sm">
                      {errors.link_gmaps}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Layer 4: Jam operasional & libur rutin */}
            {layer === 4 ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="partner-open"
                      className="text-sm font-semibold text-[var(--lp-ink)]"
                    >
                      Jam buka
                    </Label>
                    <Input
                      id="partner-open"
                      type="time"
                      required
                      value={state.jam_buka}
                      onChange={(event) => updateField('jam_buka', event.target.value)}
                      aria-invalid={Boolean(errors.jam_buka)}
                      className="min-h-12 bg-white text-base tabular-nums"
                    />
                    {errors.jam_buka ? (
                      <p role="alert" className="text-destructive text-sm">
                        {errors.jam_buka}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="partner-close"
                      className="text-sm font-semibold text-[var(--lp-ink)]"
                    >
                      Jam tutup
                    </Label>
                    <Input
                      id="partner-close"
                      type="time"
                      required
                      value={state.jam_tutup}
                      onChange={(event) => updateField('jam_tutup', event.target.value)}
                      aria-invalid={Boolean(errors.jam_tutup)}
                      className="min-h-12 bg-white text-base tabular-nums"
                    />
                    {errors.jam_tutup ? (
                      <p role="alert" className="text-destructive text-sm">
                        {errors.jam_tutup}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-4 border-y border-[var(--lp-border)] py-5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label
                        htmlFor="partner-break-toggle"
                        className="text-sm font-semibold text-[var(--lp-ink)]"
                      >
                        Terapkan jam istirahat harian
                      </Label>
                      <p className="text-sm text-[var(--lp-muted)]">
                        Slot pada rentang istirahat otomatis ditutup untuk pelanggan.
                      </p>
                    </div>
                    <Switch
                      id="partner-break-toggle"
                      checked={state.has_break}
                      onCheckedChange={(checked) => updateField('has_break', checked)}
                    />
                  </div>

                  {state.has_break ? (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="partner-break-start"
                          className="text-sm font-medium text-[var(--lp-ink)]"
                        >
                          Istirahat mulai
                        </Label>
                        <Input
                          id="partner-break-start"
                          type="time"
                          value={state.jam_istirahat_mulai}
                          onChange={(event) =>
                            updateField('jam_istirahat_mulai', event.target.value)
                          }
                          aria-invalid={Boolean(errors.jam_istirahat_mulai)}
                          className="min-h-12 bg-white text-base tabular-nums"
                        />
                        {errors.jam_istirahat_mulai ? (
                          <p role="alert" className="text-destructive text-sm">
                            {errors.jam_istirahat_mulai}
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="partner-break-end"
                          className="text-sm font-medium text-[var(--lp-ink)]"
                        >
                          Istirahat selesai
                        </Label>
                        <Input
                          id="partner-break-end"
                          type="time"
                          value={state.jam_istirahat_selesai}
                          onChange={(event) =>
                            updateField('jam_istirahat_selesai', event.target.value)
                          }
                          aria-invalid={Boolean(errors.jam_istirahat_selesai)}
                          className="min-h-12 bg-white text-base tabular-nums"
                        />
                        {errors.jam_istirahat_selesai ? (
                          <p role="alert" className="text-destructive text-sm">
                            {errors.jam_istirahat_selesai}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-semibold text-[var(--lp-ink)]">
                    Hari libur rutin (opsional)
                  </p>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {WEEKDAY_OPTIONS.map((day) => {
                      const active = state.hari_libur_rutin.includes(day.value)
                      return (
                        <button
                          key={day.value}
                          type="button"
                          aria-pressed={active}
                          aria-label={day.label}
                          onClick={() => handleToggleWeekday(day.value)}
                          className={cn(
                            'min-h-11 rounded-xl border text-sm font-semibold transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)]',
                            active
                              ? 'border-[var(--lp-ink)] bg-[var(--lp-ink)] text-white'
                              : 'border-[var(--lp-border)] bg-white text-[var(--lp-ink)] hover:border-[var(--lp-accent)]',
                          )}
                        >
                          {day.shortLabel}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Layer 5: Layanan / area meja pertama (adaptive branching) */}
            {layer === 5 ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-service-name"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    {isTableMode ? 'Nama area meja pertama' : 'Nama layanan pertama'}
                  </Label>
                  <Input
                    id="partner-service-name"
                    type="text"
                    required
                    enterKeyHint="next"
                    placeholder={
                      categoryOption?.servicePlaceholder ??
                      (isTableMode ? 'Area Indoor (4 orang)' : 'Potong Rambut Reguler')
                    }
                    value={state.service_name}
                    onChange={(event) => updateField('service_name', event.target.value)}
                    aria-invalid={Boolean(errors.service_name)}
                    className="min-h-12 bg-white text-base"
                  />
                  {errors.service_name ? (
                    <p role="alert" className="text-destructive text-sm">
                      {errors.service_name}
                    </p>
                  ) : null}
                </div>

                {isTableMode ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="partner-total-tables"
                        className="text-sm font-semibold text-[var(--lp-ink)]"
                      >
                        Jumlah meja
                      </Label>
                      <Input
                        id="partner-total-tables"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        enterKeyHint="next"
                        value={state.total_tables}
                        onChange={(event) => updateField('total_tables', event.target.value)}
                        aria-invalid={Boolean(errors.total_tables)}
                        className="min-h-12 bg-white text-base tabular-nums"
                      />
                      {errors.total_tables ? (
                        <p role="alert" className="text-destructive text-sm">
                          {errors.total_tables}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="partner-max-guests"
                        className="text-sm font-semibold text-[var(--lp-ink)]"
                      >
                        Maksimal tamu per meja
                      </Label>
                      <Input
                        id="partner-max-guests"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        enterKeyHint="next"
                        value={state.max_guests}
                        onChange={(event) => updateField('max_guests', event.target.value)}
                        aria-invalid={Boolean(errors.max_guests)}
                        className="min-h-12 bg-white text-base tabular-nums"
                      />
                      {errors.max_guests ? (
                        <p role="alert" className="text-destructive text-sm">
                          {errors.max_guests}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="partner-service-duration"
                      className="text-sm font-semibold text-[var(--lp-ink)]"
                    >
                      Durasi layanan (menit)
                    </Label>
                    <p id="partner-duration-hint" className="text-sm text-[var(--lp-muted)]">
                      Isi 5 sampai 480 menit (kelipatan 5).
                      {Number.isInteger(durationNumber) && durationNumber >= 5
                        ? ` (${formatDurasi(durationNumber)})`
                        : ''}
                    </p>
                    <Input
                      id="partner-service-duration"
                      type="number"
                      inputMode="numeric"
                      min={5}
                      max={480}
                      step={5}
                      required
                      enterKeyHint="next"
                      value={state.service_duration}
                      onChange={(event) => updateField('service_duration', event.target.value)}
                      aria-invalid={Boolean(errors.service_duration)}
                      aria-describedby={
                        errors.service_duration
                          ? 'partner-duration-hint partner-duration-error'
                          : 'partner-duration-hint'
                      }
                      className="min-h-12 bg-white text-base tabular-nums"
                    />
                    {errors.service_duration ? (
                      <p
                        id="partner-duration-error"
                        role="alert"
                        className="text-destructive text-sm"
                      >
                        {errors.service_duration}
                      </p>
                    ) : null}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label
                    htmlFor="partner-service-price"
                    className="text-sm font-semibold text-[var(--lp-ink)]"
                  >
                    {isTableMode
                      ? 'Biaya reservasi / DP meja (Rp, opsional)'
                      : 'Harga layanan (Rp)'}
                  </Label>
                  <p
                    id="partner-price-hint"
                    className="text-sm text-[var(--lp-muted)] tabular-nums"
                  >
                    {Number.isFinite(priceNumber) && priceNumber >= 0
                      ? formatRupiah(priceNumber)
                      : 'Rp 0'}
                  </p>
                  <Input
                    id="partner-service-price"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100_000_000}
                    step={1000}
                    required
                    enterKeyHint="next"
                    value={state.service_price}
                    onChange={(event) => updateField('service_price', event.target.value)}
                    aria-invalid={Boolean(errors.service_price)}
                    aria-describedby={
                      errors.service_price
                        ? 'partner-price-hint partner-price-error'
                        : 'partner-price-hint'
                    }
                    className="min-h-12 bg-white text-base tabular-nums"
                  />
                  {errors.service_price ? (
                    <p id="partner-price-error" role="alert" className="text-destructive text-sm">
                      {errors.service_price}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Layer 6: Akun pemilik & ringkasan akhir */}
            {layer === 6 ? (
              <div className="space-y-6">
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="partner-email"
                      className="text-sm font-semibold text-[var(--lp-ink)]"
                    >
                      Email pemilik usaha
                    </Label>
                    <p id="partner-email-hint" className="text-sm text-[var(--lp-muted)]">
                      Digunakan untuk masuk ke dashboard admin SIRAM.
                    </p>
                    <Input
                      id="partner-email"
                      type="email"
                      required
                      enterKeyHint="next"
                      autoComplete="username"
                      spellCheck={false}
                      placeholder="owner@usahaku.test"
                      value={state.email}
                      onChange={(event) => updateField('email', event.target.value)}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={
                        errors.email
                          ? 'partner-email-hint partner-email-error'
                          : 'partner-email-hint'
                      }
                      className="min-h-12 bg-white text-base"
                    />
                    {errors.email ? (
                      <p id="partner-email-error" role="alert" className="text-destructive text-sm">
                        {errors.email}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="partner-password"
                      className="text-sm font-semibold text-[var(--lp-ink)]"
                    >
                      Kata sandi baru
                    </Label>
                    <p id="partner-password-hint" className="text-sm text-[var(--lp-muted)]">
                      Minimal 8 karakter. Anda boleh menempelkan kata sandi dari pengelola sandi.
                    </p>
                    <div className="relative">
                      <Input
                        id="partner-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        enterKeyHint="done"
                        autoComplete="new-password"
                        placeholder="Minimal 8 karakter"
                        value={state.password}
                        onChange={(event) => updateField('password', event.target.value)}
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={
                          errors.password
                            ? 'partner-password-hint partner-password-error'
                            : 'partner-password-hint'
                        }
                        className="min-h-12 bg-white pr-12 text-base"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--lp-muted)] transition-colors duration-150 hover:text-[var(--lp-ink)] focus-visible:outline-2 focus-visible:outline-[var(--lp-accent)]"
                      >
                        {showPassword ? (
                          <EyeOffIcon className="size-4" aria-hidden="true" />
                        ) : (
                          <EyeIcon className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {errors.password ? (
                      <p
                        id="partner-password-error"
                        role="alert"
                        className="text-destructive text-sm"
                      >
                        {errors.password}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="divide-y divide-[var(--lp-border)] border-y border-[var(--lp-border)] text-sm">
                  {[
                    {
                      step: 1,
                      label: 'Bidang usaha',
                      value: categoryOption?.title ?? '-',
                    },
                    {
                      step: 2,
                      label: 'Identitas',
                      value: `${state.nama_usaha.trim()} (/${state.slug.trim()})`,
                    },
                    {
                      step: 3,
                      label: 'Kontak',
                      value: `${normalizedWaPreview ?? state.no_wa.trim()}`,
                    },
                    {
                      step: 4,
                      label: 'Jam buka',
                      value: `${state.jam_buka} sampai ${state.jam_tutup} WIB`,
                    },
                    {
                      step: 5,
                      label: isTableMode ? 'Area meja awal' : 'Layanan awal',
                      value: isTableMode
                        ? `${state.service_name.trim()} (${state.total_tables} meja, maks ${state.max_guests} tamu)`
                        : `${state.service_name.trim()} (${formatRupiah(Number(state.service_price) || 0)})`,
                    },
                  ].map((row) => (
                    <div key={row.step} className="flex items-center justify-between gap-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[var(--lp-muted)]">{row.label}</p>
                        <p className="truncate font-semibold text-[var(--lp-ink)]">{row.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setErrors({})
                          setSubmitError(null)
                          setLayer(row.step)
                        }}
                        className="min-h-10 shrink-0 text-sm font-semibold text-[var(--lp-accent)] underline-offset-4 hover:underline"
                      >
                        Ubah
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Actions */}
            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              {layer > 1 ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleBack}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[var(--lp-border)] bg-white px-5 text-sm font-semibold text-[var(--lp-ink)] transition-colors duration-150 hover:bg-[var(--lp-surface)] disabled:opacity-50"
                >
                  <ArrowLeftIcon className="size-4" aria-hidden="true" />
                  Kembali
                </button>
              ) : (
                <span />
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--lp-accent)] px-7 text-base font-semibold text-white transition-colors duration-150 hover:bg-[var(--lp-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-accent)] disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                    Mendaftarkan...
                  </>
                ) : layer === TOTAL_LAYERS ? (
                  'Daftarkan Usaha'
                ) : (
                  <>
                    Lanjut
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        <div className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block">
          <PartnerPreviewCard state={state} />
        </div>
      </main>
    </div>
  )
}
