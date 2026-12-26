import { ArrowLeftIcon, EyeIcon, EyeOffIcon, Loader2Icon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { getFriendlyErrorMessage } from '@/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCustomerAuth } from './CustomerAuthContext'
import { GoogleSignInButton } from './GoogleSignInButton'

export function CustomerRegisterPage() {
  const navigate = useNavigate()
  const { register, isLoading } = useCustomerAuth()
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [telepon, setTelepon] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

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
      const customer = await register({
        nama: trimmedNama,
        email: trimmedEmail,
        telepon: trimmedTelepon,
        password,
      })
      toast.success(`Akun ${customer.nama} berhasil dibuat!`)
      void navigate('/', { replace: true })
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error))
    }
  }

  return (
    <div className="bg-background text-foreground flex min-h-svh flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-4">
        <Link
          to="/"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          Kembali ke Beranda SIRAM
        </Link>

        <Card className="border-border rounded-3xl shadow-xs">
          <CardHeader className="space-y-1.5 text-center">
            <div className="bg-brand-accent text-brand-accent-foreground mx-auto mb-1 flex size-11 items-center justify-center rounded-2xl text-base font-extrabold shadow-xs">
              S
            </div>
            <CardTitle className="text-xl font-bold tracking-tight">Daftar Akun SIRAM</CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Buat akun pelanggan untuk menyimpan profil, riwayat tiket, dan antrean UMKM.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <GoogleSignInButton label="Daftar dengan Google" disabled={isLoading} />

            <div className="relative flex items-center py-1">
              <div className="border-border flex-grow border-t" />
              <span className="text-muted-foreground mx-3 shrink-0 text-[11px] font-medium uppercase">
                atau daftar manual
              </span>
              <div className="border-border flex-grow border-t" />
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
                  className="bg-destructive/10 text-destructive border-destructive/20 rounded-xl border px-3 py-2 text-xs font-medium"
                >
                  {errorMsg}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="register-nama" className="text-xs font-medium">
                  Nama Lengkap
                </Label>
                <Input
                  id="register-nama"
                  type="text"
                  autoComplete="name"
                  placeholder="Contoh: Budi Santoso"
                  value={nama}
                  onChange={(event) => setNama(event.target.value)}
                  className="min-h-10 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="register-email" className="text-xs font-medium">
                  Email
                </Label>
                <Input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  placeholder="budi@email.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="min-h-10 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="register-telepon" className="text-xs font-medium">
                  Nomor Telepon
                </Label>
                <Input
                  id="register-telepon"
                  type="tel"
                  autoComplete="tel"
                  placeholder="081234567890"
                  value={telepon}
                  onChange={(event) => setTelepon(event.target.value)}
                  className="min-h-10 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="register-password" className="text-xs font-medium">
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
                    className="min-h-10 rounded-xl pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg"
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
                <Label htmlFor="register-confirm-password" className="text-xs font-medium">
                  Konfirmasi Password
                </Label>
                <Input
                  id="register-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Ulangi password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="min-h-10 rounded-xl"
                />
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 mt-1 min-h-11 w-full rounded-full font-semibold"
              >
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

            <p className="text-muted-foreground pt-1 text-center text-xs">
              Sudah punya akun?{' '}
              <Link to="/login" className="text-brand-accent font-semibold hover:underline">
                Masuk di sini
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
