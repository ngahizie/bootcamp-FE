import { Suspense, lazy } from 'react'
import { Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { AdminLayout, type AdminNavTab } from '@/components/layout'
import { LoginPage, RequireAuth, useAuth } from '@/features/auth'
import {
  CustomerLoginPage,
  CustomerRegisterPage,
  GoogleCallbackPage,
} from '@/features/customerAuth'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const BookingPage = lazy(() =>
  import('@/features/public/BookingPage').then((m) => ({ default: m.BookingPage })),
)
const BusinessProfilePage = lazy(() =>
  import('@/features/public/BusinessProfilePage').then((m) => ({
    default: m.BusinessProfilePage,
  })),
)
const TicketPage = lazy(() =>
  import('@/features/ticket/TicketPage').then((m) => ({ default: m.TicketPage })),
)
const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const PartnerRegisterPage = lazy(() =>
  import('@/features/partnerRegister').then((m) => ({ default: m.PartnerRegisterPage })),
)
const AdminDashboardPage = lazy(() =>
  import('@/features/admin/dashboard').then((m) => ({ default: m.AdminDashboardPage })),
)
const AdminServicesPage = lazy(() =>
  import('@/features/admin/services').then((m) => ({ default: m.AdminServicesPage })),
)
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/settings').then((m) => ({ default: m.AdminSettingsPage })),
)

function RouteFallback() {
  return (
    <div className="page-enter flex min-h-svh items-center justify-center p-6 text-center">
      <p className="text-muted-foreground text-sm">Memuat halaman...</p>
    </div>
  )
}

function AnimatedRoutes() {
  const location = useLocation()

  return (
    <div key={location.pathname} className="page-enter">
      <Routes location={location}>
        <Route path="/" element={<HomePage />} />
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/tentang" element={<LandingPage />} />
        <Route path="/mitra/daftar" element={<PartnerRegisterPage />} />
        <Route path="/admin/register" element={<PartnerRegisterPage />} />
        <Route path="/login" element={<CustomerLoginPage />} />
        <Route path="/register" element={<CustomerRegisterPage />} />
        <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
        <Route path="/ticket/:kode" element={<TicketRoute />} />
        <Route path="/tiket/:kode" element={<TicketRoute />} />

        <Route path="/admin/login" element={<LoginPage />} />
        <Route path="/admin" element={<RequireAuth />}>
          <Route index element={<AdminDashboardRoute />} />
          <Route path="services" element={<AdminServicesRoute />} />
          <Route path="settings" element={<AdminSettingsRoute />} />
        </Route>

        <Route path="/:slug" element={<BusinessProfileRoute />} />
        <Route path="/:slug/book" element={<BookingRoute />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  )
}

function TicketRoute() {
  const { kode } = useParams<{ kode: string }>()
  return <TicketPage kode={kode} />
}

function BusinessProfileRoute() {
  const { slug } = useParams<{ slug: string }>()
  return <BusinessProfilePage slug={slug} />
}

function BookingRoute() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialServiceId = searchParams.get('service') ?? undefined

  return (
    <BookingPage
      slug={slug}
      initialServiceId={initialServiceId}
      onBooked={(kodeBooking) => {
        void navigate(`/ticket/${encodeURIComponent(kodeBooking)}`)
      }}
    />
  )
}

function useAdminNavHandlers() {
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleNavigate = (tab: AdminNavTab) => {
    const pathMap: Record<AdminNavTab, string> = {
      antrean: '/admin',
      layanan: '/admin/services',
      pengaturan: '/admin/settings',
    }
    void navigate(pathMap[tab])
  }

  const handleLogout = () => {
    void logout().then(() => {
      void navigate('/admin/login', { replace: true })
    })
  }

  return { handleNavigate, handleLogout }
}

function AdminDashboardRoute() {
  const { user, business } = useAuth()
  const { handleNavigate, handleLogout } = useAdminNavHandlers()

  return (
    <AdminLayout
      businessName={user?.nama_usaha ?? business?.nama_usaha ?? 'Dashboard Admin'}
      title="Antrean Hari Ini"
      activeTab="antrean"
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <AdminDashboardPage
        businessSlug={business?.slug || undefined}
        businessName={user?.nama_usaha ?? business?.nama_usaha}
      />
    </AdminLayout>
  )
}

function AdminServicesRoute() {
  const { user } = useAuth()
  const { handleNavigate, handleLogout } = useAdminNavHandlers()

  return (
    <AdminLayout
      businessName={user?.nama_usaha ?? 'Dashboard Admin'}
      title="Manajemen Layanan"
      activeTab="layanan"
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <AdminServicesPage />
    </AdminLayout>
  )
}

function AdminSettingsRoute() {
  const { handleNavigate, handleLogout } = useAdminNavHandlers()

  return <AdminSettingsPage onNavigate={handleNavigate} onLogout={handleLogout} />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <AnimatedRoutes />
    </Suspense>
  )
}
