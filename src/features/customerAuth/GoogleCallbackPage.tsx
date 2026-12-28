import { AlertCircleIcon, Loader2Icon } from 'lucide-react'
import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { getFriendlyErrorMessage, verifyGoogleOAuthState } from '@/api'
import { BrandLogo } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthContext } from '@/features/auth'
import { useCustomerAuth } from './CustomerAuthContext'

export function GoogleCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { loginWithGoogle } = useCustomerAuth()
  const adminAuth = useContext(AuthContext)
  const oauthError = searchParams.get('error')
  const code = searchParams.get('code')
  const incomingState = searchParams.get('state')
  const syncError = oauthError
    ? 'Login Google dibatalkan atau gagal diotorisasi.'
    : !code
      ? 'Kode otorisasi Google tidak ditemukan.'
      : !incomingState
        ? 'Parameter keamanan state OAuth Google tidak ditemukan.'
        : null

  const [asyncErrorMsg, setAsyncErrorMsg] = useState<string | null>(null)
  const errorMsg = syncError ?? asyncErrorMsg
  const triggeredRef = useRef(false)

  useEffect(() => {
    if (syncError || !code || triggeredRef.current || adminAuth?.isLoading) return
    triggeredRef.current = true

    const runOAuthLogin = async () => {
      if (!verifyGoogleOAuthState(incomingState)) {
        throw new Error('Sesi OAuth Google tidak valid atau sudah kedaluwarsa.')
      }
      if (adminAuth?.isAuthenticated) {
        await adminAuth.logout()
      }
      const customer = await loginWithGoogle(code)
      if (
        customer.needs_profile_completion ||
        customer.is_new_user ||
        !(customer.telepon ?? '').trim()
      ) {
        toast.success('Akun Google terhubung! Lengkapi data diri Anda terlebih dahulu.')
      } else {
        toast.success(`Masuk dengan Google berhasil. Halo, ${customer.nama}!`)
      }
      void navigate('/', { replace: true })
    }

    void runOAuthLogin().catch((error) => {
      setAsyncErrorMsg(
        error instanceof Error && error.message.includes('OAuth Google')
          ? error.message
          : getFriendlyErrorMessage(error),
      )
    })
  }, [adminAuth, code, incomingState, loginWithGoogle, navigate, syncError])

  return (
    <div className="bg-background text-foreground flex min-h-svh items-center justify-center px-4">
      <Card className="border-border w-full max-w-sm rounded-3xl text-center shadow-xs">
        <CardHeader className="space-y-2">
          <BrandLogo size="md" className="mx-auto" />
          <CardTitle className="text-lg font-bold">
            {errorMsg ? 'Gagal Masuk dengan Google' : 'Menghubungkan Akun Google...'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMsg ? (
            <>
              <div className="bg-destructive/10 text-destructive mx-auto flex size-12 items-center justify-center rounded-full">
                <AlertCircleIcon className="size-6" aria-hidden="true" />
              </div>
              <p className="text-muted-foreground text-xs sm:text-sm">{errorMsg}</p>
              <Button asChild className="bg-brand-accent text-brand-accent-foreground rounded-full">
                <Link to="/login">Kembali ke Halaman Masuk</Link>
              </Button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2Icon className="text-brand-accent size-8 animate-spin" aria-hidden="true" />
              <p className="text-muted-foreground text-xs sm:text-sm">
                Sedang memverifikasi sesi Google Anda...
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
