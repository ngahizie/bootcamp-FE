import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from 'lucide-react'
import { useEffect, useState, type ChangeEvent } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { getFriendlyErrorMessage } from '@/api'
import { AdminLayout, type AdminNavTab } from '@/components/layout'
import { ErrorState, LoadingSkeleton } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { formatTanggal } from '@/lib/format'
import { formatBlockedTimeRange } from '@/lib/storeOperational'
import { isValidDateString, isValidTimeString, timeToMinutes } from '@/lib/time'
import { cn } from '@/lib/utils'
import {
  WEEKDAY_OPTIONS,
  businessSettingsSchema,
  isSafeImageUrl,
  toBusinessFormValues,
  toUpdateBusinessPayload,
  type BusinessSettingsFormValues,
} from './businessSettingsSchema'
import { useAdminBusinessQuery, useUpdateAdminBusinessMutation } from './useAdminBusiness'

export interface AdminSettingsPageProps {
  onNavigate?: (tab: AdminNavTab) => void
  onLogout?: () => void
}

function getPublicUrl(slug: string): string {
  const path = `/${slug}`
  if (typeof window === 'undefined') {
    return path
  }
  return `${window.location.origin}${path}`
}

function formatRoutineHolidaySummary(weekdays: number[]): string {
  if (weekdays.length === 0) {
    return 'Buka setiap hari'
  }
  const labels = WEEKDAY_OPTIONS.filter((opt) => weekdays.includes(opt.value)).map(
    (opt) => opt.label,
  )
  return labels.length > 0 ? `Libur ${labels.join(', ')}` : 'Buka setiap hari'
}

