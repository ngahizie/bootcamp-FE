import type { AdminBooking } from '@/api'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface CancelBookingDialogProps {
  booking: AdminBooking | null
  isPending?: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (booking: AdminBooking) => void
}

export function CancelBookingDialog({
  booking,
  isPending = false,
  onOpenChange,
  onConfirm,
}: CancelBookingDialogProps) {
  return (
    <Dialog open={booking !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Batalkan Antrean?</DialogTitle>
          <DialogDescription>
            {booking ? (
              <>
                Antrean atas nama{' '}
                <span className="text-foreground font-medium">{booking.nama_pelanggan}</span> (
                <span className="font-mono">#{booking.kode_booking}</span>, pukul{' '}
                <span className="font-mono">{booking.jam_mulai}</span>) akan dibatalkan dan slot jam
                tersebut akan otomatis terbuka kembali untuk pelanggan lain.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
            className="min-h-11"
          >
            Kembali
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending || !booking}
            onClick={() => {
              if (booking) {
                onConfirm(booking)
              }
            }}
            className="min-h-11"
          >
            {isPending ? 'Membatalkan...' : 'Ya, Batalkan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
