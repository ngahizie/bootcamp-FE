import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { getFriendlyErrorMessage, isApiError, isPartnerRegisterEnabled } from '@/api'
import { BrandLogo, SessionSwitchDialog } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useOptionalCustomerAuth } from '@/features/customerAuth'
import { useAuth } from './AuthContext'
import { sanitizeNextPath } from './redirect'

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email wajib diisi').email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
})

type LoginFormValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const { isAuthenticated, isLoading, login } = useAuth()
  const customerAuth = useOptionalCustomerAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isLoggingOutCustomer, setIsLoggingOutCustomer] = useState(false)

  const nextPath = sanitizeNextPath(searchParams.get('next'))
  const activeCustomer = !isAuthenticated ? (customerAuth?.customer ?? null) : null

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  if (!isLoading && isAuthenticated) {
    return <Navigate to={nextPath} replace />
  }

  const handleConfirmLogoutCustomer = async () => {
    if (!customerAuth) return
    setIsLoggingOutCustomer(true)
    try {
      await customerAuth.logout()
      toast.info('Akun pelanggan telah keluar. Silakan masuk sebagai admin.')
    } finally {
      setIsLoggingOutCustomer(false)
    }
  }

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null)
    try {
      await login(values)
      void navigate(nextPath, { replace: true })
    } catch (error) {
      if (isApiError(error)) {
        if (error.status === 401 || error.code === 'UNAUTHORIZED') {
          setSubmitError('Email atau password salah')
          return
        }
        if (error.status === 429 || error.code === 'RATE_LIMITED') {
          const waitText =
            error.retryAfter !== undefined
              ? `Terlalu banyak percobaan login. Silakan tunggu ${error.retryAfter} detik sebelum mencoba lagi.`
              : 'Terlalu banyak percobaan login. Silakan tunggu sebentar sebelum mencoba lagi.'
          setSubmitError(waitText)
          return
        }
      }
      setSubmitError(getFriendlyErrorMessage(error))
    }
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center px-4 py-8">
      <div className="border-border bg-card rounded-xl border p-6 shadow-xs">
        <div className="mb-6 flex items-start gap-3">
          <BrandLogo size="md" />
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight">Masuk Dashboard Admin</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Kelola antrean harian, tamu walk-in, layanan, dan jam operasional usaha Anda.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {submitError ? (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-3 py-2.5 text-sm"
            >
              {submitError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="owner@pangkasrapi.test"
              aria-invalid={Boolean(errors.email)}
              className="border-input bg-background focus-visible:ring-ring flex h-11 w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-destructive text-xs">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={Boolean(errors.password)}
              className="border-input bg-background focus-visible:ring-ring flex h-11 w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
              {...register('password')}
            />
            {errors.password ? (
              <p className="text-destructive text-xs">{errors.password.message}</p>
            ) : null}
          </div>

          <Button type="submit" className="h-11 w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Memproses...' : 'Masuk'}
          </Button>
        </form>

        {isPartnerRegisterEnabled() ? (
          <p className="text-muted-foreground mt-6 text-center text-sm">
            Belum terdaftar sebagai mitra?{' '}
            <Link
              to="/mitra/daftar"
              className="text-brand-accent font-semibold underline-offset-4 hover:underline"
            >
              Daftar usaha sekarang
            </Link>
          </p>
        ) : null}
      </div>

      <SessionSwitchDialog
        open={Boolean(activeCustomer)}
        activeRole="customer"
        activeLabel={activeCustomer ? `${activeCustomer.nama} (${activeCustomer.email})` : ''}
        targetRoleLabel="Dashboard Admin"
        isPending={isLoggingOutCustomer}
        onConfirmLogout={() => {
          void handleConfirmLogoutCustomer()
        }}
        onStay={() => {
          void navigate('/', { replace: true })
        }}
      />
    </main>
  )
}