export function AdminSettingsPage({ onNavigate, onLogout }: AdminSettingsPageProps) {
  const { data: business, isPending, isError, error, refetch } = useAdminBusinessQuery()
  const updateMutation = useUpdateAdminBusinessMutation()

  const [newHolidayDate, setNewHolidayDate] = useState('')
  const [holidayInputError, setHolidayInputError] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [galleryUrlInput, setGalleryUrlInput] = useState('')
  const [blockStartInput, setBlockStartInput] = useState('')
  const [blockEndInput, setBlockEndInput] = useState('')
  const [blockInputError, setBlockInputError] = useState<string | null>(null)
  const [extraBreakOpen, setExtraBreakOpen] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty },
  } = useForm<BusinessSettingsFormValues>({
    resolver: zodResolver(businessSettingsSchema),
    defaultValues: {
      nama_usaha: '',
      deskripsi: '',
      alamat: '',
      link_gmaps: '',
      no_wa: '',
      jam_buka: '09:00',
      jam_tutup: '20:00',
      jam_istirahat_mulai: '',
      jam_istirahat_selesai: '',
      hari_libur_rutin: [],
      tanggal_libur_khusus: [],
      enable_staff_selection: false,
      foto_utama: '',
      galeri_foto: [],
      jam_slot_terblokir: [],
    },
  })

  useEffect(() => {
    if (business) {
      reset(toBusinessFormValues(business))
    }
  }, [business, reset])

  const watchedNama = useWatch({ control, name: 'nama_usaha' }) ?? ''
  const watchedAlamat = useWatch({ control, name: 'alamat' }) ?? ''
  const watchedJamBuka = useWatch({ control, name: 'jam_buka' }) ?? '09:00'
  const watchedJamTutup = useWatch({ control, name: 'jam_tutup' }) ?? '20:00'
  const routineHolidays = useWatch({ control, name: 'hari_libur_rutin' }) ?? []
  const specialHolidays = useWatch({ control, name: 'tanggal_libur_khusus' }) ?? []
  const fotoUtama = useWatch({ control, name: 'foto_utama' }) ?? ''
  const galeriFoto = useWatch({ control, name: 'galeri_foto' }) ?? []
  const blockedSlots = useWatch({ control, name: 'jam_slot_terblokir' }) ?? []

  const readImageFileAsDataUrl = (file: File, onLoaded: (dataUrl: string) => void) => {
    if (!file.type.startsWith('image/')) {
      toast.error('File harus berupa gambar (JPG, PNG, WebP).')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran foto maksimal 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleUploadCoverPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    readImageFileAsDataUrl(file, (dataUrl) => {
      setValue('foto_utama', dataUrl, { shouldDirty: true })
      toast.success('Foto utama siap disimpan.')
    })
  }

  const handleUploadGalleryPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (galeriFoto.length >= 6) {
      toast.error('Maksimal 6 foto galeri.')
      return
    }
    readImageFileAsDataUrl(file, (dataUrl) => {
      setValue('galeri_foto', [...galeriFoto, dataUrl], { shouldDirty: true })
      toast.success('Foto ditambahkan ke galeri.')
    })
  }

  const handleAddGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim()
    if (!trimmed) return
    if (!isSafeImageUrl(trimmed)) {
      toast.error('URL foto galeri tidak valid. Gunakan tautan http(s) atau gambar base64.')
      return
    }
    if (galeriFoto.length >= 6) {
      toast.error('Maksimal 6 foto galeri.')
      return
    }
    setValue('galeri_foto', [...galeriFoto, trimmed], { shouldDirty: true })
    setGalleryUrlInput('')
  }

  const handleRemoveGalleryPhoto = (index: number) => {
    setValue(
      'galeri_foto',
      galeriFoto.filter((_, idx) => idx !== index),
      { shouldDirty: true },
    )
  }

  const handleAddBlockedWindow = () => {
    const start = blockStartInput.trim()
    const end = blockEndInput.trim()
    if (!isValidTimeString(start) || !isValidTimeString(end)) {
      setBlockInputError('Isi jam mulai dan jam selesai yang valid (HH:MM).')
      return
    }
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      setBlockInputError('Jam selesai harus lebih akhir dari jam mulai.')
      return
    }
    const entry = `${start}-${end}`
    if (blockedSlots.includes(entry)) {
      setBlockInputError('Rentang jam tersebut sudah ada di daftar tutup.')
      return
    }
    setBlockInputError(null)
    setValue('jam_slot_terblokir', [...blockedSlots, entry].sort(), { shouldDirty: true })
    setBlockStartInput('')
    setBlockEndInput('')
  }

  const handleRemoveBlockedWindow = (entry: string) => {
    setValue(
      'jam_slot_terblokir',
      blockedSlots.filter((item) => item !== entry),
      { shouldDirty: true },
    )
  }

  const handleApplyIsomaPreset = () => {
    setValue('jam_istirahat_mulai', '12:00', { shouldDirty: true, shouldValidate: true })
    setValue('jam_istirahat_selesai', '13:00', { shouldDirty: true, shouldValidate: true })
  }

  const handleClearBreak = () => {
    setValue('jam_istirahat_mulai', '', { shouldDirty: true, shouldValidate: true })
    setValue('jam_istirahat_selesai', '', { shouldDirty: true, shouldValidate: true })
  }

  const handleCopyPublicLink = async () => {
    if (!business) {
      return
    }
    const url = getPublicUrl(business.slug)
    try {
      await navigator.clipboard.writeText(url)
      setCopiedLink(true)
      toast.success('Link halaman publik berhasil disalin')
      window.setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      toast.error('Gagal menyalin link. Salin secara manual.')
    }
  }

  const handleAddSpecialHoliday = () => {
    const trimmed = newHolidayDate.trim()
    if (!isValidDateString(trimmed)) {
      setHolidayInputError('Pilih tanggal libur yang valid (YYYY-MM-DD)')
      return
    }
    if (specialHolidays.includes(trimmed)) {
      setHolidayInputError('Tanggal tersebut sudah ada di daftar libur khusus')
      return
    }
    setHolidayInputError(null)
    setValue('tanggal_libur_khusus', [...specialHolidays, trimmed].sort(), {
      shouldDirty: true,
      shouldValidate: true,
    })
    setNewHolidayDate('')
  }

  const handleRemoveSpecialHoliday = (targetDate: string) => {
    setValue(
      'tanggal_libur_khusus',
      specialHolidays.filter((item) => item !== targetDate),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    )
  }

  const onSubmit = async (values: BusinessSettingsFormValues) => {
    try {
      const payload = toUpdateBusinessPayload(values)
      const updated = await updateMutation.mutateAsync(payload)
      reset(toBusinessFormValues(updated))
      toast.success('Pengaturan usaha berhasil disimpan')
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err))
    }
  }

  const summaryName = watchedNama.trim() || business?.nama_usaha || ''
  const summaryAddress = watchedAlamat.trim() || business?.alamat || ''
  const summarySchedule = `${watchedJamBuka || '09:00'}–${watchedJamTutup || '20:00'} · ${formatRoutineHolidaySummary(routineHolidays)}`

  return (
    <AdminLayout
      businessName={business?.nama_usaha ?? 'Dashboard Admin'}
      activeTab="pengaturan"
      onNavigate={onNavigate ?? (() => {})}
      onLogout={onLogout ?? (() => {})}
    >
      <div className="siram-v4 space-y-5">
        <div className="space-y-1">
          <h1 className="text-[28px] leading-tight font-bold tracking-tight text-[#1B241C] sm:text-3xl">
            Pengaturan
          </h1>
          <p className="text-sm text-[#6F675C]">Yang tampil ke pengunjung.</p>
        </div>

        {isPending ? (
          <LoadingSkeleton variant="page" count={3} label="Memuat pengaturan usaha..." />
        ) : isError ? (
          <ErrorState
            title="Gagal memuat pengaturan"
            message={getFriendlyErrorMessage(error)}
            onRetry={() => {
              void refetch()
            }}
          />
        ) : business ? (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {/* 1. Link Halaman Booking */}
            <Card className="gap-3 rounded-[20px] border border-[#E4DCCF] bg-[#FFFCF7] py-5 shadow-none">
              <CardHeader className="px-5 pb-0">
                <CardTitle className="text-base font-bold text-[#1B241C]">
                  Link halaman booking
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-5">
                <Input
                  readOnly
                  aria-label="Link halaman publik"
                  value={getPublicUrl(business.slug)}
                  className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#F3EFE6]/60 font-mono text-xs text-[#6F675C]"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      void handleCopyPublicLink()
                    }}
                    className="min-h-11 justify-center gap-1.5 rounded-full border-[#E4DCCF] bg-[#FFFCF7] px-5 text-center text-sm font-semibold text-[#1B241C] hover:bg-[#F3EFE6]"
                  >
                    {copiedLink ? (
                      <>
                        <CheckIcon className="size-4 text-[#0B7A3E]" aria-hidden="true" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <CopyIcon className="size-4" aria-hidden="true" />
                        Salin link
                      </>
                    )}
                  </Button>
                  <Button
                    asChild
                    type="button"
                    variant="outline"
                    className="min-h-11 justify-center gap-1.5 rounded-full border-[#E4DCCF] bg-[#FFFCF7] px-5 text-center text-sm font-semibold text-[#1B241C] hover:bg-[#F3EFE6]"
                  >
                    <a href={`/${business.slug}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLinkIcon className="size-4" aria-hidden="true" />
                      Buka
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 2. Foto Tempat */}
            <Card className="gap-4 rounded-[20px] border border-[#E4DCCF] bg-[#FFFCF7] py-5 shadow-none">
              <CardHeader className="px-5 pb-0">
                <CardTitle className="text-base font-bold text-[#1B241C]">Foto tempat</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 px-5">
                {/* Preview foto ringkas */}
                <div className="flex flex-wrap items-center gap-3">
                  {fotoUtama ? (
                    <div className="relative h-24 w-32 overflow-hidden rounded-2xl border border-[#E4DCCF]">
                      <img
                        src={fotoUtama}
                        alt="Preview foto utama usaha"
                        className="size-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setValue('foto_utama', '', { shouldDirty: true })}
                        aria-label="Hapus foto utama"
                        className="bg-background/90 text-destructive hover:bg-destructive absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full shadow-xs transition-colors hover:text-white"
                      >
                        <Trash2Icon className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div aria-hidden="true" className="h-24 w-32 rounded-2xl bg-[#DCD6C8]" />
                  )}

                  {galeriFoto.length > 0 ? (
                    galeriFoto.map((photoUrl, idx) => (
                      <div
                        key={`${photoUrl.slice(0, 32)}-${idx}`}
                        className="relative h-24 w-32 overflow-hidden rounded-2xl border border-[#E4DCCF]"
                      >
                        <img
                          src={photoUrl}
                          alt={`Galeri foto ${idx + 1}`}
                          className="size-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label={`Hapus foto galeri ${idx + 1}`}
                          onClick={() => handleRemoveGalleryPhoto(idx)}
                          className="bg-background/90 text-destructive hover:bg-destructive absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full shadow-xs transition-colors hover:text-white"
                        >
                          <XIcon className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div aria-hidden="true" className="h-24 w-32 rounded-2xl bg-[#DCD6C8]" />
                  )}

                  <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-3 text-center text-sm font-semibold text-[#0B7A3E] focus-within:ring-2 focus-within:ring-[#0B7A3E] hover:underline">
                    <span>Tambah foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Upload foto galeri"
                      onChange={handleUploadGalleryPhoto}
                      className="sr-only"
                    />
                  </label>
                </div>

                {/* Kontrol URL & upload foto utama + galeri */}
                <div className="space-y-3 border-t border-[#E4DCCF] pt-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="foto_utama" className="text-[#1B241C]">
                      Foto Utama
                    </Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="foto_utama"
                        type="url"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="URL foto utama"
                        aria-invalid={Boolean(errors.foto_utama)}
                        aria-describedby={errors.foto_utama ? 'foto-utama-error' : undefined}
                        className="min-h-11 flex-1 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                        {...register('foto_utama')}
                      />
                      <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#E4DCCF] bg-[#FFFCF7] px-4 text-center text-sm font-semibold text-[#1B241C] transition-colors hover:bg-[#F3EFE6]">
                        <UploadIcon className="size-4" aria-hidden="true" />
                        <span>Upload Foto</span>
                        <input
                          type="file"
                          accept="image/*"
                          aria-label="Upload foto utama"
                          onChange={handleUploadCoverPhoto}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    {errors.foto_utama ? (
                      <p id="foto-utama-error" className="text-destructive text-xs">
                        {errors.foto_utama.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="galeri_url_baru" className="text-[#1B241C]">
                      Galeri Foto ({galeriFoto.length}/6)
                    </Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="galeri_url_baru"
                        type="url"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="URL foto tambahan"
                        value={galleryUrlInput}
                        onChange={(event) => setGalleryUrlInput(event.target.value)}
                        className="min-h-11 flex-1 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleAddGalleryUrl}
                        className="min-h-11 justify-center gap-1.5 rounded-full border-[#E4DCCF] bg-[#FFFCF7] px-5 text-center text-sm font-semibold text-[#1B241C] hover:bg-[#F3EFE6]"
                      >
                        <PlusIcon className="size-4" aria-hidden="true" />
                        Tambah URL
                      </Button>
                    </div>
                    {errors.galeri_foto ? (
                      <p className="text-destructive text-xs">
                        {errors.galeri_foto.message ?? 'URL galeri foto tidak valid'}
                      </p>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 3. Profil Usaha (Ringkasan + Form Identitas, Jam & Istirahat, Hari Libur, Pilihan Staf) */}
            <Card className="gap-4 rounded-[20px] border border-[#E4DCCF] bg-[#FFFCF7] py-5 shadow-none">
              <CardHeader className="space-y-1 px-5 pb-0">
                <CardTitle className="text-base font-bold text-[#1B241C]">Profil usaha</CardTitle>
                <div className="space-y-0.5 text-sm text-[#6F675C]">
                  <p className="font-semibold text-[#1B241C]">{summaryName}</p>
                  {summaryAddress ? <p>{summaryAddress}</p> : null}
                  <p className="tabular-nums">{summarySchedule}</p>
                </div>
              </CardHeader>

              <CardContent className="space-y-6 px-5">
                {/* Identitas & Kontak */}
                <fieldset className="space-y-4 border-t border-[#E4DCCF] pt-4">
                  <legend className="sr-only">Identitas &amp; Kontak Usaha</legend>

                  <div className="space-y-1.5">
                    <Label htmlFor="nama_usaha" className="text-[#1B241C]">
                      Nama Usaha
                    </Label>
                    <Input
                      id="nama_usaha"
                      autoComplete="organization"
                      aria-invalid={Boolean(errors.nama_usaha)}
                      aria-describedby={errors.nama_usaha ? 'nama-usaha-error' : undefined}
                      className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                      {...register('nama_usaha')}
                    />
                    {errors.nama_usaha ? (
                      <p id="nama-usaha-error" className="text-destructive text-xs">
                        {errors.nama_usaha.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="deskripsi" className="text-[#1B241C]">
                      Deskripsi
                    </Label>
                    <Textarea
                      id="deskripsi"
                      rows={3}
                      aria-invalid={Boolean(errors.deskripsi)}
                      aria-describedby={errors.deskripsi ? 'deskripsi-error' : undefined}
                      placeholder="Deskripsi singkat usaha"
                      className="rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                      {...register('deskripsi')}
                    />
                    {errors.deskripsi ? (
                      <p id="deskripsi-error" className="text-destructive text-xs">
                        {errors.deskripsi.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="alamat" className="text-[#1B241C]">
                      Alamat
                    </Label>
                    <Textarea
                      id="alamat"
                      rows={2}
                      autoComplete="street-address"
                      aria-invalid={Boolean(errors.alamat)}
                      aria-describedby={errors.alamat ? 'alamat-error' : undefined}
                      className="rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                      {...register('alamat')}
                    />
                    {errors.alamat ? (
                      <p id="alamat-error" className="text-destructive text-xs">
                        {errors.alamat.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="no_wa" className="text-[#1B241C]">
                        Nomor WhatsApp
                      </Label>
                      <Input
                        id="no_wa"
                        type="tel"
                        autoComplete="tel"
                        placeholder="081234567890"
                        aria-invalid={Boolean(errors.no_wa)}
                        aria-describedby={errors.no_wa ? 'no-wa-error' : undefined}
                        className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                        {...register('no_wa')}
                      />
                      {errors.no_wa ? (
                        <p id="no-wa-error" className="text-destructive text-xs">
                          {errors.no_wa.message}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="link_gmaps" className="text-[#1B241C]">
                        Link Google Maps
                      </Label>
                      <Input
                        id="link_gmaps"
                        type="url"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="https://maps.google.com/..."
                        aria-invalid={Boolean(errors.link_gmaps)}
                        aria-describedby={errors.link_gmaps ? 'link-gmaps-error' : undefined}
                        className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                        {...register('link_gmaps')}
                      />
                      {errors.link_gmaps ? (
                        <p id="link-gmaps-error" className="text-destructive text-xs">
                          {errors.link_gmaps.message}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </fieldset>

                {/* Jam Operasional & Istirahat */}
                <fieldset className="space-y-4 border-t border-[#E4DCCF] pt-5">
                  <legend className="text-sm font-bold text-[#1B241C]">
                    Jam Operasional &amp; Istirahat
                  </legend>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="jam_buka" className="text-[#1B241C]">
                        Jam Buka
                      </Label>
                      <Input
                        id="jam_buka"
                        type="time"
                        aria-invalid={Boolean(errors.jam_buka)}
                        aria-describedby={errors.jam_buka ? 'jam-buka-error' : undefined}
                        className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                        {...register('jam_buka')}
                      />
                      {errors.jam_buka ? (
                        <p id="jam-buka-error" className="text-destructive text-xs">
                          {errors.jam_buka.message}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="jam_tutup" className="text-[#1B241C]">
                        Jam Tutup
                      </Label>
                      <Input
                        id="jam_tutup"
                        type="time"
                        aria-invalid={Boolean(errors.jam_tutup)}
                        aria-describedby={errors.jam_tutup ? 'jam-tutup-error' : undefined}
                        className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                        {...register('jam_tutup')}
                      />
                      {errors.jam_tutup ? (
                        <p id="jam-tutup-error" className="text-destructive text-xs">
                          {errors.jam_tutup.message}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="jam_istirahat_mulai" className="text-[#1B241C]">
                        Jam Istirahat Mulai
                      </Label>
                      <Input
                        id="jam_istirahat_mulai"
                        type="time"
                        aria-invalid={Boolean(errors.jam_istirahat_mulai)}
                        aria-describedby={
                          errors.jam_istirahat_mulai ? 'jam-istirahat-mulai-error' : undefined
                        }
                        className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                        {...register('jam_istirahat_mulai')}
                      />
                      {errors.jam_istirahat_mulai ? (
                        <p id="jam-istirahat-mulai-error" className="text-destructive text-xs">
                          {errors.jam_istirahat_mulai.message}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="jam_istirahat_selesai" className="text-[#1B241C]">
                        Jam Istirahat Selesai
                      </Label>
                      <Input
                        id="jam_istirahat_selesai"
                        type="time"
                        aria-invalid={Boolean(errors.jam_istirahat_selesai)}
                        aria-describedby={
                          errors.jam_istirahat_selesai ? 'jam-istirahat-selesai-error' : undefined
                        }
                        className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                        {...register('jam_istirahat_selesai')}
                      />
                      {errors.jam_istirahat_selesai ? (
                        <p id="jam-istirahat-selesai-error" className="text-destructive text-xs">
                          {errors.jam_istirahat_selesai.message}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleApplyIsomaPreset}
                      className="min-h-10 justify-center rounded-full border-[#E4DCCF] bg-[#FFFCF7] px-4 text-center text-xs font-semibold text-[#1B241C] hover:bg-[#F3EFE6]"
                    >
                      Preset ISOMA 12:00–13:00
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearBreak}
                      className="min-h-10 justify-center rounded-full px-3 text-center text-xs text-[#6F675C]"
                    >
                      Hapus Istirahat
                    </Button>
                    {!extraBreakOpen && blockedSlots.length === 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setExtraBreakOpen(true)}
                        className="min-h-10 justify-center gap-1 rounded-full border-[#E4DCCF] bg-[#FFFCF7] px-4 text-center text-xs font-semibold text-[#1B241C] hover:bg-[#F3EFE6]"
                      >
                        <PlusIcon className="size-3.5" aria-hidden="true" />
                        Tambah Jam Istirahat
                      </Button>
                    ) : null}
                  </div>

                  {extraBreakOpen || blockedSlots.length > 0 ? (
                    <div className="space-y-3 border-t border-[#E4DCCF] pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="jam_tutup_tambahan_mulai" className="text-[#1B241C]">
                          Jam Istirahat Tambahan
                        </Label>
                        {blockedSlots.length > 0 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setValue('jam_slot_terblokir', [], { shouldDirty: true })
                              setExtraBreakOpen(false)
                            }}
                            className="text-xs text-[#6F675C]"
                          >
                            Hapus Semua
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setExtraBreakOpen(false)}
                            className="text-xs text-[#6F675C]"
                          >
                            Tutup
                          </Button>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                        <div className="flex-1 space-y-1">
                          <Label htmlFor="jam_tutup_tambahan_mulai" className="text-xs">
                            Dari Jam
                          </Label>
                          <Input
                            id="jam_tutup_tambahan_mulai"
                            type="time"
                            value={blockStartInput}
                            onChange={(e) => {
                              setBlockStartInput(e.target.value)
                              if (blockInputError) setBlockInputError(null)
                            }}
                            className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                          />
                        </div>
                        <div className="flex-1 space-y-1">
                          <Label htmlFor="jam_tutup_tambahan_selesai" className="text-xs">
                            Sampai Jam
                          </Label>
                          <Input
                            id="jam_tutup_tambahan_selesai"
                            type="time"
                            value={blockEndInput}
                            onChange={(e) => {
                              setBlockEndInput(e.target.value)
                              if (blockInputError) setBlockInputError(null)
                            }}
                            className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7]"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleAddBlockedWindow}
                          className="min-h-11 shrink-0 justify-center gap-1.5 rounded-full border-[#E4DCCF] bg-[#FFFCF7] px-5 text-center text-sm font-semibold text-[#1B241C] hover:bg-[#F3EFE6]"
                        >
                          <PlusIcon className="size-4" aria-hidden="true" />
                          Tambah
                        </Button>
                      </div>

                      {blockInputError ? (
                        <p className="text-destructive text-xs">{blockInputError}</p>
                      ) : null}

                      {blockedSlots.length > 0 ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {blockedSlots.map((entry) => (
                            <Badge
                              key={entry}
                              variant="secondary"
                              className="gap-1.5 rounded-full border border-[#E4DCCF] bg-[#F3EFE6] py-1.5 pr-1.5 pl-3 font-mono text-xs text-[#1B241C] tabular-nums"
                            >
                              <span>{formatBlockedTimeRange(entry)}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveBlockedWindow(entry)}
                                aria-label={`Hapus jam istirahat ${entry}`}
                                className="inline-flex size-6 items-center justify-center rounded-full hover:bg-[#E4DCCF]"
                              >
                                <XIcon className="size-3.5" aria-hidden="true" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </fieldset>

                {/* Hari Libur */}
                <fieldset className="space-y-4 border-t border-[#E4DCCF] pt-5">
                  <legend className="text-sm font-bold text-[#1B241C]">Hari Libur</legend>

                  <div className="space-y-2">
                    <Label className="text-[#1B241C]">Hari Libur Rutin</Label>
                    <Controller
                      control={control}
                      name="hari_libur_rutin"
                      render={({ field }) => (
                        <div className="flex flex-wrap gap-2">
                          {WEEKDAY_OPTIONS.map((day) => {
                            const selected = field.value.includes(day.value)
                            return (
                              <button
                                key={day.value}
                                type="button"
                                aria-pressed={selected}
                                aria-label={day.label}
                                onClick={() => {
                                  const next = selected
                                    ? field.value.filter((item) => item !== day.value)
                                    : [...field.value, day.value].sort((a, b) => a - b)
                                  field.onChange(next)
                                }}
                                className={cn(
                                  'inline-flex min-h-11 min-w-12 items-center justify-center rounded-full border px-3.5 text-center text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A3E]',
                                  selected
                                    ? 'border-[#123524] bg-[#123524] text-white'
                                    : 'border-[#E4DCCF] bg-[#FFFCF7] text-[#1B241C] hover:bg-[#F3EFE6]',
                                )}
                              >
                                {day.shortLabel}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tanggal_libur_baru" className="text-[#1B241C]">
                      Tanggal Libur Khusus
                    </Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="tanggal_libur_baru"
                        type="date"
                        value={newHolidayDate}
                        onChange={(e) => {
                          setNewHolidayDate(e.target.value)
                          if (holidayInputError) {
                            setHolidayInputError(null)
                          }
                        }}
                        className="min-h-11 rounded-xl border-[#E4DCCF] bg-[#FFFCF7] sm:max-w-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleAddSpecialHoliday}
                        className="min-h-11 justify-center gap-1.5 rounded-full border-[#E4DCCF] bg-[#FFFCF7] px-5 text-center text-sm font-semibold text-[#1B241C] hover:bg-[#F3EFE6]"
                      >
                        <PlusIcon className="size-4" aria-hidden="true" />
                        Tambah Tanggal
                      </Button>
                    </div>
                    {holidayInputError ? (
                      <p className="text-destructive text-xs">{holidayInputError}</p>
                    ) : null}

                    {specialHolidays.length > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {specialHolidays.map((dateStr) => (
                          <Badge
                            key={dateStr}
                            variant="secondary"
                            className="gap-1.5 rounded-full border border-[#E4DCCF] bg-[#F3EFE6] py-1.5 pr-1.5 pl-3 text-xs text-[#1B241C]"
                          >
                            <span>{formatTanggal(dateStr)}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSpecialHoliday(dateStr)}
                              aria-label={`Hapus tanggal libur ${dateStr}`}
                              className="inline-flex size-6 items-center justify-center rounded-full hover:bg-[#E4DCCF]"
                            >
                              <XIcon className="size-3.5" aria-hidden="true" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </fieldset>

                {/* Pilihan Staf */}
                <div className="flex items-center justify-between gap-3 border-t border-[#E4DCCF] pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#1B241C]">Pilihan Staf</span>
                    <Badge
                      variant="outline"
                      className="rounded-full border-[#E4DCCF] bg-[#F3EFE6] px-3 py-0.5 text-xs text-[#6F675C]"
                    >
                      Segera hadir
                    </Badge>
                  </div>
                  <Switch aria-label="Pilih staf" checked={false} disabled />
                </div>
              </CardContent>
            </Card>

            {updateMutation.isError ? (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/10 text-destructive rounded-2xl border px-4 py-3 text-sm"
              >
                {getFriendlyErrorMessage(updateMutation.error)}
              </div>
            ) : null}

            <div className="flex items-center justify-end pt-1">
              <Button
                type="submit"
                disabled={updateMutation.isPending || !isDirty}
                className="min-h-12 w-full justify-center rounded-full bg-[#123524] px-8 text-center text-sm font-semibold text-white hover:bg-[#123524]/90 sm:w-auto sm:min-w-52"
              >
                {updateMutation.isPending ? 'Menyimpan...' : 'Simpan perubahan'}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </AdminLayout>
  )
}
