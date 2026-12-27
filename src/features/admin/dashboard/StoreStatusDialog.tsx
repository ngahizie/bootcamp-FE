import {
  AlertTriangleIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  ClockIcon,
  PowerIcon,
  XCircleIcon,
} from 'lucide-react'
import type { StoreStatusAction } from '@/api'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatTanggal } from '@/lib/format'
import { addDaysToYmd } from '@/lib/storeOperational'
import { getTodayWIB } from '@/lib/time'

export interface StoreStatusDialogProps {
  mode: 'close' | 'reopen' | null
  activeCustomerCount: number
  isPending: boolean
  onOpenChange: (open: boolean) => void
  onSelectAction: (action: StoreStatusAction) => void
}

export function StoreStatusDialog({
  mode,
  activeCustomerCount,
  isPending,
  onOpenChange,
  onSelectAction,
}: StoreStatusDialogProps) {
  const today = getTodayWIB()
  const tomorrow = addDaysToYmd(today, 1)
  const dayAfterTomorrow = addDaysToYmd(today, 2)

  return (
    <Dialog open={mode !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {mode === 'close' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <PowerIcon className="text-destructive size-5" aria-hidden="true" />
                Tutup Toko?
              </DialogTitle>
              <DialogDescription>
                Pelanggan tidak akan bisa membuat pesanan baru selama toko ditutup dan kartu usaha
                akan berubah menjadi abu-abu di beranda pembeli.
              </DialogDescription>
            </DialogHeader>

            {activeCustomerCount > 0 ? (
              <div className="space-y-3">
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                >
                  <AlertTriangleIcon
                    className="mt-0.5 size-5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5 text-xs sm:text-sm">
                    <p className="font-bold">
                      Masih ada {activeCustomerCount} pelanggan aktif hari ini
                    </p>
                    <p className="text-amber-900/90 dark:text-amber-200/90">
                      Pilih bagaimana Anda ingin menangani pesanan yang sudah masuk sebelum tutup:
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onSelectAction('close_finish_queue')}
                    className="border-border hover:border-brand-accent hover:bg-brand-accent/5 flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-60"
                  >
                    <span className="bg-brand-accent/15 text-brand-accent mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                      <ClockIcon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-foreground text-sm font-bold">
                        Selesaikan hingga pelanggan terakhir
                      </p>
                      <p className="text-muted-foreground text-xs">
                        Pesanan baru langsung dihentikan, namun {activeCustomerCount} pelanggan yang
                        sudah terdaftar tetap dilayani sampai selesai.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onSelectAction('close_cancel_all')}
                    className="border-destructive/30 hover:border-destructive hover:bg-destructive/5 flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-60"
                  >
                    <span className="bg-destructive/10 text-destructive mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                      <XCircleIcon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-destructive text-sm font-bold">
                        Tutup sekarang &amp; batalkan semua pelanggan
                      </p>
                      <p className="text-muted-foreground text-xs">
                        Toko langsung ditutup dan seluruh {activeCustomerCount} antrean aktif hari
                        ini otomatis dibatalkan.
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => onOpenChange(false)}
                    className="rounded-full"
                  >
                    Batal
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Tidak ada antrean aktif saat ini. Anda bisa menutup toko langsung dengan aman.
                </p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => onOpenChange(false)}
                    className="min-h-11 rounded-full"
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isPending}
                    onClick={() => onSelectAction('close_cancel_all')}
                    className="min-h-11 rounded-full"
                  >
                    {isPending ? 'Menutup...' : 'Tutup Toko Sekarang'}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : mode === 'reopen' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <CheckCircle2Icon className="text-brand-accent size-5" aria-hidden="true" />
                Buka Toko Kembali
              </DialogTitle>
              <DialogDescription>
                Pilih kapan toko mulai dibuka dan menerima pesanan pelanggan kembali.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isPending}
                onClick={() => onSelectAction('reopen_now')}
                className="border-brand-accent/40 bg-brand-accent/5 hover:bg-brand-accent/10 flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-60"
              >
                <span className="bg-brand-accent text-brand-accent-foreground mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                  <CheckCircle2Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-foreground text-sm font-bold">Buka Sekarang</p>
                  <p className="text-muted-foreground text-xs">
                    Toko langsung aktif hari ini dan bisa dipesan pelanggan sekarang juga.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() => onSelectAction('reopen_tomorrow')}
                className="border-border hover:border-brand-accent hover:bg-muted/50 flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-60"
              >
                <span className="bg-muted text-foreground mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                  <CalendarClockIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-foreground text-sm font-bold">Buka Besok</p>
                  <p className="text-muted-foreground text-xs">
                    Tetap tutup hari ini, mulai terima booking besok ({formatTanggal(tomorrow)}).
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() => onSelectAction('reopen_day_after_tomorrow')}
                className="border-border hover:border-brand-accent hover:bg-muted/50 flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-60"
              >
                <span className="bg-muted text-foreground mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                  <CalendarClockIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-foreground text-sm font-bold">Buka Lusa</p>
                  <p className="text-muted-foreground text-xs">
                    Tutup hari ini &amp; besok, mulai terima booking lusa (
                    {formatTanggal(dayAfterTomorrow)}).
                  </p>
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                variant="ghost"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
                className="rounded-full"
              >
                Batal
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
