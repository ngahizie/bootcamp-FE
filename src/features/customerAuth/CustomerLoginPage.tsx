import { ArrowLeftIcon, EyeIcon, EyeOffIcon, Loader2Icon } from 'lucide-react'
import { useContext, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { getFriendlyErrorMessage, isApiError, loginAdmin } from '@/api'
import { BrandLogo, SessionSwitchDialog } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthContext } from '@/features/auth'
import { useCustomerAuth } from './CustomerAuthContext'
import { GoogleSignInButton } from './GoogleSignInButton'

export function CustomerLoginPage() {
  const navigate = useNavigate()
  const adminAuth = useContext(AuthContext)
  const {
    customer,
    login,
    logout: logoutCustomerSession,
    isLoading: isCustomerLoading,
  } = useCustomerAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isOwnerSubmitting, setIsOwnerSubmitting] = useState(false)
  const [isLoggingOutAdmin, setIsLoggingOutAdmin] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const isLoading = isCustomerLoading || isOwnerSubmitting
  const activeAdminUser = adminAuth?.isAuthenticated ? adminAuth.user : null

  const handleConfirmLogoutAdmin = async () => {
    if (!adminAuth) return
    setIsLoggingOutAdmin(true)
    try {
      await adminAuth.logout()
      toast.info('Sesi admin telah keluar. Silakan masuk sebagai pelanggan.')
    } finally {
      setIsLoggingOutAdmin(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMsg(null)

    const trimmedIdentifier = identifier.trim()
    if (!trimmedIdentifier) {
      setErrorMsg('Email atau nomor telepon wajib diisi.')
      return
    }
    if (password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.')
      return
    }

    try {
      const customer = await login({ identifier: trimmedIdentifier, password })
      toast.success(`Selamat datang kembali, ${customer.nama}!`)
      void navigate('/', { replace: true })
    } catch (customerError) {
      const canTryOwnerLogin =
        trimmedIdentifier.includes('@') &&
        isApiError(customerError) &&
        (customerError.status === 401 || customerError.status === 404)

      if (canTryOwnerLogin) {
        setIsOwnerSubmitting(true)
        try {
          const ownerRes = adminAuth
            ? await adminAuth.login({ email: trimmedIdentifier, password })
            : await loginAdmin({ email: trimmedIdentifier, password })
          if (customer) {
            await logoutCustomerSession()
          }
          toast.success(`Selamat datang, ${ownerRes.user.nama_usaha}!`)
          void navigate('/admin', { replace: true })
          return
        } catch (adminError) {
          if (!isApiError(adminError) || (adminError.status !== 401 && adminError.status !== 404)) {
            setErrorMsg(getFriendlyErrorMessage(adminError))
            return
          }
        } finally {
          setIsOwnerSubmitting(false)
        }
      }

      setErrorMsg(getFriendlyErrorMessage(customerError))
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
            <BrandLogo size="md" className="mx-auto mb-1" />
            <CardTitle className="text-xl font-bold tracking-tight">Masuk Pelanggan</CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Masuk ke akun SIRAM Anda untuk memantau antrean dan mempercepat reservasi.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <GoogleSignInButton label="Masuk dengan Google" disabled={isLoading} />

            <div className="relative flex items-center py-1">
              <div className="border-border flex-grow border-t" />
              <span className="text-muted-foreground mx-3 shrink-0 text-[11px] font-medium uppercase">
                atau pakai email / telepon
              </span>
              <div className="border-border flex-grow border-t" />
            </div>

            <form
              onSubmit={(event) => {
                void handleSubmit(event)
              }}
              className="space-y-3.5"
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
                <Label htmlFor="login-identifier" className="text-xs font-medium">
                  Email atau Nomor Telepon
                </Label>
                <Input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="budi@example.com atau 081234567890"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  className="min-h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password" className="text-xs font-medium">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Minimal 6 karakter"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="min-h-11 rounded-xl pr-11"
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

              <Button
                type="submit"
                disabled={isLoading}
                className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90 min-h-11 w-full rounded-full font-semibold"
              >
                {isLoading ? (
                  <>
                    <Loader2Icon className="mr-2 size-4 animate-spin" aria-hidden="true" />
                    Memproses...
                  </>
                ) : (
                  'Masuk'
                )}
              </Button>
            </form>

            <p className="text-muted-foreground pt-1 text-center text-xs">
              Belum punya akun SIRAM?{' '}
              <Link to="/register" className="text-brand-accent font-semibold hover:underline">
                Daftar sekarang
              </Link>
            </p>
          </CardContent>
        </Card>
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
