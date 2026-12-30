import { EyeIcon, EyeOffIcon, Loader2Icon } from 'lucide-react'
import { useContext, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { getFriendlyErrorMessage } from '@/api'
import { SessionSwitchDialog } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthContext } from '@/features/auth'
import { useCustomerAuth } from './CustomerAuthContext'

export function CustomerRegisterPage() {
  const navigate = useNavigate()
  const adminAuth = useContext(AuthContext)
  const { register, isLoading } = useCustomerAuth()
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [telepon, setTelepon] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoggingOutAdmin, setIsLoggingOutAdmin] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const activeAdminUser = adminAuth?.isAuthenticated ? adminAuth.user : null

  const handleConfirmLogoutAdmin = async () => {
    if (!adminAuth) return
    setIsLoggingOutAdmin(true)
    try {
      await adminAuth.logout()
      toast.info('Sesi admin telah keluar. Silakan lanjutkan pendaftaran pelanggan.')
    } finally {
      setIsLoggingOutAdmin(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMsg(null)

    const trimmedNama = nama.trim()
    const trimmedEmail = email.trim()
    const trimmedTelepon = telepon.trim()

    if (!trimmedNama || !trimmedEmail || !trimmedTelepon) {
      setErrorMsg('Nama lengkap, email, dan nomor telepon wajib diisi.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Format email tidak valid.')
      return
    }
    if (password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.')
      return
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.')
      return
    }

    try {
      const result: unknown = await register({
        nama: trimmedNama,
        email: trimmedEmail,
        telepon: trimmedTelepon,
        password,
      })
      const backendMessage =
        typeof result === 'string'
          ? result.trim()
          : result &&
              typeof result === 'object' &&
              'message' in result &&
              typeof (result as { message?: unknown }).message === 'string'
            ? (result as { message: string }).message.trim()
            : ''
      toast.success(
        backendMessage ||
          'Pendaftaran diterima. Silakan masuk dengan email atau nomor telepon dan password yang Anda daftarkan.',
      )
      void navigate('/login', { replace: true })
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error))
    }
  }

  return (
    <div className="siram-v4 flex min-h-svh flex-col px-4 py-6">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center text-sm font-medium text-[#6F675C]"
          >
            ← Masuk
          </Link>
          <p className="text-lg font-extrabold tracking-tight">SIRAM</p>
        </div>

        <div>
          <h1 className="text-[1.85rem] font-extrabold tracking-tight">Daftar</h1>
          <p className="mt-1 text-sm text-[#6F675C]">
            Buat akun supaya tiket dan riwayat antrean tidak hilang.
          </p>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          className="space-y-3"
          noValidate
        >
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
            >
              {errorMsg}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="register-nama" className="text-xs font-medium text-[#6F675C]">
              Nama lengkap
            </Label>
            <Input
              id="register-nama"
              type="text"
              autoComplete="name"
              placeholder="Contoh: Budi Santoso"
              value={nama}
              onChange={(event) => setNama(event.target.value)}
              className="v4-input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-email" className="text-xs font-medium text-[#6F675C]">
              Email
            </Label>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="budi@email.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="v4-input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-telepon" className="text-xs font-medium text-[#6F675C]">
              Nomor telepon
            </Label>
            <Input
              id="register-telepon"
              type="tel"
              autoComplete="tel"
              placeholder="081234567890"
              value={telepon}
              onChange={(event) => setTelepon(event.target.value)}
              className="v4-input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-password" className="text-xs font-medium text-[#6F675C]">
              Password
            </Label>
            <div className="relative">
              <Input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimal 6 karakter"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="v4-input pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6F675C]"
              >
                {showPassword ? (
                  <EyeOffIcon className="size-4" aria-hidden="true" />
                ) : (
                  <EyeIcon className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="register-confirm-password"
              className="text-xs font-medium text-[#6F675C]"
            >
              Ulangi password
            </Label>
            <Input
              id="register-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Ulangi password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="v4-input"
            />
          </div>

          <Button type="submit" disabled={isLoading} className="v4-primary">
            {isLoading ? (
              <>
                <Loader2Icon className="mr-2 size-4 animate-spin" aria-hidden="true" />
                Mendaftarkan...
              </>
            ) : (
              'Daftar'
            )}
          </Button>
        </form>

        <p className="text-center text-sm">
          <Link to="/login" className="font-semibold text-[#0B7A3E]">
            Sudah punya akun? Masuk
          </Link>
        </p>
      </div>

      <SessionSwitchDialog
        open={Boolean(activeAdminUser)}
        activeRole="admin"
        activeLabel={
          activeAdminUser ? `${activeAdminUser.nama_usaha} (${activeAdminUser.email})` : ''
        }
        targetRoleLabel="Akun Pelanggan"
        isPending={isLoggingOutAdmin}
        onConfirmLogout={() => {
          void handleConfirmLogoutAdmin()
        }}
        onStay={() => {
          void navigate('/admin', { replace: true })
        }}
      />
    </div>
  )
}
