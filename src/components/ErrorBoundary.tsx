import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ErrorState } from '@/components/shared'
import { Button } from '@/components/ui/button'

export interface ErrorBoundaryProps {
  children: ReactNode
  variant?: 'page' | 'section'
  title?: string
  description?: string
  onReset?: () => void
  resetKey?: string | number
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Uncaught UI error:', error, info.componentStack)
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null })
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null })
    this.props.onReset?.()
  }

  render(): ReactNode {
    if (this.state.hasError) {
      const errorMessage =
        this.state.error?.message?.trim() ||
        this.props.description ||
        'Halaman mengalami gangguan tak terduga. Silakan muat ulang atau coba lagi.'

      if (this.props.variant === 'section') {
        return (
          <ErrorState
            title={this.props.title ?? 'Gagal memuat bagian ini'}
            message={errorMessage}
            onRetry={this.handleReset}
          />
        )
      }

      return (
        <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-xl font-bold tracking-tight">
            {this.props.title ?? 'Terjadi Kesalahan'}
          </h1>
          <p className="text-muted-foreground text-sm">{errorMessage}</p>
          <div className="flex gap-2">
            <Button type="button" onClick={this.handleReset}>
              Coba Lagi
            </Button>
            <Button type="button" variant="outline" onClick={() => window.location.assign('/')}>
              Ke Beranda
            </Button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
