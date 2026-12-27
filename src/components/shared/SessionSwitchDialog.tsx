import { AlertTriangleIcon, Loader2Icon, LogOutIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface SessionSwitchDialogProps {
  open: boolean
  activeRole: 'customer' | 'admin'
  activeLabel: string
  targetRoleLabel: string
  isPending?: boolean
  onConfirmLogout: () => void
  onStay: () => void
}

export function SessionSwitchDialog({
  open,
  activeRole,
  activeLabel,
  targetRoleLabel,
  isPending = false,
  onConfirmLogout,
  onStay,
}: SessionSwitchDialogProps) {
  const isCustomerActive = activeRole === 'customer'
  const activeRoleTitle = isCustomerActive ? 'Akun Pelanggan Masih Aktif' : 'Sesi Admin Masih Aktif'
  const activeRoleText = isCustomerActive ? 'pelanggan' : 'admin/pemilik'
  const stayLabel = isCustomerActive ? 'Kembali ke Beranda' : 'Kembali ke Dashboard Admin'
  const confirmLabel = isCustomerActive
    ? 'Keluar Akun Pelanggan & Lanjutkan'
    : 'Keluar Sesi Admin & Lanjutkan'

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isPending) {
          onStay()
        }
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <AlertTriangleIcon className="size-5 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{activeRoleTitle}</span>
          </DialogTitle>
          <DialogDescription>
            Anda saat ini masih masuk sebagai {activeRoleText} (
            <span className="text-foreground font-semibold">{activeLabel}</span>). Agar sesi tidak
            bercampur, keluar dari akun tersebut terlebih dahulu sebelum masuk ke {targetRoleLabel}.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="gap-2 pt-2 sm:flex-col sm:space-x-0">
          <Button
            type="button"
            disabled={isPending}
            onClick={onConfirmLogout}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90 min-h-11 w-full gap-2 rounded-full font-semibold"
          >
            {isPending ? (
              <>
                <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                <span>Mengeluarkan sesi...</span>
              </>
            ) : (
              <>
                <LogOutIcon className="size-4" aria-hidden="true" />
                <span>{confirmLabel}</span>
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onStay}
            className="min-h-11 w-full rounded-full"
          >
            {stayLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
