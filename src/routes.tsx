import { Suspense, lazy } from 'react'
import { Route, Routes, useParams } from 'react-router'
import { LoginPage, RequireAuth } from '@/features/auth'
import { BookingPage } from '@/features/public/BookingPage'
import { BusinessProfilePage } from '@/features/public/BusinessProfilePage'
import { TicketPage } from '@/features/ticket/TicketPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const AdminDashboardPage = lazy(() =>
  import('@/features/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
)
const AdminServicesPage = lazy(() =>
  import('@/features/admin/AdminServicesPage').then((m) => ({ default: m.AdminServicesPage })),
)
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })),
)

function AdminRouteFallback() {
  return (
    <div className="flex min-h-svh items-center justify-center p-6 text-center">
      <p className="text-muted-foreground text-sm">Memuat halaman admin...</p>
    </div>
  )
}

function TicketRoute() {
  const { kode } = useParams<{ kode: string }>()
  return <TicketPage kode={kode} />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<AdminRouteFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/ticket/:kode" element={<TicketRoute />} />

        <Route path="/admin/login" element={<LoginPage />} />
        <Route path="/admin" element={<RequireAuth />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="services" element={<AdminServicesPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="/:slug" element={<BusinessProfilePage />} />
        <Route path="/:slug/book" element={<BookingPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
