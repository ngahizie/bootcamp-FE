import { EyeIcon, EyeOffIcon, Loader2Icon } from 'lucide-react'
import { useContext, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { getFriendlyErrorMessage, isApiError, loginAdmin } from '@/api'
import { SessionSwitchDialog } from '@/components/shared'
import { Button } from '@/components/ui/button'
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
    <div className="siram-v4 flex min-h-svh flex-col px-4 py-6">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center text-sm font-medium text-[#6F675C]"
          >
            ← Beranda
          </Link>
          <p className="text-lg font-extrabold tracking-tight">SIRAM</p>
        </div>

        <div>
          <h1 className="text-[1.85rem] font-extrabold tracking-tight">Masuk</h1>
          <p className="mt-1 text-sm text-[#6F675C]">
            Simpan tiket dan pantau giliran dari akun yang sama.
          </p>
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
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
            >
              {errorMsg}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="login-identifier" className="text-xs font-medium text-[#6F675C]">
              Email atau nomor telepon
            </Label>
            <Input
              id="login-identifier"
              type="text"
              autoComplete="username"
              placeholder="budi@example.com atau 081234567890"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              className="v4-input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password" className="text-xs font-medium text-[#6F675C]">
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

          <Button type="submit" disabled={isLoading} className="v4-primary">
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

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-[#CDBFAE]" />
          <span className="text-[11px] font-medium text-[#6F675C]">atau</span>
          <div className="h-px flex-1 bg-[#CDBFAE]" />
        </div>

        <GoogleSignInButton label="Lanjut dengan Google" disabled={isLoading} />

        <p className="text-center text-sm">
          <Link to="/register" className="font-semibold text-[#0B7A3E]">
            Belum punya akun? Daftar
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
