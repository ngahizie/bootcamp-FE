import { BrowserRouter } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Toaster } from '@/components/ui/sonner'
import { AuthProvider } from '@/features/auth'
import { CustomerAuthProvider } from '@/features/customerAuth'
import { AppRoutes } from './routes'

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <CustomerAuthProvider>
            <AppRoutes />
            <Toaster position="top-center" richColors />
          </CustomerAuthProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
