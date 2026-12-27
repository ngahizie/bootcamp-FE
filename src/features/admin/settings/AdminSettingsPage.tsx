import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckIcon,
  ClockIcon,
  CopyIcon,
  ExternalLinkIcon,
  ImagePlusIcon,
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
import { ErrorState, LoadingSkeleton, PageHeader } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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

  return (
    <AdminLayout
      businessName={business?.nama_usaha ?? 'Dashboard Admin'}
      title="Pengaturan Usaha"
      activeTab="pengaturan"
      onNavigate={onNavigate ?? (() => {})}
      onLogout={onLogout ?? (() => {})}
    >
      <div className="space-y-5">
        <PageHeader
          title="Pengaturan Usaha"
          description="Atur profil usaha, jam operasional, istirahat, dan hari libur untuk menentukan slot tersedia."
        />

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
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            {/* Link Publik */}
            <Card>
              <CardHeader>
                <CardTitle>Link Halaman Booking Publik</CardTitle>
                <CardDescription>
                  Bagikan tautan ini di bio Instagram atau profil Google Maps usaha Anda.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  readOnly
                  aria-label="Link halaman publik"
                  value={getPublicUrl(business.slug)}
                  className="bg-muted/50 min-h-11 font-mono text-xs"
                />
                <div className="flex shrink-0 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      void handleCopyPublicLink()
                    }}
                    className="min-h-11 gap-1.5"
                  >
                    {copiedLink ? (
                      <>
                        <CheckIcon className="size-4" aria-hidden="true" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <CopyIcon className="size-4" aria-hidden="true" />
                        Salin Link
                      </>
                    )}
                  </Button>
                  <Button asChild type="button" variant="ghost" className="min-h-11 gap-1.5">
                    <a href={`/${business.slug}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLinkIcon className="size-4" aria-hidden="true" />
                      Buka
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Foto Tempat & Galeri */}
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImagePlusIcon className="text-brand-accent size-5" aria-hidden="true" />
                  Foto Tempat &amp; Galeri
                </CardTitle>
                <CardDescription>
                  Upload foto utama dan suasana tempat agar tampilan usaha lebih meyakinkan bagi
                  pelanggan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Foto Utama */}
                <div className="space-y-2">
                  <Label htmlFor="foto_utama">Foto Utama / Sampul Usaha</Label>
                  {fotoUtama ? (
                    <div className="border-border relative h-44 w-full overflow-hidden rounded-2xl border sm:h-52">
                      <img
                        src={fotoUtama}
                        alt="Preview foto utama usaha"
                        className="size-full object-cover"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => setValue('foto_utama', '', { shouldDirty: true })}
                        className="absolute top-3 right-3 gap-1 rounded-full"
                      >
                        <Trash2Icon className="size-3.5" aria-hidden="true" />
                        Hapus
                      </Button>
                    </div>
                  ) : (
                    <div className="border-border bg-muted/30 flex h-32 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-4 text-center">
                      <ImagePlusIcon className="text-muted-foreground size-6" aria-hidden="true" />
                      <p className="text-muted-foreground text-xs">
                        Belum ada foto utama custom (memakai foto default).
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      id="foto_utama"
                      type="url"
                      placeholder="Tempel URL foto (https://...) atau upload dari perangkat"
                      className="min-h-11 flex-1"
                      {...register('foto_utama')}
                    />
                    <label className="border-input bg-background hover:bg-muted inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border px-4 text-sm font-medium transition-colors">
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
                </div>

                {/* Galeri Tambahan */}
                <div className="border-border space-y-2.5 border-t pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="galeri_url_baru">
                      Galeri Foto Tambahan ({galeriFoto.length}/6)
                    </Label>
                    <label className="text-brand-accent inline-flex cursor-pointer items-center gap-1 text-xs font-semibold hover:underline">
                      <UploadIcon className="size-3.5" aria-hidden="true" />
                      <span>Upload dari Galeri</span>
                      <input
                        type="file"
                        accept="image/*"
                        aria-label="Upload foto galeri"
                        onChange={handleUploadGalleryPhoto}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      id="galeri_url_baru"
                      type="url"
                      placeholder="Tempel URL foto tambahan (https://...)"
                      value={galleryUrlInput}
                      onChange={(event) => setGalleryUrlInput(event.target.value)}
                      className="min-h-11 flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddGalleryUrl}
                      className="min-h-11 gap-1.5"
                    >
                      <PlusIcon className="size-4" aria-hidden="true" />
                      Tambah Foto
                    </Button>
                  </div>

                  {galeriFoto.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-3">
                      {galeriFoto.map((photoUrl, idx) => (
                        <div
                          key={`${photoUrl.slice(0, 32)}-${idx}`}
                          className="border-border relative aspect-video overflow-hidden rounded-xl border"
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
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      Tambahkan hingga 6 foto ruangan, fasilitas, atau hasil layanan Anda.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Profil Usaha */}
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle>Profil Usaha</CardTitle>
                <CardDescription>
                  Informasi yang tampil di halaman publik pelanggan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="nama_usaha">Nama Usaha</Label>
                  <Input
                    id="nama_usaha"
                    aria-invalid={Boolean(errors.nama_usaha)}
                    className="min-h-11"
                    {...register('nama_usaha')}
                  />
                  {errors.nama_usaha ? (
                    <p className="text-destructive text-xs">{errors.nama_usaha.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="deskripsi">Deskripsi Singkat</Label>
                  <Textarea
                    id="deskripsi"
                    rows={3}
                    aria-invalid={Boolean(errors.deskripsi)}
                    placeholder="Contoh: Barbershop lokal modern & rapi tanpa antre lama."
                    {...register('deskripsi')}
                  />
                  {errors.deskripsi ? (
                    <p className="text-destructive text-xs">{errors.deskripsi.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alamat">Alamat Lengkap</Label>
                  <Textarea
                    id="alamat"
                    rows={2}
                    aria-invalid={Boolean(errors.alamat)}
                    {...register('alamat')}
                  />
                  {errors.alamat ? (
                    <p className="text-destructive text-xs">{errors.alamat.message}</p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="no_wa">Nomor WhatsApp Usaha</Label>
                    <Input
                      id="no_wa"
                      type="tel"
                      placeholder="081234567890"
                      aria-invalid={Boolean(errors.no_wa)}
                      className="min-h-11"
                      {...register('no_wa')}
                    />
                    <p className="text-muted-foreground text-xs">
                      Otomatis dinormalisasi ke format 628xxx saat disimpan.
                    </p>
                    {errors.no_wa ? (
                      <p className="text-destructive text-xs">{errors.no_wa.message}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="link_gmaps">Link Google Maps (opsional)</Label>
                    <Input
                      id="link_gmaps"
                      type="url"
                      placeholder="https://maps.google.com/?q=..."
                      aria-invalid={Boolean(errors.link_gmaps)}
                      className="min-h-11"
                      {...register('link_gmaps')}
                    />
                    {errors.link_gmaps ? (
                      <p className="text-destructive text-xs">{errors.link_gmaps.message}</p>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Jam Operasional, ISOMA & Jam Slot Booking */}
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClockIcon className="text-brand-accent size-5" aria-hidden="true" />
                  Jam Operasional, ISOMA &amp; Slot Booking
                </CardTitle>
                <CardDescription>
                  Jam booking dihitung otomatis sesuai durasi tiap layanan (dibulatkan ke kelipatan
                  15 menit dari pesanan sebelumnya), dan jam istirahat otomatis tidak dapat
                  di-booking.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="jam_buka">Jam Buka</Label>
                    <Input
                      id="jam_buka"
                      type="time"
                      aria-invalid={Boolean(errors.jam_buka)}
                      className="min-h-11"
                      {...register('jam_buka')}
                    />
                    {errors.jam_buka ? (
                      <p className="text-destructive text-xs">{errors.jam_buka.message}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="jam_tutup">Jam Tutup</Label>
                    <Input
                      id="jam_tutup"
                      type="time"
                      aria-invalid={Boolean(errors.jam_tutup)}
                      className="min-h-11"
                      {...register('jam_tutup')}
                    />
                    {errors.jam_tutup ? (
                      <p className="text-destructive text-xs">{errors.jam_tutup.message}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="jam_istirahat_mulai">Jam Istirahat Mulai (opsional)</Label>
                    <Input
                      id="jam_istirahat_mulai"
                      type="time"
                      aria-invalid={Boolean(errors.jam_istirahat_mulai)}
                      className="min-h-11"
                      {...register('jam_istirahat_mulai')}
                    />
                    {errors.jam_istirahat_mulai ? (
                      <p className="text-destructive text-xs">
                        {errors.jam_istirahat_mulai.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="jam_istirahat_selesai">Jam Istirahat Selesai (opsional)</Label>
                    <Input
                      id="jam_istirahat_selesai"
                      type="time"
                      aria-invalid={Boolean(errors.jam_istirahat_selesai)}
                      className="min-h-11"
                      {...register('jam_istirahat_selesai')}
                    />
                    {errors.jam_istirahat_selesai ? (
                      <p className="text-destructive text-xs">
                        {errors.jam_istirahat_selesai.message}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Preset cepat ISOMA */}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleApplyIsomaPreset}
                    className="rounded-full text-xs"
                  >
                    Preset ISOMA 12:00–13:00
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearBreak}
                    className="text-muted-foreground rounded-full text-xs"
                  >
                    Hapus Istirahat
                  </Button>
                </div>

                {/* Pengaturan Tambah / Kurangi Jam Tutup Manual */}
                <div className="border-border space-y-3 border-t pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label htmlFor="jam_tutup_tambahan_mulai">
                        Jam Ditutup Manual (Tambah / Kurangi Sendiri)
                      </Label>
                      <p className="text-muted-foreground text-xs">
                        Jam istirahat di atas otomatis tidak bisa di-booking. Tambahkan rentang jam
                        tambahan di bawah bila ada jeda khusus (mis. sholat Jumat, briefing, atau
                        tutup sementara).
                      </p>
                    </div>
                    {blockedSlots.length > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setValue('jam_slot_terblokir', [], { shouldDirty: true })}
                        className="text-xs"
                      >
                        Hapus Semua ({blockedSlots.length})
                      </Button>
                    ) : null}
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
                        className="min-h-11"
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
                        className="min-h-11"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddBlockedWindow}
                      className="min-h-11 shrink-0 gap-1.5"
                    >
                      <PlusIcon className="size-4" aria-hidden="true" />
                      Tambah Jam Ditutup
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
                          className="gap-1.5 py-1.5 pr-1.5 pl-3 font-mono text-xs tabular-nums"
                        >
                          <span>{formatBlockedTimeRange(entry)}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveBlockedWindow(entry)}
                            aria-label={`Hapus jam tutup ${entry}`}
                            className="hover:bg-muted-foreground/20 inline-flex size-6 items-center justify-center rounded-full"
                          >
                            <XIcon className="size-3.5" aria-hidden="true" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      Belum ada jam tutup tambahan. Seluruh jam di luar istirahat/pesanan tersedia
                      untuk booking sesuai durasi layanan.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Hari Libur */}
            <Card>
              <CardHeader>
                <CardTitle>Hari Libur</CardTitle>
                <CardDescription>
                  Pilih hari libur rutin mingguan dan tanggal libur khusus (mis. hari raya/cuti).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>Hari Libur Rutin</Label>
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
                                'focus-visible:ring-ring inline-flex min-h-11 min-w-12 items-center justify-center rounded-lg border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2',
                                selected
                                  ? 'border-brand-accent bg-brand-accent text-brand-accent-foreground'
                                  : 'border-input bg-background text-foreground hover:bg-muted',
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
                  <Label htmlFor="tanggal_libur_baru">Tanggal Libur Khusus</Label>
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
                      className="min-h-11 sm:max-w-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddSpecialHoliday}
                      className="min-h-11 gap-1.5"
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
                          className="gap-1.5 py-1.5 pr-1.5 pl-3 text-xs"
                        >
                          <span>{formatTanggal(dateStr)}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSpecialHoliday(dateStr)}
                            aria-label={`Hapus tanggal libur ${dateStr}`}
                            className="hover:bg-muted-foreground/20 inline-flex size-6 items-center justify-center rounded-full"
                          >
                            <XIcon className="size-3.5" aria-hidden="true" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      Belum ada tanggal libur khusus yang ditambahkan.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Pilihan Staf (OD-01) */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      Pilihan Staf
                      <Badge variant="outline">Segera hadir</Badge>
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Izinkan pelanggan memilih kapster/staf tertentu saat booking.
                    </CardDescription>
                  </div>
                  <Switch aria-label="Pilih staf (Segera hadir)" checked={false} disabled />
                </div>
              </CardHeader>
            </Card>

            {updateMutation.isError ? (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-3 py-2.5 text-sm"
              >
                {getFriendlyErrorMessage(updateMutation.error)}
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-3 pt-1">
              <Button
                type="submit"
                disabled={updateMutation.isPending || !isDirty}
                className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 w-full rounded-full sm:w-auto sm:min-w-44"
              >
                {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </AdminLayout>
  )
}
